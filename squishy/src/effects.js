import { clamp, reducedMotion } from "./utils.js";
import { rest } from "./render.js";

// Shape changes applied to the actual rendered mesh, not an overlay.
// Each transform is invertible: input is mapped back to existing physics
// and material coordinates. No particles, titles, fanfares or scene changes.
const SECRET_DURATION=3.8;
const SECRET_SHAPES={
 eyes:{sx:1.35,sy:.35,dy:.29},                   // cat: flat mochi
 tongue:{sx:.54,sy:1.55,dy:-.04},               // dog: long sausage
 hearts:{sx:.83,sy:1.30,taper:.38,dy:.035},      // rabbit: stretched ears
 mini:{sx:1.31,sy:1.32},                        // panda: giant panda
 ripples:{sx:.65,sy:1.30,rot:1.10},             // seal: standing seal
 dance:{sx:1.25,sy:.68,taper:.35,dy:.09},        // axolotl: wide ruffled face
 rainbow:{sx:1.16,sy:1.13,hue:160,sat:1.38},     // bear: blue jelly
 bubbles:{sx:.69,sy:1.30,hue:-112,sat:1.4},     // axolotl: pink jelly
 feathers:{sx:.68,sy:1.05,taper:-.40,rot:-.22},  // bird: egg-shaped
 crispy:{sx:.73,sy:1.45,bend:.54,rot:-.30},      // shrimp: curled
 jump:{sx:.58,sy:1.30,rot:-1.04},               // taiyaki: stretched upright
 beans:{sx:.92,sy:2.02,hue:35,sat:1.28},        // pod: plump giant beans
};
const secretSmooth=t=>{const u=clamp(t,0,1);return u*u*(3-2*u);};
class SecretVisual{
 constructor(){this.age=0;this.active=false;this.result=new Float32Array(rest.length);this.amount=0;this.shape=null;this.fit=1;}
 start(def,alpha=null){
   this.shape=SECRET_SHAPES[def[1]];this.age=0;this.active=!!this.shape;this.amount=0;this.fit=1;
   if(!this.active||!alpha)return;
   // Fit the visible silhouette, rather than the transparent square, in the
   // playfield. Extreme changes should remain fully visible.
   this.amount=1;const p=this.params();let maxX=0,maxY=0;
   for(let j=0;j<4096;j++)if(alpha[j*4+3]>55){const v=this.transform(j%64/31.5-1,Math.floor(j/64)/31.5-1,p);maxX=Math.max(maxX,Math.abs(v.x));maxY=Math.max(maxY,Math.abs(v.y));}
   if(def[1]==='beans')for(const x of [-.7,0,.7]){const v=this.transform(x,-.49,p);maxX=Math.max(maxX,Math.abs(v.x));maxY=Math.max(maxY,Math.abs(v.y));}
   this.fit=Math.min(1,.99/Math.max(.01,maxX),.88/Math.max(.01,maxY));this.amount=0;
 }
 clear(){this.active=false;this.amount=0;this.shape=null;}
 step(dt){if(!this.active)return false;this.age+=dt;if(this.age>=SECRET_DURATION){this.clear();return false;}
   const attack=reducedMotion.matches?.28:.17,release=reducedMotion.matches?.8:.58;
   this.amount=secretSmooth(this.age/attack)*secretSmooth((SECRET_DURATION-this.age)/release);
   return true;
 }
 params(){const p=this.shape||{},t=this.amount;return {sx:1+((p.sx??1)-1)*t,sy:1+((p.sy??1)-1)*t,taper:(p.taper||0)*t,bend:(p.bend||0)*t,rot:(p.rot||0)*t,dy:(p.dy||0)*t,hue:(p.hue||0)*t,sat:1+((p.sat??1)-1)*t,fit:1+(this.fit-1)*t};}
 transform(x,y,p=this.params()){
   const u=x*p.sx*(1-p.taper*clamp(y,-1,1)),v=y*p.sy+p.bend*(x*x-.3);
   const co=Math.cos(p.rot),si=Math.sin(p.rot);
   return {x:(u*co-v*si)*p.fit,y:(u*si+v*co+p.dy)*p.fit};
 }
 inverse(x,y){
   // For taper-only or bend-only transforms the inverse is exact.
   const p=this.params(),co=Math.cos(p.rot),si=Math.sin(p.rot),v0=y/p.fit-p.dy,xx0=x/p.fit;
   const u=xx0*co+v0*si,v=-xx0*si+v0*co;
   if(p.bend){const xx=u/p.sx;return {x:xx,y:(v-p.bend*(xx*xx-.3))/p.sy};}
   const yy=v/p.sy;
   return {x:u/(p.sx*(1-p.taper*clamp(yy,-1,1))),y:yy};
 }
 positions(pos){if(!this.active)return pos;const p=this.params(),out=this.result;for(let i=0;i<pos.length;i+=2){const n=this.transform(pos[i],pos[i+1],p);out[i]=n.x;out[i+1]=n.y;}return out;}
 filter(){const p=this.params();return this.active&&((this.shape?.hue||0)||(this.shape?.sat||0))?'hue-rotate('+p.hue.toFixed(1)+'deg) saturate('+p.sat.toFixed(3)+')':'';}
}
export { SecretVisual, SECRET_SHAPES, SECRET_DURATION };
