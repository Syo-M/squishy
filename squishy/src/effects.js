import { clamp, reducedMotion } from "./utils.js";
import { seededRandom } from "./fracture.js";

// Every effect has its own scene, motion, particle motif and palette.
// Normal squishy physics is untouched: all celebration art lives on a
// pointer-transparent canvas above the real interactive texture.
const SECRET_DURATION=3.85;
const SECRET_THEMES={
 eyes:{dark:'#201330',mid:'#754067',glow:'#ffc6a2',accent:'#ffe6b6',motif:'paw',motion:'cat'},
 tongue:{dark:'#331a32',mid:'#a14b68',glow:'#ffd49b',accent:'#fff1d4',motif:'bone',motion:'dog'},
 hearts:{dark:'#4a1644',mid:'#bd537e',glow:'#ffc2e0',accent:'#fff0f7',motif:'heart',motion:'rabbit'},
 mini:{dark:'#16332d',mid:'#3f8e6f',glow:'#d1f8b8',accent:'#e6ffe7',motif:'leaf',motion:'panda'},
 ripples:{dark:'#102e51',mid:'#227d9d',glow:'#8ce9fd',accent:'#e9fbff',motif:'drop',motion:'seal'},
 dance:{dark:'#241249',mid:'#6e43b2',glow:'#fbbbf2',accent:'#bffcff',motif:'note',motion:'dance'},
 rainbow:{dark:'#221249',mid:'#70529e',glow:'#ffe39a',accent:'#fffad0',motif:'prism',motion:'jelly'},
 bubbles:{dark:'#182e53',mid:'#508ab5',glow:'#d4b5fc',accent:'#d8ffff',motif:'bubble',motion:'float'},
 feathers:{dark:'#583026',mid:'#c87f51',glow:'#fff2ae',accent:'#fff6df',motif:'feather',motion:'fly'},
 crispy:{dark:'#4a230b',mid:'#b65a1d',glow:'#ffdf73',accent:'#fff4b7',motif:'crumb',motion:'crisp'},
 jump:{dark:'#0e294d',mid:'#237ca2',glow:'#ffcf83',accent:'#d1faff',motif:'drop',motion:'fish'},
 beans:{dark:'#153c25',mid:'#5f962d',glow:'#e0fa8d',accent:'#f4ffad',motif:'bean',motion:'beans'}
};
const ease=t=>{const u=clamp(t,0,1);return 1-(1-u)**3;};
const smooth=t=>{const u=clamp(t,0,1);return u*u*(3-2*u);};
function starPath(c,x,y,r,points=4){c.beginPath();for(let i=0;i<points*2;i++){const a=i*Math.PI/points-Math.PI/2,k=i%2?r*.25:r;c[i?'lineTo':'moveTo'](x+Math.cos(a)*k,y+Math.sin(a)*k);}c.closePath();}
function heartPath(c,k){c.beginPath();c.moveTo(0,k);c.bezierCurveTo(-k*1.8,-k*.25,-k,-k*1.25,0,-k*.35);c.bezierCurveTo(k,-k*1.25,k*1.8,-k*.25,0,k);c.closePath();}
function beanPath(c,k){c.beginPath();c.moveTo(-k*.9,-k*.05);c.bezierCurveTo(-k*1.3,-k*.93,k*.28,-k*1.13,k*.88,-k*.38);c.bezierCurveTo(k*1.35,k*.31,k*.22,k*.93,-k*.43,k*.64);c.bezierCurveTo(-k*.75,k*.56,-k*.95,k*.28,-k*.9,-k*.05);c.closePath();}

class SecretVisual{
 constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.age=0;this.active=false;}
 start(def,image,alpha){
   this.def=def;this.theme=SECRET_THEMES[def[1]]||SECRET_THEMES.rainbow;this.image=image;this.alpha=alpha;
   this.age=0;this.active=true;
   const rnd=seededRandom(935+def[0].length*79+def[1].length*127);
   this.sparks=Array.from({length:88},(_,i)=>({
     a:i/88*Math.PI*2+rnd()*.44,r:.62+rnd()*.75,d:rnd()*.64,
     size:.023+rnd()*.056,hue:rnd()*360,spin:(rnd()-.5)*4,
     fall:rnd(),variant:i%6,offset:rnd()
   }));
   this.canvas.style.opacity='1';
 }
 clear(){this.active=false;this.ctx?.clearRect(0,0,this.canvas.width,this.canvas.height);this.canvas.style.opacity='';}
 resize(w,h,s){this.canvas.width=w;this.canvas.height=h;this.scale=s;}
 step(dt){if(!this.active)return false;this.age+=dt;if(this.age>=SECRET_DURATION){this.clear();return false;}return true;}
 sprite(c,x,y,size,rotation=0,sx=1,sy=1,alpha=1,filter='none'){
   if(!this.image)return;c.save();c.translate(x,y);c.rotate(rotation);c.scale(sx,sy);c.globalAlpha*=alpha;
   if(filter!=='none'&&'filter' in c)c.filter=filter;
   c.drawImage(this.image,-size/2,-size/2,size,size);c.restore();
 }
 background(c,s,w,h,t,reduced){
   const {dark,mid,glow,accent}=this.theme,phase=reduced?.6:t;
   const g=c.createRadialGradient(0,-s*.12,s*.03,0,0,Math.max(w,h)*.68);
   g.addColorStop(0,mid);g.addColorStop(.56,dark);g.addColorStop(1,'#111222');c.fillStyle=g;c.fillRect(-w/2,-h/2,w,h);
   // A broad luminous stage halo; no repetitive full-screen flashes.
   const a=c.createRadialGradient(0,-s*.08,0,0,0,s*1.05);
   a.addColorStop(0,glow+'8c');a.addColorStop(.38,glow+'30');a.addColorStop(1,glow+'00');
   c.fillStyle=a;c.fillRect(-w/2,-h/2,w,h);
   c.save();c.rotate(phase*.16);c.fillStyle=glow+'16';
   for(let i=0;i<12;i++){const angle=i*Math.PI/6;c.beginPath();c.moveTo(0,0);c.lineTo(Math.cos(angle-.056)*s*2.3,Math.sin(angle-.056)*s*2.3);c.lineTo(Math.cos(angle+.056)*s*2.3,Math.sin(angle+.056)*s*2.3);c.closePath();c.fill();}
   c.restore();
   c.strokeStyle=accent+'56';c.lineWidth=s*.008;
   for(let i=0;i<3;i++){const r=s*(.57+i*.19+Math.sin(phase*1.3+i)*.025);c.beginPath();c.ellipse(0,-s*.03,r,r*.83,phase*.17+i*.43,0,Math.PI*2);c.stroke();}
 }
 particle(c,q,s,t,reduced){
   const {motif,accent,glow}=this.theme;
   const life=reduced?.62:clamp((t-q.d)/2.8,0,1);if(!life)return;
   const speed=ease(life),spread=(.14+speed*q.r)*s;
   let x=Math.cos(q.a)*spread,y=Math.sin(q.a)*spread-s*.08;
   if(!reduced&&['feather','leaf','heart','crumb'].includes(motif))y+=s*.36*life*life;
   if(motif==='bubble'){x=Math.cos(q.a+t*.27)*spread*.86;y=-s*.86+((q.offset+(reduced?.35:t*.28))%1)*s*1.78;}
   const opacity=reduced?.8:Math.min(1,life*10,(1-life)*3.2+.05);
   const k=s*q.size*(.88+.28*Math.sin(q.offset*7+t*2));
   c.save();c.translate(x,y);c.rotate(reduced?q.a:q.a+t*q.spin);c.globalAlpha=opacity;
   const color=q.variant===0?'#ffffff':q.variant===1?accent:q.variant===2?glow:q.variant===3?'#ffdc8c':accent;
   c.fillStyle=color;c.strokeStyle=color;c.lineWidth=Math.max(1,k*.18);c.lineCap='round';c.lineJoin='round';
   // Stars accompany the characteristic motif, not the other way around.
   if(q.variant===5){starPath(c,0,0,k*1.36);c.fill();c.restore();return;}
   switch(motif){
    case 'heart':heartPath(c,k);c.fill();break;
    case 'paw':
      c.beginPath();c.ellipse(0,k*.25,k*.65,k*.52,0,0,Math.PI*2);c.fill();
      for(let i=0;i<4;i++){const a=-2.9+i*.66;c.beginPath();c.ellipse(Math.cos(a)*k*.85,Math.sin(a)*k*.88,k*.24,k*.32,a,0,Math.PI*2);c.fill();}break;
    case 'bone':
      c.fillRect(-k*.65,-k*.24,k*1.3,k*.48);
      for(const xx of [-.68,.68])for(const yy of [-.26,.26]){c.beginPath();c.arc(k*xx,k*yy,k*.36,0,Math.PI*2);c.fill();}break;
    case 'leaf':
      c.beginPath();c.ellipse(0,0,k*.50,k*1.25,-.6,0,Math.PI*2);c.fill();break;
    case 'drop':
      c.beginPath();c.moveTo(0,-k*1.25);c.bezierCurveTo(k*.6,-k*.2,k,k*.2,k*.66,k*.75);c.bezierCurveTo(k*.1,k*1.25,-k*.94,k*.81,-k*.68,k*.12);c.closePath();c.fill();break;
    case 'note':
      c.beginPath();c.ellipse(-k*.23,k*.42,k*.52,k*.37,-.25,0,Math.PI*2);c.fill();c.beginPath();c.moveTo(k*.18,k*.38);c.lineTo(k*.18,-k);c.lineTo(k*.88,-k*.72);c.stroke();break;
    case 'bubble':{
      const b=c.createRadialGradient(-k*.4,-k*.43,0,0,0,k*1.5);b.addColorStop(0,'#ffffffc0');b.addColorStop(.25,'#ddf9ff14');b.addColorStop(.77,accent+'28');b.addColorStop(1,accent+'a0');
      c.fillStyle=b;c.beginPath();c.arc(0,0,k*1.5,0,Math.PI*2);c.fill();c.strokeStyle='#ffffff99';c.stroke();break;}
    case 'prism':
      c.fillStyle='hsl('+q.hue+',92%,70%)';c.beginPath();c.moveTo(0,-k*1.25);c.lineTo(k*.75,0);c.lineTo(0,k*1.22);c.lineTo(-k*.75,0);c.closePath();c.fill();break;
    case 'feather':
      c.beginPath();c.moveTo(0,k*1.3);c.quadraticCurveTo(-k*.86,-k*.25,0,-k*1.24);c.quadraticCurveTo(k*.85,-k*.2,0,k*1.3);c.fill();c.strokeStyle=this.theme.mid;c.beginPath();c.moveTo(0,k*1.2);c.lineTo(0,-k*.72);c.stroke();break;
    case 'bean':
      c.fillStyle=q.variant===0?'#fff4b0':q.variant%2?'#b6ee67':'#80c74a';beanPath(c,k);c.fill();break;
    case 'crumb':
      c.fillStyle=q.variant%2?'#ffce61':'#df942b';c.beginPath();for(let i=0;i<7;i++){const a=i*Math.PI*2/7,r=k*(i%2?.58:1);c[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r);}c.closePath();c.fill();break;
   }
   c.restore();
 }
 scenery(c,s,t,reduced){
   const {motion,accent,glow,mid}=this.theme,phase=reduced?.6:t;
   if(motion==='seal'||motion==='fish'){
     // Curved luminous water and a visible splash under the jumping animal.
     for(let j=0;j<3;j++){c.beginPath();for(let i=0;i<=36;i++){const x=(i/18-1)*s*1.25,y=s*(.54+j*.12+.065*Math.sin(i*.35-phase*3+j));c[i?'lineTo':'moveTo'](x,y);}c.strokeStyle=j===0?'#e7ffffb3':mid+'d0';c.lineWidth=s*(.016+j*.014);c.stroke();}
     for(let j=0;j<3;j++){c.beginPath();c.ellipse(0,s*.48,s*(.25+j*.19+.05*Math.sin(phase*4)),s*(.095+j*.03),0,0,Math.PI*2);c.strokeStyle=accent+'80';c.lineWidth=s*.011;c.stroke();}
   }else if(motion==='dance'){
     // Colored spotlights and a disco floor, without strobing.
     for(let j=0;j<4;j++){const x=(j-1.5)*s*.58;c.beginPath();c.moveTo(x,-s*1.1);c.lineTo(Math.sin(phase*1.5+j)*s-.38*s,s*.63);c.lineTo(Math.sin(phase*1.5+j)*s+.38*s,s*.63);c.closePath();c.fillStyle=['#ff94c82b','#8ae9ff2b','#c6a0ff2b','#ffdb8b2b'][j];c.fill();}
     c.strokeStyle='#e0c9ff55';c.lineWidth=s*.008;for(let i=0;i<6;i++){c.beginPath();c.moveTo(-s,s*(.62+i*.09));c.lineTo(s,s*(.62+i*.09));c.stroke();}
   }else if(motion==='jelly'){
     for(let j=0;j<7;j++){c.beginPath();c.arc(0,-s*.05,s*(.59+j*.072),Math.PI*.05,Math.PI*1.96);c.strokeStyle='hsla('+((j*52+phase*38)%360)+',95%,71%,.65)';c.lineWidth=s*.019;c.stroke();}
   }else if(motion==='crisp'||motion==='beans'){
     // Gold medallion and an orbit of large, distinct sparks.
     for(let j=0;j<3;j++){const r=s*(.58+j*.15);c.beginPath();c.ellipse(0,-s*.08,r,r*.78,-phase*.20,0,Math.PI*2);c.strokeStyle=(j%2?glow:accent)+'a0';c.lineWidth=s*(j===0?.023:.009);c.stroke();}
   }else if(motion==='rabbit'){
     c.save();c.translate(0,-s*.03);c.scale(1.12,1);c.strokeStyle=accent+'70';c.lineWidth=s*.012;heartPath(c,s*.78);c.stroke();c.restore();
   }
 }
 draw(){
   const c=this.ctx;if(!c||!this.active)return;
   const w=this.canvas.width,h=this.canvas.height,s=this.scale/2||w*.45,t=this.age;
   const reduced=reducedMotion.matches,m=this.theme.motion;
   this.canvas.style.opacity=String(Math.min(1,.35+t*5,(SECRET_DURATION-t)/.38));
   c.clearRect(0,0,w,h);c.save();c.translate(w/2,h/2);
   this.background(c,s,w,h,t,reduced);this.scenery(c,s,t,reduced);
   // Back particles frame the product rather than covering it.
   for(let i=0;i<this.sparks.length;i++)if(i%3!==0)this.particle(c,this.sparks[i],s,t,reduced);

   const u=reduced?0:t,arrival=reduced?1:ease(t/.36);
   let x=0,y=-s*.04,rot=0,sx=.9+arrival*.12,sy=sx;
   switch(m){
    case 'cat':y-=Math.abs(Math.sin(u*4.8))*s*.24;rot=Math.sin(u*3.6)*.16;break;
    case 'dog':x=Math.sin(u*4)*s*.18;y-=Math.abs(Math.sin(u*5.5))*s*.18;rot=Math.sin(u*4)*.18;break;
    case 'rabbit':y-=Math.abs(Math.sin(u*5))*s*.3;sy*=1+.07*Math.sin(u*7);sx*=1-.04*Math.sin(u*7);break;
    case 'panda':rot=Math.sin(u*3)*.09;y-=Math.abs(Math.sin(u*3))*.10*s;break;
    case 'seal':y-=Math.abs(Math.sin(u*3.4))*s*.30;rot=Math.sin(u*3.4)*.26;break;
    case 'dance':x=Math.sin(u*4.2)*s*.17;rot=Math.sin(u*4.2)*.22;sy*=1+.05*Math.cos(u*8.4);break;
    case 'jelly':sx*=1+.12*Math.sin(u*5);sy*=1-.10*Math.sin(u*5);rot=Math.sin(u*2.8)*.12;break;
    case 'float':y-=s*(.05+.20*Math.abs(Math.sin(u*2.8)));rot=Math.sin(u*3)*.14;break;
    case 'fly':y-=s*(.13+.25*Math.abs(Math.sin(u*3)));x=Math.sin(u*3)*s*.19;rot=Math.sin(u*4)*.21;break;
    case 'crisp':rot=Math.sin(u*3.4)*.23;y-=Math.abs(Math.sin(u*3.6))*s*.18;sx*=1+.055*Math.sin(u*6);sy*=1-.04*Math.sin(u*6);break;
    case 'fish':x=Math.sin(u*2.3)*s*.25;y-=Math.abs(Math.sin(u*3.3))*s*.45;rot=Math.sin(u*3.3)*.34;break;
    case 'beans':rot=Math.sin(u*4)*.12;y-=Math.abs(Math.sin(u*3.6))*s*.12;break;
   }

   if(m==='panda'){
     for(let j=0;j<4;j++){const direction=j%2?1:-1,side=direction*(.63+(j>1?.17:0))*s,yy=s*(j>1?.38:.06)-Math.abs(Math.sin(u*4+j))*.13*s,sz=s*(j>1?.60:.76);
       this.sprite(c,side*arrival,yy,sz,direction*.12,1,1,arrival);}
   }
   // Hero art is drawn from the live material texture (opened pods stay open,
   // peeled wax stays peeled), not a destructive animation on the real canvas.
   c.save();c.shadowColor=this.theme.glow+'b0';c.shadowBlur=s*.085;
   const size=s*(m==='panda'?1.51:1.87);
   this.sprite(c,x,y,size,rot,sx,sy,1,m==='jelly'&&!reduced?'hue-rotate('+Math.round(u*104)+'deg)':'none');
   c.restore();

   if(m==='beans'){
     for(let j=0;j<3;j++){
       const angle=(reduced?0:u*1.85)+j*Math.PI*2/3,rx=Math.cos(angle)*s*.68,ry=Math.sin(angle)*s*.54-s*.10;
       c.save();c.translate(rx,ry);c.rotate(angle*.75);const k=s*.14;
       const g=c.createRadialGradient(-k*.32,-k*.40,0,0,0,k*1.25);g.addColorStop(0,'#ffffc9');g.addColorStop(.46,'#d6f879');g.addColorStop(1,'#75a93b');
       c.fillStyle=g;c.shadowColor='#eeff88';c.shadowBlur=s*.045;beanPath(c,k);c.fill();c.restore();
     }
   }else if(m==='fly'){
     // Sweeping, large feathers behind and around the bird.
     for(const side of [-1,1]){c.save();c.translate(side*s*.64,-s*.13);c.rotate(side*(.3+Math.sin(u*5)*.3));c.fillStyle='#fff0bba0';for(let j=0;j<4;j++){c.beginPath();c.ellipse(side*j*s*.068,j*s*.055,s*.07,s*.28,-side*(.65+j*.12),0,Math.PI*2);c.fill();}c.restore();}
   }
   for(let i=0;i<this.sparks.length;i++)if(i%3===0)this.particle(c,this.sparks[i],s,t,reduced);
   // Finish with a few larger, slow twinkles, with no flash/strobe.
   c.fillStyle=this.theme.accent;
   for(let j=0;j<6;j++){const a=j*Math.PI/3-u*.20,k=s*(.035+.015*Math.sin(u*3+j));starPath(c,Math.cos(a)*s*.93,Math.sin(a)*s*.78,k);c.fill();}
   c.restore();
 }
}
export { SecretVisual, SECRET_THEMES, SECRET_DURATION };
