/* gl3d.js - tiny WebGL1 3D engine (flat-shaded low-poly, particles, lines, custom shaders). ~no dependencies.
   Used by fx3d.js (live page backgrounds, adaptive quality) and tools/jungle (offline video render). */
(function(root,factory){ if(typeof module==="object"&&module.exports)module.exports=factory(); else root.G3D=factory(); })(typeof self!=="undefined"?self:this,function(){
"use strict";
const sin=Math.sin,cos=Math.cos,PI=Math.PI,TAU=PI*2;
/* ---------------- mat4 (column-major, in place, no allocation in hot paths) ---------------- */
const M={
 id(o){o.fill(0);o[0]=o[5]=o[10]=o[15]=1;return o},
 mul(o,a,b){const a00=a[0],a01=a[1],a02=a[2],a03=a[3],a10=a[4],a11=a[5],a12=a[6],a13=a[7],a20=a[8],a21=a[9],a22=a[10],a23=a[11],a30=a[12],a31=a[13],a32=a[14],a33=a[15];
  for(let i=0;i<4;i++){const b0=b[i*4],b1=b[i*4+1],b2=b[i*4+2],b3=b[i*4+3];o[i*4]=b0*a00+b1*a10+b2*a20+b3*a30;o[i*4+1]=b0*a01+b1*a11+b2*a21+b3*a31;o[i*4+2]=b0*a02+b1*a12+b2*a22+b3*a32;o[i*4+3]=b0*a03+b1*a13+b2*a23+b3*a33}return o},
 persp(o,fov,asp,n,f){const t=1/Math.tan(fov/2);o.fill(0);o[0]=t/asp;o[5]=t;o[10]=(f+n)/(n-f);o[11]=-1;o[14]=2*f*n/(n-f);return o},
 look(o,ex,ey,ez,cx,cy,cz,ux,uy,uz){let zx=ex-cx,zy=ey-cy,zz=ez-cz,l=Math.hypot(zx,zy,zz)||1;zx/=l;zy/=l;zz/=l;let xx=uy*zz-uz*zy,xy=uz*zx-ux*zz,xz=ux*zy-uy*zx;l=Math.hypot(xx,xy,xz)||1;xx/=l;xy/=l;xz/=l;const yx=zy*xz-zz*xy,yy=zz*xx-zx*xz,yz=zx*xy-zy*xx;
  o[0]=xx;o[1]=yx;o[2]=zx;o[3]=0;o[4]=xy;o[5]=yy;o[6]=zy;o[7]=0;o[8]=xz;o[9]=yz;o[10]=zz;o[11]=0;o[12]=-(xx*ex+xy*ey+xz*ez);o[13]=-(yx*ex+yy*ey+yz*ez);o[14]=-(zx*ex+zy*ey+zz*ez);o[15]=1;return o}
};
/* ---------------- mesh builders (non-indexed, flat normals) ---------------- */
function MB(){this.p=[];this.n=[];this.c=null}
MB.prototype.tri=function(a,b,c){const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2];let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx;const l=Math.hypot(nx,ny,nz)||1;nx/=l;ny/=l;nz/=l;
  this.p.push(a[0],a[1],a[2],b[0],b[1],b[2],c[0],c[1],c[2]);this.n.push(nx,ny,nz,nx,ny,nz,nx,ny,nz)};
MB.prototype.quad=function(a,b,c,d){this.tri(a,b,c);this.tri(a,c,d)};
MB.prototype.done=function(){return {p:new Float32Array(this.p),n:new Float32Array(this.n),c:this.c?new Float32Array(this.c):null,count:this.p.length/3}};
const mesh={
 box(w=1,h=1,d=1){const b=new MB(),x=w/2,y=h/2,z=d/2,v=[[-x,-y,-z],[x,-y,-z],[x,y,-z],[-x,y,-z],[-x,-y,z],[x,-y,z],[x,y,z],[-x,y,z]];
  b.quad(v[4],v[5],v[6],v[7]);b.quad(v[1],v[0],v[3],v[2]);b.quad(v[0],v[4],v[7],v[3]);b.quad(v[5],v[1],v[2],v[6]);b.quad(v[3],v[7],v[6],v[2]);b.quad(v[0],v[1],v[5],v[4]);return b.done()},
 sphere(r=1,seg=8,ring=6){const b=new MB(),pt=(i,j)=>{const th=j/ring*PI,ph=i/seg*TAU;return [r*sin(th)*cos(ph),r*cos(th),r*sin(th)*sin(ph)]};
  for(let j=0;j<ring;j++)for(let i=0;i<seg;i++){const a=pt(i,j),bb=pt(i+1,j),c=pt(i+1,j+1),d=pt(i,j+1);if(j>0)b.tri(a,bb,c);if(j<ring-1)b.tri(a,c,d)}return b.done()},
 cyl(rt=1,rb=1,h=1,seg=8,caps=true){const b=new MB(),y=h/2,P=(r,i,yy)=>[r*cos(i/seg*TAU),yy,r*sin(i/seg*TAU)];
  for(let i=0;i<seg;i++){const a=P(rb,i,-y),bb=P(rb,i+1,-y),c=P(rt,i+1,y),d=P(rt,i,y);b.quad(a,d,c,bb);if(caps){if(rt>0)b.tri([0,y,0],c,d);if(rb>0)b.tri([0,-y,0],a,bb)}}return b.done()},
 cone(r=1,h=1,seg=8){return mesh.cyl(0,r,h,seg,true)},
 torus(R=1,r=.3,seg=16,tube=6){const b=new MB(),P=(i,j)=>{const u=i/seg*TAU,v=j/tube*TAU;return [(R+r*cos(v))*cos(u),r*sin(v),(R+r*cos(v))*sin(u)]};
  for(let i=0;i<seg;i++)for(let j=0;j<tube;j++){b.quad(P(i,j),P(i+1,j),P(i+1,j+1),P(i,j+1))}return b.done()},
 octa(r=1){const b=new MB(),t=[[r,0,0],[-r,0,0],[0,r,0],[0,-r,0],[0,0,r],[0,0,-r]];[[0,2,4],[4,2,1],[1,2,5],[5,2,0],[4,3,0],[1,3,4],[5,3,1],[0,3,5]].forEach(f=>b.tri(t[f[0]],t[f[1]],t[f[2]]));return b.done()},
 gem(r=1,seg=6,h=1.4){const b=new MB(),top=[0,r*h,0],bot=[0,-r*h,0],P=i=>[r*cos(i/seg*TAU),0,r*sin(i/seg*TAU)];for(let i=0;i<seg;i++){b.tri(top,P(i+1),P(i));b.tri(bot,P(i),P(i+1))}return b.done()},
 prism(r=1,h=1,seg=6){return mesh.cyl(r,r,h,seg,true)},
 disc(r=1,seg=24){const b=new MB();for(let i=0;i<seg;i++)b.tri([0,0,0],[r*cos((i+1)/seg*TAU),0,r*sin((i+1)/seg*TAU)],[r*cos(i/seg*TAU),0,r*sin(i/seg*TAU)]);return b.done()},
 /* a flat grid in XZ with nx*nz quads (positions only, for shader-displaced surfaces); normals are up */
 grid(w,d,nx,nz){const b=new MB(),X=i=>(i/nx-.5)*w,Z=j=>(j/nz-.5)*d;for(let j=0;j<nz;j++)for(let i=0;i<nx;i++)b.quad([X(i),0,Z(j)],[X(i),0,Z(j+1)],[X(i+1),0,Z(j+1)],[X(i+1),0,Z(j)]);return b.done()},
 /* merge parts: [{m:mesh, t:[x,y,z], r:[rx,ry,rz], s:[sx,sy,sz], c:[r,g,b]}] -> one mesh with vertex colours */
 merge(parts){const P=[],N=[],C=[];for(const q of parts){const m=q.m,t=q.t||[0,0,0],r=q.r||[0,0,0],s=q.s||[1,1,1],c=q.c||[1,1,1];const cx=cos(r[0]),sx=sin(r[0]),cy=cos(r[1]),sy=sin(r[1]),cz=cos(r[2]),sz=sin(r[2]);
  for(let i=0;i<m.count;i++){let x=m.p[i*3]*s[0],y=m.p[i*3+1]*s[1],z=m.p[i*3+2]*s[2],nx=m.n[i*3],ny=m.n[i*3+1],nz=m.n[i*3+2],t1;
   t1=y*cx-z*sx;z=y*sx+z*cx;y=t1;t1=ny*cx-nz*sx;nz=ny*sx+nz*cx;ny=t1;
   t1=x*cz-y*sz;y=x*sz+y*cz;x=t1;t1=nx*cz-ny*sz;ny=nx*sz+ny*cz;nx=t1;
   t1=x*cy+z*sy;z=-x*sy+z*cy;x=t1;t1=nx*cy+nz*sy;nz=-nx*sy+nz*cy;nx=t1;
   P.push(x+t[0],y+t[1],z+t[2]);N.push(nx,ny,nz);C.push(c[0],c[1],c[2])}}
  return {p:new Float32Array(P),n:new Float32Array(N),c:new Float32Array(C),count:P.length/3}}
};
/* ---------------- shaders ---------------- */
const VS_LIT=`attribute vec3 aP;attribute vec3 aN;attribute vec3 aC;uniform mat4 uMVP;uniform mat4 uM;uniform vec3 uCam;varying vec3 vN;varying vec3 vC;varying float vD;varying vec3 vV;
void main(){vec4 w=uM*vec4(aP,1.0);vV=uCam-w.xyz;vN=mat3(uM)*aN;vC=aC;vD=length(vV);gl_Position=uMVP*vec4(aP,1.0);}`;
const FS_LIT=`precision mediump float;varying vec3 vN;varying vec3 vC;varying float vD;varying vec3 vV;uniform vec3 uTint,uLD,uLC,uAT,uAB,uFC,uEm;uniform vec2 uFog;uniform float uSpec,uAlpha;
void main(){vec3 n=normalize(vN);float d=max(dot(n,-uLD),0.0);vec3 amb=mix(uAB,uAT,n.y*0.5+0.5);vec3 col=vC*uTint*(amb+uLC*d)+uEm;
 if(uSpec>0.0){vec3 v=normalize(vV);vec3 h=normalize(v-uLD);col+=uLC*pow(max(dot(n,h),0.0),28.0)*uSpec;}
 float f=clamp((vD-uFog.x)/(uFog.y-uFog.x),0.0,1.0);col=mix(col,uFC,f);gl_FragColor=vec4(col*uAlpha,uAlpha);}`;
const VS_PT=`attribute vec3 aP;attribute vec4 aCol;attribute vec2 aS;uniform mat4 uVP;uniform float uScale;varying vec4 vC;varying float vI;
void main(){vec4 p=uVP*vec4(aP,1.0);gl_Position=p;gl_PointSize=clamp(aS.x*uScale/max(p.w,0.1),1.0,64.0);vC=aCol;vI=aS.y;}`;
const FS_PT=`precision mediump float;varying vec4 vC;varying float vI;uniform sampler2D uAtlas;uniform float uGlyph;
void main(){vec2 d=gl_PointCoord-0.5;float a;vec3 c=vC.rgb;
 if(uGlyph>0.5){vec2 uv=vec2((floor(vI+0.5)+gl_PointCoord.x)/10.0,gl_PointCoord.y);a=texture2D(uAtlas,uv).a;}else{a=smoothstep(0.5,0.05,length(d));}
 float aa=vC.a*a;gl_FragColor=vec4(c*aa,aa);}`;
const VS_LN=`attribute vec3 aP;attribute vec4 aCol;uniform mat4 uVP;varying vec4 vC;void main(){gl_Position=uVP*vec4(aP,1.0);vC=aCol;}`;
const FS_LN=`precision mediump float;varying vec4 vC;void main(){gl_FragColor=vec4(vC.rgb*vC.a,vC.a);}`;
const VS_SKY=`attribute vec2 aP;varying vec2 vU;void main(){vU=aP*0.5+0.5;gl_Position=vec4(aP,0.9999,1.0);}`;
const FS_SKY=`precision mediump float;varying vec2 vU;uniform vec3 uT,uM,uB,uSC;uniform vec3 uSun;uniform float uVig;
void main(){float y=vU.y;vec3 c=y>0.5?mix(uM,uT,(y-0.5)*2.0):mix(uB,uM,y*2.0);vec2 d=vU-uSun.xy;d.x*=0.6;float s=exp(-dot(d,d)*uSun.z);c+=uSC*s;
 vec2 q=vU-0.5;c*=1.0-uVig*dot(q,q)*1.6;gl_FragColor=vec4(c,1.0);}`;
/* ---------------- engine ---------------- */
function create(canvas,opts){ opts=opts||{};
  const gl=canvas.getContext("webgl",{antialias:!!opts.antialias,alpha:false,depth:true,stencil:false,premultipliedAlpha:false,preserveDrawingBuffer:!!opts.preserve,powerPreference:opts.powerPreference||"low-power",failIfMajorPerformanceCaveat:!!opts.failIfSlow})||(!opts.noExperimental&&canvas.getContext("experimental-webgl",{antialias:!!opts.antialias,alpha:false,preserveDrawingBuffer:!!opts.preserve}));
  if(!gl)return null;
  const g={gl,canvas,W:canvas.width,H:canvas.height,time:0,buffers:[],textures:[],progs:[]};
  const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw new Error("shader: "+gl.getShaderInfoLog(o));return o};
  g.program=(vs,fs,attribs,uniforms)=>{const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,vs));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,fs));attribs.forEach((a,i)=>gl.bindAttribLocation(p,i,a));gl.linkProgram(p);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw new Error("link: "+gl.getProgramInfoLog(p));
    const u={};uniforms.forEach(n=>u[n]=gl.getUniformLocation(p,n));const o={p,u};g.progs.push(o);return o};
  const lit=g.program(VS_LIT,FS_LIT,["aP","aN","aC"],["uMVP","uM","uCam","uTint","uLD","uLC","uAT","uAB","uFC","uEm","uFog","uSpec","uAlpha"]);
  const pts=g.program(VS_PT,FS_PT,["aP","aCol","aS"],["uVP","uScale","uAtlas","uGlyph"]);
  const lns=g.program(VS_LN,FS_LN,["aP","aCol"],["uVP"]);
  const sky=g.program(VS_SKY,FS_SKY,["aP"],["uT","uM","uB","uSC","uSun","uVig"]);
  /* state */
  g.proj=new Float32Array(16);g.view=new Float32Array(16);g.vp=new Float32Array(16);g.cam=[0,0,5];
  g.env={ld:[-.45,-.75,-.4],lc:[.9,.85,.8],at:[.45,.42,.55],ab:[.18,.15,.25],fc:[.08,.04,.17],fog:[20,90]};
  g.m=new Float32Array(16);M.id(g.m);const stack=[];let sp=0;const tmp=new Float32Array(16),tmp2=new Float32Array(16),mvp=new Float32Array(16);
  g.push=()=>{if(!stack[sp])stack[sp]=new Float32Array(16);stack[sp].set(g.m);sp++};g.pop=()=>{sp--;g.m.set(stack[sp])};g.reset=()=>{M.id(g.m);sp=0};
  g.translate=(x,y,z)=>{const m=g.m;m[12]+=m[0]*x+m[4]*y+m[8]*z;m[13]+=m[1]*x+m[5]*y+m[9]*z;m[14]+=m[2]*x+m[6]*y+m[10]*z;m[15]+=m[3]*x+m[7]*y+m[11]*z};
  const rot=(a,i,j)=>{const c=cos(a),s=sin(a),m=g.m;for(let k=0;k<4;k++){const u=m[i*4+k],v=m[j*4+k];m[i*4+k]=u*c+v*s;m[j*4+k]=-u*s+v*c}};
  g.rotX=a=>rot(a,1,2);g.rotY=a=>rot(a,2,0);g.rotZ=a=>rot(a,0,1);
  g.scale=(x,y,z)=>{const m=g.m;for(let k=0;k<4;k++){m[k]*=x;m[4+k]*=y;m[8+k]*=z}};
  /* gpu objects */
  g.upload=(me)=>{const mk=(arr)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,arr,gl.STATIC_DRAW);g.buffers.push(b);return b};
    return {n:me.count,p:mk(me.p),nm:mk(me.n),c:me.c?mk(me.c):null}};
  g.free=(h)=>{[h.p,h.nm,h.c].forEach(b=>{if(b){gl.deleteBuffer(b);const i=g.buffers.indexOf(b);if(i>=0)g.buffers.splice(i,1)}})};
  g.dyn=(floatsPerVertex,maxVerts)=>{const b=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.bufferData(gl.ARRAY_BUFFER,maxVerts*floatsPerVertex*4,gl.DYNAMIC_DRAW);g.buffers.push(b);return {b,arr:new Float32Array(maxVerts*floatsPerVertex),n:0,max:maxVerts,fpv:floatsPerVertex}};
  g.texture=(source)=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);g.textures.push(t);return t};
  const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);g.buffers.push(quad);
  const attrs=n=>{for(let i=0;i<4;i++){if(i<n)gl.enableVertexAttribArray(i);else gl.disableVertexAttribArray(i)}};
  /* frame setup */
  g.resize=(w,h)=>{canvas.width=w;canvas.height=h;g.W=w;g.H=h;gl.viewport(0,0,w,h)};
  g.camera=(ex,ey,ez,cx,cy,cz,fov,near,far)=>{M.look(g.view,ex,ey,ez,cx,cy,cz,0,1,0);M.persp(g.proj,fov||.9,g.W/g.H,near||.1,far||200);M.mul(g.vp,g.proj,g.view);g.cam[0]=ex;g.cam[1]=ey;g.cam[2]=ez};
  g.clearSky=(top,mid,bot,sunXYS,sunCol,vig)=>{gl.viewport(0,0,g.W,g.H);gl.clearColor(bot[0],bot[1],bot[2],1);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.disable(gl.DEPTH_TEST);gl.disable(gl.BLEND);gl.useProgram(sky.p);attrs(1);gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
    const u=sky.u;gl.uniform3fv(u.uT,top);gl.uniform3fv(u.uM,mid);gl.uniform3fv(u.uB,bot);gl.uniform3fv(u.uSC,sunCol||[0,0,0]);gl.uniform3fv(u.uSun,sunXYS||[.5,.5,10]);gl.uniform1f(u.uVig,vig||0);gl.drawArrays(gl.TRIANGLES,0,3);gl.enable(gl.DEPTH_TEST)};
  /* draw a mesh with the current matrix (optionally an extra scale) */
  g.draw=(h,color,o)=>{o=o||{};gl.useProgram(lit.p);const u=lit.u,e=g.env;
    if(o.sx!==undefined){g.push();g.scale(o.sx,o.sy===undefined?o.sx:o.sy,o.sz===undefined?o.sx:o.sz)}
    M.mul(mvp,g.vp,g.m);gl.uniformMatrix4fv(u.uMVP,false,mvp);gl.uniformMatrix4fv(u.uM,false,g.m);
    gl.uniform3fv(u.uCam,g.cam);gl.uniform3fv(u.uTint,color||[1,1,1]);gl.uniform3fv(u.uLD,e.ld);gl.uniform3fv(u.uLC,e.lc);gl.uniform3fv(u.uAT,e.at);gl.uniform3fv(u.uAB,e.ab);gl.uniform3fv(u.uFC,e.fc);gl.uniform3fv(u.uEm,o.em||[0,0,0]);gl.uniform2fv(u.uFog,e.fog);gl.uniform1f(u.uSpec,o.spec||0);
    const al=o.alpha===undefined?1:o.alpha;gl.uniform1f(u.uAlpha,al);
    if(al<1||o.add){gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,o.add?gl.ONE:gl.ONE_MINUS_SRC_ALPHA);gl.depthMask(false)}else{gl.disable(gl.BLEND);gl.depthMask(true)}
    if(o.cull===false)gl.disable(gl.CULL_FACE);else gl.enable(gl.CULL_FACE);
    attrs(3);gl.bindBuffer(gl.ARRAY_BUFFER,h.p);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,h.nm);gl.vertexAttribPointer(1,3,gl.FLOAT,false,0,0);
    if(h.c){gl.bindBuffer(gl.ARRAY_BUFFER,h.c);gl.vertexAttribPointer(2,3,gl.FLOAT,false,0,0)}else{gl.disableVertexAttribArray(2);gl.vertexAttrib3f(2,1,1,1)}
    gl.drawArrays(gl.TRIANGLES,0,h.n);if(o.sx!==undefined)g.pop()};
  /* particles: d.arr rows = x,y,z, r,g,b,a, size, glyph (9 floats) */
  g.particles=(d,count,o)=>{o=o||{};gl.useProgram(pts.p);const u=pts.u;gl.uniformMatrix4fv(u.uVP,false,g.vp);gl.uniform1f(u.uScale,(o.scale||1)*g.H*.5);gl.uniform1f(u.uGlyph,o.glyph?1:0);if(o.glyph){gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,o.glyph);gl.uniform1i(u.uAtlas,0)}
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,o.alphaBlend?gl.ONE_MINUS_SRC_ALPHA:gl.ONE);gl.depthMask(false);gl.disable(gl.CULL_FACE);if(o.depth===false)gl.disable(gl.DEPTH_TEST);else gl.enable(gl.DEPTH_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER,d.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,d.arr.subarray(0,count*9));attrs(3);gl.vertexAttribPointer(0,3,gl.FLOAT,false,36,0);gl.vertexAttribPointer(1,4,gl.FLOAT,false,36,12);gl.vertexAttribPointer(2,2,gl.FLOAT,false,36,28);gl.drawArrays(gl.POINTS,0,count);gl.depthMask(true);gl.enable(gl.DEPTH_TEST)};
  /* lines: d.arr rows = x,y,z, r,g,b,a (7 floats) */
  g.lines=(d,count,o)=>{o=o||{};gl.useProgram(lns.p);gl.uniformMatrix4fv(lns.u.uVP,false,g.vp);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);gl.depthMask(false);if(o.depth===false)gl.disable(gl.DEPTH_TEST);else gl.enable(gl.DEPTH_TEST);
    gl.bindBuffer(gl.ARRAY_BUFFER,d.b);gl.bufferSubData(gl.ARRAY_BUFFER,0,d.arr.subarray(0,count*7));attrs(2);gl.vertexAttribPointer(0,3,gl.FLOAT,false,28,0);gl.vertexAttribPointer(1,4,gl.FLOAT,false,28,12);gl.drawArrays(o.strip?gl.LINE_STRIP:gl.LINES,0,count);gl.depthMask(true);gl.enable(gl.DEPTH_TEST)};
  g.attrs=attrs;
  g.mark=()=>({b:g.buffers.length,t:g.textures.length,p:g.progs.length});
  g.release=(m)=>{while(g.buffers.length>m.b)gl.deleteBuffer(g.buffers.pop());while(g.textures.length>m.t)gl.deleteTexture(g.textures.pop());while(g.progs.length>m.p)gl.deleteProgram(g.progs.pop().p)};
  g.dispose=()=>{g.buffers.forEach(b=>gl.deleteBuffer(b));g.textures.forEach(t=>gl.deleteTexture(t));g.progs.forEach(p=>gl.deleteProgram(p.p));g.buffers=[];g.textures=[];g.progs=[];const x=gl.getExtension("WEBGL_lose_context");if(x)x.loseContext()};
  gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.cullFace(gl.BACK);
  return g;
}
return {create,M,mesh,PI,TAU,
  /* helpers shared by scenes */
  lerp:(a,b,t)=>a+(b-a)*t,clamp:(x,a,b)=>x<a?a:x>b?b:x,smooth:(a,b,x)=>{const t=Math.min(1,Math.max(0,(x-a)/(b-a)));return t*t*(3-2*t)},
  rng:(seed)=>{let s=seed>>>0||1;return ()=>{s^=s<<13;s>>>=0;s^=s>>>17;s^=s<<5;s>>>=0;return s/4294967296}}};
});
