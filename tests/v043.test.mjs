import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const source=fs.readFileSync(new URL('../squishy/squishy.js',import.meta.url),'utf8');
const drawOps=[];
const surface=new Proxy({},{
  get(target,name){
    if(name==='createRadialGradient')return ()=>({addColorStop(){}});
    if(name==='drawImage'||name==='fill'||name==='ellipse'||name==='stroke'||name==='clearRect')return (...args)=>drawOps.push([name,args]);
    return ()=>{};
  },
  set(){return true;}
});
const canvas={width:512,height:512,getContext:()=>surface};
const context={console,Math,URL,Date,window:{},document:{createElement:()=>canvas},matchMedia:()=>({matches:false})};
vm.createContext(context);
vm.runInContext(source.slice(source.indexOf('const PRESETS'),source.indexOf('class Squishy {'))+'\nthis.e={PRESETS,SECRET_DEFS,SecretEngine,EdamameModel,EdamamePainter,CrispCoating,WaxParticles,isShatter,SquishyAudio};',context);
const {PRESETS,SECRET_DEFS,SecretEngine,EdamameModel,EdamamePainter,CrispCoating,WaxParticles,isShatter,SquishyAudio}=context.e;
assert.equal(PRESETS.length,12);assert.equal(Object.keys(SECRET_DEFS).length,12);
assert.deepEqual(Array.from(PRESETS.slice(9),p=>p.id),['ebi-fry','taiyaki','edamame']);
assert(!PRESETS.some(p=>p.id==='wax-cat'));assert(!SECRET_DEFS['wax-cat']);
assert(!isShatter(PRESETS.find(p=>p.id==='ebi-fry')));
assert(!PRESETS.some(p=>p.id==='crumble-bear'));assert(!SECRET_DEFS['crumble-bear']);
assert(!source.includes('SandBagModel'));assert(!source.includes('sq-categories'));
assert.equal(fs.readdirSync(new URL('../squishy/assets/images/',import.meta.url)).filter(p=>p.endsWith('.webp')).length,12);
const bean=new EdamameModel();
const right=bean.createTrace(-.91,.03);
const stable=Array.from(bean.traceTo(right,.91,.03),ev=>ev.node.id);
assert.deepEqual(stable,[0,1,2]);assert.equal(bean.opened,3);
for(let i=0;i<100;i++)bean.step(1/120);
assert(bean.nodes.every(n=>Math.abs(n.value-1)<.01));
for(let lap=0;lap<5;lap++){
  assert.deepEqual(Array.from(bean.traceTo(right,-.91,.03),ev=>ev.node.id),[2,1,0]);assert.equal(bean.opened,0);
  assert.deepEqual(Array.from(bean.traceTo(right,.91,.03),ev=>ev.node.id),[0,1,2]);assert.equal(bean.opened,3);
}
for(let i=0;i<100;i++)bean.step(1/120);
// The exposed bean itself is a target, not just the original pod.
const above=bean.createTrace(.515,-.36);
assert.equal(bean.traceTo(above,.515,-.36)[0].open,false);
for(let i=0;i<50;i++)assert.equal(bean.traceTo(above,.515+Math.sin(i)*.012,-.36).length,0,'stationary touch does not chatter');
assert.equal(bean.opened,2);
// A continuous swipe along the seam may reopen a closed pocket using the
// same horizontal path after tracing the emerged beans back inside.
const seam=new EdamameModel(),sweep=seam.createTrace(-.91,-.32);
for(let lap=0;lap<4;lap++){
  assert.equal(seam.traceTo(sweep,.91,-.32).length,3);assert.equal(seam.opened,3);
  assert.equal(seam.traceTo(sweep,-.91,-.32).length,3);assert.equal(seam.opened,0);
}
// Separate pointers, independently controlled.
const b=new EdamameModel(),left=b.createTrace(-.45,.025),middle=b.createTrace(-.008,.047);
b.traceTo(left,-.45,.025);b.traceTo(middle,-.008,.047);assert.equal(b.opened,2);
b.traceTo(left,-.88,.025);b.traceTo(left,-.45,.025);assert.equal(b.opened,1);assert.equal(b.nodes[1].open,true);
// End-of-stroke turnaround within pocket after intentional travel.
const c=new EdamameModel(),t=c.createTrace(-.91,.03);
c.traceTo(t,.66,.03);assert.equal(c.opened,3);
const before=c.nodes[2].open;c.traceTo(t,.50,.03);assert.notEqual(c.nodes[2].open,before);
const migrated=new SecretEngine({storage:{getItem:()=>JSON.stringify({'crumble-bear':{count:1},'wax-cat':{count:4},edamame:{count:2}})}});
assert.equal(Object.keys(migrated.data).length,1);
console.log('Passed: 12 items, removed sand/filter, fast swipes, continuous 5 laps, exposed bean target, jitter, independent pointers, reversal, migration.');

// Composition regression: bean is painted behind the original pod, no ring or
// artificial opening ellipse is drawn, every final operation paints pod pixels.
const visual=new EdamameModel();
const painter=new EdamamePainter({},visual);
assert.equal(drawOps.filter(op=>op[0]==='drawImage').length,1);
visual.toggle(visual.nodes[1]);for(let i=0;i<140;i++)visual.step(1/120);
drawOps.length=0;painter.render();
assert.equal(drawOps.filter(op=>op[0]==='ellipse').length,0);
assert.equal(drawOps.filter(op=>op[0]==='fill').length,1);
const fillIndex=drawOps.findIndex(op=>op[0]==='fill');
assert(fillIndex>=0);assert(drawOps.slice(fillIndex+1).some(op=>op[0]==='drawImage'));
assert.equal(drawOps.at(-1)[0],'drawImage');
// Crisp feedback never alters alpha or consumes coating. Particles stay bounded.
const alpha=new Uint8ClampedArray(64*64*4);
for(let y=21;y<=42;y++)for(let x=5;x<=58;x++){
  const i=(y*64+x)*4;alpha.set(x>49?[229,90,38,255]:[205,151,68,255],i);
}
const coating=new CrispCoating(alpha),copy=alpha.slice(),particles=new WaxParticles(canvas);
particles.mode='crispy';assert.equal(coating.press(.9,0,1),null);
assert.equal(coating.press(0,-.95,1),null);
const first=coating.press(0,0,1);
for(let i=0;i<600;i++){
  const hit=coating.press(0,0,1);assert.equal(hit.count,first.count);
  particles.emitCrisps(hit.x,hit.y,hit.count,hit);
  particles.step(1/30);
  assert(particles.items.length<=120);
}
assert.deepEqual(alpha,copy);
for(let i=0;i<200;i++)particles.step(1/60);
assert.equal(particles.items.length,0);
assert.equal(coating.press(0,0,1).count,first.count);
console.log('Passed: pod foreground composition without opening shapes; indefinite crisp feedback, particle cap, decay and immutable surface.');

// Audio scheduling: a crunch makes several short high-frequency transients;
// throttling and mute work, and repeated contacts can schedule indefinitely.
const scheduled=[];
const param=()=>({value:0,setValueAtTime(){},exponentialRampToValueAtTime(){}});
const fakeNode=()=>({frequency:param(),Q:param(),gain:param(),playbackRate:param(),pan:param(),connect(next){return next;},disconnect(){},start(t){scheduled.push(t);},stop(){}});
const audio=new SquishyAudio();
audio.context={state:'running',currentTime:1,createBufferSource:fakeNode,createBiquadFilter:fakeNode,createGain:fakeNode,createStereoPanner:fakeNode};
audio.master=fakeNode();audio.crackNoise={};
audio.crunch(1);const snaps=scheduled.length;assert(snaps>=5);
audio.crunch(1);assert.equal(scheduled.length,snaps);
audio.context.currentTime+=.2;audio.crunch(1);assert.equal(scheduled.length,snaps*2);
audio.enabled=false;audio.context.currentTime+=.2;audio.crunch(1);assert.equal(scheduled.length,snaps*2);
console.log('Passed: crisp audio burst scheduling, throttle, and mute.');
