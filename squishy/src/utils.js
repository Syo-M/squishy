const clamp=(v,min,max)=>Math.max(min,Math.min(max,v));
const rand=()=>Math.random()*2-1;
const reducedMotion=matchMedia('(prefers-reduced-motion: reduce)');

export { clamp, rand, reducedMotion };
