const N=32, SIDE=N+1, COUNT=SIDE*SIDE;
const rest=new Float32Array(COUNT*2), uv=new Float32Array(COUNT*2), indices=new Uint16Array(N*N*6);
for(let y=0;y<=N;y++)for(let x=0;x<=N;x++){
  const i=(y*SIDE+x)*2;
  rest[i]=x/N*2-1;rest[i+1]=y/N*2-1;uv[i]=x/N;uv[i+1]=y/N;
}
for(let y=0,k=0;y<N;y++)for(let x=0;x<N;x++){
  const a=y*SIDE+x,b=a+1,c=a+SIDE,d=c+1;
  indices.set([a,b,c,b,d,c],k);k+=6;
}

function shader(gl,type,src){
  const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const m=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(m);}
  return s;
}
class GLRenderer {
  constructor(canvas){
    const gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:true,antialias:true,depth:false,preserveDrawingBuffer:false});
    if(!gl)throw Error('WebGL unavailable');
    this.gl=gl;
    const vs=shader(gl,gl.VERTEX_SHADER,`
      attribute vec2 a_position;attribute vec2 a_uv;attribute float a_shade;
      uniform vec2 u_scale;varying vec2 v_uv;varying float v_shade;
      void main(){v_uv=a_uv;v_shade=a_shade;gl_Position=vec4(a_position.x*u_scale.x,-a_position.y*u_scale.y,0.0,1.0);}
    `);
    const fs=shader(gl,gl.FRAGMENT_SHADER,`
      precision mediump float;uniform sampler2D u_tex;varying vec2 v_uv;varying float v_shade;
      void main(){
        vec4 tex=texture2D(u_tex,v_uv);
        vec3 rgb=tex.rgb*(1.0+min(v_shade,0.0));
        rgb=mix(rgb,vec3(tex.a),max(v_shade,0.0));
        gl_FragColor=vec4(rgb,tex.a);
      }
    `);
    const program=this.program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
    gl.deleteShader(vs);gl.deleteShader(fs);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    this.pos=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.pos);gl.bufferData(gl.ARRAY_BUFFER,rest.byteLength,gl.DYNAMIC_DRAW);
    const loc=gl.getAttribLocation(program,'a_position');gl.enableVertexAttribArray(loc);gl.vertexAttribPointer(loc,2,gl.FLOAT,false,0,0);
    this.uv=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.uv);gl.bufferData(gl.ARRAY_BUFFER,uv,gl.STATIC_DRAW);
    const uvloc=gl.getAttribLocation(program,'a_uv');gl.enableVertexAttribArray(uvloc);gl.vertexAttribPointer(uvloc,2,gl.FLOAT,false,0,0);
    this.shade=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,this.shade);gl.bufferData(gl.ARRAY_BUFFER,COUNT*4,gl.DYNAMIC_DRAW);
    const shadeLoc=gl.getAttribLocation(program,'a_shade');gl.enableVertexAttribArray(shadeLoc);gl.vertexAttribPointer(shadeLoc,1,gl.FLOAT,false,0,0);
    this.index=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,this.index);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,indices,gl.STATIC_DRAW);
    this.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,this.texture);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    this.scale=gl.getUniformLocation(program,'u_scale');
  }
  setImage(img){const g=this.gl;g.bindTexture(g.TEXTURE_2D,this.texture);g.texImage2D(g.TEXTURE_2D,0,g.RGBA,g.RGBA,g.UNSIGNED_BYTE,img);}
  resize(w,h,s){const g=this.gl;g.viewport(0,0,w,h);g.uniform2f(this.scale,s/w,s/h);}
  draw(pos,shade){
    const g=this.gl;g.clearColor(0,0,0,0);g.clear(g.COLOR_BUFFER_BIT);
    g.bindBuffer(g.ARRAY_BUFFER,this.pos);g.bufferSubData(g.ARRAY_BUFFER,0,pos);
    g.bindBuffer(g.ARRAY_BUFFER,this.shade);g.bufferSubData(g.ARRAY_BUFFER,0,shade);
    g.drawElements(g.TRIANGLES,indices.length,g.UNSIGNED_SHORT,0);
  }
  destroy(){const g=this.gl;g.deleteTexture(this.texture);g.deleteBuffer(this.pos);g.deleteBuffer(this.uv);g.deleteBuffer(this.shade);g.deleteBuffer(this.index);g.deleteProgram(this.program);}
}

// Canvas fallback preserves mesh deformation, using a coarser mesh on low-end devices.
class CanvasRenderer {
  constructor(canvas){this.ctx=canvas.getContext('2d');if(!this.ctx)throw Error('Canvas unavailable');}
  setImage(img){this.img=img;}
  resize(w,h,s){this.w=w;this.h=h;this.s=s;}
  draw(pos,shade){
    const ctx=this.ctx,img=this.img;
    ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,this.w,this.h);
    if(!img)return;
    const n=8,step=N/n,sw=img.width,sh=img.height,half=this.s/2;
    const pt=(x,y)=>{const i=(y*SIDE+x)*2;return [this.w/2+pos[i]*half,this.h/2+pos[i+1]*half];};
    function tri(c,s,t,lighting){
      const [u0,v0]=s[0],[u1,v1]=s[1],[u2,v2]=s[2], [x0,y0]=t[0],[x1,y1]=t[1],[x2,y2]=t[2];
      const den=(u1-u0)*(v2-v0)-(u2-u0)*(v1-v0);
      const a=((x1-x0)*(v2-v0)-(x2-x0)*(v1-v0))/den;
      const b=((y1-y0)*(v2-v0)-(y2-y0)*(v1-v0))/den;
      const c1=((x2-x0)*(u1-u0)-(x1-x0)*(u2-u0))/den;
      const d=((y2-y0)*(u1-u0)-(y1-y0)*(u2-u0))/den;
      c.save();c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.lineTo(x2,y2);c.closePath();c.clip();
      c.setTransform(a,b,c1,d,x0-a*u0-c1*v0,y0-b*u0-d*v0);c.drawImage(img,0,0);
      if(Math.abs(lighting)>.003){
        c.setTransform(1,0,0,1,0,0);c.globalCompositeOperation='source-atop';
        c.fillStyle=lighting<0?'rgba(0,0,0,'+(-lighting)+')':'rgba(255,255,255,'+lighting+')';
        c.fillRect(Math.min(x0,x1,x2)-1,Math.min(y0,y1,y2)-1,Math.max(x0,x1,x2)-Math.min(x0,x1,x2)+2,Math.max(y0,y1,y2)-Math.min(y0,y1,y2)+2);
      }
      c.restore();
    }
    for(let y=0;y<n;y++)for(let x=0;x<n;x++){
      const a=pt(x*step,y*step),b=pt((x+1)*step,y*step),c=pt(x*step,(y+1)*step),d=pt((x+1)*step,(y+1)*step);
      const s0=[x/n*sw,y/n*sh],s1=[(x+1)/n*sw,y/n*sh],s2=[x/n*sw,(y+1)/n*sh],s3=[(x+1)/n*sw,(y+1)/n*sh];
      const i=(y*step)*SIDE+x*step, j=i+step,k=i+step*SIDE,l=k+step;
      tri(ctx,[s0,s1,s2],[a,b,c],(shade[i]+shade[j]+shade[k])/3);
      tri(ctx,[s1,s3,s2],[b,d,c],(shade[j]+shade[l]+shade[k])/3);
    }
  }
  destroy(){}
}

export { N, SIDE, COUNT, rest, uv, indices, GLRenderer, CanvasRenderer };
