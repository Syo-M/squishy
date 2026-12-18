import { clamp, rand, reducedMotion } from "./utils.js";

// Convex Voronoi patches form a procedural brittle shell in texture coordinates.
// Patches persist as intact -> cracked -> peeled; no removed patch can crack again.
function seededRandom(seed){
  let state=seed>>>0;
  return ()=>{state=(Math.imul(state,1664525)+1013904223)>>>0;return state/4294967296;};
}
function clipHalfPlane(poly,nx,ny,c){
  const out=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],da=nx*a.x+ny*a.y-c,db=nx*b.x+ny*b.y-c;
    const ai=da<=1e-8,bi=db<=1e-8;
    if(ai)out.push(a);
    if(ai!==bi){const t=da/(da-db);out.push({x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t});}
  }
  return out;
}
class WaxModel {
  constructor(alpha,seed=(Math.random()*0xffffffff)>>>0,count=55){
    this.seed=seed;this.alpha=alpha;this.mode='wax';this.rng=seededRandom(seed);this.cells=[];this.dirty=true;
    const sites=[];
    const inBody=(x,y)=>{
      if(!alpha)return x*x+y*y<.67;
      const u=clamp(Math.round((x+1)*31.5),0,63),v=clamp(Math.round((y+1)*31.5),0,63);
      return alpha[(v*64+u)*4+3]>110;
    };
    // Stratified sites avoid giant cells and give irregular but even fragments.
    const n=count>90?16:count<40?8:10,candidates=[];
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const px=-.92+(x+.18+this.rng()*.64)*1.84/n,py=-.92+(y+.18+this.rng()*.64)*1.84/n;
      if(inBody(px,py))candidates.push({x:px,y:py});
    }
    // Preserve deterministic coverage while respecting the silhouette.
    for(const pt of candidates)sites.push(pt);
    for(let attempts=0;sites.length<count&&attempts<1600;attempts++){
      const x=this.rng()*1.84-.92,y=this.rng()*1.84-.92;
      if(inBody(x,y)&&sites.every(s=>(s.x-x)**2+(s.y-y)**2>.016))sites.push({x,y});
    }
    if(!sites.length)sites.push({x:0,y:0});
    // Limit the count only if necessary; normal assets produce ~55–65 tiles.
    for(let i=0;i<sites.length;i++){
      const p=sites[i];let poly=[{x:-1,y:-1},{x:1,y:-1},{x:1,y:1},{x:-1,y:1}];
      for(let j=0;j<sites.length&&poly.length;j++)if(i!==j){
        const q=sites[j];poly=clipHalfPlane(poly,q.x-p.x,q.y-p.y,(q.x*q.x+q.y*q.y-p.x*p.x-p.y*p.y)/2);
      }
      if(poly.length>=3)this.cells.push({x:p.x,y:p.y,poly,state:0,stress:0,threshold:.65+this.rng()*.34,tint:this.rng(),neighbors:[]});
    }
    // Adjacent cells share an edge; their borders can be drawn when either breaks.
    for(let i=0;i<this.cells.length;i++){
      const c=this.cells[i];
      c.neighbors=c.poly.map((a,k)=>{
        const b=c.poly[(k+1)%c.poly.length],mx=(a.x+b.x)/2,my=(a.y+b.y)/2,r=(mx-c.x)**2+(my-c.y)**2;
        let best=-1,err=.00004;
        for(let j=0;j<this.cells.length;j++)if(j!==i){
          const q=this.cells[j],d=Math.abs((mx-q.x)**2+(my-q.y)**2-r);
          if(d<err){err=d;best=j;}
        }
        return best;
      });
    }
    this.peeled=0;
  }
  get progress(){return this.peeled/this.cells.length;}
  get complete(){return this.peeled===this.cells.length;}
  damage(x,y,amount=1,range=.27){
    if(this.complete||amount<=0)return {cracks:0,peeled:[],changed:false};
    let cracks=0;const peeled=[];
    for(const c of this.cells){
      if(c.state===2)continue;
      const d=Math.hypot(c.x-x,c.y-y);
      if(d>range*1.35)continue;
      const weight=Math.exp(-d*d/(2*(range*.59)**2));
      c.stress+=amount*weight;
      if(c.state===0&&c.stress>=c.threshold){c.state=1;cracks++;}
      if(c.state===1&&c.stress>=c.threshold*2.05){
        c.state=2;this.peeled++;peeled.push(c);
      }
    }
    const changed=cracks>0||peeled.length>0;
    if(changed)this.dirty=true;
    return {cracks,peeled,changed};
  }
}
// Render the coating onto the original texture, not onto screen coordinates.
// Every fracture therefore follows the same deforming mesh as the toy.
class WaxPainter {
  constructor(image,model){
    this.image=image;this.model=model;this.size=512;
    this.canvas=document.createElement('canvas');this.canvas.width=this.canvas.height=this.size;
    this.overlay=document.createElement('canvas');this.overlay.width=this.overlay.height=this.size;
    this.render();
  }
  path(ctx,c){
    const s=this.size*.5;
    ctx.beginPath();for(let i=0;i<c.poly.length;i++){const v=c.poly[i],x=(v.x+1)*s,y=(v.y+1)*s;if(i)ctx.lineTo(x,y);else ctx.moveTo(x,y);}ctx.closePath();
  }
  render(){
    const out=this.canvas.getContext('2d'),o=this.overlay.getContext('2d'),s=this.size;
    out.clearRect(0,0,s,s);out.drawImage(this.image,0,0,s,s);
    if(this.model.mode==='crumble'){
      out.globalCompositeOperation='destination-out';
      for(const c of this.model.cells){if(c.state===2){this.path(out,c);out.fill();}}
      out.globalCompositeOperation='source-over';
    }else if(this.model.mode==='crust'){
      // Color and smooth the exposed soft core while preserving original silhouette.
      out.globalCompositeOperation='source-atop';
      for(const c of this.model.cells){if(c.state===2){this.path(out,c);out.fillStyle='rgba(238,190,145,.78)';out.fill();}}
      out.globalCompositeOperation='source-over';
    }
    o.clearRect(0,0,s,s);
    if(!this.model.complete){
      // Thin warm, matte coating; the base features remain visible underneath.
      for(const c of this.model.cells){
        if(c.state===2)continue;
        this.path(o,c);
        const v=Math.round(229+c.tint*20);
        o.fillStyle=this.model.mode==='wax'?'rgba('+v+','+(v-5)+','+(v-13)+','+(c.state===0?.35:.46)+')':c.state===1?'rgba(103,62,36,.12)':'rgba(255,255,255,0)';
        o.fill();
      }
      const h=s*.5;
      o.lineJoin='round';o.lineCap='round';
      for(let i=0;i<this.model.cells.length;i++){
        const c=this.model.cells[i];if(c.state===2)continue;
        for(let k=0;k<c.poly.length;k++){
          const j=c.neighbors[k],other=j>=0?this.model.cells[j]:null;
          if(!other||(c.state===0&&other.state!==2))continue;
          if(other.state===1&&i>j)continue;
          const a=c.poly[k],b=c.poly[(k+1)%c.poly.length];
          o.beginPath();o.moveTo((a.x+1)*h,(a.y+1)*h);o.lineTo((b.x+1)*h,(b.y+1)*h);
          o.strokeStyle=this.model.mode==='wax'?'rgba(255,250,233,.80)':'rgba(238,191,139,.62)';o.lineWidth=this.model.mode==='wax'?3.4:1.3;o.stroke();
          o.strokeStyle='rgba(91,70,50,.72)';o.lineWidth=this.model.mode==='wax'?1.25:.62;o.stroke();
        }
      }
      o.globalCompositeOperation='destination-in';o.drawImage(this.image,0,0,s,s);o.globalCompositeOperation='source-over';
      out.drawImage(this.overlay,0,0);
    }
    this.model.dirty=false;return this.canvas;
  }
}
class WaxParticles {
  constructor(canvas){this.canvas=canvas;this.ctx=canvas.getContext('2d');this.items=[];this.scale=1;this.mode='wax';this.pile=0;this.gravity={x:0,y:1};}
  resize(w,h,scale){this.canvas.width=w;this.canvas.height=h;this.scale=scale;this.draw();}
  clear(){this.items.length=0;this.pile=0;this.draw();}
  emit(x,y,tint){
    const reduced=reducedMotion.matches;if(reduced)return;
    for(let n=0;n<3;n++){
      if(this.items.length>=65)this.items.shift();
      this.items.push({x,y,vx:rand()*.50,vy:-.22-Math.random()*.37,age:0,life:.55+Math.random()*.48,
        size:this.mode==='wax'?.024+Math.random()*.026:.009+Math.random()*.016,angle:Math.random()*6.28,spin:rand()*7,tint});
    }
  }
  emitCrisps(x,y,amount,tint){
    if(reducedMotion.matches)return;
    for(let n=0;n<amount;n++){
      if(this.items.length>=120)this.items.shift();
      const spread=.025+Math.random()*.075,angle=Math.random()*Math.PI*2;
      const c=tint||{r:210,g:150,b:65};
      this.items.push({x:x+Math.cos(angle)*spread,y:y+Math.sin(angle)*spread,
        vx:rand()*.47,vy:-.20-Math.random()*.37,age:0,life:1.25+Math.random()*.60,
        size:.007+Math.random()*.019,angle,spin:rand()*9,tint:Math.random(),crisp:true,
        color:'rgb('+Math.round(clamp(c.r+rand()*35,122,247))+','+Math.round(clamp(c.g+rand()*28,76,205))+','+Math.round(clamp(c.b+rand()*20,30,135))+')',floor:.83+Math.random()*.10,landed:false});
    }
  }
  step(dt){
    for(const p of this.items){
      p.age+=dt;if(p.crisp&&p.landed)continue;
      p.vx+=this.gravity.x*1.8*dt;p.vy+=this.gravity.y*(p.crisp?2.7:2.1)*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.angle+=p.spin*dt;
      if(p.crisp&&p.y>=p.floor){p.y=p.floor;p.landed=true;p.life=Math.max(p.life,p.age+.45);}
    }
    this.items=this.items.filter(p=>p.age<p.life);
    return this.items.length>0;
  }
  draw(){
    const c=this.ctx;if(!c)return;const w=this.canvas.width,h=this.canvas.height,s=this.scale/2;
    c.clearRect(0,0,w,h);
    if(this.mode==='crumble'&&this.pile>0){
      const rng=seededRandom(415);const count=Math.round(190*this.pile),width=Math.sqrt(this.pile)*s*.65;
      for(let i=0;i<count;i++){const x=w/2+(rng()-.5)*2*width+this.gravity.x*s*.10,y=h/2+s*.84-(rng()**2)*s*.19*Math.sqrt(this.pile),r=s*(.010+rng()*.018);
        c.fillStyle=['#a98160','#c9a387','#d5b293','#bb9173'][i%4];c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();}
    }
    for(const p of this.items){
      c.save();c.translate(w/2+p.x*s,h/2+p.y*s);c.rotate(p.angle);c.globalAlpha=Math.min(1,(p.life-p.age)/(p.crisp?.45:.22));
      const k=p.size*s;
      if(p.crisp){
        // Tiny irregular flakes rather than big square shell fragments.
        c.fillStyle=p.color;c.beginPath();c.moveTo(-k*.98,-k*.23);c.lineTo(-k*.43,-k*.70);c.lineTo(k*.18,-k*.32);c.lineTo(k*.90,-k*.82);c.lineTo(k*.70,k*.28);c.lineTo(k*.21,k*.75);c.lineTo(-k*.64,k*.49);c.closePath();c.fill();
        c.fillStyle='rgba(255,222,143,.65)';c.beginPath();c.moveTo(-k*.50,-k*.40);c.lineTo(k*.30,-k*.15);c.lineTo(-k*.15,k*.22);c.closePath();c.fill();c.restore();continue;
      }
      c.fillStyle=this.mode==='crust'?(p.tint>.5?'#b47933':'#e6b362'):this.mode==='crumble'?'#b99170':p.tint>.5?'#e9d6b8':'#fff3d9';c.strokeStyle=this.mode==='wax'?'#bba386':'#a87b49';c.lineWidth=Math.max(.7,s*.004);
      c.beginPath();c.moveTo(-k*.84,-k*.45);c.lineTo(k*.8,-k*.78);c.lineTo(k*.50,k*.65);c.lineTo(-k*.35,k*.81);c.closePath();c.fill();c.stroke();c.restore();
    }
  }
}

export { seededRandom, WaxModel, WaxPainter, WaxParticles };
