import { clamp } from "./utils.js";

// No iOS switch hack: Safari does not provide a reliable arbitrary-vibration API.
// Never describe the API's boolean return value as physical feedback confirmation.
class HapticFeedback{
 constructor(navigatorLike,clock=()=>performance.now()){
   this.nav=navigatorLike;this.clock=clock;this.supported=typeof navigatorLike?.vibrate==='function';this.enabled=this.supported;this.next=-Infinity;this.lastHold=-Infinity;
 }
 pulse(pattern,{force=false}={}){
   if(!this.enabled||!this.supported)return false;
   const now=this.clock();if(!force&&now<this.next)return false;
   try{const ok=this.nav.vibrate(pattern);this.next=now+Math.max(40,Array.isArray(pattern)?pattern.reduce((n,v)=>n+v,0):pattern);return ok!==false;}catch{return false;}
 }
 hold(pressure,creep){
   const now=this.clock(),interval=180-50*clamp(pressure,0,1)-40*clamp(creep,0,1);
   if(now-this.lastHold<interval)return false;
   const ok=this.pulse(Math.round(38+45*pressure+20*creep));
   if(ok)this.lastHold=now;return ok;
 }
 stop(){if(this.supported&&Number.isFinite(this.next))try{this.nav.vibrate(0);}catch{}this.next=-Infinity;this.lastHold=-Infinity;}
}
function pointerPressure(contact,event){
 const pressure=Number(event.pressure);
 if(!Number.isFinite(pressure)||pressure<=0)return contact?.targetPressure??.5;
 // A default .5 from Pointer Events must not override a real Touch.force.
 if(event.pointerType==='touch'&&Math.abs(pressure-.5)<.001&&contact?.touchForce)return contact.targetPressure;
 return clamp(pressure,.05,1);
}
function touchForce(contact,force){
 const f=Number(force);if(!Number.isFinite(f)||f<=0||f>1)return false;
 // Touch.force=0 is unspecified; devices without a real sensor often return 0.
 contact.touchForce=true;contact.targetPressure=clamp(f,.05,1);return true;
}
export { HapticFeedback, pointerPressure, touchForce };
