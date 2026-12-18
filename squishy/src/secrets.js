const SECRET_DEFS={
 cat:['ぺったんこねこ','eyes','#d8a884'],dog:['なが〜いわんこ','tongue','#e8a2a3'],rabbit:['のびのびうさぎ','hearts','#c9a7dc'],
 panda:['巨大パンダ','mini','#cdcac6'],seal:['たてのびアザラシ','ripples','#89c8df'],axolotl:['ワイドウーパ','dance','#f3aeb7'],
 'jelly-bear':['青いゼリーくま','rainbow','#eec26d'],'jelly-axolotl':['ピンクゼリーウーパ','bubbles','#9ec7ea'],
 'wax-bird':['たまごことり','feathers','#f1bf85'],
 'ebi-fry':['くるんとエビフライ','crispy','#f3c56e'],taiyaki:['縦長たい焼き','jump','#d9a66b'],edamame:['むっちり枝豆','beans','#a8c45c'],
};
class SecretEngine{
 constructor({storage=null,rng=Math.random,clock=()=>Date.now(),probability=.01,cooldown=15000}={}){
   this.storage=storage;this.rng=rng;this.clock=clock;this.probability=probability;this.cooldown=cooldown;this.last=-Infinity;this.active=false;this.data={};
   try{const raw=JSON.parse(storage?.getItem('momi.secrets.v1')||'{}');for(const id of Object.keys(SECRET_DEFS)){const v=raw?.[id];if(v&&Number.isInteger(v.count)&&v.count>0)this.data[id]={count:v.count,first:Number(v.first)||0,last:Number(v.last)||0};}}catch{}
 }
 begin(){if(!this.active)this.active=true;}
 end(id,{cancel=false}={}){
   if(!this.active)return null;this.active=false;
   if(cancel||!SECRET_DEFS[id]||this.clock()-this.last<this.cooldown||this.rng()>=this.probability)return null;
   const t=this.clock(),old=this.data[id];this.last=t;this.data[id]={count:(old?.count||0)+1,first:old?.first||t,last:t};this.save();
   return SECRET_DEFS[id];
 }
 cancel(){this.active=false;}
 save(){try{this.storage?.setItem('momi.secrets.v1',JSON.stringify(this.data));}catch{}}
 reset(){this.data={};this.save();this.cancel();}
 replay(id){return this.data[id]?SECRET_DEFS[id]:null;}
}

export { SecretEngine, SECRET_DEFS };
