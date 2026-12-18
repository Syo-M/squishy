import { clamp, reducedMotion } from "./utils.js";
import { PRESETS, regionHardness, isJelly } from "./data.js";
import { N, SIDE, COUNT, rest, indices } from "./render.js";
import { JellyDynamics } from "./sensor.js";
import { GestureController } from "./gestures.js";

// A press is a local dimple, NOT a kick to the whole sprite.
// Every active finger creates an independent, radially convergent displacement
// field; released fingers decay smoothly without spring overshoot.
class Mesh {
  constructor(){
    this.pos=new Float32Array(rest);this.shade=new Float32Array(COUNT);
    this.contacts=new Map();this.releases=[];this.energy=0;this.p=PRESETS[0];this.jelly=new JellyDynamics();this.gesture=new GestureController();this.history=[];this.regionMask=null;
  }
  reset(p,mask=null){this.regionMask=mask;this.history=[];this.gesture.reset();this.p=p;this.pos.set(rest);this.shade.fill(0);this.contacts.clear();this.releases.length=0;this.energy=0;this.jelly.reset();}
  press(id,x,y,pressure=.5,ax=x,ay=y){
    // Re-pressing the same area continues the dent rather than stacking pulses.
    let level=.62,creep=0;
    this.releases=this.releases.filter(c=>{
      if(Math.hypot(c.ax-ax,c.ay-ay)<.18){level=Math.max(level,c.level);creep=Math.max(creep,c.creep*c.level);return false;}
      return true;
    });
    const time=Date.now();this.history=this.history.filter(h=>time-h.time<20000);
    const memory=Math.min(.16,this.history.reduce((n,h)=>n+(.045*Math.exp(-(time-h.time)/7500))*Math.exp(-((h.x-ax)**2+(h.y-ay)**2)/.10),0));
    this.history.push({x:ax,y:ay,time});if(this.history.length>24)this.history.shift();
    const c={ax,ay,memory,startX:x,startY:y,x,y,pressure:clamp(pressure,.05,1),targetPressure:clamp(pressure,.05,1),age:0,level,creep,dragX:0,dragY:0};
    this.contacts.set(id,c);
    if(isJelly(this.p))this.jelly.impulse(-ax,-ay,.48);
    return c;
  }
  release(id,cancel=false){
    const c=this.contacts.get(id);if(!c)return;
    this.contacts.delete(id);
    if(cancel)return;
    this.releases.push(c);
    if(isJelly(this.p))this.jelly.impulse(c.ax+c.dragX,c.ay+c.dragY,.35+c.creep*.50);
    if(this.releases.length>5)this.releases.shift();
  }
  clearContacts(){this.contacts.clear();this.releases.length=0;this.gesture.reset();}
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
    const recovery=(p.recovery||clamp(p.spring/p.damp*1.22,1.6,18))*(reduce?1.35:1);
    const dragEase=1-Math.exp(-dt*(p.kind==='sticky'?12:24));
    this.gesture.sample(this.contacts);
    for(const c of this.contacts.values()){
      c.age+=dt;c.level+=(1-c.level)*pressEase;c.pressure+=(c.targetPressure-c.pressure)*(1-Math.exp(-dt*30));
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
      const pressureFactor=.82+.36*c.pressure;
      const sigma=p.radius*.60*(1+.95*creep)*(1+c.memory*.18)*pressureFactor;
      const coreSigma=sigma*(.59+.08*creep);
      const dragSigma=p.radius*(1+.27*creep);
      return {c,creep,sigma,
        localInv:1/(2*sigma*sigma),coreInv:1/(2*coreSigma*coreSigma),
        dragInv:1/(2*dragSigma*dragSigma),
        contraction:baseContraction+(1-baseContraction)*.47*creep,
        localSoft:regionHardness(p,c.ax,c.ay,this.regionMask)*(1+c.memory),
        force:(.43+.86*c.pressure)*c.level*scale,
        nx:mag>.01?c.ax/mag:0,ny:mag>.01?c.ay/mag:0,
        edge:t*t*(3-2*t)};
    });
    const jelly=isJelly(p),jellyMoving=jelly&&this.jelly.step(dt,p,reduce);
    let energy=0;
    for(let i=0,j=0;i<a.length;i+=2,j++){
      const x=rest[i],y=rest[i+1];let tx=0,ty=0,light=0,coverage=0;
      for(const {c,creep,sigma,localInv,coreInv,dragInv,contraction,force,nx,ny,edge,localSoft} of fields){
        const dx=x-c.ax,dy=y-c.ay,r2=dx*dx+dy*dy;
        const local=Math.exp(-r2*localInv);
        const core=Math.exp(-r2*coreInv);
        const reach=Math.exp(-r2*dragInv);
        // Material on ALL sides moves toward the pressed point.
        const regionFactor=p.regions?(.85+.15*regionHardness(p,x,y,this.regionMask)):1;
        const squeeze=clamp(contraction*localSoft*regionFactor,0,.94)*local*force;
        tx-=dx*squeeze;ty-=dy*squeeze;
        // A positive annulus approximates displaced volume outside the dimple.
        // It increases with creep rather than launching the object.
        const r=Math.sqrt(r2),ring=Math.exp(-((r/sigma-2.28)**2)/.35);
        const bulge=ring*force*(.007+.061*creep)*(p.kind==='liquid'?1.8:1)*localSoft;
        tx+=dx/(r+.1)*bulge;ty+=dy/(r+.1)*bulge;
        if(p.regions==='cake'){const cream=clamp((regionFactor-.99)*12,0,1);tx+=Math.sign(x)*cream*bulge*.75;}
        if(p.kind==='sticky'&&c.dragX*c.dragX+c.dragY*c.dragY>.05){const neck=Math.exp(-r2/(sigma*sigma*.65));tx+=c.dragX*neck*.13*force;ty+=c.dragY*neck*.13*force;}
        // A press near the edge also dents the silhouette toward the interior.
        // Central presses do not translate the whole toy.
        const indent=p.press*.88*(1+.95*creep)*edge*core*force*localSoft;
        tx-=nx*indent;ty-=ny*indent;
        // Preserve the separate pull/drag interaction with the wider elastic field.
        tx+=c.dragX*reach*p.stretch*force*localSoft;
        ty+=c.dragY*reach*p.stretch*force*localSoft;
        coverage+=reach*force;
        // Soft concavity lighting: center shadow and subtle, directional rim light.
        // This disambiguates a surface dimple from mere planar scaling.
        const rim=Math.max(0,local-core);
        const direction=clamp((dx+dy)/(sigma*1.6),-1,1);
        light+=(-.29*(1+.52*creep)*core + rim*(.055+.055*direction)*(1+.23*creep))*force;
      }
      // Overlapping fingers must not multiply compression indefinitely.
      const normalization=1+Math.max(0,coverage-(fields.length===1?1.3:.95))*1.35;
      tx/=normalization;ty/=normalization;
      const g=this.gesture;
      if(this.contacts.size>1&&['pinch','stretch','twist'].includes(g.mode)){
        const dx=x-g.cx,dy=y-g.cy,r2=dx*dx+dy*dy,w=Math.exp(-r2/.68)*scale;
        const angle=clamp(g.angle,-.95,.95)*.23,stretch=clamp(g.scale-1,-.45,.55)*.24;
        tx+=(dx*stretch-dy*angle)*w;ty+=(dy*stretch+dx*angle)*w;
      }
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
    // Maintain mesh orientation under difficult multi-finger/region combinations.
    // Only back off if the candidate topology is actually folded.
    for(let retry=0;retry<6;retry++){
      let folded=false;
      for(let k=0;k<indices.length;k+=3){const i=indices[k]*2,j=indices[k+1]*2,k2=indices[k+2]*2;
        if((a[j]-a[i])*(a[k2+1]-a[i+1])-(a[j+1]-a[i+1])*(a[k2]-a[i])<.00008){folded=true;break;}}
      if(!folded)break;for(let i=0;i<a.length;i++)a[i]=rest[i]+(a[i]-rest[i])*.78;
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

export { Mesh, meshPoint };
