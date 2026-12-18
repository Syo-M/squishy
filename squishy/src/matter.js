import { clamp } from "./utils.js";
import { seededRandom } from "./fracture.js";

// Small internal particle system; coordinates are in the undeformed texture.
// Painting into texture space makes all contents follow the outer mesh.
class MatterModel{
 constructor(kind,alpha,seed=6721){
  this.kind=kind;this.alpha=alpha;this.tilt={x:0,y:0};this.rng=seededRandom(seed);this.nodes=[];this.wave=0;this.velocity=0;this.dirty=true;
  const count=kind==='beads'?32:kind==='bubble'?18:0;
  for(let i=0;i<count;i++){
    for(let tries=0;tries<120;tries++){
      const x=(this.rng()-.5)*1.42,y=(this.rng()-.5)*1.42;
      if(this.inside(x,y)&&this.nodes.every(n=>Math.hypot(x-n.x,y-n.y)>.15)){
        this.nodes.push({x,y,ox:x,oy:y,vx:0,vy:0,r:.059+this.rng()*.044,hue:Math.floor(this.rng()*340),popped:false});break;
      }
    }
  }
 }
 inside(x,y){if(Math.abs(x)>.86||Math.abs(y)>.86)return false;if(!this.alpha)return x*x+y*y<.64;return this.alpha[(clamp(Math.round((y+1)*31.5),0,63)*64+clamp(Math.round((x+1)*31.5),0,63))*4+3]>130;}
 touch(x,y,strength=1){
   let popped=0;
   for(const n of this.nodes){
     const dx=n.x-x,dy=n.y-y,d=Math.hypot(dx,dy);
     if(n.popped||d>.32)continue;
     if(this.kind==='bubble'&&d<n.r+.15){n.popped=true;popped++;}
     else if(this.kind==='beads'){const k=(.32-d)*3*strength; n.vx+=(dx/(d+.04))*k;n.vy+=(dy/(d+.04))*k;}
   }
   if(this.kind==='liquid'||this.kind==='composite')this.velocity=clamp(this.velocity+strength*.42,-1.5,1.5);
   if(popped||this.kind!=='bubble')this.dirty=true;
   return popped;
 }
 feed(x,y){this.tilt={x,y};this.dirty=true;}
 step(dt,contacts){
  contacts=Array.from(contacts);let moving=false;
  if(this.kind==='beads'){
    for(const n of this.nodes){
      n.vx+=((n.ox-n.x)*3+this.tilt.x*.9-n.vx*4)*dt;n.vy+=((n.oy-n.y)*3+this.tilt.y*.9-n.vy*4)*dt;
      for(const c of contacts){const dx=n.x-c.ax,dy=n.y-c.ay,d=Math.hypot(dx,dy);if(d<.38){const k=(.38-d)*6*(.6+c.creep);n.vx+=dx/(d+.04)*k*dt;n.vy+=dy/(d+.04)*k*dt;}}
      const x=n.x+n.vx*dt,y=n.y+n.vy*dt;
      if(this.inside(x,y)){n.x=x;n.y=y;}else{n.vx*=-.32;n.vy*=-.32;}
      moving||=Math.abs(n.vx)+Math.abs(n.vy)>.006;
    }
  }
  if(this.kind==='liquid'||this.kind==='composite'){
    const target=this.kind==='liquid'?this.tilt.x*.40:Math.min(.26,[...contacts].reduce((s,c)=>s+c.level*(.06+c.creep*.08),0));
    this.velocity+=((target-this.wave)*20-this.velocity*5)*dt;this.wave+=this.velocity*dt;
    if(Math.abs(this.wave-target)<.002&&Math.abs(this.velocity)<.004){this.wave=target;this.velocity=0;}else moving=true;
  }
  this.dirty||=moving;return moving;
 }
 get progress(){return this.nodes.length?this.nodes.filter(n=>n.popped).length/this.nodes.length:0;}
}
class MatterPainter{
 constructor(image,model,preset){this.image=image;this.model=model;this.preset=preset;this.canvas=document.createElement('canvas');this.canvas.width=this.canvas.height=512;this.layer=document.createElement('canvas');this.layer.width=this.layer.height=512;this.render();}
 render(){
   const s=512,c=this.canvas.getContext('2d'),o=this.layer.getContext('2d'),m=this.model; c.clearRect(0,0,s,s);c.drawImage(this.image,0,0,s,s);
   o.clearRect(0,0,s,s);
   if(m.kind==='liquid'){
     const tilt=m.wave,level=s*(.56+m.tilt.y*.045);
     o.beginPath();o.moveTo(0,s);
     for(let i=0;i<=32;i++){const x=i*s/32;const y=level+tilt*(x-s/2)*.95+Math.sin(i*.35)*Math.abs(m.velocity)*9;if(i===0)o.lineTo(x,y);else o.lineTo(x,y);}
     o.lineTo(s,s);o.closePath();const g=o.createLinearGradient(0,level-s*.2,0,s);g.addColorStop(0,'rgba(115,223,255,.21)');g.addColorStop(1,'rgba(17,121,177,.38)');o.fillStyle=g;o.fill();
     o.strokeStyle='rgba(227,253,255,.70)';o.lineWidth=3;o.beginPath();o.moveTo(0,level-tilt*s*.475);o.lineTo(s,level+tilt*s*.475);o.stroke();
   }else if(m.kind==='composite'&&this.preset.regions==='cake'){
     // Cream highlights bulge along the soft layers as the pressure field grows.
     const a=Math.min(.55,Math.abs(m.wave)*1.8);
     if(a>.01){for(const y of [.40,.57,.72]){o.fillStyle='rgba(255,251,240,'+a+')';o.beginPath();o.ellipse(s*.51,s*y,s*(.26+Math.abs(m.wave)*.3),s*(.025+Math.abs(m.wave)*.06),0,0,Math.PI*2);o.fill();}}
   }
   for(const n of m.nodes){
     const x=(n.x+1)*s/2,y=(n.y+1)*s/2,r=n.r*s/2;
     if(n.popped){o.fillStyle='rgba(85,65,120,.19)';o.beginPath();o.ellipse(x,y,r*.75,r*.37,0,0,Math.PI*2);o.fill();continue;}
     const gradient=o.createRadialGradient(x-r*.3,y-r*.35,0,x,y,r);
     if(m.kind==='beads'){gradient.addColorStop(0,'hsla('+n.hue+',85%,89%,.86)');gradient.addColorStop(.5,'hsla('+n.hue+',61%,67%,.67)');gradient.addColorStop(1,'hsla('+n.hue+',60%,41%,.77)');}
     else{gradient.addColorStop(0,'rgba(255,255,255,.17)');gradient.addColorStop(.77,'rgba(213,232,255,.12)');gradient.addColorStop(1,'rgba(255,255,255,.79)');}
     o.fillStyle=gradient;o.beginPath();o.arc(x,y,r,0,Math.PI*2);o.fill();
     o.beginPath();o.arc(x-r*.20,y-r*.26,r*.45,3.25,5.05);o.strokeStyle='rgba(255,255,255,.79)';o.lineWidth=2;o.stroke();
   }
   o.globalCompositeOperation='destination-in';o.drawImage(this.image,0,0,s,s);o.globalCompositeOperation='source-over';c.drawImage(this.layer,0,0);m.dirty=false;return this.canvas;
 }
}

export { MatterModel, MatterPainter };
