/* Team Empire - FX engine: canvas backgrounds, logo-glow page change, auditor scene, welcome screen. Plain JS. */
(function(){
"use strict";
const q=new URLSearchParams(location.search);
const FX=window.FX={off:q.get("fx")==="off",reduced:!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches),scene:null};
const rnd=(a,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
const root=document.documentElement;
let cv,cx,W=0,H=0,DPR=1,raf=0,cur=null,t0=performance.now(),wm=null;
function ensure(){ if(cv)return; cv=document.createElement("canvas");cv.id="bg";cv.setAttribute("aria-hidden","true");document.body.prepend(cv);cx=cv.getContext("2d");
  wm=document.createElement("img");wm.src="logo.png";wm.className="wm";wm.alt="";document.body.prepend(wm);size();addEventListener("resize",()=>{size();if(cur&&cur.init)cur.init(W,H)});
  document.addEventListener("visibilitychange",()=>{if(document.hidden){cancelAnimationFrame(raf);raf=0}else if(cur&&!raf)loop()})}
function size(){DPR=Math.min(devicePixelRatio||1,1.5);W=innerWidth;H=innerHeight;cv.width=W*DPR;cv.height=H*DPR;cv.style.width=W+"px";cv.style.height=H+"px";cx.setTransform(DPR,0,0,DPR,0,0)}
const light=()=>root.dataset.theme==="light"||(root.dataset.pg==="perf"&&root.dataset.theme!=="dark");
const ink=a=>`rgba(${light()?"15,31,61":"255,255,255"},${a})`;
const base=()=>{const g=cx.createLinearGradient(0,0,0,H);if(light()){g.addColorStop(0,"#EDE7F9");g.addColorStop(1,"#E0D5F5")}else{g.addColorStop(0,"#140A2B");g.addColorStop(1,"#241447")}cx.fillStyle=g;cx.fillRect(0,0,W,H)};
const SC={};
SC.space={init(){this.st=Array.from({length:Math.round(W*H/5200)},()=>({x:rnd(W),y:rnd(H),r:rnd(.3,1.5),p:rnd(6)}));this.pl=[{x:.16,y:.2,r:22,a:"#8fb4ff",b:"#1d3470"},{x:.84,y:.58,r:15,a:"#f0b27a",b:"#7a3a1c"},{x:.3,y:.82,r:10,a:"#9be0c4",b:"#1f5b49"}];this.m=null;this.nx=3000},
 draw(t){this.st.forEach(s=>{cx.fillStyle=ink(.25+.5*Math.abs(Math.sin(t/900+s.p)));cx.fillRect(s.x,s.y,s.r,s.r)});
  this.pl.forEach(p=>{const x=p.x*W+Math.sin(t/9000+p.r)*6,y=p.y*H,g=cx.createRadialGradient(x-p.r/3,y-p.r/3,p.r/6,x,y,p.r);g.addColorStop(0,p.a);g.addColorStop(1,p.b);cx.fillStyle=g;cx.beginPath();cx.arc(x,y,p.r,0,7);cx.fill();if(p.r>20){cx.strokeStyle="rgba(227,108,196,.5)";cx.lineWidth=1.5;cx.beginPath();cx.ellipse(x,y,p.r*1.7,p.r*.4,-.4,0,7);cx.stroke()}});
  const bx=W*.9,by=H*.1;cx.fillStyle="#000";cx.beginPath();cx.arc(bx,by,9,0,7);cx.fill();cx.strokeStyle="rgba(255,160,60,.7)";cx.lineWidth=2;cx.beginPath();cx.ellipse(bx,by,18,5,t/2500,0,7);cx.stroke();cx.strokeStyle="rgba(255,220,150,.35)";cx.beginPath();cx.ellipse(bx,by,26,8,t/2500,0,7);cx.stroke();
  if(t>this.nx){this.m={x:rnd(W*.4,W),y:-10,s:t};this.nx=t+5000}
  if(this.m){const k=(t-this.m.s)/1100;if(k>1)this.m=null;else{const x=this.m.x-k*W*.5,y=this.m.y+k*H*.45;const g=cx.createLinearGradient(x,y,x+90,y-50);g.addColorStop(0,"rgba(255,225,245,.95)");g.addColorStop(1,"rgba(255,225,245,0)");cx.strokeStyle=g;cx.lineWidth=2;cx.beginPath();cx.moveTo(x,y);cx.lineTo(x+90,y-50);cx.stroke()}}}};
SC.galaxy={init(){this.st=Array.from({length:Math.round(W*H/2600)},()=>({a:rnd(6.283),d:Math.pow(Math.random(),.6),r:rnd(.3,1.6),p:rnd(6)}))},
 draw(t){const cxn=W/2,cyn=H/2,R=Math.hypot(W,H)/2;const g=cx.createRadialGradient(cxn,cyn,0,cxn,cyn,R*.7);g.addColorStop(0,"rgba(227,108,196,.16)");g.addColorStop(.5,"rgba(122,77,255,.18)");g.addColorStop(1,"rgba(0,0,0,0)");cx.fillStyle=g;cx.fillRect(0,0,W,H);
  this.st.forEach(s=>{const a=s.a+t/26000*(1.3-s.d),x=cxn+Math.cos(a)*s.d*R*(1+Math.sin(s.a*3)*.15),y=cyn+Math.sin(a)*s.d*R*.7;cx.fillStyle=`rgba(255,255,255,${.25+.6*Math.abs(Math.sin(t/800+s.p))})`;cx.fillRect(x,y,s.r,s.r)})}};
SC.money={init(){this.it=Array.from({length:26},(_,i)=>this.mk(i%3===0?"coin":"note",true))},mk(k,init){return {k,x:rnd(W),y:init?rnd(-H,H):rnd(-80,-10),v:rnd(30,80),r:rnd(6.28),vr:rnd(-1.2,1.2),s:rnd(.8,1.4),ph:rnd(6)}},
 draw(t,dt){this.it.forEach((o,i)=>{o.y+=o.v*dt/1000;o.r+=o.vr*dt/1000;o.x+=Math.sin(t/900+o.ph)*.4;if(o.y>H+40)this.it[i]=this.mk(o.k);cx.save();cx.translate(o.x,o.y);cx.rotate(o.r);cx.scale(o.s,o.s*Math.abs(Math.cos(t/700+o.ph)*.5+.6));
  if(o.k==="coin"){cx.fillStyle="#e8b94a";cx.beginPath();cx.arc(0,0,11,0,7);cx.fill();cx.strokeStyle="#a37a1f";cx.lineWidth=2;cx.beginPath();cx.arc(0,0,7.5,0,7);cx.stroke();cx.fillStyle="#a37a1f";cx.font="bold 10px sans-serif";cx.textAlign="center";cx.fillText("৳",0,3.5)}
  else{cx.fillStyle="#3c9a6a";cx.fillRect(-18,-9,36,18);cx.strokeStyle="#bff0d3";cx.lineWidth=1;cx.strokeRect(-15,-6,30,12);cx.fillStyle="#bff0d3";cx.beginPath();cx.arc(0,0,4.5,0,7);cx.fill();cx.fillStyle="#2a7a52";cx.font="bold 8px sans-serif";cx.textAlign="center";cx.fillText("৳",0,3)}cx.restore()})}};
SC.aurora={init(){},draw(t){const cols=[[122,77,255],[227,108,196],[47,91,255],[255,164,58]];cols.forEach((c,i)=>{cx.beginPath();cx.moveTo(0,H);for(let x=0;x<=W+14;x+=14){cx.lineTo(x,H*(.22+.1*i)+Math.sin(x*.006+t*.0005*(i+1)+i*2)*46+Math.sin(x*.015-t*.0007)*14)}cx.lineTo(W,H);cx.closePath();const g=cx.createLinearGradient(0,H*.1,0,H*.7);g.addColorStop(0,`rgba(${c},.0)`);g.addColorStop(.35,`rgba(${c},${light()?.22:.3})`);g.addColorStop(1,`rgba(${c},0)`);cx.fillStyle=g;cx.fill()})}};
SC.digits={keep:true,init(){this.cols=Array.from({length:Math.ceil(W/18)},()=>({y:rnd(-H,0),v:rnd(60,160)}));cx.fillStyle=light()?"#EDE7F9":"#140A2B";cx.fillRect(0,0,W,H)},
 draw(t,dt){cx.fillStyle=light()?"rgba(237,231,249,.16)":"rgba(20,10,43,.16)";cx.fillRect(0,0,W,H);cx.font="14px monospace";this.cols.forEach((c,i)=>{c.y+=c.v*dt/1000;if(c.y>H+20){c.y=rnd(-200,0);c.v=rnd(60,160)}cx.fillStyle="rgba(227,108,196,.85)";cx.fillText(Math.floor(Math.random()*10),i*18,c.y);cx.fillStyle=light()?"rgba(124,58,237,.35)":"rgba(122,77,255,.42)";cx.fillText(Math.floor(Math.random()*10),i*18,c.y-16)})}};
SC.waves={init(){},draw(t){const cols=["#7A4DFF","#E36CC4","#FFA43A","#2F5BFF"];cols.forEach((c,k)=>{cx.strokeStyle=c;cx.globalAlpha=light()?.5:.75;cx.lineWidth=2;cx.shadowColor=c;cx.shadowBlur=light()?0:12;cx.beginPath();for(let x=0;x<=W;x+=8){const y=H*(.3+.14*k)+Math.sin(x*.012+t*.0014*(1+k*.3)+k)*28+Math.sin(x*.03-t*.002)*8;x?cx.lineTo(x,y):cx.moveTo(x,y)}cx.stroke()});cx.shadowBlur=0;cx.globalAlpha=1}};
SC.ripples={init(){this.em=[[.2,.25],[.78,.35],[.35,.7],[.8,.8]]},draw(t){this.em.forEach((e,i)=>{const x=e[0]*W,y=e[1]*H;for(let k=0;k<3;k++){const p=((t/2600+k/3+i*.2)%1);cx.strokeStyle=`rgba(227,108,196,${.55*(1-p)})`;cx.lineWidth=2;cx.beginPath();cx.arc(x,y,12+p*90,0,7);cx.stroke()}cx.fillStyle=ink(.55);cx.beginPath();cx.roundRect?cx.roundRect(x-6,y-10,12,20,3):cx.rect(x-6,y-10,12,20);cx.fill();cx.fillStyle=light()?"#EDE7F9":"#140A2B";cx.fillRect(x-4,y-7,8,11)})}};
SC.lens={init(){},draw(t){const rows=Math.ceil(H/22);for(let r=0;r<rows;r++){const w=(.35+.5*Math.abs(Math.sin(r*12.9)))*W*.8;cx.fillStyle=ink(.06);cx.fillRect(W*.08,r*22+8,w,6)}
  const sy=(t/6)%(H+80)-40;const g=cx.createLinearGradient(0,sy-30,0,sy+30);g.addColorStop(0,"rgba(227,108,196,0)");g.addColorStop(.5,"rgba(227,108,196,.35)");g.addColorStop(1,"rgba(227,108,196,0)");cx.fillStyle=g;cx.fillRect(0,sy-30,W,60);
  const lx=W/2+Math.sin(t/1700)*W*.32,ly=H/2+Math.cos(t/2300)*H*.28;cx.strokeStyle="#E36CC4";cx.lineWidth=4;cx.beginPath();cx.arc(lx,ly,34,0,7);cx.stroke();cx.fillStyle="rgba(227,108,196,.12)";cx.fill();cx.beginPath();cx.moveTo(lx+24,ly+24);cx.lineTo(lx+52,ly+52);cx.lineWidth=7;cx.stroke()}};
SC.honey={init(){},draw(t){const r=30,hx=r*1.5,hy=r*Math.sqrt(3);for(let c=-1;c*hx<W+r;c++)for(let rw=-1;rw*hy<H+r;rw++){const x=c*hx,y=rw*hy+(c%2?hy/2:0),p=(Math.sin(t/1100+(x+y)*.012)+1)/2;cx.strokeStyle=ink(.04+.14*p*p);cx.lineWidth=1;cx.beginPath();for(let i=0;i<6;i++){const a=i*Math.PI/3;i?cx.lineTo(x+r*.92*Math.cos(a),y+r*.92*Math.sin(a)):cx.moveTo(x+r*.92*Math.cos(a),y+r*.92*Math.sin(a))}cx.closePath();cx.stroke();if(p>.93){cx.fillStyle="rgba(122,77,255,.14)";cx.fill()}}}};
let last=0;
function loop(){raf=requestAnimationFrame(loop);const t=performance.now()-t0,dt=Math.min(60,t-last||16);last=t;if(!cur)return;if(!cur.keep)base();cur.draw(t,dt)}
const FB2D={crystals:"honey",orbs:"aurora",radar:"ripples",gears:"honey",tiles:"honey",tunnel:"waves",welcome:"galaxy"};
function use2d(name){const nm=FB2D[name]||name;cv.style.display="block";cv.dataset.mode="2d";wm.style.display=nm==="galaxy"?"none":"block";const s=SC[nm]||SC.honey;if(cur===s&&raf)return;cur=s;if(s.init)s.init();
  if(FX.off||FX.reduced){cancelAnimationFrame(raf);raf=0;if(!s.keep)base();s.draw(1500,16);return}
  if(!raf){last=0;loop()}}
FX.bg=function(name,variant){ ensure();document.body.classList.toggle("has-bg",!!name&&name!=="none");FX.scene=name||null;cv.dataset.scene=name||"none";
  if(!name||name==="none"){if(window.FX3D)FX3D.stop();cur=null;cancelAnimationFrame(raf);raf=0;cx.clearRect(0,0,W,H);cv.style.display="none";cv.dataset.mode="none";wm.style.display="none";return}
  /* real-time 3D first (adaptive quality inside FX3D); the 2D canvas scenes are the fallback for devices/browsers that cannot do it */
  if(!FX.off&&window.FX3D&&FX3D.scenes.indexOf(name)>=0){cancelAnimationFrame(raf);raf=0;cur=null;cv.style.display="none";
    const ok=FX3D.start(name,{variant:variant||0,onFallback:n=>{FX.scene=n;use2d(n)}});if(ok){cv.dataset.mode="3d";wm.style.display=name==="galaxy"?"none":"block";return}}
  if(window.FX3D)FX3D.stop();use2d(name)};
FX.light=()=>{if(window.FX3D&&FX3D.running())FX3D.rebuild();if(cur&&cur.init)cur.init()};
/* count-up for simple numeric values */
FX.counts=function(rootEl){ if(FX.off||FX.reduced)return;(rootEl||document).querySelectorAll(".card .vl").forEach(el=>{const m=/^(-?\d+(?:\.\d+)?)(%|s)?$/.exec(el.textContent.trim());if(!m)return;const to=+m[1],dec=(m[1].split(".")[1]||"").length,suf=m[2]||"",s=performance.now();(function f(n){const p=Math.min(1,(n-s)/800);el.textContent=(to*(1-Math.pow(1-p,3))).toFixed(dec)+suf;if(p<1)requestAnimationFrame(f)})(s)})};
/* logo glow page change */
function logoHtml(){return `<div class="fxl"><div class="flare"></div><div class="ring r1"></div><div class="ring r2"></div><img src="logo.png" alt=""><div class="scan"></div></div>`}
let tx=null;
FX.transition=function(fn){ if(FX.off||FX.reduced){fn();return}
  if(tx)return; tx=document.createElement("div");tx.className="tx";tx.innerHTML=logoHtml();document.body.appendChild(tx);requestAnimationFrame(()=>tx.classList.add("on"));
  setTimeout(()=>{fn()},420);setTimeout(()=>{tx.classList.remove("on")},520);setTimeout(()=>{tx&&tx.remove();tx=null},850)};
/* auditor scene (2 s) */
FX.auditor=function(label){ if(FX.off||FX.reduced)return;const d=document.createElement("div");d.className="aud";
  d.innerHTML=`<div class="stage"><svg viewBox="0 0 200 170" class="who"><g class="bob"><circle cx="100" cy="36" r="17" fill="#f1c9a5"/><path d="M83 33c2-18 32-18 34 0-8-6-26-6-34 0z" fill="#2b2b3a"/><path d="M82 38a18 18 0 0 1 36 0" fill="none" stroke="#E36CC4" stroke-width="3"/><rect x="77" y="34" width="7" height="13" rx="3" fill="#E36CC4"/><rect x="116" y="34" width="7" height="13" rx="3" fill="#E36CC4"/><path d="M80 47q-4 14 8 14" stroke="#E36CC4" stroke-width="2" fill="none"/><circle cx="94" cy="37" r="2" fill="#222"/><circle cx="106" cy="37" r="2" fill="#222"/><path d="M95 44q5 4 10 0" stroke="#a0522d" stroke-width="2" fill="none"/><rect x="78" y="55" width="44" height="40" rx="12" fill="#3A2466" stroke="#E36CC4" stroke-width="2"/><path d="M100 55v40" stroke="#E36CC4"/><g class="clip"><rect x="118" y="62" width="30" height="38" rx="4" fill="#fff" stroke="#E36CC4" stroke-width="2"/><path d="M123 72h20M123 80h20M123 88h14" stroke="#A9A3C2" stroke-width="2"/><path class="tick" d="M124 71l3 3 6-7" stroke="#2ec27e" stroke-width="3" fill="none"/></g><rect x="82" y="94" width="16" height="22" rx="6" fill="#2B2B36"/><rect x="102" y="94" width="16" height="22" rx="6" fill="#2B2B36"/></g></svg><img class="lg" src="logo.png" alt="">
  <div class="wave">${Array.from({length:14},(_,i)=>`<i style="animation-delay:${i*70}ms"></i>`).join("")}</div></div><div class="cap">${label||"Quality audit in progress…"}</div><button class="skp">Skip</button>`;
  document.body.appendChild(d);requestAnimationFrame(()=>d.classList.add("on"));const end=()=>{d.classList.remove("on");setTimeout(()=>d.remove(),350)};d.querySelector(".skp").onclick=end;d.onclick=end;setTimeout(end,2000)};
/* welcome screen */
const QUOTES=[["Great teams are built one call at a time.","বড় দল গড়ে ওঠে প্রতিটি কলের মাধ্যমে।"],["Quality is never an accident.","মান কখনো দুর্ঘটনা নয়, এটি প্রচেষ্টার ফল।"],["Empathy turns a complaint into loyalty.","সহমর্মিতা অভিযোগকে বিশ্বস্ততায় বদলে দেয়।"],["Small improvements every day make an Empire.","প্রতিদিনের ছোট উন্নতিই গড়ে তোলে সাম্রাজ্য।"],["Be the voice customers remember.","এমন কণ্ঠ হও যা গ্রাহক মনে রাখে।"]];
function greet(){const h=new Date().getHours();return h<5?["Good night","শুভ রাত্রি"]:h<12?["Good morning","শুভ সকাল"]:h<16?["Good afternoon","শুভ অপরাহ্ন"]:h<19?["Good evening","শুভ সন্ধ্যা"]:["Good night","শুভ রাত্রি"]}
FX.welcome=function(o,done){ if(FX.off||FX.reduced){done();return}
  const w=document.createElement("div");w.className="wl";const g=greet();const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
  w.innerHTML=`<canvas class="warp"></canvas><button class="skp">Skip</button><div class="wc"><div class="lgw"><div class="flare"></div><img src="${o.photo?esc(o.photo):"logo.png"}" class="${o.photo?"ph":"lg"}" alt=""></div><h1 class="ty"></h1><div class="gr">${g[0]} · ${g[1]}</div><div class="qt"><div class="qe"></div><div class="qb"></div></div><div class="pw"><div class="pl">Empire Power · ${esc(o.powerLabel)}</div><div class="pb"><i></i></div></div><div class="stt">${o.stats.map(s=>`<div><b data-n="${esc(s[1])}">${esc(s[1])}</b><span>${esc(s[0])}</span></div>`).join("")}</div><button class="ib gold ent">Enter</button></div>`;
  document.body.appendChild(w);let over=false,T=[];const fin=()=>{if(over)return;over=true;T.forEach(clearTimeout);cancelAnimationFrame(wr);w.classList.add("out");setTimeout(()=>{w.remove();done()},350)};
  w.querySelector(".skp").onclick=fin;w.querySelector(".ent").onclick=fin;
  const use3d=!FX.off&&((window.CINE&&CINE.welcome(w))||(window.FX3D&&FX3D.start("welcome",{overlay:w})));const c=w.querySelector(".warp");if(use3d)c.remove();const x=use3d?null:c.getContext("2d");if(!use3d){c.width=innerWidth;c.height=innerHeight}const st=Array.from({length:150},()=>({a:rnd(6.283),d:rnd(10,60),v:rnd(.6,1.6)}));const ws=performance.now();let wr;
  if(!use3d)(function f(n){const k=(n-ws)/1700;x.fillStyle=k<1?"rgba(10,5,24,.28)":"rgba(10,5,24,.14)";x.fillRect(0,0,c.width,c.height);const cxn=c.width/2,cyn=c.height/2;st.forEach(s=>{const sp=k<1?(1+k*k*28):1.4;const d0=s.d;s.d+=s.v*sp;const R=Math.hypot(cxn,cyn);if(s.d>R){s.d=rnd(5,40);s.a=rnd(6.283)}x.strokeStyle=k<1?"rgba(255,215,245,.9)":"rgba(255,255,255,.5)";x.lineWidth=k<1?1.5:1;x.beginPath();x.moveTo(cxn+Math.cos(s.a)*d0,cyn+Math.sin(s.a)*d0);x.lineTo(cxn+Math.cos(s.a)*s.d,cyn+Math.sin(s.a)*s.d);x.stroke()});wr=requestAnimationFrame(f)})(ws);
  const at=(ms,fn)=>T.push(setTimeout(fn,ms));at(1500,()=>w.classList.add("s1"));
  const ty=w.querySelector(".ty"),txt=o.title;at(2000,()=>{let i=0;const iv=setInterval(()=>{ty.textContent=txt.slice(0,++i);if(i>=txt.length)clearInterval(iv)},45);T.push(iv)});
  at(3000,()=>w.classList.add("s2"));
  let qi=0;const qe=w.querySelector(".qe"),qb=w.querySelector(".qb");const sq=()=>{qe.textContent=QUOTES[qi%QUOTES.length][0];qb.textContent=QUOTES[qi%QUOTES.length][1];qi++};at(3300,()=>{w.classList.add("s3");sq();T.push(setInterval(sq,3200))});
  at(3900,()=>{w.classList.add("s4");w.querySelector(".pb i").style.width=Math.round(o.power*100)+"%"});at(4300,()=>w.classList.add("s5"));
  at(4800,()=>w.classList.add("s6"));at(26000,fin)};
FX.logoHtml=logoHtml;
})();
