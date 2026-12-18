import fs from 'node:fs';
import vm from 'node:vm';
import assert from 'node:assert/strict';
const file=fs.readFileSync(new URL('../squishy/squishy.js',import.meta.url),'utf8');
const core=file.slice(file.indexOf('const PRESETS'),file.indexOf('class Squishy {'));
const context={console,matchMedia:()=>({matches:false}),window:{},Math,URL};
vm.createContext(context);
vm.runInContext(core+'\nthis.testExports={Mesh,PRESETS,N,SIDE,rest,indices};',context);
const {Mesh,PRESETS,rest,indices}=context.testExports;
const dt=1/120;
function sim(m,seconds){for(let i=0;i<Math.round(seconds/dt);i++)m.step(dt);}
function maxDiff(m){return m.pos.reduce((max,n,i)=>Math.max(max,Math.abs(n-rest[i])),0);}
function node(x,y){let min=Infinity,j=0;for(let i=0;i<rest.length;i+=2){const d=(rest[i]-x)**2+(rest[i+1]-y)**2;if(d<min){min=d;j=i;}}return j;}
function displacement(m,x,y){const i=node(x,y);return {x:m.pos[i]-rest[i],y:m.pos[i+1]-rest[i+1]};}
function distance(m,i,j){return Math.hypot(m.pos[i]-m.pos[j],m.pos[i+1]-m.pos[j+1]);}
function inversions(m){let inv=0;for(let i=0;i<indices.length;i+=3){const a=indices[i]*2,b=indices[i+1]*2,c=indices[i+2]*2,p=m.pos;const area=(p[b]-p[a])*(p[c+1]-p[a+1])-(p[b+1]-p[a+1])*(p[c]-p[a]);if(area<=0)inv++;}return inv;}
for(const p of PRESETS.slice(0,10).map(p=>p.kind==='jelly'?{...p,kind:'normal'}:p)){
  const m=new Mesh();m.reset(p);
  // Quick tap: down/up before the first rendering frame.
  m.press(1,0,0);m.release(1);sim(m,.08);
  assert(maxDiff(m)>.035,p.id+' visible tap');
  assert(m.shade[node(0,0)/2]<-.12,p.id+' pressure depth');
  // Material from all four sides is drawn toward the pressure point, not pushed in one direction.
  for(const [x,y] of [[.25,0],[-.25,0],[0,.25],[0,-.25]]){
    const d=displacement(m,x,y);
    assert(x*d.x+y*d.y<-.006,p.id+' convergent compression');
  }
  assert(Math.hypot(...Object.values(displacement(m,0,0)))<.0001,p.id+' centered contact does not translate');
  assert(Math.hypot(...Object.values(displacement(m,.9,.9)))<.002,p.id+' far geometry stays fixed');
  sim(m,.04);
  let prev=maxDiff(m);
  for(let i=0;i<120;i++){m.step(dt);const curr=maxDiff(m);assert(curr<=prev+.00001,p.id+' no rebound or overshoot');prev=curr;}
  sim(m,5);
  assert(maxDiff(m)<.001,p.id+' tap restoration');
  assert(Math.abs(m.shade[node(0,0)/2])<.001,p.id+' light restored');

  // Hold: displacement, affected area, and concavity continue to grow after the initial tap.
  m.reset(p);const hold=m.press(1,0,0);sim(m,.25);const early=maxDiff(m);
  const affected=()=>m.pos.reduce((n,_,i)=>i%2===0&&Math.hypot(m.pos[i]-rest[i],m.pos[i+1]-rest[i+1])>.065?n+1:n,0);
  const earlyArea=affected(), earlyShade=-m.shade[node(0,0)/2];
  sim(m,1.25);const medium=maxDiff(m),mediumArea=affected();
  sim(m,2);const deep=maxDiff(m),deepArea=affected();
  console.log(p.id,'hold displacement',early.toFixed(3),medium.toFixed(3),deep.toFixed(3),'affected nodes',earlyArea,mediumArea,deepArea);
  assert(early>.055,p.id+' initial hold deformation');
  assert(medium>early*1.18,p.id+' medium hold deepens');
  assert(deep>medium*1.08,p.id+' long hold continues deepening');
  assert(mediumArea>earlyArea*1.15 && deepArea>mediumArea*1.04,p.id+' influence expands');
  assert(-m.shade[node(0,0)/2]>earlyShade*1.12,p.id+' deeper lighting');
  assert(hold.creep>.65,p.id+' progressive creep');

  sim(m,2.5);assert(inversions(m)===0,p.id+' no saturated hold inversion');
  assert(maxDiff(m)<=p.limit+1e-6,p.id+' safe deformation cap');
  const held=maxDiff(m);
  m.release(1);let last=held;
  for(let i=0;i<180;i++){m.step(dt);assert(maxDiff(m)<=last+.00002,p.id+' no release kick');last=maxDiff(m);}
  sim(m,5);assert(maxDiff(m)<.001,p.id+' full restoration');

  // Edge press produces a visible inward silhouette displacement.
  m.reset(p);m.press(1,.75,0);sim(m,.35);
  assert(displacement(m,.75,0).x<-.05,p.id+' edge dents inward');
  const center=node(.75,0),neighbor=node(.75,.25);
  assert(distance(m,center,neighbor)<.25,p.id+' neighboring vertices converge');
  assert(inversions(m)===0,p.id+' no edge fold');
  const edgeEarly=-displacement(m,.75,0).x;
  sim(m,3);
  assert(-displacement(m,.75,0).x>edgeEarly*1.2,p.id+' edge deepens with time');
  assert(inversions(m)===0,p.id+' no sustained edge fold');

  // Moving an anchored touch still stretches locally.
  m.reset(p);const left=m.press(1,-.45,0);
  left.y=.55;sim(m,.5);
  assert(displacement(m,-.45,0).y>.10,p.id+' drag');
  const dragCreep=left.creep;sim(m,2.5);
  assert(left.creep>dragCreep+.3,p.id+' hold continues during drag');
  assert(displacement(m,-.45,0).y>.10,p.id+' prolonged drag still pulls');
  const right=m.press(2,.45,0);right.y=-.55;sim(m,.4);
  assert(displacement(m,.45,0).y<-.10,p.id+' independent second drag');
  assert(m.contacts.size===2,p.id+' two pointers');
  m.release(1);sim(m,.7);assert(m.contacts.has(2),p.id+' individual release');
  m.release(2);sim(m,5);assert(maxDiff(m)<.001,p.id+' multi restoration');
  assert(m.pos.every(Number.isFinite),p.id+' finite positions');

  // Rapid repeated presses do not stack into a jump or turn triangles inside out.
  m.reset(p);
  for(let k=0;k<12;k++){m.press(1,0,0);m.release(1);sim(m,.035);}
  assert(m.releases.length===1,p.id+' repeated touch merged');
  assert(inversions(m)===0,p.id+' no repeated-tap folds');
  console.log(p.id, 'local dent / hold / no bounce / drag / multi-touch OK');
}
const fast=new Mesh(),slow=new Mesh();fast.reset(PRESETS[1]);slow.reset(PRESETS[3]);
for(const m of [fast,slow]){m.press(1,0,0);sim(m,.5);m.release(1);}
sim(fast,.5);sim(slow,.5);
assert(maxDiff(slow)>maxDiff(fast)*3,'material recovery differentiates fast and slow');
const m=new Mesh();m.reset(PRESETS[1]);
for(let i=0;i<5;i++){const t=i*Math.PI*2/5,x=.55*Math.cos(t),y=.55*Math.sin(t);const c=m.press(i,x,y);c.x+=Math.cos(t)*.65;c.y+=Math.sin(t)*.65;}
sim(m,4);assert(m.pos.every(Number.isFinite));assert(inversions(m)===0,'no five-touch radial folds');
console.log('5 pointer stress test:',inversions(m),'inverted triangles');
// Five simultaneous, closely-spaced long presses must also remain finite and non-folding.
const close=new Mesh();close.reset(PRESETS[3]);
for(let i=0;i<5;i++){const a=i*Math.PI*2/5;close.press(i,.12*Math.cos(a),.12*Math.sin(a),1);}
sim(close,5);assert(close.pos.every(Number.isFinite));assert(inversions(close)===0,'no clustered long-press folds');
console.log('All mesh checks passed.');
