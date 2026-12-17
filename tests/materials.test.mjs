import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const code=fs.readFileSync(new URL('../squishy/squishy.js',import.meta.url),'utf8');
const core=code.slice(code.indexOf('const PRESETS'),code.indexOf('class Squishy {'));
const eventListeners=new Map();
const screenListeners=new Map();
const events=[];
let clock=1;
const add=(map,name,fn)=>{if(!map.has(name))map.set(name,new Set());map.get(name).add(fn);};
const remove=(map,name,fn)=>map.get(name)?.delete(fn);
const win={
 isSecureContext:true,
 DeviceOrientationEvent:{requestPermission:()=>Promise.resolve('granted')},
 DeviceMotionEvent:{requestPermission:()=>Promise.resolve('granted')},
 addEventListener(name,fn){add(eventListeners,name,fn);},removeEventListener(name,fn){remove(eventListeners,name,fn);},
 screen:{orientation:{angle:0,addEventListener(name,fn){add(screenListeners,name,fn);},removeEventListener(name,fn){remove(screenListeners,name,fn);}}}
};
const context={console,Math,URL,window:win,performance:{now:()=>++clock},setTimeout:()=>1,clearTimeout:()=>{},matchMedia:()=>({matches:false})};
vm.createContext(context);
vm.runInContext(core+'\nthis.testExports={Mesh,PRESETS,JellyDynamics,WaxModel,TiltInput,rotateScreen,rest,indices,meshPoint};',context);
const {Mesh,PRESETS,JellyDynamics,WaxModel,TiltInput,rotateScreen,rest,indices,meshPoint}=context.testExports;
const dt=1/120;
function sim(m,seconds){let moving=false;for(let i=0;i<Math.round(seconds/dt);i++)moving=m.step(dt);return moving;}
function maxDiff(m){return m.pos.reduce((max,n,i)=>Math.max(max,Math.abs(n-rest[i])),0);}
function inversions(m){let n=0;const p=m.pos;for(let i=0;i<indices.length;i+=3){const a=indices[i]*2,b=indices[i+1]*2,c=indices[i+2]*2;if((p[b]-p[a])*(p[c+1]-p[a+1])-(p[b+1]-p[a+1])*(p[c]-p[a])<=0)n++;}return n;}

// Jelly response: a tap creates oscillation, not a whole-body jump.
for(const p of PRESETS.filter(p=>p.kind==='jelly')){
 const m=new Mesh();m.reset(p);
 m.press(1,0,0);m.release(1);
 let positive=false,negative=false,amplitude=0;
 for(let i=0;i<240;i++){
   m.step(dt);const a=m.jelly.q[1];
   positive||=a>.025;negative||=a<-.012;amplitude=Math.max(amplitude,Math.abs(a));
   assert(Math.abs(m.jelly.q[3])<.002&&Math.abs(m.jelly.q[4])<.002,'tap does not translate jelly');
 }
 assert(positive&&negative,p.id+' oscillating response');
 assert(amplitude>.045,p.id+' visibly wobbling');
 assert(maxDiff(m)<.006,p.id+' damped rest');
 // Tilt changes equilibrium and settles there; reverse tilt reverses slide.
 m.jelly.setTilt(.8,.2);sim(m,2.5);
 assert(m.jelly.q[3]>.1,p.id+' right tilt slides');
 assert(meshPoint(m.pos,0,-.55).x>meshPoint(m.pos,0,.55).x,p.id+' top leans more than bottom');
 const settled=sim(m,1);assert.equal(settled,false,p.id+' static tilt sleeps');
 m.jelly.setTilt(-.8,-.2);sim(m,2.5);
 assert(m.jelly.q[3]<-.1,p.id+' opposite tilt');
 m.jelly.setTilt(0,0);m.jelly.setAcceleration(.9,-.8);sim(m,.10);
 assert(Math.abs(m.jelly.q[0])>.015,p.id+' acceleration inertia');
 sim(m,3);assert(maxDiff(m)<.012,p.id+' shake settles');
 // Simultaneous long pressure, tilt and jelly deformation still retains contact.
 m.reset(p);const c=m.press(1,-.35,0);c.x=-.55;c.y=.24;m.press(2,.36,.08);
 m.jelly.setTilt(.7,-.35);m.jelly.setAcceleration(.7,.3);sim(m,2);
 assert(m.contacts.size===2&&c.creep>.5,p.id+' independent prolonged contacts');
 assert(m.pos.every(Number.isFinite),p.id+' finite');
 assert.equal(inversions(m),0,p.id+' no folding');
 m.release(1);sim(m,.4);assert(m.contacts.has(2));
 m.release(2);m.jelly.setTilt(0,0);sim(m,5);assert(maxDiff(m)<.008);
 console.log(p.id,'jelly wobble / tilt / shake / multi-touch OK; amplitude',amplitude.toFixed(3));
}

const alpha=new Uint8ClampedArray(64*64*4);
for(let y=0;y<64;y++)for(let x=0;x<64;x++)if(((x-31.5)/27)**2+((y-31.5)/24)**2<1)alpha[(y*64+x)*4+3]=255;
const wax=new WaxModel(alpha,1234);
assert(wax.cells.length>=35);
assert(wax.cells.every(t=>t.state===0&&t.poly.length>=3));
const first=wax.damage(0,0,1.35,.29);
assert(first.changed&&first.cracks>0,'first tap cracks only local shell');
assert(wax.cells.some(t=>t.state===0),'unpressed tiles remain intact');
for(let i=0;i<12;i++)wax.damage(0,0,.65,.32);
const peeled=wax.peeled;assert(peeled>0&&peeled<wax.cells.length,'hold removes local fragments');
const intact=wax.cells.find(t=>t.state===0);assert(intact);
const prev=wax.peeled;wax.damage(intact.x,intact.y,3,.22);assert(wax.peeled>prev,'drag/tap elsewhere adds new breakage');
for(const tile of wax.cells)wax.damage(tile.x,tile.y,4,.28);
assert(wax.complete&&wax.progress===1);
assert.equal(wax.damage(0,0,10,.8).changed,false,'removed shell cannot crack again');
const fresh=new WaxModel(alpha,4321);assert.equal(fresh.progress,0);assert.notEqual(fresh.cells[0].x,wax.cells[0].x);
console.log('Wax: initial / fracture / peeling / persistent states / complete / reset OK;',wax.cells.length,'regions');

// Sensor authorization, orientation handling, rotation, cleanup and denied fallback.
const sensor=new TiltInput((type,x,y)=>events.push({type,x,y}),s=>events.push({status:s}));
assert(!sensor.listening&&!eventListeners.size);
assert(await sensor.request());assert(sensor.enabled&&!sensor.listening);
sensor.resume();assert(eventListeners.get('deviceorientation')?.size===1&&eventListeners.get('devicemotion')?.size===1);
sensor.orientation({beta:45,gamma:0});
for(let i=0;i<8;i++)sensor.orientation({beta:45,gamma:26});
assert(events.some(e=>e.type==='tilt'&&e.x>.4),'relative roll detected');
sensor.motion({acceleration:{x:5,y:0},accelerationIncludingGravity:{x:0,y:0}});
assert(events.some(e=>e.type==='acceleration'&&e.x<-.5),'accelerometer direction detected');
const r=rotateScreen(1,0,90);assert(Math.abs(r.x)<1e-6&&r.y<-.99);
sensor.suspend();assert.equal(eventListeners.get('deviceorientation').size,0);assert.equal(eventListeners.get('devicemotion').size,0);
sensor.resume();assert.equal(eventListeners.get('deviceorientation').size,1);
sensor.stop();assert(!sensor.enabled&&!sensor.listening);
win.DeviceOrientationEvent.requestPermission=()=>Promise.resolve('denied');win.DeviceMotionEvent.requestPermission=()=>Promise.resolve('denied');
const denied=new TiltInput(()=>{},()=>{});assert.equal(await denied.request(),false);assert(!denied.listening);
win.isSecureContext=false;const insecure=new TiltInput(()=>{},()=>{});assert.equal(await insecure.request(),false);
console.log('Sensor: user-gesture permission routing / tilt / acceleration / rotation / suspend / denial OK');
console.log('All new material tests passed.');
