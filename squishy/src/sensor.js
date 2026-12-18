import { clamp } from "./utils.js";

// Independent damped modes produce gelatin-like waves without kicking the entire
// sprite upward. Tilt is a slowly changing equilibrium; acceleration is inertia.
function rotateScreen(x,y,angle=0){
  const a=angle*Math.PI/180,c=Math.cos(a),s=Math.sin(a);
  return {x:x*c+y*s,y:-x*s+y*c};
}
const angleDelta=(a,b)=>((a-b+540)%360)-180;
class JellyDynamics {
  constructor(){this.reset();}
  reset(){
    this.q=new Float32Array(5);this.v=new Float32Array(5);
    this.tiltX=0;this.tiltY=0;this.accX=0;this.accY=0;this.accAge=Infinity;this.active=false;
  }
  setTilt(x,y){
    this.tiltX=clamp(x,-1,1);this.tiltY=clamp(y,-1,1);
  }
  setAcceleration(x,y){
    this.accX=clamp(x,-1,1);this.accY=clamp(y,-1,1);this.accAge=0;
  }
  impulse(x,y,strength=.5){
    const power=clamp(strength,0,1.5);
    // Modes: lateral lean, axial squash, torsional ripple, and bounded slide x/y.
    this.v[0]=clamp(this.v[0]+x*power*2.25,-1.8,1.8);
    this.v[1]=clamp(this.v[1]+power*2.1,-1.6,1.6);
    this.v[2]=clamp(this.v[2]+(y*.65+x*.35)*power*2.4,-1.8,1.8);
    this.active=true;
  }
  step(dt,p,reduce=false){
    this.accAge+=dt;
    // Sensor acceleration can disappear when the phone stops or a tab sleeps.
    const fade=this.accAge>.13?Math.exp(-dt*12):1;
    this.accX*=fade;this.accY*=fade;
    const r=reduce?.40:1;
    const target=[this.tiltX*.19*r,(this.tiltY*.05+Math.abs(this.tiltX)*.024)*r,0,this.tiltX*.17*r,this.tiltY*.11*r];
    const forcing=[this.accX*10*r,this.accY*8*r,(this.accX-this.accY)*7.5*r,this.accX*4.8*r,this.accY*4.5*r];
    const spring=[95,130,156,48,52],damp=[4.2,4.8,5.4,9,10],limits=[.24,.17,.15,.19,.15];
    const softness=p.jellyFlex||1;
    let moving=false;
    for(let i=0;i<5;i++){
      const d=damp[i]*(reduce?2:1)/(i<3?softness:1);
      this.v[i]+=((target[i]-this.q[i])*spring[i]-this.v[i]*d+forcing[i])*dt;
      this.q[i]+=this.v[i]*dt;
      if(Math.abs(this.q[i])>limits[i]){this.q[i]=Math.sign(this.q[i])*limits[i];this.v[i]*=.18;}
      if(Math.abs(this.q[i]-target[i])<.0007&&Math.abs(this.v[i])<.006&&Math.abs(forcing[i])<.008){this.q[i]=target[i];this.v[i]=0;}
      else moving=true;
    }
    this.active=moving;return moving;
  }
  displace(x,y){
    const [lean,squash,twist,sx,sy]=this.q;
    const top=clamp((.83-y)/1.65,0,1);
    const wave=Math.sin((y+.9)*Math.PI*1.18);
    // Bottom stays weighted while the upper body lags and bends.
    return {
      x:sx+lean*top + squash*x*(.66+.28*top)+twist*wave*.57,
      y:sy-squash*(y-.64)*.67+twist*x*top*.46,
      light:clamp((lean*x-squash*y+twist*wave)*.18,-.08,.08)
    };
  }
}

// Sensor permissions are requested only by the component's explicit button.
// No readings are stored or transmitted. Listeners are detached while hidden.
class TiltInput {
  constructor(update,status){
    this.update=update;this.status=status;this.enabled=false;this.listening=false;
    this.baseline=null;this.gravity=null;this.filtered={x:0,y:0};this.lastTilt={x:0,y:0};this.lastData=0;
    this.onOrientation=e=>this.orientation(e);
    this.onMotion=e=>this.motion(e);
    this.onRotate=()=>{this.recenter();};
    this.serial=0;this.timer=0;
  }
  angle(){
    return Number.isFinite(window.screen?.orientation?.angle)?window.screen.orientation.angle:
      Number.isFinite(window.orientation)?window.orientation:0;
  }
  async request(){
    if(this.enabled)return true;
    const serial=++this.serial;
    if(!window.isSecureContext){this.status('傾き操作にはHTTPSが必要です。');return false;}
    const O=window.DeviceOrientationEvent,M=window.DeviceMotionEvent;
    if(!O&&!M){this.status('この端末には傾きセンサーがありません。');return false;}
    const ask=event=>{
      if(!event)return Promise.resolve(false);
      try{return typeof event.requestPermission==='function'?Promise.resolve(event.requestPermission()).then(v=>v==='granted').catch(()=>false):Promise.resolve(true);}
      catch{return Promise.resolve(false);}
    };
    this.status('センサーの許可を確認中…');
    // Invoke both requests synchronously inside the original user gesture.
    const [orientation,motion]=await Promise.all([ask(O),ask(M)]);
    if(serial!==this.serial)return false;
    this.orientationAllowed=orientation;this.motionAllowed=motion;
    if(!orientation&&!motion){this.status('センサーが許可されませんでした。タッチ操作は使えます。');return false;}
    this.enabled=true;this.status('スマホを傾けてみてください。');
    return true;
  }
  resume(){
    if(!this.enabled||this.listening)return;
    this.listening=true;this.baseline=null;this.gravity=null;this.lastData=0;
    if(this.orientationAllowed)window.addEventListener('deviceorientation',this.onOrientation,{passive:true});
    if(this.motionAllowed)window.addEventListener('devicemotion',this.onMotion,{passive:true});
    window.screen?.orientation?.addEventListener?.('change',this.onRotate);
    window.addEventListener('orientationchange',this.onRotate,{passive:true});
    if(this.timer)clearTimeout(this.timer);
    this.timer=setTimeout(()=>{if(this.listening&&!this.lastData)this.status('センサー信号がありません。端末設定をご確認ください。');},2500);
  }
  suspend(){
    if(this.timer)clearTimeout(this.timer);this.timer=0;
    if(this.listening){
      window.removeEventListener('deviceorientation',this.onOrientation);
      window.removeEventListener('devicemotion',this.onMotion);
      window.screen?.orientation?.removeEventListener?.('change',this.onRotate);
      window.removeEventListener('orientationchange',this.onRotate);
    }
    this.listening=false;this.baseline=null;this.gravity=null;this.filtered={x:0,y:0};this.lastTilt={x:0,y:0};
    this.update('tilt',0,0);this.update('acceleration',0,0);
  }
  stop(){this.serial++;this.enabled=false;this.suspend();}
  recenter(){
    this.baseline=null;this.gravity=null;this.filtered={x:0,y:0};this.lastTilt={x:0,y:0};this.update('tilt',0,0);
  }
  markData(){
    if(!this.lastData){this.status('傾き操作 ON');}
    this.lastData=performance.now()||1;
  }
  orientation(e){
    if(!this.listening||!Number.isFinite(e.beta)||!Number.isFinite(e.gamma))return;
    this.markData();
    if(!this.baseline){this.baseline={beta:e.beta,gamma:e.gamma};return;}
    const dx=angleDelta(e.gamma,this.baseline.gamma),dy=angleDelta(e.beta,this.baseline.beta);
    const raw=rotateScreen(clamp(dx/32,-1,1),clamp(dy/34,-1,1),this.angle());
    this.feedTilt(raw.x,raw.y);
  }
  feedTilt(x,y){
    this.filtered.x+=(clamp(x,-1,1)-this.filtered.x)*.24;
    this.filtered.y+=(clamp(y,-1,1)-this.filtered.y)*.24;
    const xx=Math.abs(this.filtered.x)<.035?0:this.filtered.x;
    const yy=Math.abs(this.filtered.y)<.035?0:this.filtered.y;
    if(Math.abs(xx-this.lastTilt.x)+Math.abs(yy-this.lastTilt.y)<.018)return;
    this.lastTilt={x:xx,y:yy};this.update('tilt',xx,yy);
  }
  motion(e){
    if(!this.listening)return;
    const a=e.acceleration,g=e.accelerationIncludingGravity;
    let ax=a?.x,ay=a?.y;
    if(g&&Number.isFinite(g.x)&&Number.isFinite(g.y)){
      if(!this.gravity)this.gravity={x:g.x,y:g.y,startX:g.x,startY:g.y};
      const f=this.gravity;f.x+=(g.x-f.x)*.10;f.y+=(g.y-f.y)*.10;
      if(!Number.isFinite(ax)||!Number.isFinite(ay)){ax=g.x-f.x;ay=g.y-f.y;}
      // Fall back to a low-pass gravity estimate if orientation events are absent.
      if(!this.baseline){
        const t=rotateScreen(-(f.x-f.startX)/5.8,(f.y-f.startY)/5.8,this.angle());
        this.feedTilt(t.x,t.y);
      }
      this.markData();
    }
    if(!Number.isFinite(ax)||!Number.isFinite(ay))return;
    this.markData();
    const r=rotateScreen(-ax/6.5,ay/6.5,this.angle());
    const x=Math.abs(r.x)<.07?0:clamp(r.x,-1,1),y=Math.abs(r.y)<.07?0:clamp(r.y,-1,1);
    this.update('acceleration',x,y);
  }
}

export { JellyDynamics, TiltInput, rotateScreen };
