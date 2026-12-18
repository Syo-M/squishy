import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../squishy/squishy.js',import.meta.url),'utf8');
const calls=new Map();
const noop=()=>{};
const surface=new Proxy({globalAlpha:1,filter:'none'},{
 get(o,n){
   if(n in o)return o[n];
   if(n==='createRadialGradient'||n==='createLinearGradient')return ()=>({addColorStop(){}});
   return (...args)=>calls.set(n,(calls.get(n)||0)+1);
 },
 set(o,n,v){o[n]=v;return true;}
});
const canvas={width:420,height:400,style:{},getContext:()=>surface};
const media={matches:false};
const context={console,Math,URL,Date,window:{},matchMedia:()=>media};
vm.createContext(context);
vm.runInContext(source.slice(source.indexOf('const PRESETS'),source.indexOf('class Squishy {'))+'\nthis.e={PRESETS,SECRET_DEFS,SECRET_THEMES,SECRET_DURATION,SecretEngine,SecretVisual,SquishyAudio};',context);
const {PRESETS,SECRET_DEFS,SECRET_THEMES,SECRET_DURATION,SecretEngine,SecretVisual,SquishyAudio}=context.e;
assert.equal(PRESETS.length,12);
assert.equal(new Set(Object.values(SECRET_DEFS).map(def=>def[1])).size,12);
assert.equal(Object.keys(SECRET_THEMES).length,12);
assert.equal(SECRET_DURATION,3.85);
for(const p of PRESETS){
  const def=SECRET_DEFS[p.id];assert(def);assert(SECRET_THEMES[def[1]]);
  for(const reduce of [false,true]){
    media.matches=reduce;calls.clear();
    const visual=new SecretVisual(canvas),image={};
    visual.resize(420,400,368);visual.start(def,image,null);
    assert.equal(visual.sparks.length,88);
    for(let i=0;i<120;i++){
      if(!visual.step(1/30))break;
      visual.draw();
    }
    assert(calls.get('drawImage')>0,p.id+' shows hero');
    assert(calls.get('fillRect')>0,p.id+' has scenic background');
    assert.equal(visual.active,false,p.id+' ends automatically');
    assert.equal(canvas.style.opacity,'');
  }
}
let now=10000,roll=.01;
const secret=new SecretEngine({rng:()=>roll,clock:()=>now});
secret.begin();assert.equal(secret.end('cat'),null,'1% threshold exclusive');
roll=.0099;secret.begin();assert(secret.end('cat'));
secret.begin();assert.equal(secret.end('dog'),null,'cooldown');
now+=15000;secret.begin();assert(secret.end('dog'));
assert.equal(secret.replay('dog'),SECRET_DEFS.dog);
now+=15000;secret.begin();assert.equal(secret.end('rabbit',{cancel:true}),null);
const scheduled=[],stopped=[];
const param=()=>({value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}});
const fakeNode=()=>({frequency:param(),gain:param(),pan:param(),connect(next){return next;},disconnect(){},start(t){scheduled.push(t);},stop(t){stopped.push(t);}});
const audio=new SquishyAudio();audio.context={state:'running',currentTime:10,createOscillator:fakeNode,createGain:fakeNode,createStereoPanner:fakeNode};audio.master=fakeNode();
for(const def of Object.values(SECRET_DEFS)){
  const n=scheduled.length;audio.secret(def[1]);
  assert(scheduled.length-n>=9);assert(audio.secretSources.size>=9);
  audio.stopSecretSound();assert.equal(audio.secretSources.size,0);
}
audio.enabled=false;const n=scheduled.length;audio.secret('rainbow');assert.equal(scheduled.length,n);
console.log('Passed: twelve distinct scenes in normal/reduced motion; automatic cleanup; 1% chance and cooldown; all fanfares schedule/cancel/mute.');
