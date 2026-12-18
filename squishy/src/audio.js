import { clamp, rand } from "./utils.js";
import { isJelly, materialType } from "./data.js";

// All sound is synthesized at runtime, avoiding external requests and audio assets.
class SquishyAudio {
  constructor(onState=()=>{}){this.onState=onState;this.pending=null;this.context=null;this.noise=null;this.crackNoise=null;this.last=-10;this.lastByPan=new Map();this.lastCrackle=-10;this.enabled=true;this.volume=.75;this.master=null;this.pan=0;this.routing=new Set();this.secretSources=new Set();this.secretToken=0;}
  unlock(){
    if(!this.enabled)return;
    try{
      const AC=window.AudioContext||window.webkitAudioContext;
      if(!AC){this.onState('unsupported');return;}
      if(!this.context||this.context.state==='closed'){
        const c=new AC();this.context=c;
        this.master=c.createGain();this.master.gain.value=this.volume;
        try{const compressor=c.createDynamicsCompressor();compressor.threshold.value=-17;compressor.ratio.value=5;this.master.connect(compressor);compressor.connect(c.destination);}
        catch{this.master.connect(c.destination);}
        this.noise=c.createBuffer(1,Math.floor(c.sampleRate*.22),c.sampleRate);
        const d=this.noise.getChannelData(0);let smooth=0;
        for(let i=0;i<d.length;i++){smooth=.72*smooth+.28*rand();d[i]=smooth;}
        this.crackNoise=c.createBuffer(1,Math.floor(c.sampleRate*.16),c.sampleRate);
        const raw=this.crackNoise.getChannelData(0);for(let i=0;i<raw.length;i++)raw[i]=rand();
        c.addEventListener?.('statechange',()=>{if(c===this.context&&c.state==='running')this.flushPending();});
      }
      const c=this.context;
      if(c.state==='running'){this.flushPending();return;}
      // On mobile Safari a touch pointerup is the trusted activation; also
      // retry an interrupted context after backgrounding/route changes.
      Promise.resolve(c.resume()).then(()=>{if(c===this.context&&c.state==='running')this.flushPending();else this.onState('waiting');}).catch(()=>this.onState('waiting'));
    }catch{
      try{this.context?.close()?.catch(()=>{});}catch{}
      this.context=null;this.master=null;this.onState('waiting');
    }
  }
  queueSound(method,args){
    // Keep only the latest initial gesture (not a burst of stale sounds).
    if(!this.enabled)return;
    this.pending={method,args,at:Date.now()};
  }
  flushPending(){
    if(!this.context||this.context.state!=='running')return;
    this.onState('running');
    const pending=this.pending;this.pending=null;
    if(pending&&this.enabled&&Date.now()-pending.at<1200)this[pending.method](...pending.args);
  }
  setVolume(value){this.volume=clamp(value,0,1);if(!this.enabled)this.pending=null;if(this.master&&this.context)try{this.master.gain.setTargetAtTime(this.enabled?this.volume:0,this.context.currentTime,.02);}catch{}}
  output(node,x=0){const c=this.context;if(c.createStereoPanner)try{const pan=c.createStereoPanner();pan.pan.value=clamp(x,-1,1);node.connect(pan);pan.connect(this.master);return pan;}catch{}node.connect(this.master);return node;}
  play(...args){try{return this._play(...args);}catch{this.onState("waiting");}}
  _play(kind,p,energy=1,x=0){
    const c=this.context;
    if(!this.enabled)return;
    if(!c||c.state!=='running'){if(kind==='tap'||kind==='pop')this.queueSound('play',[kind,p,energy,x]);return;}
    const t=c.currentTime;
    const channel=Math.round(clamp(x,-1,1)*5);if(t-(this.lastByPan.get(channel)??-10)<.045)return;this.lastByPan.set(channel,t);this.last=t;
    const release=kind==='release',drag=kind==='drag'||kind==='hold',jelly=isJelly(p),mat=materialType(p);
    const tones={foam:.62,sticky:.64,crust:1.16,crispy:1.25,crumble:1.05,beads:1.34,bubble:1.75,liquid:1.18,wax:1.06};
    const duration=kind==='pop'?.080:jelly?(drag?.15:release?.27:.19):mat==='sticky'?.24:mat==='bubble'?.085:(drag?.11:release?.20:.14);
    const v=(drag?.065:release?.095:.16)*clamp(energy,.22,1);
    const osc=c.createOscillator(),gain=c.createGain(),filter=c.createBiquadFilter();
    osc.type='sine';filter.type='lowpass';filter.frequency.value=jelly?1750:1200;
    const from=p.tone*(tones[mat]||1)*(.88+Math.random()*.20)*(kind==='pop'?1.28:release?.76:1.1);
    osc.frequency.setValueAtTime(from,t);
    osc.frequency.exponentialRampToValueAtTime(from*(jelly?(release?1.9:.53):(release?1.65:.7)),t+duration*.62);
    gain.gain.setValueAtTime(.001,t);
    gain.gain.exponentialRampToValueAtTime(v,t+(kind==='pop'?.004:.014));
    gain.gain.exponentialRampToValueAtTime(.001,t+duration);
    osc.connect(filter).connect(gain);const oscRoute=this.output(gain,x);osc.onended=()=>{osc.disconnect();filter.disconnect();gain.disconnect();if(oscRoute!==gain)oscRoute.disconnect();};osc.start(t);osc.stop(t+duration+.01);
    const noise=c.createBufferSource(),ng=c.createGain(),nf=c.createBiquadFilter();
    noise.buffer=this.noise;nf.type='bandpass';nf.frequency.value=mat==='crust'?3400:mat==='beads'?2050:mat==='crumble'?1800:mat==='sticky'?480:jelly?(drag?850:1150):(drag?600:900);nf.Q.value=.75;
    ng.gain.setValueAtTime(.001,t);ng.gain.exponentialRampToValueAtTime(v*(kind==='pop'?.85:.55),t+(kind==='pop'?.002:.012));ng.gain.exponentialRampToValueAtTime(.001,t+duration*.8);
    noise.connect(nf).connect(ng);const noiseRoute=this.output(ng,x);noise.onended=()=>{noise.disconnect();nf.disconnect();ng.disconnect();if(noiseRoute!==ng)noiseRoute.disconnect();};noise.start(t);noise.stop(t+duration);
  }
  crackle(...args){try{return this._crackle(...args);}catch{this.onState("waiting");}}
  _crackle(cracks,peels,p={kind:'wax'},x=0){
    if(!this.enabled||(!cracks&&!peels))return;
    const c=this.context;
    if(!c||c.state!=='running'){this.queueSound('crackle',[cracks,peels,p,x]);return;}
    const now=c.currentTime;
    if(now-this.lastCrackle<.045)return;
    this.lastCrackle=now;
    const count=clamp(cracks+peels*2,1,6);
    for(let i=0;i<count;i++){
      const t=now+i*.011+Math.random()*.012;
      const duration=p.kind==='crust'||p.kind==='crumble'?.018+Math.random()*.024:.026+Math.random()*.041;
      const src=c.createBufferSource(),filter=c.createBiquadFilter(),hp=c.createBiquadFilter(),gain=c.createGain();
      src.buffer=this.crackNoise;src.playbackRate.value=.83+Math.random()*.64;
      hp.type='highpass';hp.frequency.value=720+Math.random()*500;
      filter.type='bandpass';filter.frequency.value=(p.kind==='crust'?3700:p.kind==='crumble'?2050:peels?1650:2600)+Math.random()*1250;filter.Q.value=.7;
      gain.gain.setValueAtTime(.001,t);gain.gain.exponentialRampToValueAtTime((peels?.13:.11)/Math.sqrt(count),t+.002);
      gain.gain.exponentialRampToValueAtTime(.001,t+duration);
      src.connect(hp).connect(filter).connect(gain);const crackRoute=this.output(gain,x);src.onended=()=>{src.disconnect();hp.disconnect();filter.disconnect();gain.disconnect();if(crackRoute!==gain)crackRoute.disconnect();};
      src.start(t,Math.random()*.035,duration+.005);src.stop(t+duration+.012);
    }
  }
  crunch(...args){try{return this._crunch(...args);}catch{this.onState("waiting");}}
  _crunch(energy=1,x=0){
    const c=this.context;if(!this.enabled)return;
    if(!c||c.state!=='running'){this.queueSound('crunch',[energy,x]);return;}
    const now=c.currentTime;if(now-(this.lastCrunch??-10)<.055)return;this.lastCrunch=now;
    const power=clamp(energy,.2,1.25),count=Math.round(3+power*4);
    // Multiple very short high-frequency snaps layered with a dry lower
    // crunch. This differs from the thicker wax crack (no continuous squeak).
    for(let i=0;i<count;i++){
      const t=now+i*.013+Math.random()*.010;
      const duration=.016+Math.random()*.025;
      const src=c.createBufferSource(),hp=c.createBiquadFilter(),bp=c.createBiquadFilter(),g=c.createGain();
      src.buffer=this.crackNoise;src.playbackRate.value=.8+Math.random()*.8;
      hp.type='highpass';hp.frequency.value=650+Math.random()*620;
      bp.type='bandpass';bp.frequency.value=(i%3===0?1800:3300)+Math.random()*2000;bp.Q.value=.75+Math.random()*.8;
      g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime((.085+power*.085)/Math.sqrt(count),t+.0017);g.gain.exponentialRampToValueAtTime(.001,t+duration);
      src.connect(hp).connect(bp).connect(g);const route=this.output(g,x);
      src.onended=()=>{src.disconnect();hp.disconnect();bp.disconnect();g.disconnect();if(route!==g)route.disconnect();};
      src.start(t,Math.random()*.03);src.stop(t+duration+.004);
    }
  }
  stopSecretSound(){
    this.secretToken++;
    for(const node of this.secretSources){try{node.stop();}catch{}}
    this.secretSources.clear();
  }
  secret(type){
    this.stopSecretSound();const c=this.context,token=this.secretToken;
    if(!this.enabled||!c)return;
    if(c.state==='suspended'){c.resume().then(()=>{if(c===this.context&&token===this.secretToken&&c.state==='running'&&this.enabled)this.playSecret(type,token);}).catch(()=>{});}
    else if(c.state==='running')this.playSecret(type,token);
  }
  playSecret(type,token){
    const c=this.context;if(!c||!this.enabled||token!==this.secretToken)return;
    // Original short, material-themed fanfares (not recordings or songs).
    const themes={
      eyes:[60,64,67,72,76],tongue:[62,67,69,74,76],hearts:[65,69,72,76,77],
      mini:[60,65,67,72,79],ripples:[62,66,69,74,81],dance:[57,60,64,67,72,76],
      rainbow:[60,64,67,71,74,79],bubbles:[65,67,72,76,81],feathers:[67,71,74,79,83],
      crispy:[55,62,67,71,79],jump:[60,67,72,76,84],beans:[65,69,76,77,84]
    };
    const notes=themes[type]||themes.rainbow,now=c.currentTime;
    const tone=(midi,time,duration,amplitude,wave='triangle',pan=0)=>{
      const osc=c.createOscillator(),gain=c.createGain();
      osc.type=wave;osc.frequency.value=440*2**((midi-69)/12);
      gain.gain.setValueAtTime(.001,time);gain.gain.exponentialRampToValueAtTime(amplitude,time+.022);
      gain.gain.exponentialRampToValueAtTime(.001,time+duration);
      osc.connect(gain);const route=this.output(gain,pan);this.secretSources.add(osc);
      osc.onended=()=>{this.secretSources.delete(osc);osc.disconnect();gain.disconnect();if(route!==gain)route.disconnect();};
      osc.start(time);osc.stop(time+duration+.012);
    };
    // Soft low impact, clear rising sparkle, then warm final harmony.
    tone(notes[0]-12,now,.28,.066,'sine');
    for(let i=0;i<notes.length;i++)tone(notes[i],now+.045+i*.105,.25,.062,'triangle',Math.sin(i*1.3)*.42);
    for(let i=0;i<3;i++)tone(notes[Math.max(0,notes.length-3+i)],now+.72,.52,.038,'sine',(i-1)*.26);
    tone(notes.at(-1)+12,now+.95,.40,.023,'sine');
  }
  sand(amount,x=0){
    const c=this.context;if(!this.enabled||!c)return;
    if(c.state!=='running')return;
    const t=c.currentTime;if(t-(this.lastSand||-10)<.065)return;this.lastSand=t;
    const src=c.createBufferSource(),hp=c.createBiquadFilter(),bp=c.createBiquadFilter(),g=c.createGain();
    src.buffer=this.crackNoise;src.playbackRate.value=.85+Math.random()*.35;
    hp.type='highpass';hp.frequency.value=420;bp.type='bandpass';bp.frequency.value=1350+Math.random()*900;bp.Q.value=.60;
    const duration=.10+Math.min(.05,amount*.0003);
    g.gain.setValueAtTime(.001,t);g.gain.exponentialRampToValueAtTime(clamp(.025+Math.sqrt(amount)*.008,.028,.095),t+.015);g.gain.exponentialRampToValueAtTime(.001,t+duration);
    src.connect(hp).connect(bp).connect(g);const route=this.output(g,x);src.onended=()=>{src.disconnect();hp.disconnect();bp.disconnect();g.disconnect();if(route!==g)route.disconnect();};
    src.start(t,Math.random()*.02);src.stop(t+duration);
  }
  destroy(){this.pending=null;this.stopSecretSound();try{this.context?.close()?.catch(()=>{});}catch{}this.context=null;this.master=null;}
}

export { SquishyAudio };
