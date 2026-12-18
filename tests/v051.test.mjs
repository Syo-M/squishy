import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../squishy/squishy.js',import.meta.url),'utf8');
const media={matches:false};
const context={console,Math,URL,Date,window:{},matchMedia:()=>media,performance:{now:()=>0}};
vm.createContext(context);
vm.runInContext(source.slice(source.indexOf('const PRESETS'),source.indexOf('class Squishy {'))+'\nthis.e={PRESETS,SecretEngine,SECRET_DEFS,SECRET_SHAPES,SECRET_DURATION,SecretVisual,Mesh,rest,indices,HapticFeedback,pointerPressure,touchForce,EdamameModel,SquishyAudio};',context);
const {PRESETS,SecretEngine,SECRET_DEFS,SECRET_SHAPES,SECRET_DURATION,SecretVisual,Mesh,rest,indices,HapticFeedback,pointerPressure,touchForce,EdamameModel,SquishyAudio}=context.e;
// Pressure: real force must produce much stronger and wider deformation.
// Fixed .5 from unsupported hardware must not overwrite valid Touch.force.
const m=new Mesh(),n=new Mesh(),p=PRESETS.find(p=>p.id==='axolotl');
for(const [mesh,pressure] of [[m,.25],[n,.95]]){
 mesh.reset(p);mesh.press(1,0,0,pressure);
 for(let i=0;i<72;i++)mesh.step(1/120);
}
const maximum=mesh=>Math.max(...mesh.pos.map((value,i)=>Math.abs(value-rest[i])));
assert(maximum(n)>maximum(m)*1.35,'deep pressure is substantially visible');
assert(Math.min(...n.shade)<Math.min(...m.shade)*1.3,'strong pressure deepens concavity');
const c=n.contacts.get(1);
assert(touchForce(c,.88));assert.equal(pointerPressure(c,{pressure:.5,pointerType:'touch'}),.88);
assert.equal(pointerPressure(c,{pressure:.7,pointerType:'touch'}),.7);
assert.equal(touchForce(c,0),false);
c.targetPressure=.25;for(let i=0;i<30;i++)n.step(1/120);assert(c.pressure<.30);
console.log('Pressure: weak vs strong, pressure updates, Touch.force and unsupported fallback OK.');
// Haptics: noticeable pulses, bounded rates, repeat on hold, user stop.
let t=0,patterns=[];const h=new HapticFeedback({vibrate:v=>{patterns.push(v);return true;}},()=>t);
assert(h.pulse(70));assert.equal(h.pulse(70),false);
t=160;assert(h.hold(.9,.7));assert.equal(h.hold(.9,.7),false);t=350;assert(h.hold(.9,1));
assert(patterns.every(x=>x>=50));h.stop();assert.equal(patterns.at(-1),0);
h.enabled=false;t=1000;assert.equal(h.hold(1,1),false);assert(!new HapticFeedback({}).supported);
console.log('Haptic: repeated hold feedback, rate limiting, stop, disabled/unsupported OK.');
// Fixed targets must not toggle themselves during animation on seam boundaries;
// duplicate and reordered hardware samples are guarded at integration level.
const bean=new EdamameModel();
let trace=bean.createTrace(.515,-.36);
assert.equal(bean.traceTo(trace,.515,-.36).length,1);
for(let i=0;i<140;i++){bean.step(1/60);assert.equal(bean.traceTo(trace,.515+Math.sin(i)*.013,-.36+Math.cos(i)*.013).length,0);}
assert.equal(bean.opened,1);
bean.releaseTrace(trace);trace=bean.createTrace(.515,-.36);
assert.equal(bean.traceTo(trace,.515,-.36).length,1);
for(let i=0;i<120;i++){bean.step(1/60);assert.equal(bean.traceTo(trace,.515+Math.sin(i)*.012,-.36).length,0);}
assert.equal(bean.opened,0);
const both=new EdamameModel(),a=both.createTrace(-.45,.02),b=both.createTrace(-.45,.02);
assert.equal(both.traceTo(a,-.45,.02).length,1);assert.equal(both.traceTo(b,-.45,.02).length,0);
both.releaseTrace(a);both.releaseTrace(b);
const sweep=both.createTrace(-.95,.03);
for(let k=0;k<10;k++){assert.equal(both.traceTo(sweep,.95,.03).length,3);assert.equal(both.traceTo(sweep,-.95,.03).length,3);}
console.log('Beans: fixed targets, stationary jitter across open/close, simultaneous pointers and ten fast laps OK.');
// Actual squishy transforms are distinct, invertible, leave the underlying mesh
// intact, and finish automatically in both motion modes.
assert.equal(Object.keys(SECRET_SHAPES).length,12);
for(const p of PRESETS){
 for(const reduced of [false,true]){
  media.matches=reduced;
  const visual=new SecretVisual();visual.start(SECRET_DEFS[p.id]);visual.step(.6);
  const transformed=visual.positions(rest);
  assert(transformed!==rest);
  let biggest=0;
  for(let i=0;i<rest.length;i+=2){
   const back=visual.inverse(transformed[i],transformed[i+1]);assert(Math.abs(back.x-rest[i])<.00001);assert(Math.abs(back.y-rest[i+1])<.00001);
   biggest=Math.max(biggest,Math.hypot(transformed[i]-rest[i],transformed[i+1]-rest[i+1]));
  }
  assert(biggest>.3||visual.filter(),p.id+' visible transformation');
  for(let i=0;i<indices.length;i+=3){const a=2*indices[i],b=2*indices[i+1],c=2*indices[i+2];assert((transformed[b]-transformed[a])*(transformed[c+1]-transformed[a+1])-(transformed[b+1]-transformed[a+1])*(transformed[c]-transformed[a])>0,p.id+' no folds');}
  visual.step(SECRET_DURATION);assert.equal(visual.active,false);assert.equal(visual.positions(rest),rest);assert.equal(visual.filter(),'');
 }
}
assert(!source.includes('sq-secret-art'));assert(!source.includes('sq-secret-toast'));
let now=10000,roll=.01;const secret=new SecretEngine({rng:()=>roll,clock:()=>now});
secret.begin();assert.equal(secret.end('cat'),null);roll=.0099;secret.begin();assert(secret.end('cat'));secret.begin();assert(!secret.end('dog'));now+=15000;secret.begin();assert(secret.end('dog'));
console.log('Secrets: 12 live mesh transforms, exact inverse, no folds, cleanup, 1% and cooldown OK.');
// Simulate a Safari interrupted AudioContext: retry after trusted release and
// replay the latest sound without an external request.
const audio=new SquishyAudio(),states=[];audio.onState=s=>states.push(s);
let played=0,resumes=0;
audio.context={state:'interrupted',currentTime:1,resume(){resumes++;this.state='running';return Promise.resolve();}};
audio._play=()=>played++;
audio.queueSound('play',['tap',p,1,0]);
context.window.AudioContext=function(){};
audio.unlock();await new Promise(resolve=>setImmediate(resolve));
assert.equal(resumes,1);assert.equal(played,1);assert.equal(audio.pending,null);assert(states.includes('running'));
audio.context.state='suspended';audio.queueSound('play',['tap',p,1,0]);audio.enabled=false;audio.setVolume(.7);assert.equal(audio.pending,null);
console.log('Audio: interrupted context retry, pending gesture replay and mute cleanup OK.');
