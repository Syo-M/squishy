import { clamp, reducedMotion } from "./utils.js";

// Positions measured against the actual 512px pod: each seam lies along
// the top edge of a bulge, above (not in the center of) its press target.
class EdamameModel{
 constructor(){
   this.nodes=[
    {x:-.45,y:.025,seam:-.237,r:.169,angle:-.16},
    {x:-.008,y:.047,seam:-.184,r:.179,angle:.07},
    {x:.515,y:.008,seam:-.238,r:.169,angle:.18}
   ].map((p,i)=>({...p,id:i,open:false,value:0,velocity:0}));
   this.dirty=true;
 }
 get progress(){return this.opened/3;}
 get opened(){return this.nodes.filter(n=>n.open).length;}
 // A union of pod pocket and actual exposed bean, with a small exit margin.
 // The generous connecting strip means a finger may trace either side.
 distance(n,x,y){
   const body=Math.hypot((x-n.x)/.191,(y-n.y)/.23);
   const mouth=Math.hypot((x-n.x)/.185,(y-(n.seam-.035))/.16);
   const extendsOut=n.open||n.value>.1;
   const beanY=n.seam-.09*Math.max(n.value,n.open?1:0);
   const bean=extendsOut?Math.hypot((x-n.x)/.19,(y-beanY)/.19):Infinity;
   const bridge=extendsOut?Math.hypot((x-n.x)/.185,(y-(n.y+beanY)/2)/((n.y-beanY)/2+.13)):Infinity;
   return Math.min(body,mouth,bean,bridge);
 }
 slot(x,y){
   let best=null,score=1;
   for(const n of this.nodes){const d=this.distance(n,x,y);if(d<=score){score=d;best=n;}}
   return best;
 }
 toggle(n){n.open=!n.open;n.velocity=n.open?2.8:-3.2;this.dirty=true;return n;}
 // Per-pointer latch: holding/jitter does not chatter. Leaving and re-entering
 // any pocket toggles it again, indefinitely within the same gesture.
 createTrace(x,y){return {x,y,latch:null,direction:0,extreme:x,entry:x};}
 sample(trace,x,y){
   if(trace.latch!==null){
     const held=this.nodes[trace.latch];
     if(this.distance(held,x,y)>1.12){trace.latch=null;}
     else {
       // At the end of an intentional back-and-forth stroke, allow a
       // substantial direction reversal even before exiting the last pocket.
       const d=x-trace.entry;
       if(!trace.direction&&Math.abs(d)>.075){trace.direction=Math.sign(d);trace.extreme=x;}
       if(trace.direction){
         if((x-trace.extreme)*trace.direction>0)trace.extreme=x;
         else if((trace.extreme-x)*trace.direction>.115){
           trace.direction=-trace.direction;trace.entry=x;trace.extreme=x;
           return this.toggle(held);
         }
       }
       return null;
     }
   }
   const n=this.slot(x,y);if(!n)return null;
   trace.latch=n.id;trace.direction=0;trace.extreme=trace.entry=x;
   return this.toggle(n);
 }
 // Interpolate sparse pointer events so very fast swipes do not jump over beans.
 traceTo(trace,x,y){
   const sx=trace.x,sy=trace.y,steps=Math.max(1,Math.min(300,Math.ceil(Math.hypot(x-sx,y-sy)/.024)));
   const changed=[];
   for(let i=1;i<=steps;i++){
     const n=this.sample(trace,sx+(x-sx)*i/steps,sy+(y-sy)*i/steps);
     if(n)changed.push({node:n,open:n.open});
   }
   trace.x=x;trace.y=y;return changed;
 }
 keyboard(){return this.toggle(this.nodes.find(n=>!n.open)||this.nodes[0]);}
 step(dt){
   let moving=false;
   for(const n of this.nodes){
     const target=n.open?1:0,speed=reducedMotion.matches?22:34;
     n.velocity+=((target-n.value)*speed*speed-n.velocity*speed*1.55)*dt;
     n.value=clamp(n.value+n.velocity*dt,0,1.04);
     if(Math.abs(target-n.value)<.003&&Math.abs(n.velocity)<.02){if(n.value!==target){n.value=target;this.dirty=true;}n.velocity=0;}
     else moving=true;
   }this.dirty||=moving;return moving;
 }
}

class EdamamePainter{
 constructor(image,model){this.image=image;this.model=model;this.canvas=document.createElement('canvas');this.canvas.width=this.canvas.height=512;this.render();}
 render(){
   const c=this.canvas.getContext('2d'),s=512;c.clearRect(0,0,s,s);
   const active=this.model.nodes.some(n=>n.value>.008);
   if(!active){
     c.drawImage(this.image,0,0,s,s);
     this.model.dirty=false;return this.canvas;
   }

   // Draw the beans FIRST. The photograph of the pod is composited on top,
   // hiding the tucked-in lower part with its real silhouette. No separate
   // hole, ellipse, rim, outline or socket is drawn.
   c.save();c.translate(s/2,s/2);c.scale(s/2,s/2);
   for(const n of this.model.nodes){
     const t=clamp(n.value,0,1);if(t<.008)continue;
     const {x,seam,r,angle}=n;
     c.save();c.translate(x,seam);c.rotate(angle);
     // The lower end stays inside the pod; the same bean slides out from
     // behind the edge on opening and disappears behind it on closing.
     const rx=r*(.68+.27*t),ry=r*(.60+.14*t);
     const by=.106-.187*t;
     c.translate(0,by);c.rotate(-angle*.35);
     c.globalAlpha=Math.min(1,t*8);
     const g=c.createRadialGradient(-rx*.34,-ry*.44,.008,0,.025,rx*1.2);
     g.addColorStop(0,'#d5e797');g.addColorStop(.28,'#b7d674');g.addColorStop(.62,'#94bc48');g.addColorStop(.88,'#759f35');g.addColorStop(1,'#527327');
     c.fillStyle=g;c.beginPath();
     c.moveTo(-rx*.91,-ry*.16);
     c.bezierCurveTo(-rx*1.03,-ry*.69,-rx*.44,-ry*1.04,rx*.19,-ry*.96);
     c.bezierCurveTo(rx*.74,-ry*.93,rx*1.04,-ry*.48,rx*.97,ry*.15);
     c.bezierCurveTo(rx*.88,ry*.69,rx*.42,ry*.99,rx*.04,ry*.90);
     c.bezierCurveTo(-rx*.12,ry*.84,-rx*.43,ry*1.02,-rx*.68,ry*.65);
     c.bezierCurveTo(-rx*.94,ry*.38,-rx*1.02,ry*.05,-rx*.91,-ry*.16);
     c.fill();
     c.strokeStyle='rgba(221,239,155,.45)';c.lineWidth=.009;c.lineCap='round';
     c.beginPath();c.moveTo(-rx*.70,-ry*.30);c.quadraticCurveTo(-rx*.36,-ry*.79,rx*.13,-ry*.80);c.stroke();
     c.restore();
   }
   c.restore();

   // Use only the real pod pixels for the foreground. A localized vertical
   // deformation lowers the upper contour a few pixels at each emerging
   // bean, while gently flattening its corresponding pocket. The smooth
   // weights keep the original silhouette continuous between pockets.
   for(let i=0;i<s;i+=2){
     const x=(i+1)/256-1;
     let squeeze=0,anchor=0,edgeShift=0;
     for(const n of this.model.nodes){
       const t=clamp(n.value,0,1);
       const v=Math.exp(-Math.pow((x-n.x)/.25,2))*t;
       squeeze+=v;anchor+=v*(n.seam+1)*256;
       edgeShift+=Math.exp(-Math.pow((x-n.x)/.135,2))*t;
     }
     anchor/=Math.max(squeeze,.00001);
     const scale=1-.12*Math.min(1,squeeze);
     const shift=5.5*Math.min(1,edgeShift);
     c.drawImage(this.image,i,0,2,512,i,anchor*(1-scale)+shift,2,512*scale);
   }
   this.model.dirty=false;return this.canvas;

 }
}
export { EdamameModel, EdamamePainter };
