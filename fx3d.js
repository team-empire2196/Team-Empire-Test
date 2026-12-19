/* fx3d.js - live 3D page backgrounds (needs gl3d.js). One WebGL context at a time, adaptive quality for low-RAM / slow phones.
   FX3D.start(name,{overlay,variant,onFallback}) -> true when running (or drawn once for reduced-motion) ; false -> caller uses the 2D scene. */
(function(){
"use strict";
if(!window.G3D){window.FX3D=null;return}
const {mesh,lerp,clamp,smooth,rng}=G3D,sin=Math.sin,cos=Math.cos,PI=Math.PI,TAU=PI*2;
const PALS={
 dark:{light:0,top:[.078,.039,.169],mid:[.11,.06,.22],bot:[.17,.09,.31],uv:[.478,.302,1],pink:[.89,.424,.769],amber:[1,.643,.227],cobalt:[.184,.357,1],ember:[.94,.27,.23],ink:[1,1,1],glow:[.6,.3,.7],ambT:[.45,.4,.6],ambB:[.16,.12,.27],lc:[.95,.9,.9],vig:.55},
 light:{light:1,top:[.929,.906,.976],mid:[.915,.885,.972],bot:[.86,.8,.95],uv:[.486,.227,.929],pink:[1,.549,.776],amber:[.95,.55,.12],cobalt:[.184,.357,1],ember:[.85,.18,.13],ink:[.16,.1,.32],glow:[.8,.6,.9],ambT:[.85,.8,.95],ambB:[.55,.5,.72],lc:[1,.97,.95],vig:.2}};
const dim=(c,k)=>[c[0]*k,c[1]*k,c[2]*k];
function sp(a,i,x,y,z,r,g,b,al,s,gl){const o=i*9;a[o]=x;a[o+1]=y;a[o+2]=z;a[o+3]=r;a[o+4]=g;a[o+5]=b;a[o+6]=al;a[o+7]=s;a[o+8]=gl||0}
function ln(a,i,x,y,z,r,g,b,al){const o=i*7;a[o]=x;a[o+1]=y;a[o+2]=z;a[o+3]=r;a[o+4]=g;a[o+5]=b;a[o+6]=al}
function env(g,pal,o){const e=g.env;e.ld=(o&&o.ld)||[-.4,-.75,-.5];e.lc=pal.lc;e.at=pal.ambT;e.ab=pal.ambB;e.fc=pal.bot;e.fog=(o&&o.fog)||[14,60]}
const sky=(g,pal,sun,sc)=>g.clearSky(pal.top,pal.mid,pal.bot,sun||[.5,.8,12],sc||dim(pal.glow,pal.light?.0:.25),pal.vig);
const S={};
/* ---------- 1. space (Overview): sun, 4 planets, ring, moon, asteroid belt, stars, comet ---------- */
S.space=(g,q,pal)=>{const sph=g.upload(mesh.sphere(1,14,10)),ring=g.upload(mesh.torus(1,.035,44,4)),rock=g.upload(mesh.octa(1));const r=rng(3),NS=Math.floor(240*q.n),NB=Math.floor(150*q.n),pb=g.dyn(9,NS+NB+80);
 const st=[],belt=[];for(let i=0;i<NS;i++){const a=r()*TAU,b=Math.acos(2*r()-1),d=45+r()*35;st.push([d*sin(b)*cos(a),d*cos(b),d*sin(b)*sin(a),.4+r()*.6])}
 for(let i=0;i<NB;i++)belt.push([7.6+r()*1.7,r()*TAU,(r()-.5)*.4,.5+r()*.9]);
 const PL=[{r:.5,o:4,s:.75,c:pal.pink},{r:.85,o:6.2,s:.46,c:pal.uv,moon:1},{r:1.15,o:10.6,s:.27,c:pal.amber,ring:1},{r:.6,o:13.8,s:.18,c:pal.cobalt}];
 return {frame(t){env(g,pal,{fog:[30,110]});sky(g,pal,[.82,.78,12],dim(pal.glow,pal.light?0:.35));const a=t*.05;g.camera(sin(a)*15,5.2+sin(t*.07)*1.3,cos(a)*15+1,0,0,0,.95,.5,200);let n=0;
  const ink=pal.ink;st.forEach(s=>{sp(pb.arr,n++,s[0],s[1],s[2],ink[0],ink[1],ink[2],(pal.light?.5:.9)*s[3]*(.65+.35*sin(t*1.7+s[0])),1.5)});
  belt.forEach(b=>{const an=b[1]+t*.08,x=cos(an)*b[0],z=sin(an)*b[0];sp(pb.arr,n++,x,b[2],z,pal.amber[0],pal.amber[1],pal.amber[2],.7,.28*b[3])});
  for(let i=0;i<3;i++)sp(pb.arr,n++,0,0,0,pal.amber[0],pal.amber[1]*.8,pal.amber[2]*.6,pal.light?.22:.16,5+i*3.5);
  const k=(t%7)/7;if(k<.6){const u=k/.6;for(let i=0;i<14;i++){const uu=Math.max(0,u-i*.012);sp(pb.arr,n++,lerp(-26,20,uu),lerp(9,-3,uu),lerp(-14,-24,uu),pal.pink[0],pal.pink[1],pal.pink[2],(1-i/14)*.9,.9*(1-i/18))}}
  g.particles(pb,n,{scale:1,alphaBlend:!!pal.light});
  g.reset();g.draw(sph,[1,.82,.45],{em:[1.0,.62,.2],sx:1.7});
  PL.forEach((p,i)=>{const an=t*p.s+i*1.7,x=cos(an)*p.o,z=sin(an)*p.o,l=Math.hypot(x,z);g.env.ld=[-x/l,-.15,-z/l];g.env.lc=[1,.9,.75];g.env.at=dim(pal.ambT,.5);g.reset();g.translate(x,0,z);g.rotY(t*.4);
   if(p.ring){g.push();g.rotX(.45);g.draw(ring,pal.uv,{sx:p.r*1.9,sy:p.r*1.9*.1+.0001,sz:p.r*1.9,spec:.2});g.draw(ring,pal.pink,{sx:p.r*2.35,sy:.01,sz:p.r*2.35});g.pop()}
   g.draw(sph,p.c,{sx:p.r,spec:.5});if(p.moon){const m=t*1.6;g.push();g.translate(cos(m)*1.5,.25,sin(m)*1.5);g.draw(sph,[.9,.9,.95],{sx:.22});g.pop()}});
  for(let i=0;i<7;i++){const an=t*.09+i*.9,rr=8.3+(i%3)*.3;g.env.ld=[-cos(an),-.2,-sin(an)];g.reset();g.translate(cos(an)*rr,sin(i)*.2,sin(an)*rr);g.rotY(t*.7+i);g.rotX(t*.5);g.draw(rock,[.6,.5,.7],{sx:.18+.04*(i%3),sy:.14,sz:.2})}}}};
/* ---------- 2. crystals (My Performance, light): floating faceted gems + bokeh ---------- */
S.crystals=(g,q,pal,v)=>{const gm=[g.upload(mesh.gem(.7,6,1.5)),g.upload(mesh.octa(.8)),g.upload(mesh.gem(.55,5,1.1))],r=rng(11),N=Math.floor(15*q.n)+4,G=[];
 for(let i=0;i<N;i++)G.push({k:i%3,x:(r()-.5)*11,y:(r()-.5)*13,z:-2-r()*9,s:.6+r()*1.1,sp:.2+r()*.5,ph:r()*TAU,c:[pal.uv,pal.pink,pal.cobalt,pal.amber][i%4]});
 const NB=Math.floor(46*q.n),pb=g.dyn(9,NB),B=[];for(let i=0;i<NB;i++)B.push([(r()-.5)*14,(r()-.5)*16,-4-r()*10,r()*TAU,.5+r()*1.6]);
 return {frame(t){env(g,pal,{fog:[8,30],ld:[-.4,-.6,-.7]});sky(g,pal,[.3,.75,9],pal.light?[.18,.12,.2]:[.12,.05,.1]);g.camera(sin(t*.07)*1.2,0,9,0,0,0,.85);
  let n=0;B.forEach(b=>{const y=((b[1]+t*.25*b[4]+8)%16)-8;sp(pb.arr,n++,b[0]+sin(t*.4+b[3])*.4,y,b[2],pal.pink[0],pal.pink[1],pal.pink[2],pal.light?.2:.1,2.2+b[4])});g.particles(pb,n,{scale:1,alphaBlend:!!pal.light});
  G.forEach(o=>{g.reset();g.translate(o.x+sin(t*.3*o.sp+o.ph)*.5,o.y+sin(t*o.sp+o.ph)*.7,o.z);g.rotY(t*o.sp*.8+o.ph);g.rotZ(sin(t*.3+o.ph)*.3);g.draw(gm[o.k],o.c,{sx:o.s,spec:1.1,em:dim(o.c,.12)})})}}};
/* ---------- 3. money (Salary): tumbling gold coins + banknotes ---------- */
S.money=(g,q,pal)=>{const coin=g.upload(mesh.cyl(1,1,.14,18,true)),note=g.upload(mesh.box(2,1,.02)),rim=g.upload(mesh.torus(1,.07,18,4)),r=rng(5),N=Math.floor(30*q.n)+6,M=Math.floor(10*q.n)+3,I=[];
 for(let i=0;i<N+M;i++)I.push({coin:i<N,x:(r()-.5)*10,y:r()*20,z:-5+r()*6,v:.9+r()*1.5,rx:r()*TAU,ry:r()*TAU,sx:.8+r()*2,sy:.8+r()*2,s:.35+r()*.35});
 return {frame(t){env(g,pal,{fog:[10,34],ld:[-.5,-.5,-.7]});sky(g,pal,[.5,.2,7],pal.light?[.2,.12,.0]:[.18,.08,.02]);g.camera(0,0,8,0,0,0,.9);
  I.forEach(o=>{const y=9-((o.y+t*o.v)%20);g.reset();g.translate(o.x+sin(t*.5+o.rx)*.4,y,o.z);g.rotX(o.rx+t*o.sx*.6);g.rotY(o.ry+t*o.sy*.5);
   if(o.coin){g.draw(coin,[1,.78,.22],{sx:o.s*.95,sy:o.s*.95,sz:o.s*.95,spec:1.4,em:[.18,.1,0]});g.draw(rim,[1,.9,.45],{sx:o.s*.95,sy:o.s*.95,sz:o.s*.95,spec:1.2})}
   else g.draw(note,[.25,.72,.46],{sx:o.s*1.15,sy:o.s*1.15,sz:1,spec:.25,em:[.02,.08,.04],cull:false})})}}};
/* ---------- 4. ripples (Callback): sonar rings on a floor + floating phones ---------- */
S.ripples=(g,q,pal)=>{const ring=g.upload(mesh.torus(1,.018,40,3)),body=g.upload(mesh.box(.55,1,.08)),scr=g.upload(mesh.box(.46,.86,.02)),E=[[-2.8,-4],[3,-6],[-.5,-10],[2.5,-12]],pb=g.dyn(9,160);
 return {frame(t){env(g,pal,{fog:[10,40]});sky(g,pal,[.5,.45,8],dim(pal.glow,.12));g.camera(0,2.6,8,0,.3,-6,.95);let n=0;
  E.forEach((e,i)=>{for(let k=0;k<4;k++){const u=((t*.22+k/4+i*.19)%1),rad=.3+u*6.5;g.reset();g.translate(e[0],-1.4,e[1]);g.draw(ring,pal.light?pal.uv:pal.pink,{sx:rad,sy:1,sz:rad,em:pal.light?[0,0,0]:dim(pal.pink,.9),alpha:(1-u)*.9,cull:false})}
   g.reset();g.translate(e[0],-.1+sin(t*1.2+i)*.25,e[1]);g.rotY(t*.7+i);g.rotZ(.15*sin(t+i));g.draw(body,pal.light?[.35,.3,.5]:[.32,.24,.52],{spec:.9,em:[.05,.03,.1]});g.draw(scr,pal.uv,{em:dim(pal.uv,1.0),sx:1.1,sy:1.05});
   for(let k=0;k<6;k++){const u=((t*.5+k/6+i*.3)%1);const an=k*1.05+t*.3;sp(pb.arr,n++,e[0]+cos(an)*u*1.4,-.1+u*2.6,e[1]+sin(an)*u*1.4,pal.pink[0],pal.pink[1],pal.pink[2],(1-u)*.8*(pal.light?1:1),.3)}});
  g.particles(pb,n,{scale:1,alphaBlend:!!pal.light})}}};
/* ---------- 5. lens (Observation): floating documents, scanning beam, magnifier ---------- */
S.lens=(g,q,pal)=>{const sheet=g.upload(mesh.box(1.5,2,.03)),line=g.upload(mesh.box(1,.05,.035)),beam=g.upload(mesh.box(9,.03,9)),tor=g.upload(mesh.torus(1,.09,28,6)),hand=g.upload(mesh.cyl(.07,.09,1.2,8,true)),disc=g.upload(mesh.disc(1,28)),r=rng(9),N=Math.floor(11*q.n)+3,D=[];
 for(let i=0;i<N;i++)D.push({x:(r()-.5)*8,y:(r()-.5)*11,z:-1-r()*8,ry:(r()-.5)*1.4,sp:.3+r()*.4,ph:r()*TAU});
 return {frame(t){env(g,pal,{fog:[8,26],ld:[-.3,-.5,-.8]});sky(g,pal,[.5,.5,8],dim(pal.glow,.08));g.camera(0,0,9,0,0,0,.9);
  D.forEach(d=>{g.reset();g.translate(d.x+sin(t*.3+d.ph)*.4,d.y+sin(t*d.sp+d.ph)*.6,d.z);g.rotY(d.ry+sin(t*.2+d.ph)*.3);g.rotZ(sin(t*.25+d.ph)*.15);g.draw(sheet,pal.light?[1,.98,.95]:[.92,.9,1],{spec:.2});
   if(q.n>.5)for(let k=0;k<5;k++){g.push();g.translate(-.1+(k%2)*.05,.65-k*.28,.02);g.draw(line,pal.light?pal.uv:[.4,.35,.6],{sx:1.0-(k%3)*.18});g.pop()}});
  const by=sin(t*.5)*5;g.reset();g.translate(0,by,-1);g.draw(beam,pal.pink,{em:dim(pal.pink,pal.light?.5:.22),add:!pal.light,alpha:pal.light?.14:1,cull:false});
  const a=t*.6;g.reset();g.translate(cos(a)*3.2,sin(a*1.3)*3,1.5);g.rotZ(.5);g.push();g.rotX(PI/2);g.draw(tor,pal.amber,{sx:1.1,sy:1.1,sz:1.1,spec:1,em:dim(pal.amber,.25)});g.draw(disc,pal.cobalt,{sx:1.0,sy:1,sz:1.0,alpha:.22,cull:false});g.pop();g.push();g.translate(0,-1.8,0);g.draw(hand,[.25,.15,.35]);g.pop()}}};
/* ---------- custom shaders: aurora curtains + neon ocean ---------- */
const VS_AU=`attribute vec3 aP;uniform mat4 uVP;uniform float uT,uW,uH,uZ,uPh,uX;varying float vV;varying float vU;varying float vT;varying float vP;
void main(){float u=aP.x,v=aP.y;vT=uT;vP=uPh;vec3 p;p.x=uX+u*uW+sin(v*2.6+uT*.35+uPh+u*2.2)*1.5*v;p.y=-2.0+v*uH+sin(u*3.0+uT*.4+uPh)*.35;p.z=uZ+sin(u*2.4+uT*.25+uPh)*1.8;vV=v;vU=u;gl_Position=uVP*vec4(p,1.0);}`;
const FS_AU=`precision mediump float;varying float vV;varying float vU;varying float vT;varying float vP;uniform vec3 uC1,uC2;uniform float uI;
void main(){float a=smoothstep(0.0,.18,vV)*(1.0-smoothstep(.45,1.0,vV))*(.5+.5*sin(vU*9.0+vT*.7+vP)*sin(vU*4.3-vT*.3));vec3 c=mix(uC1,uC2,vV);float al=a*uI;gl_FragColor=vec4(c*al,al);}`;
const VS_OC=`attribute vec3 aP;uniform mat4 uVP;uniform vec3 uCam;uniform float uT;varying vec3 vW;varying float vH;varying float vD;
float wave(vec2 p){return sin(p.x*.33+uT*.9)*.34+sin(p.y*.21-uT*.7)*.3+sin((p.x+p.y)*.14+uT*.5)*.42;}
void main(){vec3 p=aP;p.x+=floor(uCam.x/2.0)*2.0;p.z+=floor(uCam.z/2.0)*2.0;p.y=wave(p.xz);vW=p;vH=p.y;vD=distance(p,uCam);gl_Position=uVP*vec4(p,1.0);}`;
const FS_OC=`precision mediump float;varying vec3 vW;varying float vH;varying float vD;uniform vec3 uDeep,uHi,uNeon,uFog;uniform float uLight;
void main(){vec3 c=mix(uDeep,uHi,smoothstep(-.6,.8,vH));vec2 g=abs(fract(vW.xz*.5)-.5);float l=smoothstep(.43,.5,max(g.x,g.y));c+=uNeon*l*(uLight>.5?.8:1.1);float f=clamp((vD-8.0)/52.0,0.0,1.0);gl_FragColor=vec4(mix(c,uFog,f),1.0);}`;
function curtains(g,pal,cols,Z){const prog=g.program(VS_AU,FS_AU,["aP"],["uVP","uT","uW","uH","uZ","uPh","uX","uC1","uC2","uI"]),nu=36,nv=10,A=[];
 for(let j=0;j<nv;j++)for(let i=0;i<nu;i++){const u0=i/nu*2-1,u1=(i+1)/nu*2-1,v0=j/nv,v1=(j+1)/nv;A.push(u0,v0,0,u1,v0,0,u1,v1,0,u0,v0,0,u1,v1,0,u0,v1,0)}
 const b=g.gl.createBuffer();g.gl.bindBuffer(g.gl.ARRAY_BUFFER,b);g.gl.bufferData(g.gl.ARRAY_BUFFER,new Float32Array(A),g.gl.STATIC_DRAW);g.buffers.push(b);
 return (t,intensity)=>{const gl=g.gl;gl.useProgram(prog.p);const u=prog.u;gl.uniformMatrix4fv(u.uVP,false,g.vp);gl.uniform1f(u.uT,t);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,pal.light?gl.ONE_MINUS_SRC_ALPHA:gl.ONE);gl.depthMask(false);gl.disable(gl.CULL_FACE);g.attrs(1);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);
  cols.forEach((c,i)=>{gl.uniform1f(u.uW,9+i*2);gl.uniform1f(u.uH,7+i*1.5);gl.uniform1f(u.uZ,Z-i*3);gl.uniform1f(u.uPh,i*2.1);gl.uniform1f(u.uX,(i-1)*3.5);gl.uniform3fv(u.uC1,c[0]);gl.uniform3fv(u.uC2,c[1]);gl.uniform1f(u.uI,intensity*(pal.light?.7:1));gl.drawArrays(gl.TRIANGLES,0,nu*nv*6)});gl.depthMask(true)}}
S.aurora=(g,q,pal,v)=>{const draw=curtains(g,pal,v===1?[[pal.pink,pal.amber],[pal.uv,pal.pink],[pal.cobalt,pal.uv]]:[[pal.uv,pal.pink],[pal.cobalt,pal.uv],[pal.pink,pal.cobalt]],-6),r=rng(2),NS=Math.floor(200*q.n),pb=g.dyn(9,NS),st=[];for(let i=0;i<NS;i++)st.push([(r()-.5)*40,r()*14-3,-12-r()*18,r()]);
 const hills=g.upload(mesh.merge([[-9,-3.4,-4,5],[2,-3.6,-6,6.5],[11,-3.2,-5,5],[-1,-3.8,-2,4]].map(h=>({m:mesh.cone(1,1,5),t:[h[0],h[1]+h[3]*.4,h[2]],s:[h[3]*1.3,h[3]*.8,h[3]],c:pal.light?[.35,.28,.5]:[.04,.02,.09]}))));
 return {frame(t){env(g,pal,{fog:[10,50]});sky(g,pal,[.5,.15,8],[0,0,0]);g.camera(sin(t*.05)*1.2,.4,9,0,1.8,-6,.9);let n=0;st.forEach(s=>sp(pb.arr,n++,s[0],s[1],s[2],pal.ink[0],pal.ink[1],pal.ink[2],(pal.light?.5:.9)*(.4+.6*sin(t*1.3+s[3]*20)*.5+.3),1.2));g.particles(pb,n,{scale:1,alphaBlend:!!pal.light});
  draw(t,1);g.reset();g.draw(hills,[1,1,1])}}};
S.waves=(g,q,pal,v)=>{const N=Math.floor(54+26*q.n),prog=g.program(VS_OC,FS_OC,["aP"],["uVP","uCam","uT","uDeep","uHi","uNeon","uFog","uLight"]),A=[],W=70,d=W/N;
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x0=(i-N/2)*d,x1=x0+d,z0=(j-N/2)*d-W*.35,z1=z0+d;A.push(x0,0,z0,x0,0,z1,x1,0,z1,x0,0,z0,x1,0,z1,x1,0,z0)}
 const b=g.gl.createBuffer();g.gl.bindBuffer(g.gl.ARRAY_BUFFER,b);g.gl.bufferData(g.gl.ARRAY_BUFFER,new Float32Array(A),g.gl.STATIC_DRAW);g.buffers.push(b);const sun=g.upload(mesh.sphere(1,16,10));
 const neon=v===1?pal.cobalt:pal.pink;
 return {frame(t){env(g,pal,{});sky(g,pal,[.5,.52,10],pal.light?[.35,.2,.05]:(v===1?[.1,.2,.5]:[.65,.28,.35]));const cz=-t*1.4;g.camera(sin(t*.15)*2,2.6+sin(t*.3)*.25,cz,sin(t*.15)*2,1.3,cz-12,.95,.1,160);
  const gl=g.gl,u=prog.u;gl.useProgram(prog.p);gl.uniformMatrix4fv(u.uVP,false,g.vp);gl.uniform3fv(u.uCam,g.cam);gl.uniform1f(u.uT,t);gl.uniform3fv(u.uDeep,pal.light?[.78,.7,.95]:[.07,.035,.16]);gl.uniform3fv(u.uHi,pal.light?[.95,.8,.95]:[.22,.12,.42]);gl.uniform3fv(u.uNeon,pal.light?dim(neon,.5):dim(neon,.7));gl.uniform3fv(u.uFog,pal.mid);gl.uniform1f(u.uLight,pal.light);
  gl.disable(gl.BLEND);gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.disable(gl.CULL_FACE);g.attrs(1);gl.bindBuffer(gl.ARRAY_BUFFER,b);gl.vertexAttribPointer(0,3,gl.FLOAT,false,0,0);gl.drawArrays(gl.TRIANGLES,0,N*N*6)}}};
/* ---------- 6. orbs (Empathy): glowing hearts-beat orbs joined by light threads ---------- */
S.orbs=(g,q,pal)=>{const sph=g.upload(mesh.sphere(1,14,10)),r=rng(21),N=Math.floor(13*q.n)+4,O=[],pb=g.dyn(9,N*3+10),lb=g.dyn(7,N*N);for(let i=0;i<N;i++)O.push({x:(r()-.5)*9,y:(r()-.5)*12,z:-1-r()*7,s:.5+r()*.9,ph:r()*TAU,c:[pal.pink,pal.uv,pal.amber][i%3]});
 return {frame(t){env(g,pal,{fog:[8,26]});sky(g,pal,[.5,.5,8],dim(pal.pink,pal.light?0:.1));g.camera(sin(t*.1)*1.4,0,9,0,0,0,.9);let n=0,k=0;const P=O.map(o=>{const bt=1+.13*Math.max(0,sin(t*2.2+o.ph))**3;return [o.x+sin(t*.3+o.ph)*.8,o.y+cos(t*.25+o.ph)*.8,o.z,o.s*bt]});
  for(let i=0;i<N;i++)for(let j=i+1;j<N;j++){const a=P[i],b=P[j],d=Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);if(d<4.6){const al=(1-d/4.6)*(pal.light?.5:.55);ln(lb.arr,k++,a[0],a[1],a[2],pal.pink[0],pal.pink[1],pal.pink[2],al);ln(lb.arr,k++,b[0],b[1],b[2],pal.uv[0],pal.uv[1],pal.uv[2],al)}}
  if(k)g.lines(lb,k,{});O.forEach((o,i)=>{const p=P[i];g.reset();g.translate(p[0],p[1],p[2]);g.draw(sph,o.c,{sx:p[3],spec:.8,em:dim(o.c,pal.light?.2:.5)});sp(pb.arr,n++,p[0],p[1],p[2],o.c[0],o.c[1],o.c[2],pal.light?.22:.28,p[3]*4.5)});g.particles(pb,n,{scale:1,alphaBlend:!!pal.light})}}};
/* ---------- 7. radar (RTC): tilted radar disc with sweeping beam + blips ---------- */
S.radar=(g,q,pal)=>{const L=g.dyn(7,700),beam=g.upload(mesh.box(7,.03,.16)),sph=g.upload(mesh.sphere(1,8,6)),r=rng(4),B=[];for(let i=0;i<12;i++){const a=r()*TAU,d=1.5+r()*4.6;B.push([cos(a)*d,sin(a)*d,a])}
 return {frame(t){env(g,pal,{fog:[10,40]});sky(g,pal,[.5,.6,8],[0,0,0]);g.camera(0,6.5,8.2,0,0,-.6,.95);let k=0;const col=pal.light?pal.uv:pal.pink;
  for(let c=1;c<=5;c++){const R=c*1.3;for(let i=0;i<48;i++){const a=i/48*TAU,b=(i+1)/48*TAU;ln(L.arr,k++,cos(a)*R,0,sin(a)*R,col[0],col[1],col[2],.35);ln(L.arr,k++,cos(b)*R,0,sin(b)*R,col[0],col[1],col[2],.35)}}
  for(let i=0;i<8;i++){const a=i/8*PI;ln(L.arr,k++,cos(a)*6.5,0,sin(a)*6.5,col[0],col[1],col[2],.25);ln(L.arr,k++,-cos(a)*6.5,0,-sin(a)*6.5,col[0],col[1],col[2],.25)}
  g.lines(L,k,{});const sw=(t*1.3)%TAU;for(let i=0;i<9;i++){g.reset();g.rotY(-(sw-i*.09));g.translate(3.5,0,0);g.draw(beam,[0,0,0],{em:dim(pal.light?pal.uv:pal.pink,(1-i*.11)*.38),add:!pal.light,alpha:pal.light?(1-i*.1)*.5:1,cull:false})}
  B.forEach(b=>{const ang=((b[2]%TAU)+TAU)%TAU,d=((sw-ang)%TAU+TAU)%TAU,a=Math.exp(-d*1.3);g.reset();g.translate(b[0],.1,b[1]);g.draw(sph,pal.amber,{sx:.1+.12*a,em:dim(pal.amber,.9*a+.2),add:!pal.light,alpha:pal.light?.3+.7*a:1})})}}};
/* ---------- 8. gears (Adherence) ---------- */
function gear(n,R,th,c1,c2){const parts=[{m:mesh.cyl(R,R,th,n*2,true),c:c1},{m:mesh.cyl(R*.35,R*.35,th*1.3,10,true),c:c2}];for(let i=0;i<n;i++){const a=i/n*TAU;parts.push({m:mesh.box(R*.3,th,R*.22),t:[cos(a)*R*1.08,0,sin(a)*R*1.08],r:[0,-a,0],c:c1})}return mesh.merge(parts)}
S.gears=(g,q,pal)=>{const G=[[0,0,2.2,10,pal.uv,.35],[3.5,1.6,1.5,7,pal.pink,-.5],[-3.2,-2.2,1.8,8,pal.amber,-.42],[1.2,-4.3,1.2,6,pal.cobalt,.58],[-4.2,3.4,1.1,6,pal.pink,.6]].map(a=>({x:a[0],y:a[1],R:a[2],h:g.upload(gear(a[3],a[2],.45,[1,1,1],[.4,.4,.5])),c:a[4],sp:a[5],n:a[3]}));
 return {frame(t){env(g,pal,{fog:[10,34],ld:[-.3,-.5,-.8]});sky(g,pal,[.5,.5,8],[0,0,0]);g.camera(sin(t*.12)*2.2,cos(t*.1)*1.2,10,0,0,0,.95);
  G.forEach((o,i)=>{g.reset();g.translate(o.x,o.y,-1-i*.3);g.rotX(PI/2);g.rotY(t*o.sp+i);g.draw(o.h,o.c,{spec:.8,em:dim(o.c,.07)})})}}};
/* ---------- 9. tiles (DKB): calendar tiles flipping in a ripple ---------- */
S.tiles=(g,q,pal)=>{const tile=g.upload(mesh.box(.84,.14,.84)),NX=q.n>.5?7:5,NZ=q.n>.5?11:8;
 return {frame(t){env(g,pal,{fog:[10,40],ld:[-.3,-.8,-.5]});sky(g,pal,[.5,.5,8],[0,0,0]);g.camera(0,9.5,6.5,0,0,-1.2,.9);
  for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const x=(i-(NX-1)/2),z=(j-(NZ-1)/2)*.95,d=Math.hypot(x,z),ph=t*1.2-d*.55,flip=smooth(.0,.5,sin(ph)*.5+.5)*PI,hh=.2+.25*Math.max(0,sin(ph));g.reset();g.translate(x*.95,hh*.5,z);g.rotX(flip);
   const c0=((i+j)%5===0)?pal.amber:((i+j)%2?pal.uv:pal.pink),c=pal.light?c0:dim(c0,.5);g.draw(tile,c,{spec:.4,em:dim(c0,.03+.14*Math.max(0,sin(ph)))})}}}};
/* ---------- 10. tunnel (Lag / Login hour): rings rushing toward the camera ---------- */
S.tunnel=(g,q,pal,v)=>{const ring=g.upload(mesh.torus(1,.018,40,4)),N=Math.floor(26*q.n)+8,pb=g.dyn(9,160),r=rng(8),ST=[];for(let i=0;i<Math.floor(110*q.n);i++)ST.push([r()*TAU,1+r()*4.5,r(),.5+r()]);
 return {frame(t){env(g,pal,{fog:[6,40]});sky(g,pal,[.5,.5,8],[0,0,0]);g.camera(0,0,0,sin(t*.2)*.6,cos(t*.17)*.4,-10,1.0,.05,80);
  for(let i=0;i<N;i++){const u=((i/N+t*.09*(v===1?1.5:1))%1),z=-2-u*40,k=1-u;const c=[lerp(pal.pink[0],pal.uv[0],u),lerp(pal.pink[1],pal.uv[1],u),lerp(pal.pink[2],pal.uv[2],u)];g.reset();g.translate(sin(z*.12+t*.3)*.9,cos(z*.1+t*.25)*.7,z);g.rotZ(t*.2+i*.4);g.rotX(PI/2);g.draw(ring,c,{sx:4.2,sy:4.2,sz:4.2,em:dim(c,pal.light?.25:.34*k+.04)})}
  let n=0;ST.forEach(s=>{const u=((s[2]+t*.35*s[3])%1),z=-1-u*30;sp(pb.arr,n++,cos(s[0]+t*.1)*s[1],sin(s[0]+t*.1)*s[1],z,pal.amber[0],pal.amber[1],pal.amber[2],(1-u)*.8,.35)});g.particles(pb,Math.min(n,160),{scale:1,alphaBlend:!!pal.light})}}};
/* ---------- 11. digits (matrix tunnel): glyph point-sprites falling around the camera ---------- */
S.digits=(g,q,pal)=>{const cv=document.createElement("canvas");cv.width=320;cv.height=32;const c=cv.getContext("2d");c.fillStyle="#fff";c.font="bold 26px monospace";c.textAlign="center";c.textBaseline="middle";for(let i=0;i<10;i++)c.fillText(String(i),i*32+16,17);
 const tex=g.texture(cv),NC=Math.floor(46*q.n)+14,L=10,pb=g.dyn(9,NC*L),r=rng(6),C=[];for(let i=0;i<NC;i++)C.push({a:r()*TAU,d:2.5+r()*5.5,sp:2+r()*3.4,y0:r()*22,z:-2-r()*14});
 return {frame(t){env(g,pal,{});sky(g,pal,[.5,.5,8],[0,0,0]);g.camera(sin(t*.15)*.5,0,3,0,0,-8,1.0);let n=0;
  C.forEach(c=>{const hy=10-((c.y0+t*c.sp)%22);for(let k=0;k<L;k++){const y=hy+k*.55,f=1-k/L,gl=(Math.floor(t*6+k*3+c.a*9)%10+10)%10,x=cos(c.a)*c.d+sin(t*.2+c.a)*.4;const col=k===0?(pal.light?pal.uv:[1,.95,.8]):(k<3?pal.amber:pal.uv);sp(pb.arr,n++,x,y,c.z,col[0]*(pal.light?.8:1),col[1]*(pal.light?.8:1),col[2],(pal.light?.9:1)*f*(k?.8:1),.8+(k?0:.3),gl)}});
  g.particles(pb,n,{scale:1,glyph:tex,alphaBlend:!!pal.light})}}};
/* ---------- 12. honey (default): hex prisms pulsing in a wave ---------- */
S.honey=(g,q,pal)=>{const pr=g.upload(mesh.prism(.56,1,6)),NX=q.n>.5?8:6,NZ=q.n>.5?13:9;
 return {frame(t){env(g,pal,{fog:[10,40],ld:[-.3,-.8,-.4]});sky(g,pal,[.5,.5,8],[0,0,0]);g.camera(0,8.5,7.5,0,0,-.8,.9);
  for(let j=0;j<NZ;j++)for(let i=0;i<NX;i++){const x=(i-(NX-1)/2)*1.0*1.0+((j%2)?.5:0)-.25,z=(j-(NZ-1)/2)*.87*1.0,ph=sin(t*1.1+Math.hypot(x,z)*.7),h=.35+.55*(ph*.5+.5);const c=[lerp(pal.uv[0],pal.pink[0],ph*.5+.5),lerp(pal.uv[1],pal.pink[1],ph*.5+.5),lerp(pal.uv[2],pal.pink[2],ph*.5+.5)];g.reset();g.translate(x*1.12,h*.5-.6,z*1.12);g.draw(pr,pal.light?c:dim(c,.6),{sx:1,sy:h,sz:1,spec:.3,em:dim(c,.03+.08*(ph*.5+.5))})}}}};
/* ---------- galaxy (login fallback) ---------- */
S.galaxy=(g,q,pal)=>{const N=Math.floor(900*q.n)+120,pb=g.dyn(9,N+6),r=rng(13),P=[];for(let i=0;i<N;i++){const arm=i%3,d=Math.pow(r(),.7)*9,a=d*.85+arm*TAU/3+(r()-.5)*.35;P.push([a,d,(r()-.5)*.5*(1-d/10),r()])}
 return {frame(t){env(g,pal,{});sky(g,pal,[.5,.5,8],[0,0,0]);g.camera(0,5.2,11,0,0,0,.9);let n=0;const rot=t*.06;P.forEach(p=>{const a=p[0]+rot*(1.6-p[1]*.12);const c=p[3]<.5?pal.pink:(p[3]<.8?pal.uv:pal.amber);sp(pb.arr,n++,cos(a)*p[1],p[2]*3,sin(a)*p[1]*.62,c[0],c[1],c[2],.5+.35*sin(t*2+p[3]*30)*.5,.22+p[3]*.22)});for(let i=0;i<5;i++)sp(pb.arr,n++,0,0,0,pal.amber[0],pal.amber[1]*.8,pal.amber[2]*.6,.12,6+i*2);g.particles(pb,n,{scale:1})}}};
/* ---------- welcome (Enter screen): fly through rings, burst, confetti ---------- */
S.welcome=(g,q,pal)=>{const ring=g.upload(mesh.torus(1,.04,40,4)),conf=g.upload(mesh.box(.18,.3,.01)),N=Math.floor(70*q.n)+20,pb=g.dyn(9,400),r=rng(31),C=[],SP=[];
 for(let i=0;i<N;i++)C.push({a:r()*TAU,e:(r()-.2)*PI*.6,v:3.5+r()*5,sp:2+r()*5,ph:r()*TAU,c:[pal.uv,pal.pink,pal.amber,pal.cobalt][i%4]});for(let i=0;i<Math.floor(150*q.n);i++)SP.push([r()*TAU,r()*TAU,1+r()*5,r()]);
 return {frame(t){env(g,{...pal,light:0,bot:[.06,.03,.14],lc:[1,.95,.95],ambT:[.5,.45,.7],ambB:[.2,.15,.35]},{fog:[8,50]});g.clearSky([.03,.015,.08],[.06,.03,.14],[.14,.07,.26],[.5,.5,9],[.22,.1,.25],.6);
  const fly=Math.min(t,2.0),z0=-fly*fly*7;g.camera(sin(t*.3)*.5,cos(t*.25)*.3,z0+4,0,0,z0-10,1.0,.05,120);
  for(let i=0;i<30;i++){const z=-i*3.2-1,c=[lerp(pal.pink[0],pal.uv[0],i/30),lerp(pal.pink[1],pal.uv[1],i/30),lerp(pal.pink[2],pal.uv[2],i/30)];g.reset();g.translate(0,0,z);g.rotZ(t*.3+i*.5);g.rotX(PI/2);g.draw(ring,c,{sx:3.2,sy:3.2,sz:3.2,em:dim(c,.85)})}
  const b=t-1.8;let n=0;if(b>0){SP.forEach(s=>{const d=s[2]*Math.min(b,3)*1.8,fade=1-Math.min(1,b/3.2);sp(pb.arr,n++,cos(s[0])*cos(s[1]*.3)*d,sin(s[1])*d*.5,z0-6+sin(s[0])*d*.8,1,.7+.3*s[3],.4+.4*s[3],fade*.9,.5)});
   C.forEach(c=>{const d=c.v*Math.min(b,2.2),y=sin(c.e)*d-b*b*.7*0+(-Math.max(0,b-1.2)*Math.max(0,b-1.2)*1.4);g.reset();g.translate(cos(c.a)*cos(c.e)*d,y,z0-6+sin(c.a)*cos(c.e)*d);g.rotX(t*c.sp+c.ph);g.rotY(t*c.sp*.7);g.draw(conf,c.c,{em:dim(c.c,.6),cull:false,alpha:1-smooth(3.5,6,b)})})}
  for(let i=0;i<60;i++){const s=SP[i%SP.length];const u=((t*.4+s[3])%1);sp(pb.arr,n++,cos(s[0])*s[2]*1.1,sin(s[1])*s[2]*.7,z0-u*30,.9,.8,1,(1-u)*.7,.3)}
  g.particles(pb,n,{scale:1})}}};
/* ================== manager ================== */
const M={inst:null,name:null,variant:0,wantStatic:false,paused:false,raf:0,onFallback:null,level:0,lvlLock:/[?&]gov=off/.test(location.search)};
const nav=navigator,conn=nav.connection||{};
const REDUCED=!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches);
function startLevel(){const dm=nav.deviceMemory||4,cores=nav.hardwareConcurrency||4;let l=0;if(dm<=2||cores<=2)l=2;else if(dm<=4||cores<=4)l=1;if(conn.saveData)l=Math.max(l,2);if(/2g/.test(conn.effectiveType||""))l=Math.max(l,2);return l}
const LEVELS=[{scale:.75,fps:45,n:1},{scale:.5,fps:30,n:.6},{scale:.36,fps:24,n:.35}];
const isLight=()=>{const r=document.documentElement;return r.dataset.theme==="light"||(r.dataset.pg==="perf"&&r.dataset.theme!=="dark")};
function sizeCanvas(inst){const L=LEVELS[M.level],w=Math.max(160,Math.round(innerWidth*L.scale)),h=Math.max(160,Math.round(innerHeight*L.scale));inst.g.resize(w,h)}
function make(parent){const cv=document.createElement("canvas");cv.className=parent?"bg3d ov":"bg3d";cv.setAttribute("aria-hidden","true");(parent||document.body).prepend(cv);
  const g=G3D.create(cv,{antialias:false,powerPreference:"low-power",failIfSlow:false});if(!g){cv.remove();return null}
  const inst={cv,g,parent:parent||null,scene:null,mark:g.mark(),t0:performance.now(),frames:0,acc:0,last:0,dead:false};
  cv.addEventListener("webglcontextlost",e=>{e.preventDefault();if(M.inst===inst&&!inst.dead)M.fail("context lost")},false);return inst}
function build(){const i=M.inst;if(!i)return;if(i.scene){i.g.release(i.mark)}const pal=isLight()?PALS.light:PALS.dark,q={n:LEVELS[M.level].n};try{i.scene=S[M.name](i.g,q,pal,M.variant);i.pal=pal;i.sceneName=M.name}catch(e){console.warn("fx3d scene",M.name,e);M.fail("scene error")}}
function loop(now){M.raf=requestAnimationFrame(loop);const i=M.inst;if(!i||M.paused||i.dead||!i.scene)return;const L=LEVELS[M.level],iv=1000/L.fps;if(now-i.last<iv-2)return;const dt=now-i.last;i.last=now;
  const t=(now-i.t0)/1000;try{i.scene.frame(t)}catch(e){console.warn("fx3d frame",e);M.fail("frame error");return}
  /* governor: if frames take far longer than the budget, step the quality down; if even the lowest level is slow, hand over to the 2D background */
  i.frames++;if(i.frames>12){i.acc+=dt;if(i.frames%24===0){const avg=i.acc/24;i.acc=0;if(avg>iv*1.45&&!M.lvlLock){if(M.level<2){M.level++;sizeCanvas(i);build();i.frames=0;M.noteLevel&&M.noteLevel(M.level)}else M.fail("too slow")}}}else if(i.frames===13)i.acc=0}
M.fail=function(why){const cb=M.onFallback,name=M.name;M.stop();M.failed=why;if(cb)cb(name,why)};
M.start=function(name,o){o=o||{};if(!S[name])return false;M.failed=null;const parent=o.overlay||null;
  if(M.inst&&M.inst.parent!==parent)M.stop();
  M.name=name;M.variant=o.variant||0;M.onFallback=o.onFallback||M.onFallback;if(!M.inst){M.level=Math.max(M.level,startLevel());const i=make(parent);if(!i)return false;M.inst=i;sizeCanvas(i);addEventListener("resize",M._rs)}
  M.inst.t0=performance.now();M.inst.frames=0;M.inst.acc=0;build();if(!M.inst||!M.inst.scene)return false;
  if(REDUCED||conn.saveData||o.static){M.inst.scene.frame(o.staticT===undefined?2.5:o.staticT);if(M.raf){cancelAnimationFrame(M.raf);M.raf=0}return true}
  if(!M.raf)M.raf=requestAnimationFrame(loop);return true};
M._rs=()=>{if(M.inst){sizeCanvas(M.inst);if(M.inst.scene&&(REDUCED||conn.saveData))M.inst.scene.frame(2.5)}};
M.stop=function(){if(M.raf){cancelAnimationFrame(M.raf);M.raf=0}removeEventListener("resize",M._rs);const i=M.inst;M.inst=null;if(i){i.dead=true;try{i.g.dispose()}catch(e){}i.cv.remove()}};
M.rebuild=function(){if(M.inst&&M.name){build();if(M.inst.scene&&(REDUCED||conn.saveData))M.inst.scene.frame(2.5)}};
M.running=()=>!!(M.inst&&M.inst.scene);M._buffers=()=>M.inst?M.inst.g.buffers.length:0;M._raf=()=>M.raf;M._canvas=()=>M.inst&&M.inst.cv;M._size=()=>M.inst?[M.inst.g.W,M.inst.g.H]:null;M.levelNow=()=>M.level;M.scenes=Object.keys(S);
document.addEventListener("visibilitychange",()=>{M.paused=document.hidden;if(!document.hidden&&M.inst)M.inst.last=0});
/* offline render hook for tests/tools: render scene `name` at time t into a given canvas */
M.offscreen=function(name,canvas,t,o){o=o||{};const g=G3D.create(canvas,{preserve:true,antialias:!!o.aa});const pal=o.light?PALS.light:PALS.dark;const sc=S[name](g,{n:o.n||1},pal,o.variant||0);sc.frame(t);return g};
window.FX3D=M;
})();
