import { clamp, reducedMotion } from "./utils.js";
import { PRESETS, isJelly, isShatter, canTilt, hasMatter, regionMask } from "./data.js";
import { CSS_URL, ASSET, MASK_ASSET } from "./assets.js";
import { svg, markup } from "./view.js";
import { SquishyAudio } from "./audio.js";
import { GLRenderer, CanvasRenderer, rest } from "./render.js";
import { TiltInput } from "./sensor.js";
import { WaxModel, WaxPainter, WaxParticles } from "./fracture.js";
import { MatterModel, MatterPainter } from "./matter.js";
import { SecretEngine, SECRET_DEFS } from "./secrets.js";
import { SecretVisual } from "./effects.js";
import { HapticFeedback, pointerPressure, touchForce } from "./feedback.js";
import { Mesh, meshPoint } from "./physics.js";
import { EdamameModel, EdamamePainter } from "./edamame.js";
import { CrispCoating } from "./crispy.js";

class Squishy {
  constructor(host){
    this.host=host;this.dead=false;this.mesh=new Mesh();this.audio=new SquishyAudio(state=>this.audioState(state));
    this.abort=new AbortController();this.images=new Map();this.waxStates=new Map();this.waxModel=null;this.waxPainter=null;this.waxClock=0;this.matterStates=new Map();this.beanStates=new Map();this.beans=null;this.beanPainter=null;this.crispy=null;this.matter=null;this.matterPainter=null;this.textureClock=0;this.holdSound=0;this.secretAllowed=true;this.motionGravity={x:0,y:1};this.visible=true;this.raf=0;this.lastTime=0;this.token=0;
    this.haptics=new HapticFeedback(navigator);this.vibration=this.haptics.supported;this.vibrateEnabled=this.vibration;
    this.root=host.shadowRoot||host.attachShadow({mode:'open'});
    this.root.innerHTML='<link rel="stylesheet" href="'+CSS_URL+'">'+markup();
    this.shell=this.root.querySelector('.sq-shell');
    this.canvas=this.root.querySelector('.sq-canvas');this.field=this.root.querySelector('.sq-playfield');
    this.start=this.root.querySelector('.sq-start');this.oval=this.root.querySelector('.sq-oval');
    this.soundBtn=this.root.querySelector('.sq-sound');this.vibrateBtn=this.root.querySelector('.sq-vibrate');
    this.tiltPanel=this.root.querySelector('.sq-tilt-panel');this.tiltBtn=this.root.querySelector('.sq-tilt');
    this.recenterBtn=this.root.querySelector('.sq-recenter');this.tiltText=this.root.querySelector('.sq-tilt-status');
    this.waxPanel=this.root.querySelector('.sq-wax-panel');this.waxReset=this.root.querySelector('.sq-wax-reset');
    this.particles=new WaxParticles(this.root.querySelector('.sq-particles'));
    this.secretVisual=new SecretVisual();
    let storage=null;try{storage=window.localStorage;}catch{}
    this.secrets=new SecretEngine({storage});this.updateCollection();
    this.feedbackStatus=this.root.querySelector('.sq-feedback-status');
    this.sensor=new TiltInput((type,x,y)=>{
      if(!canTilt(this.p)||!this.ready)return;
      if(isJelly(this.p)){if(type==='tilt')this.mesh.jelly.setTilt(x,y);else this.mesh.jelly.setAcceleration(x,y);}
      if(type==='tilt'){this.matter?.feed(x,y);this.particles.gravity={x,y:1+y*.55};}
      else if(this.matter&&Math.abs(x)+Math.abs(y)>.12)this.matter.touch(-x*.5,-y*.5,.35);
      if(type==='tilt'||Math.abs(x)+Math.abs(y)>.08)this.wake();
    },message=>{this.tiltText.textContent=message;});
    this.bind();
    if(!this.vibration){
      this.vibrateBtn.disabled=true;this.vibrateBtn.setAttribute('aria-pressed','false');this.vibrateBtn.setAttribute('aria-label','この端末は振動に対応していません');
      this.vibrateBtn.title='このブラウザは端末の振動APIに非対応です';this.vibrateBtn.innerHTML=svg('noVibration');
      this.showFeedback('このブラウザでは端末の振動は利用できません。');
    }
    try{this.renderer=new GLRenderer(this.canvas);}
    catch{
      // Once WebGL is acquired the same canvas cannot supply a 2D context.
      const old=this.canvas;const fresh=old.cloneNode();old.replaceWith(fresh);this.canvas=fresh;
      try{this.renderer=new CanvasRenderer(this.canvas);}catch{this.start.textContent='このブラウザは描画機能に対応していません。';return;}
    }
    this.bindCanvas();
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(this.field);
    this.intersection=new IntersectionObserver(entries=>{
      this.visible=entries[0].isIntersecting;
      if(this.visible){this.lastTime=0;this.syncMotion();this.wake();}
      else{this.sensor.suspend();this.cancelContacts();this.stopSecret();this.pause();}
    });this.intersection.observe(this.host);
    this.on(document,'visibilitychange',()=>{
      if(document.hidden){this.sensor.suspend();this.cancelContacts();this.stopSecret();this.pause();}
      else{this.lastTime=0;this.syncMotion();this.wake();}
    });
    // The component releases its observers when its host is removed.
    this.connectionObserver=new MutationObserver(()=>{if(!host.isConnected)this.destroy();});
    this.connectionObserver.observe(document,{childList:true,subtree:true});
    this.resize();
    const requested=host.dataset.squishyStart;
    this.select(PRESETS.find(p=>p.id===requested)||PRESETS[Math.floor(Math.random()*PRESETS.length)]);
  }
  on(el,type,fn,opts={}){el.addEventListener(type,fn,{...opts,signal:this.abort.signal});}
  bind(){
    this.on(this.tiltBtn,'click',async()=>{
      if(this.sensor.enabled){this.sensor.stop();this.updateTiltButton();this.tiltText.textContent='傾き操作をオフにしました。';this.wake();return;}
      this.tiltBtn.disabled=true;
      try{await this.sensor.request();}finally{if(!this.dead){this.tiltBtn.disabled=false;this.updateTiltButton();this.syncMotion();}}
    });
    this.on(this.recenterBtn,'click',()=>{this.sensor.recenter();this.tiltText.textContent='基準をリセットしました。';this.wake();});
    this.on(this.waxReset,'click',()=>this.resetMaterial());
    this.on(this.root.querySelector('.sq-reset-all'),'click',()=>this.resetMaterial());
    this.on(this.root.querySelector('.sq-volume'),'input',e=>{this.audio.setVolume(Number(e.target.value)/100);});
    this.on(this.root.querySelector('.sq-secrets-enabled'),'change',e=>{this.secretAllowed=e.target.checked;if(!this.secretAllowed){this.secrets.cancel();this.stopSecret();}});
    const collection=this.root.querySelector('.sq-collection'),panel=this.root.querySelector('.sq-secret-panel');
    this.on(collection,'click',()=>{panel.hidden=!panel.hidden;collection.setAttribute('aria-expanded',String(!panel.hidden));});
    this.on(this.root.querySelector('.sq-secret-list'),'click',async e=>{const b=e.target.closest('[data-secret-id]');if(!b||!this.secretAllowed)return;
      const p=PRESETS.find(p=>p.id===b.dataset.secretId),def=this.secrets.replay(p?.id);if(!def)return;
      this.audio.unlock();await this.select(p);if(this.ready&&this.p===p){this.field.scrollIntoView({block:'center',behavior:reducedMotion.matches?'auto':'smooth'});this.showSecret(def);}
    });
    this.on(this.root.querySelector('.sq-secret-clear'),'click',()=>{if(window.confirm('発見したシークレットの記録をリセットしますか？')){this.secrets.reset();this.updateCollection();}});
    this.on(this.root.querySelector('.sq-random'),'click',()=>{
      this.audio.unlock();const others=PRESETS.filter(p=>p!==this.p);this.select(others[Math.floor(Math.random()*others.length)]);
    });
    for(const button of this.root.querySelectorAll('.sq-pick'))this.on(button,'click',()=>{
      this.audio.unlock();this.select(PRESETS.find(p=>p.id===button.dataset.id));
    });
    this.on(this.soundBtn,'click',()=>{
      this.audio.enabled=!this.audio.enabled;if(!this.audio.enabled)this.audio.stopSecretSound();this.soundBtn.setAttribute('aria-pressed',String(this.audio.enabled));
      this.soundBtn.setAttribute('aria-label',this.audio.enabled?'効果音をオフにする':'効果音をオンにする');
      this.soundBtn.innerHTML=svg(this.audio.enabled?'sound':'mute');
      if(this.audio.enabled){this.audio.unlock();if(this.ready)this.audio.play('tap',this.p,.45,0);}else this.audioState('running');this.audio.setVolume(this.audio.volume);
    });
    this.on(this.vibrateBtn,'click',()=>{
      this.vibrateEnabled=!this.vibrateEnabled;this.haptics.enabled=this.vibrateEnabled;this.vibrateBtn.setAttribute('aria-pressed',String(this.vibrateEnabled));
      this.vibrateBtn.setAttribute('aria-label',this.vibrateEnabled?'振動をオフにする':'振動をオンにする');
      this.vibrateBtn.innerHTML=svg(this.vibrateEnabled?'vibration':'noVibration');
      if(this.vibrateEnabled)this.haptics.pulse(85,{force:true});else this.haptics.stop();
    });
  }
  bindCanvas(){
    this.on(this.canvas,'pointerdown',e=>this.down(e));
    this.on(this.canvas,'pointermove',e=>this.move(e));
    this.on(this.canvas,'pointerup',e=>this.up(e));
    this.on(this.canvas,'touchstart',e=>this.readTouchForce(e),{passive:true});
    this.on(this.canvas,'touchmove',e=>this.readTouchForce(e),{passive:true});
    this.on(this.canvas,'touchforcechange',e=>this.readTouchForce(e),{passive:true});
    this.on(this.canvas,'touchend',()=>this.audio.unlock(),{passive:true});
    this.on(this.canvas,'click',()=>this.audio.unlock());
    this.on(this.canvas,'pointercancel',e=>this.up(e,true));
    this.on(this.canvas,'lostpointercapture',e=>this.up(e,true));
    this.on(this.canvas,'contextmenu',e=>e.preventDefault());
    this.on(this.canvas,'keydown',e=>{
      if((e.key===' '||e.key==='Enter')&&this.ready&&!e.repeat){
        e.preventDefault();this.audio.unlock();this.secrets.begin();
        if(this.beans){const n=this.beans.keyboard();if(n)this.beanFeedback(n);}
        else{this.mesh.tap(0,-.1);if(!this.applyCrisp(0,-.1,1)&&!this.applyWax(0,-.1,1.35,.27))this.audio.play('tap',this.p);this.applyMatter(0,-.1,1);this.haptic(12);}
        this.finishGesture();this.wake();
      }
    });
    this.on(this.canvas,'webglcontextlost',e=>{e.preventDefault();this.sensor.suspend();this.cancelContacts();this.pause();this.start.hidden=false;this.start.textContent='描画を再開しています…';});
    this.on(this.canvas,'webglcontextrestored',()=>{
      try{this.renderer=new GLRenderer(this.canvas);this.renderer.setImage(this.beanPainter?.canvas||this.waxPainter?.canvas||this.matterPainter?.canvas||this.currentImage);this.resize();this.start.hidden=true;this.syncMotion();this.wake();}
      catch{this.start.textContent='描画できませんでした。ページを再読み込みしてください。';}
    });
  }
  resize(){
    if(!this.renderer)return;
    const w=this.field.clientWidth,h=this.field.clientHeight;if(!w||!h)return;
    const dpr=clamp(devicePixelRatio||1,1,2);
    const s=Math.min(w,h)*.92;
    this.cssSize=s;
    const px=Math.round(w*dpr),py=Math.round(h*dpr);
    if(this.canvas.width!==px||this.canvas.height!==py){this.canvas.width=px;this.canvas.height=py;}
    this.renderer.resize(px,py,s*dpr);this.particles.resize(px,py,s*dpr);
    if(this.ready){this.updateShadow();this.renderer.draw(this.secretVisual.positions(this.mesh.pos),this.mesh.shade);}
  }
  updateShadow(){
    const h=this.field.clientHeight,w=this.field.clientWidth;
    if(!h||!w)return;
    let bottom=.87,left=.12,right=.88;
    if(this.alpha){
      let l=64,r=0,b=0;
      for(let y=0;y<64;y++)for(let x=0;x<64;x++)if(this.alpha[(y*64+x)*4+3]>70){l=Math.min(x,l);r=Math.max(x,r);b=Math.max(y,b);}
      if(r>l){bottom=b/63;left=l/63;right=r/63;}
    }
    this.oval.style.top=(50+(bottom-.51)*this.cssSize/h*100)+'%';
    this.oval.style.width=((right-left)*this.cssSize/w*76)+'%';
  }
  imageFor(p){
    if(this.images.has(p.id))return this.images.get(p.id);
    const promise=new Promise((resolve,reject)=>{
      const image=new Image();image.decoding='async';image.onload=()=>{
        // Small alpha grid avoids accepting touches in empty space around the toy.
        const probe=document.createElement('canvas');probe.width=probe.height=64;
        let alpha=null;
        try{const c=probe.getContext('2d',{willReadFrequently:true});c.drawImage(image,0,0,64,64);alpha=c.getImageData(0,0,64,64).data;}catch{}
        if(p.regions){
          const maskImage=new Image();maskImage.onload=()=>{
            let mask=regionMask(p,alpha);try{const c=probe.getContext('2d',{willReadFrequently:true});c.clearRect(0,0,64,64);c.drawImage(maskImage,0,0,64,64);const d=c.getImageData(0,0,64,64).data;mask=new Float32Array(4096);for(let i=0;i<mask.length;i++)mask[i]=.5+d[i*4]/255;}catch{}
            resolve({image,alpha,mask});
          };maskImage.onerror=()=>resolve({image,alpha,mask:regionMask(p,alpha)});maskImage.src=MASK_ASSET(p.id);
        }else resolve({image,alpha,mask:null});
      };image.onerror=()=>reject(Error('画像が読み込めませんでした'));image.src=ASSET(p.id);
    });
    this.images.set(p.id,promise);promise.catch(()=>this.images.delete(p.id));return promise;
  }
  async select(p){
    if(!p||!this.renderer||(this.p===p&&this.ready))return;
    const token=++this.token;this.ready=false;this.sensor.suspend();this.cancelContacts();this.pause();this.p=p;
    this.waxModel=null;this.waxPainter=null;this.matter=null;this.matterPainter=null;this.beans=null;this.beanPainter=null;this.crispy=null;this.field.dataset.material=p.kind||'normal';this.particles.clear();this.particles.mode=p.kind;this.particles.gravity={x:0,y:1};this.stopSecret();this.waxClock=0;this.textureClock=0;
    this.tiltPanel.hidden=!canTilt(p);this.waxPanel.hidden=!isShatter(p)&&!['bubble','edamame'].includes(p.kind);this.waxReset.querySelector('span').textContent=p.kind==='edamame'?'豆を戻す':p.kind==='bubble'?'気泡を戻す':'新しい表面';this.updateTiltButton();this.tiltText.textContent=p.kind==='beads'?'スマホを傾けると、内部の粒が移動します。':p.kind==='liquid'?'スマホを傾けると、液体が移動します。':isShatter(p)?'スマホを傾けると、破片が移動します。':'スマホを傾けると、ゼリーがぷるぷる動きます。';
    this.root.querySelector('.sq-copy').textContent=isJelly(p)?'押して、揺らして、ぷるぷる。':isShatter(p)?'押して、割って、擦って。':p.kind==='crispy'?'押して、サクッ。何度でも。':p.kind==='edamame'?'なぞって、ぷちぷち。往復すると豆が戻ります。':p.kind==='bubble'?'押して、プチプチ弾ける。':'触って、押して、引っぱって。';
    const s=this.shell.style;s.setProperty('--sq-stage',p.color);s.setProperty('--sq-stage-light',p.light);s.setProperty('--sq-accent',p.accent);
    this.root.querySelector('.sq-title').textContent=p.name;this.root.querySelector('.sq-material').textContent=p.label+'タイプ';
    for(const b of this.root.querySelectorAll('.sq-pick'))b.setAttribute('aria-pressed',String(b.dataset.id===p.id));
    this.start.hidden=false;this.start.textContent='読み込み中…';
    try{
      const {image,alpha,mask}=await this.imageFor(p);
      if(this.dead||this.token!==token)return;
      this.currentImage=image;this.alpha=alpha;this.region=mask;this.mesh.reset(p,mask);
      if(p.kind==='edamame'){
        this.beans=this.beanStates.get(p.id)||new EdamameModel();this.beanStates.set(p.id,this.beans);
        this.beanPainter=new EdamamePainter(image,this.beans);this.renderer.setImage(this.beanPainter.canvas);this.updateWaxPanel();
      }else if(p.kind==='crispy'){
        this.crispy=new CrispCoating(alpha);this.renderer.setImage(image);
      }else if(isShatter(p)){
        this.waxModel=this.waxStates.get(p.id)||this.newWax(p);
        this.waxStates.set(p.id,this.waxModel);this.waxPainter=new WaxPainter(image,this.waxModel);
        this.renderer.setImage(this.waxPainter.canvas);this.updateWaxPanel();
      }else if(hasMatter(p)){
        this.matter=this.matterStates.get(p.id)||new MatterModel(p.kind,alpha);
        this.matterStates.set(p.id,this.matter);this.matterPainter=new MatterPainter(image,this.matter,p);this.renderer.setImage(this.matterPainter.canvas);this.updateWaxPanel();
      }else this.renderer.setImage(image);
      this.ready=true;this.start.hidden=true;this.resize();this.syncMotion();this.wake();
      this.root.querySelector('.sq-status').textContent=p.name+'、'+p.label+'タイプを選びました。';
    }catch{
      if(this.token!==token||this.dead)return;
      this.start.textContent='画像を読み込めませんでした。別のスクイーズを選んでください。';
    }
  }
  showFeedback(message){
    if(!this.feedbackStatus)return;
    this.feedbackStatus.textContent=message||'';this.feedbackStatus.hidden=!message;
  }
  audioState(state){
    this.audioProblem=state==='waiting'?'音が出ない場合はもう一度スクイーズに触れるか、効果音ボタンを押してください。':state==='unsupported'?'このブラウザでは効果音が利用できません。':'';
    this.showFeedback(this.audioProblem||(!this.vibration?'このブラウザでは端末の振動は利用できません。':''));
  }
  rawPoint(e){
    const rect=this.canvas.getBoundingClientRect(),s=this.cssSize||1;
    return {x:(e.clientX-rect.left-rect.width/2)*2/s,y:(e.clientY-rect.top-rect.height/2)*2/s};
  }
  point(e){const p=this.rawPoint(e);return this.secretVisual.inverse(p.x,p.y);}
  readTouchForce(e){
    // Touch identifiers and PointerEvent identifiers are different. Match by
    // nearest touch location once per event, preserving simultaneous contacts.
    const candidates=[...this.mesh.contacts.values()].filter(c=>c.pointerType==='touch');
    for(const touch of Array.from(e.changedTouches||[])){
      const pt=this.rawPoint(touch);let best=null,dist=.20;
      for(const c of candidates){const d=Math.hypot(c.screenX-pt.x,c.screenY-pt.y);if(d<dist){best=c;dist=d;}}
      if(best){candidates.splice(candidates.indexOf(best),1);if(touchForce(best,touch.force))this.wake();}
    }
  }
  hit(x,y){
    if(this.beans)return this.beans.slot(x,y)?{ax:x,ay:y}:null;
    // Find the closest deformed mesh node; alpha test its rest-space neighborhood.
    if(!this.alpha)return Math.hypot(x,y)<.95?{ax:x,ay:y}:null;
    let best=Infinity,j=0;
    for(let i=0;i<this.mesh.pos.length;i+=2){const dx=x-this.mesh.pos[i],dy=y-this.mesh.pos[i+1],d=dx*dx+dy*dy;if(d<best){best=d;j=i;}}
    if(best>.035)return null;
    const u=Math.round((rest[j]+1)*31.5),v=Math.round((rest[j+1]+1)*31.5);
    for(let yy=-2;yy<=2;yy++)for(let xx=-2;xx<=2;xx++){
      const px=clamp(u+xx,0,63),py=clamp(v+yy,0,63);
      if(this.alpha[(py*64+px)*4+3]>50){
        return {ax:rest[j],ay:rest[j+1]};
      }
    }return null;
  }
  down(e){
    if(!this.ready||this.mesh.contacts.size>=5||e.button!==0)return;
    const {x,y}=this.point(e),anchor=this.beans?{ax:x,ay:y}:this.hit(x,y);if(!anchor)return;
    e.preventDefault();this.audio.unlock();
    if(!this.mesh.contacts.size){this.secrets.begin();this.gestureCancelled=false;this.beanGestureTouched=false;this.holdSound=0;}
    try{this.canvas.setPointerCapture(e.pointerId);}catch{}
    const c=this.mesh.press(e.pointerId,x,y,pointerPressure(null,e),anchor.ax,anchor.ay);
    const raw=this.rawPoint(e);c.screenX=raw.x;c.screenY=raw.y;c.pointerType=e.pointerType;
    c.lastX=x;c.lastY=y;c.lastSound=performance.now();
    c.lastWaxPoint={x:anchor.ax,y:anchor.ay};
    let broke=false,popped=false;
    if(this.beans){
      c.beanTrace=this.beans.createTrace(x,y);c.lastBeanTime=e.timeStamp;
      for(const ev of this.beans.traceTo(c.beanTrace,x,y)){this.beanFeedback(ev.node,ev.open);popped=true;}
      if(popped)this.beanGestureTouched=true;
    }
    else if(this.crispy){
      c.crispWait=.16;c.crispX=x;c.crispY=y;c.crispTime=performance.now();
      broke=this.applyCrisp(anchor.ax,anchor.ay,.7+c.pressure*.5);
    }else {broke=this.applyWax(anchor.ax,anchor.ay,1.35,.29);popped=this.applyMatter(anchor.ax,anchor.ay,1);}
    if(!this.beans&&!broke&&!popped){this.audio.play('tap',this.p,.7+c.pressure*.3,x);this.haptic(Math.round(46+c.pressure*38));}
    this.wake();
  }
  move(e){
    const contact=this.mesh.contacts.get(e.pointerId);if(!contact)return;
    e.preventDefault();const {x,y}=this.point(e);
    const mx=x-contact.x,my=y-contact.y;
    const prevScreen={x:contact.screenX,y:contact.screenY};const raw=this.rawPoint(e);
    contact.x=x;contact.y=y;contact.screenX=raw.x;contact.screenY=raw.y;contact.targetPressure=pointerPressure(contact,e);
    if(isJelly(this.p)&&Math.hypot(mx,my)>.032){
      const power=clamp(Math.hypot(mx,my)*5,.12,.65);this.mesh.jelly.impulse(mx*3,my*3,power);
    }
    if(this.beans){
      // Include intermediate hardware samples when available; interpolation
      // in the model handles sparsely delivered pointer events as well.
      const events=(e.getCoalescedEvents?.()||[]).filter(s=>s.timeStamp>(contact.lastBeanTime??-Infinity)&&s.timeStamp<=e.timeStamp);
      const samples=[...events,e].sort((a,b)=>a.timeStamp-b.timeStamp);
      // Transform changes must not create a phantom swipe while held.
      const prior=this.secretVisual.inverse(prevScreen.x,prevScreen.y);
      contact.beanTrace.x=prior.x;contact.beanTrace.y=prior.y;
      for(const sample of samples){
        const pt=this.point(sample);
        if(Math.hypot(pt.x-contact.beanTrace.x,pt.y-contact.beanTrace.y)<.003)continue;
        for(const ev of this.beans.traceTo(contact.beanTrace,pt.x,pt.y)){
          this.beanGestureTouched=true;this.beanFeedback(ev.node,ev.open);
        }
      }
      contact.lastBeanTime=e.timeStamp;
    }else if(this.crispy){
      const now=performance.now(),distance=Math.hypot(x-contact.crispX,y-contact.crispY);
      if(distance>.07&&now-contact.crispTime>65){
        const a=this.hit(x,y);
        if(a&&this.applyCrisp(a.ax,a.ay,clamp(.40+distance*1.25+contact.pressure*.27,.55,1.25)))contact.crispWait=.16;
        contact.crispTime=now;contact.crispX=x;contact.crispY=y;
      }
    }else if(this.waxModel&&!this.waxModel.complete){
      const a=this.hit(x,y);
      if(a){
        const prev=contact.lastWaxPoint||{x:contact.ax,y:contact.ay};
        const distance=Math.hypot(a.ax-prev.x,a.ay-prev.y);
        if(distance>.065){
          const n=clamp(Math.ceil(distance/.12),1,5);
          for(let i=1;i<=n;i++)this.applyWax(prev.x+(a.ax-prev.x)*i/n,prev.y+(a.ay-prev.y)*i/n,.63,.25+contact.creep*.12);
          contact.lastWaxPoint={x:a.ax,y:a.ay};
        }
      }
    }
    const delta=Math.hypot(x-contact.lastX,y-contact.lastY);
    if(delta>.07){const anchor=this.hit(x,y);if(anchor)this.applyMatter(anchor.ax,anchor.ay,Math.min(1,delta*3));}
    const now=performance.now();
    if(delta>.085&&now-contact.lastSound>100){
      if(!this.beans&&!this.crispy){this.audio.play('drag',this.p,Math.min(1,delta*3),x);this.haptic(36);}contact.lastSound=now;contact.lastX=x;contact.lastY=y;
    }this.wake();
  }
  up(e,cancel=false){
    const c=this.mesh.contacts.get(e.pointerId);if(!c)return;if(!cancel)this.audio.unlock();if(this.beans&&!cancel)this.move(e);this.beans?.releaseTrace(c.beanTrace);this.mesh.release(e.pointerId,cancel);if(cancel)this.gestureCancelled=true;
    try{if(this.canvas.hasPointerCapture(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);}catch{}
    if(!cancel){if(!this.beans&&!this.crispy){this.audio.play('release',this.p,.4+c.creep*.6,c.x);this.haptic(30);}}
    if(!this.mesh.contacts.size){if(cancel||c.age>.12)this.haptics.stop();if(this.gestureCancelled||(this.beans&&!this.beanGestureTouched))this.secrets.cancel();else this.finishGesture();}this.wake();
  }
  cancelContacts(){
    this.secrets?.cancel();this.haptics?.stop();
    for(const c of this.mesh.contacts.values())this.beans?.releaseTrace(c.beanTrace);
    for(const id of this.mesh.contacts.keys()){
      try{if(this.canvas.hasPointerCapture(id))this.canvas.releasePointerCapture(id);}catch{}
    }this.mesh.clearContacts();this.secrets?.cancel();
  }
  updateTiltButton(){
    const on=this.sensor.enabled;
    this.tiltBtn.setAttribute('aria-pressed',String(on));
    this.tiltBtn.querySelector('span').textContent=on?'傾き操作 ON':'傾き操作を有効にする';
    this.recenterBtn.hidden=!on;
  }
  syncMotion(){
    if(this.sensor.enabled&&this.ready&&this.visible&&!document.hidden&&canTilt(this.p))this.sensor.resume();
    else this.sensor.suspend();
  }
  newWax(p){const m=new WaxModel(this.alpha,undefined,p.kind==='crust'?130:55);m.mode=p.kind;return m;}
  beanFeedback(n,open=n.open){this.audio.play('pop',this.p,open?1:.58,n.x);this.haptic(open?52:35);this.updateWaxPanel();}
  updateWaxPanel(){
    const m=this.beans||this.waxModel||(this.p?.kind==='bubble'?this.matter:null);if(!m)return;
    if(this.beans){
      const opened=this.beans.opened,remaining=3-opened;
      this.root.querySelector('.sq-wax-text').textContent='出ている豆';
      this.root.querySelector('.sq-wax-percent').textContent=opened+' / 3';
      const meter=this.root.querySelector('.sq-meter');meter.setAttribute('aria-label','出ている豆の数');meter.setAttribute('aria-valuenow',String(Math.round(opened/3*100)));meter.firstElementChild.style.width=(opened/3*100)+'%';
      this.root.querySelector('.sq-material').textContent=this.p.label+'タイプ';return;
    }
    const remaining=Math.round(100*(1-m.progress));
    const label=this.p.kind==='crust'?'衣':this.p.kind==='crumble'?'形状':this.p.kind==='bubble'?'気泡':'表面のワックス';
    this.root.querySelector('.sq-wax-text').textContent=remaining?label:'すべて'+(this.p.kind==='bubble'?'弾けました':this.p.kind==='crumble'?'崩れました':'剥がれました');
    this.root.querySelector('.sq-wax-percent').textContent=remaining+'%';
    const meter=this.root.querySelector('.sq-meter');meter.setAttribute('aria-valuenow',String(remaining));meter.setAttribute('aria-label','残っている'+label);meter.firstElementChild.style.width=remaining+'%';
    this.root.querySelector('.sq-material').textContent=remaining?this.p.label+'タイプ':this.p.kind==='crumble'?'崩壊完了':this.p.kind==='bubble'?'気泡なし':'もちもちタイプ';
    if(!remaining)this.root.querySelector('.sq-copy').textContent=this.p.kind==='crumble'?'リセットで新しく遊べます。':'むにむに、何度でも。';
  }
  resetMaterial(){
    if(!this.ready)return;this.cancelContacts();this.stopSecret();this.particles.clear();this.mesh.reset(this.p,this.region);
    if(this.beans){this.beans=new EdamameModel();this.beanStates.set(this.p.id,this.beans);this.beanPainter=new EdamamePainter(this.currentImage,this.beans);this.renderer.setImage(this.beanPainter.canvas);}
    else if(isShatter(this.p)){this.waxModel=this.newWax(this.p);this.waxStates.set(this.p.id,this.waxModel);this.waxPainter=new WaxPainter(this.currentImage,this.waxModel);this.renderer.setImage(this.waxPainter.canvas);}
    else if(hasMatter(this.p)){this.matter=new MatterModel(this.p.kind,this.alpha);this.matterStates.set(this.p.id,this.matter);this.matterPainter=new MatterPainter(this.currentImage,this.matter,this.p);this.renderer.setImage(this.matterPainter.canvas);}
    else this.renderer.setImage(this.currentImage);
    this.root.querySelector('.sq-copy').textContent=this.beans?'なぞって、ぷちぷち。往復すると豆が戻ります。':this.crispy?'押して、サクッ。何度でも。':isShatter(this.p)?'押して、割って、擦って。':'触って、押して、引っぱって。';
    this.updateWaxPanel();this.wake();
  }
  applyMatter(x,y,strength){
    if(!this.matter)return 0;const popped=this.matter.touch(x,y,strength);
    if(popped){this.audio.play('tap',this.p,1,x);this.haptic([8,20,8]);this.updateWaxPanel();}
    return popped;
  }
  finishGesture(){const def=this.secrets.end(this.p.id,{cancel:!this.secretAllowed});if(def){this.updateCollection();this.showSecret(def);}}
  updateCollection(){
    this.root.querySelector('.sq-secret-count').textContent=Object.keys(this.secrets.data).length+' / '+PRESETS.length;
    const list=this.root.querySelector('.sq-secret-list');list.replaceChildren();
    for(const p of PRESETS){const found=this.secrets.data[p.id],b=document.createElement('button');b.type='button';b.dataset.secretId=p.id;b.className='sq-secret-entry';b.disabled=!found;
      const img=document.createElement('img');img.src=ASSET(p.id);img.alt='';b.append(img);
      const label=document.createElement('span');label.textContent=found?SECRET_DEFS[p.id][0]:'未発見';b.append(label);
      if(found){const count=document.createElement('small');count.textContent=found.count+' 回 · '+new Date(found.first).toLocaleDateString('ja-JP');b.append(count);}
      b.setAttribute('aria-label',found?SECRET_DEFS[p.id][0]+'を再生':p.short+'：未発見');list.append(b);
    }
  }
  showSecret(def){
    if(!this.ready||!this.secretAllowed)return;
    this.secretVisual.start(def,this.alpha);
    // Only the squishy changes. Existing surface/material state, touch
    // handling and ASMR continue uninterrupted. Collection retains discovery.
    this.root.querySelector('.sq-status').textContent=def[0]+'を発見しました。';
    this.wake();
  }
  stopSecret(){
    this.secretVisual?.clear();this.canvas.style.filter='';
    this.audio.stopSecretSound();
  }
  applyCrisp(x,y,energy){
    const impact=this.crispy?.press(x,y,energy);if(!impact)return false;
    const pt=meshPoint(this.secretVisual.positions(this.mesh.pos),impact.x,impact.y);
    this.particles.emitCrisps(pt.x,pt.y,impact.count,impact);
    this.audio.crunch(impact.energy,pt.x);this.haptic([22,14,18]);
    return true;
  }
  applyWax(x,y,amount,range){
    if(!this.waxModel||this.waxModel.complete)return false;
    const result=this.waxModel.damage(x,y,amount,range);
    if(result.changed){
      for(const tile of result.peeled){const pt=meshPoint(this.secretVisual.positions(this.mesh.pos),tile.x,tile.y);this.particles.emit(pt.x,pt.y,tile.tint);}
      this.audio.crackle(result.cracks,result.peeled.length,this.p,x);this.haptic(this.p.kind==='crust'?[25,12,25]:result.peeled.length?65:42);
      this.updateWaxPanel();
    }
    return result.changed;
  }
  haptic(ms){if(this.vibrateEnabled)this.haptics.pulse(ms);}
  wake(){
    if(this.raf||this.dead||!this.visible||document.hidden||!this.ready)return;
    this.raf=requestAnimationFrame(t=>this.frame(t));
  }
  frame(t){
    this.raf=0;if(this.dead||!this.ready||!this.visible||document.hidden)return;
    const elapsed=this.lastTime?clamp((t-this.lastTime)/1000,1/240,1/24):1/60;this.lastTime=t;
    const steps=Math.max(1,Math.ceil(elapsed/(1/120)));let more=false;
    const secretMoving=this.secretVisual.step(elapsed);
    // Keep a stationary finger stationary in screen space as the toy changes
    // shape, and do not mistake the transform for a user drag.
    for(const c of this.mesh.contacts.values()){
      if(Number.isFinite(c.screenX)){
        const p=this.secretVisual.inverse(c.screenX,c.screenY);
        c.startX+=p.x-c.x;c.startY+=p.y-c.y;c.x=p.x;c.y=p.y;
      }
    }
    this.canvas.style.filter=this.secretVisual.filter();
    if(this.mesh.contacts.size&&!this.beans&&!this.crispy){
      const strongest=[...this.mesh.contacts.values()].reduce((a,b)=>a.pressure>b.pressure?a:b);
      if(strongest.age>.12)this.haptics.hold(strongest.pressure,strongest.creep);
    }
    if(!this.beans)for(let i=0;i<steps;i++)more=this.mesh.step(elapsed/steps);
    const beanMoving=this.beans?.step(elapsed)||false;
    if(this.beans?.dirty&&this.beanPainter)this.renderer.setImage(this.beanPainter.render());
    
    // Dry crunch continues under held pressure. Each transient creates
    // disposable crumbs; no state in the original coating is consumed.
    if(this.crispy){
      for(const c of this.mesh.contacts.values()){
        c.crispWait=(c.crispWait??.18)-elapsed;
        if(c.crispWait<=0){
          const a=this.hit(c.x,c.y);
          if(a)this.applyCrisp(a.ax,a.ay,.33+c.pressure*.36+c.creep*.42);
          c.crispWait=.17+(1-c.pressure)*.075+(1-c.creep)*.055;
        }
      }
    }
    if(this.waxModel&&!this.waxModel.complete&&this.mesh.contacts.size){
      this.waxClock+=elapsed;
      if(this.waxClock>=.085){
        const dt=this.waxClock;this.waxClock=0;
        for(const c of this.mesh.contacts.values()){
          this.applyWax(c.ax,c.ay,dt*(2.15+c.creep*3.8),.24+c.creep*.32);
        }
      }
    }else this.waxClock=0;
    if(this.waxModel?.dirty&&this.waxPainter)this.renderer.setImage(this.waxPainter.render());
    const matterMoving=this.matter?.step(elapsed,this.mesh.contacts.values())||false;
    this.textureClock+=elapsed;if(this.matter?.dirty&&this.matterPainter&&this.textureClock>=.045){this.textureClock=0;this.renderer.setImage(this.matterPainter.render());}
    if(this.mesh.contacts.size){this.holdSound+=elapsed;if(this.holdSound>.28){this.holdSound=0;const c=this.mesh.contacts.values().next().value;if(c.age>.3&&!this.beans&&!this.crispy){this.audio.play('hold',this.p,.24+c.creep*.45,c.x);if(c.creep>.2)this.applyMatter(c.ax,c.ay,.22);}}}else this.holdSound=0;
    const mode={tap:'タップ',hold:'長押し',rub:'擦る・ドラッグ',pinch:'つまむ',stretch:'引き伸ばす',twist:'ひねる',multi:'マルチタッチ'}[this.mesh.gesture.mode];
    const gestureText=this.root.querySelector('.sq-gesture');const label=this.beans?'指を離さず、何度でも往復':this.mesh.contacts.size?mode:'タップ・長押し・つまむ・ひねる';if(gestureText.textContent!==label)gestureText.textContent=label;
    
    const fragments=this.particles.step(elapsed);this.particles.draw();
    this.renderer.draw(this.secretVisual.positions(this.mesh.pos),this.mesh.shade);
    if(isJelly(this.p)){
      const q=this.mesh.jelly.q;
      this.oval.style.transform='translate(-50%,-50%) translate('+ (q[3]*this.cssSize*.5)+'px,'+(q[4]*this.cssSize*.5)+'px) scaleX('+(1+q[1]*.35)+')';
    }else this.oval.style.transform='translate(-50%,-50%)';
    if(more||fragments||matterMoving||this.matter?.dirty||secretMoving||beanMoving)this.wake();
    else this.lastTime=0;
  }
  pause(){if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;this.lastTime=0;}
  destroy(){
    if(this.dead)return;this.dead=true;this.pause();this.cancelContacts();this.sensor.stop();this.particles.clear();this.stopSecret();this.abort.abort();
    this.resizeObserver?.disconnect();this.intersection?.disconnect();this.connectionObserver?.disconnect();this.audio.destroy();this.renderer?.destroy();
    this.root.replaceChildren();this.host.removeAttribute('data-squishy-mounted');instances.delete(this.host);
  }
}

const instances=new WeakMap();
const ownedHosts=new WeakSet();
export function mountSquishy(host){
  if(!(host instanceof HTMLElement))return;
  if(instances.has(host))return instances.get(host);
  if(host.shadowRoot&&!ownedHosts.has(host))return;
  ownedHosts.add(host);
  host.setAttribute('data-squishy-mounted','');
  const instance=new Squishy(host);
  instances.set(host,instance);
  return instance;
}
document.querySelectorAll('[data-squishy]').forEach(mountSquishy);
