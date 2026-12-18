import { clamp } from "./utils.js";

// Crisp crumbs are disposable feedback, never damage to the original
// texture. Unlike wax there are no cracked cells, depleted area or threshold.
class CrispCoating{
 constructor(alpha){this.alpha=alpha;}
 sample(x,y){
   if(!this.alpha)return Math.hypot(x,y)<.8?{x,y,r:202,g:139,b:55}:null;
   const u=Math.round((x+1)*31.5),v=Math.round((y+1)*31.5);
   let best=null,dist=Infinity;
   for(let dy=-2;dy<=2;dy++)for(let dx=-2;dx<=2;dx++){
     const xx=u+dx,yy=v+dy;
     if(xx<0||xx>63||yy<0||yy>63)continue;
     const i=(yy*64+xx)*4,[r,g,b,a]=this.alpha.subarray(i,i+4);
     const sx=xx/31.5-1,sy=yy/31.5-1;
     // Red/orange tail is distinct from toasted panko.
     if(a<100||(sx>.47&&r>g*1.42&&r>b*1.4)||sx>.71)continue;
     const d=dx*dx+dy*dy;if(d<dist){dist=d;best={x:sx,y:sy,r,g,b};}
   }return best;
 }
 press(x,y,intensity){
   const p=this.sample(x,y);if(!p)return null;
   const energy=clamp(intensity,.2,1.25);
   return {...p,energy,count:Math.round(2+energy*7)};
 }
}
export { CrispCoating };
