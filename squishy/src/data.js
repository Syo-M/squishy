import { clamp } from "./utils.js";

const PRESETS = [
  {id:'cat', name:'もちねこ', short:'ねこ', label:'もちもち', color:'#e9d9c9', light:'#fcf6ed', accent:'#9a765a', soft:1.0, creepTime:1.55, spring:64, damp:11, radius:.49, press:.17, stretch:.70, limit:.44, tone:205},
  {id:'dog', name:'こむぎいぬ', short:'いぬ', label:'むにむに', color:'#f0ddbb', light:'#fff7e9', accent:'#b9894d', soft:.82, creepTime:1.85, spring:87, damp:12, radius:.43, press:.15, stretch:.69, limit:.42, tone:230},
  {id:'rabbit', name:'ふわうさ', short:'うさぎ', label:'ふわふわ', color:'#e8dce9', light:'#fcf5fc', accent:'#967d9d', soft:1.15, creepTime:1.40, spring:49, damp:12, radius:.50, press:.20, stretch:.52, limit:.44, tone:268},
  {id:'panda', name:'のんびりパンダ', short:'パンダ', label:'低反発', color:'#dcdfda', light:'#f7f8f1', accent:'#7b8777', soft:1.17, creepTime:2.15, spring:20, damp:14, radius:.55, press:.22, stretch:.55, limit:.47, tone:145},
  {id:'seal', kind:'jelly', jellyFlex:1.04, name:'ぷるアザラシ', short:'アザラシ', label:'ぷるぷる', color:'#d9e7ec', light:'#f3faff', accent:'#779eac', soft:1.06, creepTime:1.25, spring:105, damp:6.2, radius:.46, press:.18, stretch:.78, limit:.49, tone:275},
  {id:'axolotl', name:'ぽよウーパ', short:'ウーパ', label:'ぽよぽよ', color:'#f2d6cf', light:'#fff4ef', accent:'#cc8e83', soft:1.13, creepTime:1.45, spring:78, damp:7.5, radius:.47, press:.19, stretch:.77, limit:.48, tone:245},
  {id:'jelly-bear', kind:'jelly', jellyFlex:1.20, name:'はちみつゼリーくま', short:'ゼリーくま', label:'ゼリー', color:'#efe1be', light:'#fffaed', accent:'#c28b38', soft:1.04, creepTime:1.55, spring:75, damp:9, radius:.46, press:.18, stretch:.79, limit:.45, tone:280},
  {id:'jelly-axolotl', kind:'jelly', jellyFlex:1.43, name:'ぷるぷるゼリーウーパ', short:'ゼリーウーパ', label:'ゼリー', color:'#d9e4ed', light:'#f5fcff', accent:'#799fbd', soft:1.11, creepTime:1.35, spring:81, damp:8, radius:.46, press:.19, stretch:.78, limit:.47, tone:320},
  {id:'wax-bird', kind:'wax', name:'パリパリことり', short:'パリことり', label:'パリパリ', color:'#f3ddc9', light:'#fff7ed', accent:'#c28f66', soft:1.13, creepTime:1.40, spring:49, damp:12, radius:.50, press:.20, stretch:.60, limit:.44, tone:258}
];
// Original material tuning is retained for the nine remaining animal presets.
const EXTRA_PRESETS = [
 {id:'ebi-fry',name:'サクサクエビフライ',short:'エビフライ',label:'サクサク',kind:'crispy',category:'food',material:'crispy',color:'#f1dfbf',light:'#fff9ed',accent:'#c58c46',soft:.86,creepTime:1.18,spring:82,damp:13,radius:.43,press:.17,stretch:.55,limit:.39,tone:230},
 {id:'taiyaki',name:'もちもちたい焼き',short:'たい焼き',label:'皮とあんこ',kind:'composite',category:'food',material:'sticky',regions:'taiyaki',color:'#ecd9b9',light:'#fff8eb',accent:'#b28145',soft:.94,creepTime:1.65,spring:55,damp:12,radius:.47,press:.18,stretch:.67,limit:.43,tone:179},
 {id:'edamame',name:'ぷちぷち枝豆',short:'枝豆',label:'ぷちぷち・豆',kind:'edamame',category:'food',material:'bubble',color:'#dfe9c8',light:'#f8fcef',accent:'#7c9a49',soft:.94,creepTime:1.5,spring:78,damp:12,radius:.42,press:.18,stretch:.45,limit:.36,tone:280},
];
const isJelly=p=>p?.kind==='jelly'||p?.kind==='liquid';
const isShatter=p=>['wax','crust'].includes(p?.kind);
const canTilt=p=>isJelly(p)||['beads','crust','wax'].includes(p?.kind);
const hasMatter=p=>['beads','liquid','bubble','composite'].includes(p?.kind);
const materialType=p=>p?.material||(p?.kind==='jelly'?'jelly':p?.kind==='wax'?'wax':p?.id==='rabbit'||p?.id==='panda'?'foam':'silicone');
// Region mapping on original texture coordinates, not screen coordinates.
// mask resampled from alpha and RGB in imageFor; fallback zones for pure tests.
function regionHardness(p,x,y,mask){
 if(!p.regions)return 1;
 if(mask){const i=(clamp(Math.round((y+1)*31.5),0,63)*64+clamp(Math.round((x+1)*31.5),0,63));return mask[i]||1;}
 if(p.regions==='cake')return y<-.42?.55:y<-.12?1.25:1;
 if(p.regions==='taiyaki')return .67+Math.max(0,.50-Math.abs(x)*.4);
 return .84+Math.max(0,.3-Math.abs(x)*.25);
}
function regionMask(p,pixels){
 if(!p.regions||!pixels)return null;
 const m=new Float32Array(4096);
 for(let i=0;i<m.length;i++){
   const x=(i%64)/31.5-1,y=Math.floor(i/64)/31.5-1,r=pixels[i*4],g=pixels[i*4+1],b=pixels[i*4+2];
   let f=regionHardness(p,x,y,null);
   if(p.regions==='cake'){
     // Red fruit is harder; near-white cream is much more yielding; golden sponge lies between.
     f=(r>g*1.32&&r>b*1.25&&y<-.15)?.55:(Math.min(r,g,b)>155&&Math.max(r,g,b)-Math.min(r,g,b)<44)?1.32:1.02;
   }
   if(p.regions==='tonkatsu')f=.78+Math.max(0,.27-Math.abs(y)*.23);
   m[i]=f;
 }
 return m;
}

PRESETS.push(...EXTRA_PRESETS);

export { PRESETS, EXTRA_PRESETS, isJelly, isShatter, canTilt, hasMatter, materialType, regionHardness, regionMask };
