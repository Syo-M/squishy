/**
 * momi. — isolated touch squishy component.
 * No framework, CDN or global variables. Optional sensor listeners are scoped to visible instances.
 * The only public integration hook is the [data-squishy] host element.
 */
const BASE = new URL('.', import.meta.url);
const CSS_URL = new URL('squishy.css', BASE).href;
const ASSET = name => new URL('assets/images/' + name + '.webp', BASE).href;
const PRESETS = [
  {id:'cat', name:'もちねこ', short:'ねこ', label:'もちもち', color:'#e9d9c9', light:'#fcf6ed', accent:'#9a765a', soft:1.0, creepTime:1.55, spring:64, damp:11, radius:.49, press:.17, stretch:.70, limit:.44, tone:205},
  {id:'dog', name:'こむぎいぬ', short:'いぬ', label:'むにむに', color:'#f0ddbb', light:'#fff7e9', accent:'#b9894d', soft:.82, creepTime:1.85, spring:87, damp:12, radius:.43, press:.15, stretch:.69, limit:.42, tone:230},
  {id:'rabbit', name:'ふわうさ', short:'うさぎ', label:'ふわふわ', color:'#e8dce9', light:'#fcf5fc', accent:'#967d9d', soft:1.15, creepTime:1.40, spring:49, damp:12, radius:.50, press:.20, stretch:.52, limit:.44, tone:268},
  {id:'panda', name:'のんびりパンダ', short:'パンダ', label:'低反発', color:'#dcdfda', light:'#f7f8f1', accent:'#7b8777', soft:1.17, creepTime:2.15, spring:20, damp:14, radius:.55, press:.22, stretch:.55, limit:.47, tone:145},
  {id:'seal', kind:'jelly', jellyFlex:1.04, name:'ぷるアザラシ', short:'アザラシ', label:'ぷるぷる', color:'#d9e7ec', light:'#f3faff', accent:'#779eac', soft:1.06, creepTime:1.25, spring:105, damp:6.2, radius:.46, press:.18, stretch:.78, limit:.49, tone:275},
  {id:'axolotl', name:'ぽよウーパ', short:'ウーパ', label:'ぽよぽよ', color:'#f2d6cf', light:'#fff4ef', accent:'#cc8e83', soft:1.13, creepTime:1.45, spring:78, damp:7.5, radius:.47, press:.19, stretch:.77, limit:.48, tone:245},
  {id:'jelly-bear', kind:'jelly', jellyFlex:1.20, name:'はちみつゼリーくま', short:'ゼリーくま', label:'ゼリー', color:'#efe1be', light:'#fffaed', accent:'#c28b38', soft:1.04, creepTime:1.55, spring:75, damp:9, radius:.46, press:.18, stretch:.79, limit:.45, tone:280},
  {id:'jelly-axolotl', kind:'jelly', jellyFlex:1.43, name:'ぷるぷるゼリーウーパ', short:'ゼリーウーパ', label:'ゼリー', color:'#d9e4ed', light:'#f5fcff', accent:'#799fbd', soft:1.11, creepTime:1.35, spring:81, damp:8, radius:.46, press:.19, stretch:.78, limit:.47, tone:320},
  {id:'wax-cat', kind:'wax', name:'パリパリねこ', short:'パリねこ', label:'パリパリ', color:'#efe1ce', light:'#fffaf2', accent:'#ad8b62', soft:1.0, creepTime:1.55, spring:64, damp:11, radius:.49, press:.17, stretch:.70, limit:.44, tone:205},
  {id:'wax-bird', kind:'wax', name:'パリパリことり', short:'パリことり', label:'パリパリ', color:'#f3ddc9', light:'#fff7ed', accent:'#c28f66', soft:1.13, creepTime:1.40, spring:49, damp:12, radius:.50, press:.20, stretch:.60, limit:.44, tone:258}
];
const ICONS = {
  sound:'<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="M16 9c2 2 2 4 0 6m3-9c4 3 4 9 0 12"/>',
  mute:'<path d="M4 9v6h4l5 4V5L8 9H4z"/><path d="m16 9 5 6m0-6-5 6"/>',
  vibration:'<rect x="7" y="5" width="10" height="14" rx="2"/><path d="M4 8v8m16-8v8M2 10v4m20-4v4"/>',
  noVibration:'<rect x="7" y="5" width="10" height="14" rx="2"/><path d="M3 3l18 18"/>',
  tilt:'<rect x="7" y="3" width="10" height="18" rx="2" transform="rotate(22 12 12)"/><path d="M4 8a9 9 0 0 1 3-4m13 11a9 9 0 0 1-3 4"/>',
  reset:'<path d="M4 11a8 8 0 1 1 2.2 6M4 11V5m0 6h6"/>',
  random:'<path d="M3 6h3c5 0 6 12 11 12h4m-4-4 4 4-4 4M3 18h3c1.8 0 3.2-1.8 4.3-4.2m3.4-4C15 7 16 6 18 6h3m-4-4 4 4-4 4"/>'
};
const svg = name => '<svg aria-hidden="true" viewBox="0 0 24 24">'+ICONS[name]+'</svg>';
const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const rand=()=>Math.random()*2-1;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');
const markup = () => `
<div class="sq-shell">
  <header class="sq-header">
    <div class="sq-brand"><span class="sq-wordmark">momi<span class="sq-dot">.</span></span><span class="sq-tag">DIGITAL SQUISHY</span></div>
    <div class="sq-controls">
      <button class="sq-iconbtn sq-sound" type="button" aria-pressed="true" aria-label="効果音をオフにする" title="効果音">${svg('sound')}</button>
      <button class="sq-iconbtn sq-vibrate" type="button" aria-pressed="true" aria-label="振動をオフにする" title="振動">${svg('vibration')}</button>
    </div>
  </header>
  <div class="sq-playfield">
    <div class="sq-oval"></div>
    <canvas class="sq-canvas" role="img" aria-label="スクイーズを指で押したり引っぱったりできます" tabindex="0"></canvas>
    <canvas class="sq-particles" aria-hidden="true"></canvas>
    <div class="sq-start" role="status">読み込み中…</div>
    <div class="sq-copy">触って、押して、引っぱって。</div>
  </div>
  <div class="sq-detail">
    <div class="sq-detail-text"><h2 class="sq-title"></h2><div class="sq-material"></div></div>
    <button class="sq-random" type="button">${svg('random')}<span>ランダム</span></button>
  </div>
  <div class="sq-extra sq-tilt-panel" hidden>
    <div class="sq-extra-line"><button class="sq-action sq-tilt" type="button" aria-pressed="false">${svg('tilt')}<span>傾き操作を有効にする</span></button>
      <button class="sq-action sq-recenter" type="button" hidden aria-label="傾きをリセット">${svg('reset')}<span>基準をリセット</span></button></div>
    <div class="sq-tilt-status" aria-live="polite">スマホを傾けると、ゼリーがぷるぷる動きます。</div>
  </div>
  <div class="sq-extra sq-wax-panel" hidden>
    <div class="sq-extra-line"><div class="sq-wax-info"><span class="sq-wax-text">表面のワックス</span><span class="sq-wax-percent">100%</span></div>
      <button class="sq-action sq-wax-reset" type="button">${svg('reset')}<span>新しい表面</span></button></div>
    <div class="sq-meter" role="progressbar" aria-label="残っているワックス" aria-valuemin="0" aria-valuemax="100" aria-valuenow="100"><div class="sq-meter-fill"></div></div>
  </div>
  <div class="sq-picks" role="group" aria-label="スクイーズを選ぶ">
    ${PRESETS.map(p=>`<button class="sq-pick" data-id="${p.id}" type="button" aria-label="${p.name}を選ぶ" aria-pressed="false"><span style="--thumb:${p.color}" class="sq-pick-img"><img alt="" src="${ASSET(p.id)}" draggable="false"></span><span>${p.short}</span></button>`).join('')}
  </div>
  <div class="sq-foot"><span>タップ</span><span>長押し</span><span>ドラッグ</span><span>複数の指</span></div>
  <div class="sq-sr sq-status" aria-live="polite"></div>
</div>`;

// All sound is synthesized at runtime, avoiding external requests and audio assets.
class SquishyAudio {
  constructor(){this.context=null;this.noise=null;this.crackNoise=null;this.last=-10;this.lastCrackle=-10;this.enabled=true;}
  unlock(){
    if(!this.enabled)return;
    try{
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!AC)return;
      if(!this.context){
        const c=this.context=new AC();
        this.noise=c.createBuffer(1,Math.floor(c.sampleRate*.22),c.sampleRate);
        const d=this.noise.getChannelData(0);
        let smooth=0;
        for(let i=0;i<d.length;i++){smooth=.72*smooth+.28*rand();d[i]=smooth;}
        this.crackNoise=c.createBuffer(1,Math.floor(c.sampleRate*.16),c.sampleRate);
        const raw=this.crackNoise.getChannelData(0);for(let i=0;i<raw.length;i++)raw[i]=rand();
      }
      if(this.context.state==='suspended')this.context.resume().catch(()=>{});
    }catch{}
  }
  play(kind,p,energy=1){
    const c=this.context;
    if(!this.enabled||!c)return;
    if(c.state!=='running'){
      // The first user gesture may unlock the audio context asynchronously.
      if(c.state==='suspended'&&kind==='tap')c.resume().then(()=>{if(c===this.context&&c.state==='running')this.play(kind,p,energy);}).catch(()=>{});
      return;
    }
    const t=c.currentTime;
    if(t-this.last<.045)return;
    this.last=t;
    const release=kind==='release',drag=kind==='drag',jelly=p.kind==='jelly';
    const duration=jelly?(drag?.15:release?.27:.19):(drag?.11:release?.20:.14);
    const v=(drag?.045:release?.075:.13)*clamp(energy,.22,1);
    const osc=c.createOscillator(),gain=c.createGain(),filter=c.createBiquadFilter();
    osc.type='sine';filter.type='lowpass';filter.frequency.value=jelly?1750:1200;
    const from=p.tone*(.88+Math.random()*.20)*(release?.76:1.1);
    osc.frequency.setValueAtTime(from,t);
    osc.frequency.exponentialRampToValueAtTime(from*(jelly?(release?1.9:.53):(release?1.65:.7)),t+duration*.62);
    gain.gain.setValueAtTime(.001,t);
    gain.gain.exponentialRampToValueAtTime(v,t+.014);
    gain.gain.exponentialRampToValueAtTime(.001,t+duration);
    osc.connect(filter).connect(gain).connect(c.destination);osc.start(t);osc.stop(t+duration+.01);
    const noise=c.createBufferSource(),ng=c.createGain(),nf=c.createBiquadFilter();
    noise.buffer=this.noise;nf.type='bandpass';nf.frequency.value=jelly?(drag?850:1150):(drag?600:900);nf.Q.value=.75;
    ng.gain.setValueAtTime(.001,t);ng.gain.exponentialRampToValueAtTime(v*.55,t+.012);ng.gain.exponentialRampToValueAtTime(.001,t+duration*.8);
    noise.connect(nf).connect(ng).connect(c.destination);noise.start(t);noise.stop(t+duration);
  }
  crackle(cracks,peels){
    if(!this.enabled||!this.context||(!cracks&&!peels))return;
    const c=this.context;
    if(c.state!=='running'){
      if(c.state==='suspended')c.resume().then(()=>{if(c===this.context&&c.state==='running')this.crackle(cracks,peels);}).catch(()=>{});
      return;
    }
    const now=c.currentTime;
    if(now-this.lastCrackle<.045)return;
    this.lastCrackle=now;
    const count=clamp(cracks+peels*2,1,6);
    for(let i=0;i<count;i++){
      const t=now+i*.011+Math.random()*.012;
      const duration=.026+Math.random()*.041;
      const src=c.createBufferSource(),filter=c.createBiquadFilter(),hp=c.createBiquadFilter(),gain=c.createGain();
      src.buffer=this.crackNoise;src.playbackRate.value=.83+Math.random()*.64;
      hp.type='highpass';hp.frequency.value=720+Math.random()*500;
      filter.type='bandpass';filter.frequency.value=(peels?1650:2600)+Math.random()*1250;filter.Q.value=.7;
      gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime((peels?.13:.11)/Math.sqrt(count),t+.002);
      gain.gain.exponentialRampToValueAtTime(.001,t+duration);
      src.connect(hp).connect(filter).connect(gain).connect(c.destination);
      src.start(t,Math.random()*.035,duration+.005);src.stop(t+duration+.012);
    }
  }
  destroy(){this.context?.close().catch(()=>{});this.context=null;}
}

const N=32, SIDE=N+1, COUNT=SIDE*SIDE;
const rest=new Float32Array(COUNT*2), uv=new Float32Array(COUNT*2), indices=new Uint16Array(N*N*6);
for(let y=0;y<=N;y++)for(let x=0;x<=N;x++){
  const i=(y*SIDE+x)*2;
  rest[i]=x/N*2-1;rest[i+1]=y/N*2-1;uv[i]=x/N;uv[i+1]=y/N;
}
for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++){
  const a=y*SIDE+x,b=a+1,c=a+SIDE,d=c+1;
  indices.set([a,b,c,b,d,c],k);k+=6;
}

function shader(gl,type,src){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const m=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(m);}
  return s;
}
class GLRenderer {
  constructor(canvas){
    const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true,depth:false,preserveDrawingBuffer:false});
    if(!gl)throw Error('WebGL unavailable');
    this.gl=gl;
    const vs=shader(gl,gl.VERTEX_SHADER,`
      attribute vec2 a_position;attribute vec2 a_uv;attribute float a_shade;
      uniform vec2 u_scale;varying vec2 v_uv;varying float v_shade;
      void main(){v_uv=a_uv;v_shade=a_shade;gl_Position=vec4(a_position.x*u_scale.x,-a_position.y*u_scale.y,0.0,1.0);}
    `);
    const fs=shader(gl,gl.FRAGMENT_SHADER,`
      precision mediump float;uniform sampler2D u_tex;varying vec2 v_uv;varying float v_shade;
      void main(){
        vec4 tex=texture2D(u_tex,v_uv);
        vec3 rgb=tex.rgb*(1.0+min(v_shade,0.0));
        rgb=mix(rgb,vec3(tex.a),max(v_shade,0.0));
        gl_FragColor=vec4(rgb,tex.a);
      }
    `);
    const program=this.program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    this.pos=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.pos);gl.bufferData(gl.ARRAY_BUFFER,rest.byteLength,gl.DYNAMIC_DRAW);
    const loc=gl.getAttribLocation(program,'a_position');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    this.uv=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.uv);gl.bufferData(gl.ARRAY_BUFFER,uv,gl.STATIC_DRAW);
    const uvloc=gl.getAttribLocation(program,'a_uv');gl.enableVertexAttribArray(uvloc);gl.vertexAttribPointer(uvloc,2,gl.FLOAT,false,0,0);
    this.shade=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.shade);gl.bufferData(gl.ARRAY_BUFFER,COUNT*4,gl.DYNAMIC_DRAW);
    const shadeLoc=gl.getAttribLocation(program,'a_shade');gl.enableVertexAttribArray(shadeLoc);gl.vertexAttribPointer(shadeLoc,1,gl.FLOAT,false,0,0);
    this.index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    this.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    this.scale=gl.getUniformLocation(program,'u_scale');
  }
  setImage(img){const g=this.gl;g.bindTexture(g.TEXTURE_2D,this.texture);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img);}
  resize(w,h,s){const g=this.gl;g.viewport(0,0,w,h);g.uniform2f(this.scale,s/w,s/h);}
  draw(pos,shade){
    const g=this.gl;g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);
    g.bindBuffer(g.ARRAY_BUFFER,this.pos);g.bufferSubData(g.ARRAY_BUFFER,0,pos);
    g.bindBuffer(g.ARRAY_BUFFER,this.shade);g.bufferSubData(g.ARRAY_BUFFER,0,shade);
    g.drawElements(g.TRIANGLES,indices.length,g.UNSIGNED_SHORT,0);
  }
  destroy(){const g=this.gl;g.deleteTexture(this.texture);g.deleteBuffer(this.pos);g.deleteBuffer(this.uv);g.deleteBuffer(this.shade);g.deleteBuffer(this.index);g.deleteProgram(this.program);}
}

// Canvas fallback preserves mesh deformation, using a coarser mesh on low-end devices.
class CanvasRenderer {
  constructor(canvas){this.ctx=canvas.getContext('2d');if(!this.ctx)throw Error('Canvas unavailable');}
  setImage(img){this.img=img;}
  resize(w,h,s){this.w=w;this.h=h;this.s=s;}
  draw(pos,shade){
    const ctx=this.ctx,img=this.img;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,this.w,this.h);
    if(!img)return;
    const n=8,step=N/n,sw=img.width,sh=img.height,half=this.s/2;
    const pt=(x,y)=>{const i=(y*SIDE+x)*2;return [this.w/2+pos[i]*half,this.h/2+pos[i+1]*half];};
    function tri(c,s,t,lighting){
      const [u0,v0]=s[0],[u1,v1]=s[1],[u2,v2]=s[2], [x0,y0]=t[0],[x1,y1]=t[1],[x2,y2]=t[2];
      const den=(u1-u0)*(v2-v0)-(u2-u0)*(v1-v0);
      const a=((x1-x0)*(v2-v0)-(x2-x0)*(v1-v0))/den;
      const b=((y1-y0)*(v2-v0)-(y2-y0)*(v1-v0))/den;
      const c1=((x2-x0)*(u1-u0)-(x1-x0)*(u2-u0))/den;
      const d=((y2-y0)*(u1-u0)-(y1-y0)*(u2-u0))/den;
      c.save();c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.lineTo(x2,y2);c.closePath();c.clip();
      c.setTransform(a,b,c1,d,x0-a*u0-c1*v0,y0-b*u0-d*v0);c.drawImage(img,0,0);
      if(Math.abs(lighting)>.003){
        c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-atop';
        c.fillStyle=lighting<0?'rgba(0,0,0,'+(-lighting)+')':'rgba(255,255,255,'+lighting+')';
        c.fillRect(Math.min(x0,x1,x2)-1,Math.min(y0,y1,y2)-1,Math.max(x0,x1,x2)-Math.min(x0,x1,x2)+2,Math.max(y0,y1,y2)-Math.min(y0,y1,y2)+2);
      }
      c.restore();
    }
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const a=pt(x*step,y*step),b=pt((x+1)*step,y*step),c=pt(x*step,(y+1)*step),d=pt((x+1)*step,(y+1)*step);
      const s0=[x/n*sw,y/n*sh],s1=[(x+1)/n*sw,y/n*sh],s2=[x/n*sw,(y+1)/n*sh],s3=[(x+1)/n*sw,(y+1)/n*sh];
      const i=(y*step)*SIDE+x*step, j=i+step,k=i+step*SIDE,l=k+step;
      tri(ctx,[s0,s1,s2],[a,b,c],(shade[i]+shade[j]+shade[k])/3);
      tri(ctx,[s1,s3,s2],[b,d,c],(shade[j]+shade[l]+shade[k])/3);
    }
  }
  destroy(){}
}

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

// Convex Voronoi patches form a procedural brittle shell in texture coordinates.
// Patches persist as intact -> cracked -> peeled; no removed patch can crack again.
function seededRandom(seed){
  let state=seed>>>0;
  return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
}
function clipHalfPlane(poly,nx,ny,c){
  const out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],da=nx*a.x+ny*a.y-c,db=nx*b.x+ny*b.y-c;
    const ai=da<=1e-8,bi=db<=1e-8;
    if(ai)out.push(a);
    if(ai!==bi){const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});}
  }
  return out;
}
class WaxModel {
  constructor(alpha,seed=(Math.random()*0xffffffff)>>>0,count=55){
    this.seed=seed;this.alpha=alpha;this.rng=seededRandom(seed);this.cells=[];this.dirty=true;
    const sites=[];
    const inBody=(x,y)=>{
      if(!alpha)return x*x+y*y<.67;
      const u=clamp(Math.round((x+1)*31.5),0,63),v=clamp(Math.round((y+1)*31.5),0,63);
      return alpha[(v*64+u)*4+3]>110;
    };
    // Stratified sites avoid giant cells and give irregular but even fragments.
    const n=10,candidates=[];
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const px=-.92+(x+.18+this.rng()*.64)*1.84/n,py=-.92+(y+.18+this.rng()*.64)*1.84/n;
      if(inBody(px,py))candidates.push({x:px,y:py});
    }
    // Preserve deterministic coverage while respecting the silhouette.
    for(const pt of candidates)sites.push(pt);
    for(let attempts=0;sites.length<count&&attempts<1600;attempts++){
      const x=this.rng()*1.84-.92,y=this.rng()*1.84-.92;
      if(inBody(x,y)&&sites.every(s=>(s.x-x)**2+(s.y-y)**2>.016))sites.push({x,y});
    }
    if(!sites.length)sites.push({x:0,y:0});
    // Limit the count only if necessary; normal assets produce ~55–65 tiles.
    for(let i=0;i<sites.length;i++){
      const p=sites[i];let poly=[{x:-1,y:-1},{x:1,y:-1},{x:1,y:1},{x:-1,y:1}];
      for(let j=0;j<sites.length&&poly.length;j++)if(i!==j){
        const q=sites[j];poly=clipHalfPlane(poly,q.x-p.x,q.y-p.y,(q.x*q.x+q.y*q.y-p.x*p.x-p.y*p.y)/2);
      }
      if(poly.length>=3)this.cells.push({x:p.x,y:p.y,poly,state:0,stress:0,threshold:.65+this.rng()*.34,tint:this.rng(),neighbors:[]});
    }
    // Adjacent cells share an edge; their borders can be drawn when either breaks.
    for(let i=0;i<this.cells.length;i++){
      const c=this.cells[i];
      c.neighbors=c.poly.map((a,k)=>{
        const b=c.poly[(k+1)%c.poly.length],mx=(a.x+b.x)/2,my=(a.y+b.y)/2,r=(mx-c.x)**2+(my-c.y)**2;
        let best=-1,err=.00004;
        for(let j=0;j<this.cells.length;j++)if(j!==i){
          const q=this.cells[j],d=Math.abs((mx-q.x)**2+(my-q.y)**2-r);
          if(d<err){err=d;best=j;}
        }
        return best;
      });
    }
    this.peeled=0;
  }
  get progress(){return this.peeled/this.cells.length;}
  get complete(){return this.peeled===this.cells.length;}
  damage(x,y,amount=1,range=.27){
    if(this.complete||amount<=0)return {cracks:0,peeled:[],changed:false};
    let cracks=0;const peeled=[];
    for(const c of this.cells){
      if(c.state===2)continue;
      const d=Math.hypot(c.x-x,c.y-y);
      if(d>range*1.35)continue;
      const weight=Math.exp(-d*d/(2*(range*.59)**2));
      c.stress+=amount*weight;
      if(c.state===0&&c.stress>=c.threshold){c.state=1;cracks++;}
      if(c.state===1&&c.stress>=c.threshold*2.05){
        c.state=2;this.peeled++;peeled.push(c);
      }
    }
    const changed=cracks>0||peeled.length>0;
    if(changed)this.dirty=true;
    return {cracks,peeled,changed};
  }
}
// Render the coating onto the original texture, not onto screen coordinates.
// Every fracture therefore follows the same deforming mesh as the toy.
class WaxPainter {
  constructor(image,model){
    this.image=image;this.model=model;this.size=512;
    this.canvas=document.createElement('canvas');this.canvas.width=this.canvas.height=this.size;
    this.overlay=document.createElement('canvas');this.overlay.width=this.overlay.height=this.size;
    this.render();
  }
  path(ctx,c){
    const s=this.size*.5;
    ctx.beginPath();for(let i=0;i<c.poly.length;i++){const v=c.poly[i],x=(v.x+1)*s,y=(v.y+1)*s;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}ctx.closePath();
  }
  render(){
    const out=this.canvas.getContext('2d'),o=this.overlay.getContext('2d'),s=this.size;
    out.clearRect(0,0,s,s);out.drawImage(this.image,0,0,s,s);
    o.clearRect(0,0,s,s);
    if(!this.model.complete){
      // Thin warm, matte coating; the base features remain visible underneath.
      for(const c of this.model.cells){
        if(c.state===2)continue;
        this.path(o,c);
        const v=Math.round(229+c.tint*20);
        o.fillStyle='rgba('+v+','+(v-5)+','+(v-13)+','+(c.state===0?.35:.46)+')';
        o.fill();
      }
      const h=s*.5;
      o.lineJoin='round';o.lineCap='round';
      for(let i=0;i<this.model.cells.length;i++){
        const c=this.model.cells[i];if(c.state===2)continue;
        for(let k=0;k<c.poly.length;k++){
          const j=c.neighbors[k],other=j>=0?this.model.cells[j]:null;
          if(!other||(c.state===0&&other.state!==2))continue;
          if(other.state===1&&i>j)continue;
          const a=c.poly[k],b=c.poly[(k+1)%c.poly.length];
          o.beginPath();o.moveTo((a.x+1)*h,(a.y+1)*h);o.lineTo((b.x+1)*h,(b.y+1)*h);
          o.strokeStyle='rgba(255,250,233,.80)';o.lineWidth=3.4;o.stroke();
          o.strokeStyle='rgba(91,70,50,.72)';o.lineWidth=1.25;o.stroke();
        }
      }
      o.globalCompositeOperation='destination-in';o.drawImage(this.image,0,0,s,s);o.globalCompositeOperation='source-over';
      out.drawImage(this.overlay,0,0);
    }
    this.model.dirty=false;return this.canvas;
  }
}
class WaxParticles {
  constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.items=[];this.scale=1;}
  resize(w,h,scale){this.canvas.width=w;this.canvas.height=h;this.scale=scale;this.draw();}
  clear(){this.items.length=0;this.draw();}
  emit(x,y,tint){
    const reduced=reducedMotion.matches;if(reduced)return;
    for(let n=0;n<3;n++){
      if(this.items.length>=65)this.items.shift();
      this.items.push({x,y,vx:rand()*.50,vy:-.22-Math.random()*.37,age:0,life:.55+Math.random()*.48,
        size:.024+Math.random()*.026,angle:Math.random()*6.28,spin:rand()*7,tint});
    }
  }
  step(dt){
    for(const p of this.items){p.age+=dt;p.vy+=2.1*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.angle+=p.spin*dt;}
    this.items=this.items.filter(p=>p.age<p.life);
    return this.items.length>0;
  }
  draw(){
    const c=this.ctx;if(!c)return;const w=this.canvas.width,h=this.canvas.height,s=this.scale/2;
    c.clearRect(0,0,w,h);
    for(const p of this.items){
      c.save();c.translate(w/2+p.x*s,h/2+p.y*s);c.rotate(p.angle);c.globalAlpha=Math.min(1,(p.life-p.age)/.22);
      const k=p.size*s;
      c.fillStyle=p.tint>.5?'#e9d6b8':'#fff3d9';c.strokeStyle='#bba386';c.lineWidth=Math.max(.7,s*.004);
      c.beginPath();c.moveTo(-k*.84,-k*.45);c.lineTo(k*.8,-k*.78);c.lineTo(k*.50,k*.65);c.lineTo(-k*.35,k*.81);c.closePath();c.fill();c.stroke();c.restore();
    }
  }
}

// A press is a local dimple, NOT a kick to the whole sprite.
// Every active finger creates an independent, radially convergent displacement
// field; released fingers decay smoothly without spring overshoot.
class Mesh {
  constructor(){
    this.pos=new Float32Array(rest);this.shade=new Float32Array(COUNT);
    this.contacts=new Map();this.releases=[];this.energy=0;this.p=PRESETS[0];this.jelly=new JellyDynamics();
  }
  reset(p){this.p=p;this.pos.set(rest);this.shade.fill(0);this.contacts.clear();this.releases.length=0;this.energy=0;this.jelly.reset();}
  press(id,x,y,pressure=.5,ax=x,ay=y){
    // Re-pressing the same area continues the dent rather than stacking pulses.
    let level=.62,creep=0;
    this.releases=this.releases.filter(c=>{
      if(Math.hypot(c.ax-ax,c.ay-ay)<.18){level=Math.max(level,c.level);creep=Math.max(creep,c.creep*c.level);return false;}
      return true;
    });
    const c={ax,ay,startX:x,startY:y,x,y,pressure:clamp(pressure,.05,1),age:0,level,creep,dragX:0,dragY:0};
    this.contacts.set(id,c);
    if(this.p.kind==='jelly')this.jelly.impulse(-ax,-ay,.48);
    return c;
  }
  release(id,cancel=false){
    const c=this.contacts.get(id);if(!c)return;
    this.contacts.delete(id);
    if(cancel)return;
    this.releases.push(c);
    if(this.p.kind==='jelly')this.jelly.impulse(c.ax+c.dragX,c.ay+c.dragY,.35+c.creep*.50);
    if(this.releases.length>5)this.releases.shift();
  }
  clearContacts(){this.contacts.clear();this.releases.length=0;}
  tap(x,y){
    const id=Symbol('tap');
    this.press(id,x,y);
    this.release(id);
  }
  step(dt){
    const p=this.p, a=this.pos, shade=this.shade;
    const reduce=reducedMotion.matches;
    const scale=reduce?.65:1;
    const pressEase=1-Math.exp(-dt*24);
    // spring/damp retain each material's character; positive decay never overshoots.
    const recovery=clamp(p.spring/p.damp*1.22,1.6,18)*(reduce?1.35:1);
    const dragEase=1-Math.exp(-dt*24);
    for(const c of this.contacts.values()){
      c.age+=dt;c.level+=(1-c.level)*pressEase;
      // Viscoelastic creep: held material gradually yields, long after the initial tap.
      // The force/area increase follows time and does not depend on frame rate.
      // A short tap (< 120 ms) keeps the original shallow, narrow deformation.
      if(c.age>.12){
        const activeDt=Math.min(dt,c.age-.12);
        const holdRate=(.80+.40*c.pressure)/p.creepTime;
        c.creep+=(1-c.creep)*(1-Math.exp(-activeDt*holdRate));
      }
      c.dragX+=(clamp(c.x-c.startX,-.82,.82)-c.dragX)*dragEase;
      c.dragY+=(clamp(c.y-c.startY,-.82,.82)-c.dragY)*dragEase;
    }
    for(const c of this.releases){
      // A very quick tap still has a visible indentation, even between frames.
      c.age+=dt;
      if(c.age<.105)c.level+=(1-c.level)*pressEase;
      else {
        // Deeply compressed material is slower to recover; both depth and width
        // return continuously without a velocity impulse or rebound.
        c.level*=Math.exp(-dt*recovery/(1+.75*c.creep));
        c.creep*=Math.exp(-dt*recovery*.48);
      }
    }
    this.releases=this.releases.filter(c=>c.level>.007);
    const touches=[...this.contacts.values(),...this.releases];
    const baseContraction=clamp(.70*p.press/.17*p.soft,.48,.84);
    const fields=touches.map(c=>{
      const mag=Math.hypot(c.ax,c.ay);
      const t=clamp((mag-.30)/.53,0,1);
      const creep=clamp(c.creep,0,1)*scale;
      // A broadening Gaussian gathers a larger area around the contact.
      // Long holds increase the area up to ~3.8x (radius ~1.95x) and deepen it.
      const sigma=p.radius*.60*(1+.95*creep);
      const coreSigma=sigma*(.59+.08*creep);
      const dragSigma=p.radius*(1+.27*creep);
      return {c,creep,sigma,
        localInv:1/(2*sigma*sigma),coreInv:1/(2*coreSigma*coreSigma),
        dragInv:1/(2*dragSigma*dragSigma),
        contraction:baseContraction+(1-baseContraction)*.47*creep,
        force:(.72+.28*c.pressure)*c.level*scale,
        nx:mag>.01?c.ax/mag:0,ny:mag>.01?c.ay/mag:0,
        edge:t*t*(3-2*t)};
    });
    const jelly=p.kind==='jelly',jellyMoving=jelly&&this.jelly.step(dt,p,reduce);
    let energy=0;
    for(let i=0,j=0;i<a.length;i+=2,j++){
      const x=rest[i],y=rest[i+1];let tx=0,ty=0,light=0,coverage=0;
      for(const {c,creep,sigma,localInv,coreInv,dragInv,contraction,force,nx,ny,edge} of fields){
        const dx=x-c.ax,dy=y-c.ay,r2=dx*dx+dy*dy;
        const local=Math.exp(-r2*localInv);
        const core=Math.exp(-r2*coreInv);
        const reach=Math.exp(-r2*dragInv);
        // Material on ALL sides moves toward the pressed point.
        const squeeze=contraction*local*force;
        tx-=dx*squeeze;ty-=dy*squeeze;
        // A press near the edge also dents the silhouette toward the interior.
        // Central presses do not translate the whole toy.
        const indent=p.press*.88*(1+.95*creep)*edge*core*force;
        tx-=nx*indent;ty-=ny*indent;
        // Preserve the separate pull/drag interaction with the wider elastic field.
        tx+=c.dragX*reach*p.stretch*force;
        ty+=c.dragY*reach*p.stretch*force;
        coverage+=reach*force;
        // Soft concavity lighting: center shadow and subtle, directional rim light.
        // This disambiguates a surface dimple from mere planar scaling.
        const rim=Math.max(0,local-core);
        const direction=clamp((dx+dy)/(sigma*1.6),-1,1);
        light+=(-.29*(1+.52*creep)*core + rim*(.055+.055*direction)*(1+.23*creep))*force;
      }
      // Overlapping fingers must not multiply compression indefinitely.
      const normalization=1+Math.max(0,coverage-.95)*1.35;
      tx/=normalization;ty/=normalization;
      const length=Math.hypot(tx,ty),limit=p.limit*scale;
      if(length>limit){tx*=limit/length;ty*=limit/length;}
      if(jelly){
        const d=this.jelly.displace(x,y);
        // Local pressure remains legible while the gelatin modes move around it.
        const pin=1-Math.min(.46,coverage*.28);
        tx+=d.x*pin;ty+=d.y*pin;light+=d.light;
        const total=Math.hypot(tx,ty);
        if(total>p.limit+.10){tx*=(p.limit+.10)/total;ty*=(p.limit+.10)/total;}
      }
      a[i]=x+tx;a[i+1]=y+ty;
      shade[j]=clamp(light/normalization,-.48,.13);
      energy=Math.max(energy,Math.abs(tx),Math.abs(ty),Math.abs(shade[j]));
    }
    this.energy=energy;
    return touches.length>0||jellyMoving;
  }
}

function meshPoint(pos,x,y){
  const ux=clamp((x+1)*N*.5,0,N),uy=clamp((y+1)*N*.5,0,N);
  const ix=Math.min(N-1,Math.floor(ux)),iy=Math.min(N-1,Math.floor(uy)),fx=ux-ix,fy=uy-iy;
  const a=(iy*SIDE+ix)*2,b=a+2,c=a+SIDE*2,d=c+2;
  const mix=(i,j,t)=>i+(j-i)*t;
  return {x:mix(mix(pos[a],pos[b],fx),mix(pos[c],pos[d],fx),fy),y:mix(mix(pos[a+1],pos[b+1],fx),mix(pos[c+1],pos[d+1],fx),fy)};
}

class Squishy {
  constructor(host){
    this.host=host;this.dead=false;this.mesh=new Mesh();this.audio=new SquishyAudio();
    this.abort=new AbortController();this.images=new Map();this.waxStates=new Map();this.waxModel=null;this.waxPainter=null;this.waxClock=0;this.visible=true;this.raf=0;this.lastTime=0;this.token=0;
    this.vibration=typeof navigator.vibrate==='function';this.vibrateEnabled=this.vibration;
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
    this.sensor=new TiltInput((type,x,y)=>{
      if(this.p?.kind!=='jelly'||!this.ready)return;
      if(type==='tilt')this.mesh.jelly.setTilt(x,y);else this.mesh.jelly.setAcceleration(x,y);
      if(type==='tilt'||Math.abs(x)+Math.abs(y)>.08)this.wake();
    },message=>{this.tiltText.textContent=message;});
    this.bind();
    if(!this.vibration){
      this.vibrateBtn.disabled=true;this.vibrateBtn.setAttribute('aria-pressed','false');this.vibrateBtn.setAttribute('aria-label','この端末は振動に対応していません');
      this.vibrateBtn.title='この端末は振動に対応していません';this.vibrateBtn.innerHTML=svg('noVibration');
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
      else{this.sensor.suspend();this.cancelContacts();this.pause();}
    });this.intersection.observe(this.host);
    this.on(document,'visibilitychange',()=>{
      if(document.hidden){this.sensor.suspend();this.cancelContacts();this.pause();}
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
    this.on(this.waxReset,'click',()=>this.resetWax());
    this.on(this.root.querySelector('.sq-random'),'click',()=>{
      this.audio.unlock();const others=PRESETS.filter(p=>p!==this.p);this.select(others[Math.floor(Math.random()*others.length)]);
    });
    for(const button of this.root.querySelectorAll('.sq-pick'))this.on(button,'click',()=>{
      this.audio.unlock();this.select(PRESETS.find(p=>p.id===button.dataset.id));
    });
    this.on(this.soundBtn,'click',()=>{
      this.audio.enabled=!this.audio.enabled;this.soundBtn.setAttribute('aria-pressed',String(this.audio.enabled));
      this.soundBtn.setAttribute('aria-label',this.audio.enabled?'効果音をオフにする':'効果音をオンにする');
      this.soundBtn.innerHTML=svg(this.audio.enabled?'sound':'mute');
      if(this.audio.enabled)this.audio.unlock();
    });
    this.on(this.vibrateBtn,'click',()=>{
      this.vibrateEnabled=!this.vibrateEnabled;this.vibrateBtn.setAttribute('aria-pressed',String(this.vibrateEnabled));
      this.vibrateBtn.setAttribute('aria-label',this.vibrateEnabled?'振動をオフにする':'振動をオンにする');
      this.vibrateBtn.innerHTML=svg(this.vibrateEnabled?'vibration':'noVibration');
      if(this.vibrateEnabled)this.haptic(18);
    });
  }
  bindCanvas(){
    this.on(this.canvas,'pointerdown',e=>this.down(e));
    this.on(this.canvas,'pointermove',e=>this.move(e));
    this.on(this.canvas,'pointerup',e=>this.up(e));
    this.on(this.canvas,'pointercancel',e=>this.up(e,true));
    this.on(this.canvas,'lostpointercapture',e=>this.up(e,true));
    this.on(this.canvas,'contextmenu',e=>e.preventDefault());
    this.on(this.canvas,'keydown',e=>{
      if((e.key===' '||e.key==='Enter')&&this.ready&&!e.repeat){e.preventDefault();this.audio.unlock();this.mesh.tap(0,-.1);if(!this.applyWax(0,-.1,1.35,.27))this.audio.play('tap',this.p);this.haptic(12);this.wake();}
    });
    this.on(this.canvas,'webglcontextlost',e=>{e.preventDefault();this.sensor.suspend();this.cancelContacts();this.pause();this.start.hidden=false;this.start.textContent='描画を再開しています…';});
    this.on(this.canvas,'webglcontextrestored',()=>{
      try{this.renderer=new GLRenderer(this.canvas);this.renderer.setImage(this.waxPainter?.canvas||this.currentImage);this.resize();this.start.hidden=true;this.syncMotion();this.wake();}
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
    if(this.ready){this.updateShadow();this.renderer.draw(this.mesh.pos,this.mesh.shade);}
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
        resolve({image,alpha});
      };image.onerror=()=>reject(Error('画像が読み込めませんでした'));image.src=ASSET(p.id);
    });
    this.images.set(p.id,promise);promise.catch(()=>this.images.delete(p.id));return promise;
  }
  async select(p){
    if(!p||!this.renderer||(this.p===p&&this.ready))return;
    const token=++this.token;this.ready=false;this.sensor.suspend();this.cancelContacts();this.pause();this.p=p;
    this.waxModel=null;this.waxPainter=null;this.particles.clear();this.waxClock=0;
    this.tiltPanel.hidden=p.kind!=='jelly';this.waxPanel.hidden=p.kind!=='wax';this.updateTiltButton();
    this.root.querySelector('.sq-copy').textContent=p.kind==='jelly'?'押して、揺らして、ぷるぷる。':p.kind==='wax'?'押して、割って、むにむに。':'触って、押して、引っぱって。';
    const s=this.shell.style;s.setProperty('--sq-stage',p.color);s.setProperty('--sq-stage-light',p.light);s.setProperty('--sq-accent',p.accent);
    this.root.querySelector('.sq-title').textContent=p.name;this.root.querySelector('.sq-material').textContent=p.label+'タイプ';
    for(const b of this.root.querySelectorAll('.sq-pick'))b.setAttribute('aria-pressed',String(b.dataset.id===p.id));
    this.start.hidden=false;this.start.textContent='読み込み中…';
    try{
      const {image,alpha}=await this.imageFor(p);
      if(this.dead||this.token!==token)return;
      this.currentImage=image;this.alpha=alpha;this.mesh.reset(p);
      if(p.kind==='wax'){
        this.waxModel=this.waxStates.get(p.id)||new WaxModel(alpha);
        this.waxStates.set(p.id,this.waxModel);this.waxPainter=new WaxPainter(image,this.waxModel);
        this.renderer.setImage(this.waxPainter.canvas);this.updateWaxPanel();
      }else this.renderer.setImage(image);
      this.ready=true;this.start.hidden=true;this.resize();this.syncMotion();this.wake();
      this.root.querySelector('.sq-status').textContent=p.name+'、'+p.label+'タイプを選びました。';
    }catch{
      if(this.token!==token||this.dead)return;
      this.start.textContent='画像を読み込めませんでした。別のスクイーズを選んでください。';
    }
  }
  point(e){
    const rect=this.canvas.getBoundingClientRect(),s=this.cssSize||1;
    return {x:(e.clientX-rect.left-rect.width/2)*2/s,y:(e.clientY-rect.top-rect.height/2)*2/s};
  }
  hit(x,y){
    // Find the closest deformed mesh node; alpha test its rest-space neighborhood.
    if(!this.alpha)return Math.hypot(x,y)<.95?{ax:x,ay:y}:null;
    let best=Infinity,j=0;
    for(let i=0;i<this.mesh.pos.length;i+=2){const dx=x-this.mesh.pos[i],dy=y-this.mesh.pos[i+1],d=dx*dx+dy*dy;if(d<best){best=d;j=i;}}
    if(best>.035)return null;
    const u=Math.round((rest[j]+1)*31.5),v=Math.round((rest[j+1]+1)*31.5);
    for(let yy=-2;yy<=2;yy++)for(let xx=-2;xx<=2;xx++){
      const px=clamp(u+xx,0,63),py=clamp(v+yy,0,63);
      if(this.alpha[(py*64+px)*4+3]>50)return {ax:rest[j],ay:rest[j+1]};
    }return null;
  }
  down(e){
    if(!this.ready||this.mesh.contacts.size>=5||e.button!==0)return;
    const {x,y}=this.point(e),anchor=this.hit(x,y);if(!anchor)return;
    e.preventDefault();this.audio.unlock();
    try{this.canvas.setPointerCapture(e.pointerId);}catch{}
    const c=this.mesh.press(e.pointerId,x,y,e.pressure||.5,anchor.ax,anchor.ay);
    c.lastX=x;c.lastY=y;c.lastSound=performance.now();
    c.lastWaxPoint={x:anchor.ax,y:anchor.ay};
    if(!this.applyWax(anchor.ax,anchor.ay,1.35,.29)){this.audio.play('tap',this.p);this.haptic(13);}
    this.wake();
  }
  move(e){
    const contact=this.mesh.contacts.get(e.pointerId);if(!contact)return;
    e.preventDefault();const {x,y}=this.point(e);
    const mx=x-contact.x,my=y-contact.y;
    contact.x=x;contact.y=y;contact.pressure=e.pressure||.5;
    if(this.p.kind==='jelly'&&Math.hypot(mx,my)>.032){
      const power=clamp(Math.hypot(mx,my)*5,.12,.65);this.mesh.jelly.impulse(mx*3,my*3,power);
    }
    if(this.waxModel&&!this.waxModel.complete){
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
    const now=performance.now();
    if(delta>.085&&now-contact.lastSound>100){
      this.audio.play('drag',this.p,Math.min(1,delta*3));contact.lastSound=now;contact.lastX=x;contact.lastY=y;this.haptic(7);
    }this.wake();
  }
  up(e,cancel=false){
    if(!this.mesh.contacts.has(e.pointerId))return;this.mesh.release(e.pointerId,cancel);
    try{if(this.canvas.hasPointerCapture(e.pointerId))this.canvas.releasePointerCapture(e.pointerId);}catch{}
    if(!cancel){this.audio.play('release',this.p);this.haptic(8);}this.wake();
  }
  cancelContacts(){
    for(const id of this.mesh.contacts.keys()){
      try{if(this.canvas.hasPointerCapture(id))this.canvas.releasePointerCapture(id);}catch{}
    }this.mesh.clearContacts();
  }
  updateTiltButton(){
    const on=this.sensor.enabled;
    this.tiltBtn.setAttribute('aria-pressed',String(on));
    this.tiltBtn.querySelector('span').textContent=on?'傾き操作 ON':'傾き操作を有効にする';
    this.recenterBtn.hidden=!on;
  }
  syncMotion(){
    if(this.sensor.enabled&&this.ready&&this.visible&&!document.hidden&&this.p?.kind==='jelly')this.sensor.resume();
    else this.sensor.suspend();
  }
  updateWaxPanel(){
    if(!this.waxModel)return;
    const remaining=Math.round(100*(1-this.waxModel.progress));
    this.root.querySelector('.sq-wax-text').textContent=remaining?'表面のワックス':'表面がすべて剥がれました';
    this.root.querySelector('.sq-wax-percent').textContent=remaining+'%';
    const meter=this.root.querySelector('.sq-meter');meter.setAttribute('aria-valuenow',String(remaining));
    meter.firstElementChild.style.width=remaining+'%';
    this.root.querySelector('.sq-material').textContent=remaining?'パリパリタイプ':'もちもちタイプ';
    if(!remaining)this.root.querySelector('.sq-copy').textContent='むにむに、何度でも。';
  }
  resetWax(){
    if(this.p?.kind!=='wax'||!this.ready)return;
    this.cancelContacts();this.particles.clear();this.waxModel=new WaxModel(this.alpha);
    this.waxStates.set(this.p.id,this.waxModel);this.waxPainter=new WaxPainter(this.currentImage,this.waxModel);
    this.renderer.setImage(this.waxPainter.canvas);
    this.root.querySelector('.sq-copy').textContent='押して、割って、むにむに。';
    this.updateWaxPanel();this.wake();
  }
  applyWax(x,y,amount,range){
    if(!this.waxModel||this.waxModel.complete)return false;
    const result=this.waxModel.damage(x,y,amount,range);
    if(result.changed){
      for(const tile of result.peeled){const pt=meshPoint(this.mesh.pos,tile.x,tile.y);this.particles.emit(pt.x,pt.y,tile.tint);}
      this.audio.crackle(result.cracks,result.peeled.length);this.haptic(result.peeled.length?20:9);
      this.updateWaxPanel();
    }
    return result.changed;
  }
  haptic(ms){if(this.vibrateEnabled&&this.vibration){try{navigator.vibrate(ms);}catch{}}}
  wake(){
    if(this.raf||this.dead||!this.visible||document.hidden||!this.ready)return;
    this.raf=requestAnimationFrame(t=>this.frame(t));
  }
  frame(t){
    this.raf=0;if(this.dead||!this.ready||!this.visible||document.hidden)return;
    const elapsed=this.lastTime?clamp((t-this.lastTime)/1000,1/240,1/24):1/60;this.lastTime=t;
    const steps=Math.max(1,Math.ceil(elapsed/(1/120)));let more=false;
    for(let i=0;i<steps;i++)more=this.mesh.step(elapsed/steps);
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
    const fragments=this.particles.step(elapsed);this.particles.draw();
    this.renderer.draw(this.mesh.pos,this.mesh.shade);
    if(this.p.kind==='jelly'){
      const q=this.mesh.jelly.q;
      this.oval.style.transform='translate(-50%,-50%) translate('+ (q[3]*this.cssSize*.5)+'px,'+(q[4]*this.cssSize*.5)+'px) scaleX('+(1+q[1]*.35)+')';
    }else this.oval.style.transform='translate(-50%,-50%)';
    if(more||fragments)this.wake();
    else this.lastTime=0;
  }
  pause(){if(this.raf)cancelAnimationFrame(this.raf);this.raf=0;this.lastTime=0;}
  destroy(){
    if(this.dead)return;this.dead=true;this.pause();this.cancelContacts();this.sensor.stop();this.particles.clear();this.abort.abort();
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
