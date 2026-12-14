/* Login animation add-on. Hands typed values to the EXISTING login form (#u, #p, #go, #er). Falls back to the old card on any error. */
(function(){
"use strict";
var FX=window.FX||{off:false,reduced:false};
if(FX.off)return;                         // ?fx=off -> old card
var reduced=!!(window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches);
try{var l=document.createElement("link");l.rel="stylesheet";l.href="https://fonts.googleapis.com/css2?family=Poppins:wght@400;600;700&display=swap";document.head.appendChild(l)}catch(e){}
var BOY='<svg viewBox="0 0 120 200" width="120" height="200"><g class="legL" style="transform-origin:52px 118px"><rect x="46" y="118" width="12" height="52" rx="6" fill="#3B3B52"/><rect x="42" y="166" width="20" height="10" rx="5" fill="#FFA43A"/></g><g class="legR" style="transform-origin:68px 118px"><rect x="62" y="118" width="12" height="52" rx="6" fill="#3B3B52"/><rect x="60" y="166" width="20" height="10" rx="5" fill="#FFA43A"/></g><g class="armB" style="transform-origin:44px 84px"><rect x="38" y="82" width="10" height="38" rx="5" fill="#3A2466"/><circle cx="43" cy="122" r="6" fill="#f1c9a5"/></g><rect x="42" y="78" width="36" height="46" rx="12" fill="#3A2466" stroke="#E36CC4" stroke-width="2.5"/><path d="M42 100h36" stroke="#E36CC4" stroke-width="3"/><circle cx="60" cy="56" r="22" fill="#f1c9a5"/><path d="M38 52c0-24 44-24 44 0-10-9-34-9-44 0z" fill="#2b2b3a"/><circle cx="52" cy="58" r="3" fill="#222"/><circle cx="68" cy="58" r="3" fill="#222"/><path d="M52 68q8 7 16 0" stroke="#a0522d" stroke-width="2.5" fill="none"/><g class="armF" style="transform-origin:78px 84px"><rect x="74" y="82" width="10" height="38" rx="5" fill="#3A2466"/><circle cx="79" cy="122" r="6" fill="#f1c9a5"/><g class="bucket" style="transform-origin:79px 122px"><g transform="translate(79,122)"><path d="M-14 0h28l-4 26h-20z" fill="#E36CC4" stroke="#A8387F" stroke-width="2"/><ellipse cx="0" cy="0" rx="14" ry="4" fill="#FFB3EA"/><path d="M-12 -1q12 -24 24 0" fill="none" stroke="#777" stroke-width="2"/></g></g></g></svg>';
function rnd(a,b){return b===undefined?Math.random()*a:a+Math.random()*(b-a)}
function splatPath(cx,cy,R){var n=13,pts=[],i;for(i=0;i<n;i++){var a=i/n*Math.PI*2+rnd(-.12,.12),fin=(i%2===0);pts.push({a:a,r:fin?R*rnd(.9,1.22):R*rnd(.64,.8),fin:fin})}
  var P=function(a,r){return [cx+Math.cos(a)*r,cy+Math.sin(a)*r]};var d="",f=P(pts[0].a-.18,R*.55);d="M"+f[0].toFixed(1)+" "+f[1].toFixed(1);
  for(i=0;i<n;i++){var p=pts[i],nx=pts[(i+1)%n];if(p.fin){var b1=P(p.a-.16,R*.62),t=P(p.a,p.r),b2=P(p.a+.16,R*.62);var c1=P(p.a-.07,R*.9),c2=P(p.a+.07,R*.9);d+=" Q"+c1[0].toFixed(1)+" "+c1[1].toFixed(1)+" "+t[0].toFixed(1)+" "+t[1].toFixed(1)+" Q"+c2[0].toFixed(1)+" "+c2[1].toFixed(1)+" "+b2[0].toFixed(1)+" "+b2[1].toFixed(1)}
    else{var m=P(p.a,p.r),e=P(nx.a-.18,R*.58);d+=" Q"+m[0].toFixed(1)+" "+m[1].toFixed(1)+" "+e[0].toFixed(1)+" "+e[1].toFixed(1)}}
  return d+"Z"}
function start(login){ if(login.dataset.la)return;login.dataset.la="1";var box=login.querySelector(".box");if(!box)return;
  var done=false,timers=[],layer;
  try{
    document.documentElement.classList.add("la-on");
    var W=login.clientWidth||innerWidth,H=login.clientHeight||innerHeight;
    layer=document.createElement("div");layer.className="la";login.appendChild(layer);
    var s=Math.max(.8,Math.min(W/400,1.15)),base=H*.8,cx=W/2,cy=H*.4;
    layer.innerHTML='<svg class="fxs" width="'+W+'" height="'+H+'" viewBox="0 0 '+W+' '+H+'"><defs><radialGradient id="lg1" cx="40%" cy="35%" r="75%"><stop offset="0" stop-color="#FFB7EC"/><stop offset=".55" stop-color="#8A58FF"/><stop offset="1" stop-color="#4B2E83"/></radialGradient></defs><g id="paint"></g></svg><div class="boy"></div>'+
      '<button class="skipbtn" type="button">Skip</button>'+
      '<div class="lc"><h2>Welcome back</h2><p>Log in to Team Empire</p><label>Username</label><input class="lu" autocomplete="username" autocapitalize="none"><label>Password</label><div class="pw"><input class="lp" type="password" autocomplete="current-password"><button type="button" class="sh">Show</button></div><button class="go" type="button">Log in</button><div class="lerr"></div></div>';
    var boy=layer.querySelector(".boy"),card=layer.querySelector(".lc"),paint=layer.querySelector("#paint"),fxs=layer.querySelector(".fxs");
    boy.innerHTML=BOY;var svg=boy.firstChild;svg.style.width=120*s+"px";svg.style.height=200*s+"px";boy.style.top=(base-200*s)+"px";
    var u=card.querySelector(".lu"),p=card.querySelector(".lp"),err=card.querySelector(".lerr");
    card.querySelector(".sh").onclick=function(e){p.type=p.type==="password"?"text":"password";e.target.textContent=p.type==="password"?"Show":"Hide"};
    function submit(){var ou=login.querySelector("#u"),op=login.querySelector("#p"),go=login.querySelector("#go");if(!ou||!op||!go){err.textContent="Login form unavailable";return}
      ou.value=u.value;op.value=p.value;ou.dispatchEvent(new Event("input",{bubbles:true}));op.dispatchEvent(new Event("input",{bubbles:true}));go.click()}
    card.querySelector(".go").onclick=submit;[u,p].forEach(function(i){i.onkeydown=function(e){if(e.key==="Enter")submit()}});
    var oe=login.querySelector("#er");if(oe)new MutationObserver(function(){err.textContent=oe.textContent}).observe(oe,{childList:true,characterData:true,subtree:true});
    function showCard(instant){card.style.opacity=1;if(instant){card.style.clipPath="none";return}
      card.animate([{clipPath:"circle(0% at 50% 50%)"},{clipPath:"circle(150% at 50% 50%)"}],{duration:850,easing:"cubic-bezier(.2,.8,.2,1)",fill:"forwards"})}
    function finish(){if(done)return;done=true;timers.forEach(clearTimeout);layer.classList.add("done");[boy,fxs].forEach(function(e){e.style.transition="opacity .7s";e.style.opacity=0});setTimeout(function(){try{boy.remove();fxs.remove()}catch(e){}},800);setTimeout(function(){u.focus&&u.focus()},50)}
    var at=function(ms,fn){timers.push(setTimeout(function(){if(!done)try{fn()}catch(e){fallback(e)}},ms))};
    function fallback(e){console.warn("login-anim fallback",e);done=true;timers.forEach(clearTimeout);try{layer.remove()}catch(x){}document.documentElement.classList.remove("la-on")}
    layer.querySelector(".skipbtn").onclick=function(){if(card.style.opacity!=="1")showCard(true);else card.getAnimations().forEach(function(a){a.finish()});finish()};
    if(reduced){showCard(true);boy.remove();fxs.remove();layer.classList.add("done");return}
    /* 1) walk in */
    boy.classList.add("walk");var x0=-130*s,x1=cx-60*s;
    var wa=boy.animate([{transform:"translateX("+x0+"px)"},{transform:"translateX("+x1+"px)"}],{duration:1900,easing:"linear",fill:"forwards"});
    var armF=svg.querySelector(".armF"),bucket=svg.querySelector(".bucket");
    at(1900,function(){boy.classList.remove("walk");
      /* 2) wind up */
      armF.animate([{transform:"rotate(0deg)"},{transform:"rotate(75deg)"}],{duration:500,fill:"forwards",easing:"ease-out"});
      bucket.animate([{transform:"rotate(0deg)"},{transform:"rotate(-35deg)"}],{duration:500,fill:"forwards"})});
    at(2500,function(){ /* 3) throw */
      armF.animate([{transform:"rotate(75deg)"},{transform:"rotate(-150deg)"}],{duration:220,fill:"forwards",easing:"ease-in"});
      bucket.animate([{transform:"rotate(-35deg)"},{transform:"rotate(-120deg)"}],{duration:220,fill:"forwards"});
      var sx=x1+60*s+30*s,sy=base-200*s+60*s;
      var stream=document.createElementNS("http://www.w3.org/2000/svg","path");stream.setAttribute("d","M"+sx+" "+sy+" Q"+(cx+W*.12)+" "+(sy-H*.28)+" "+cx+" "+cy);stream.setAttribute("fill","none");stream.setAttribute("stroke","url(#lg1)");stream.setAttribute("stroke-width",14*s);stream.setAttribute("stroke-linecap","round");paint.appendChild(stream);
      var len=stream.getTotalLength();stream.style.strokeDasharray=len;stream.animate([{strokeDashoffset:len},{strokeDashoffset:0}],{duration:360,fill:"forwards",easing:"ease-out"});
      at(340,function(){ /* splat */
        var R=Math.min(W,H)*.42;var sp=document.createElementNS("http://www.w3.org/2000/svg","path");sp.setAttribute("d",splatPath(cx,cy,R));sp.setAttribute("fill","url(#lg1)");sp.setAttribute("stroke","#3A1F8F");sp.setAttribute("stroke-width","3");sp.style.transformOrigin=cx+"px "+cy+"px";paint.appendChild(sp);
        sp.animate([{transform:"scale(0)",opacity:.2},{transform:"scale(1.08)",opacity:1,offset:.7},{transform:"scale(1)",opacity:1}],{duration:480,fill:"forwards",easing:"cubic-bezier(.2,.9,.3,1)"});
        var hi=document.createElementNS("http://www.w3.org/2000/svg","path");hi.setAttribute("d",splatPath(cx-R*.08,cy-R*.1,R*.45));hi.setAttribute("fill","#FFD6F3");hi.setAttribute("opacity",".35");hi.style.transformOrigin=cx+"px "+cy+"px";paint.appendChild(hi);hi.animate([{transform:"scale(0)"},{transform:"scale(1)"}],{duration:560,fill:"forwards"});
        for(var i=0;i<22;i++){var a=rnd(6.283),dist=R*rnd(1.0,1.9),c=document.createElementNS("http://www.w3.org/2000/svg","circle");c.setAttribute("cx",cx);c.setAttribute("cy",cy);c.setAttribute("r",rnd(3,11)*s);c.setAttribute("fill","#9D6BFF");paint.appendChild(c);
          c.animate([{transform:"translate(0,0) scale(.3)",opacity:1},{transform:"translate("+Math.cos(a)*dist+"px,"+(Math.sin(a)*dist+rnd(0,40))+"px) scale(1)",opacity:1}],{duration:rnd(380,700),fill:"forwards",easing:"cubic-bezier(.1,.8,.3,1)"})}
        for(var j=0;j<7;j++){var dx=cx+rnd(-R*.8,R*.8),dy=cy+R*rnd(.25,.7),w=rnd(8,16)*s,hh=rnd(60,200)*s;var g=document.createElementNS("http://www.w3.org/2000/svg","g");
          g.innerHTML='<rect x="'+(dx-w/2)+'" y="'+dy+'" width="'+w+'" height="'+hh+'" rx="'+w/2+'" fill="url(#lg1)"/><circle cx="'+dx+'" cy="'+(dy+hh)+'" r="'+w*.85+'" fill="#9D6BFF"/>';paint.appendChild(g);g.style.transformOrigin=dx+"px "+dy+"px";g.animate([{transform:"scaleY(0)"},{transform:"scaleY(1)"}],{duration:rnd(700,1500),delay:rnd(200,500),fill:"both",easing:"ease-in"})}});
    });
    at(3300,function(){showCard(false)});          /* 4) card opens out of the splash */
    at(4500,finish);                               /* 5) boy + paint fade, card stays clean */
  }catch(e){ if(layer)try{layer.remove()}catch(x){} document.documentElement.classList.remove("la-on");console.warn("login-anim fallback",e);}
}
function check(){var l=document.querySelector(".login");if(l&&!l.dataset.la)start(l);if(!l)document.documentElement.classList.remove("la-on")}
new MutationObserver(check).observe(document.documentElement,{childList:true,subtree:true});
check();
})();
