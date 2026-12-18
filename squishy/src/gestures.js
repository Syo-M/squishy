import { clamp } from "./utils.js";

class GestureController {
 constructor(){this.reset();}
 reset(){this.pair=null;this.mode='tap';this.scale=1;this.angle=0;this.cx=0;this.cy=0;}
 sample(contacts){
   const a=[...contacts.entries()];
   if(a.length<2){
     this.pair=null;this.scale=1;this.angle=0;
     if(!a.length){this.mode='tap';return this;}
     const c=a[0][1],move=Math.hypot(c.x-c.startX,c.y-c.startY);
     this.mode=move>.075?'rub':c.age>.33?'hold':'tap';return this;
   }
   const [idA,p]=a[0],[idB,q]=a[1];
   if(!this.pair||this.pair.ids[0]!==idA||this.pair.ids[1]!==idB){
     this.pair={ids:[idA,idB],dx:q.x-p.x,dy:q.y-p.y,cx:(p.ax+q.ax)/2,cy:(p.ay+q.ay)/2};
   }
   const b=this.pair,d=Math.hypot(b.dx,b.dy),dx=q.x-p.x,dy=q.y-p.y;
   this.cx=b.cx;this.cy=b.cy;
   if(d<.12){this.mode='multi';this.scale=1;this.angle=0;return this;}
   this.scale=clamp(Math.hypot(dx,dy)/d,.38,1.9);
   this.angle=Math.atan2(b.dx*dy-b.dy*dx,b.dx*dx+b.dy*dy);
   this.mode=Math.abs(this.angle)>.24&&Math.abs(this.angle)>.8*Math.abs(Math.log(this.scale))?'twist':this.scale<.87?'pinch':this.scale>1.15?'stretch':'multi';
   return this;
 }
}

export { GestureController };
