/* Team Empire - cinematic video backgrounds (replaces the abstract canvas/3D scenes).
   Every page gets one of six real jungle clips, cross-faded when the page changes.
   Falls back to the old FX scenes if a clip cannot load. ?fx=off, reduced-motion and data-saver show a still poster only. */
(function(){
"use strict";
var FX=window.FX;if(!FX||FX.off)return;
var MAP={space:"deer",galaxy:"deer",honey:"deer",tiles:"deer",radar:"tiger",tunnel:"tiger",gears:"tiger",aurora:"dragon",orbs:"dragon",digits:"fire",lens:"fire",ripples:"rain",waves:"rain",money:"regrow",crystals:"regrow",welcome:"regrow"};
var conn=navigator.connection||{};
var still=!!FX.reduced||!!conn.saveData||/2g/.test(conn.effectiveType||"");
var orig=FX.bg,layer=null,vs=[],front=0,cur=null,alive=true;
function src(n){return "media/pg/"+n+".mp4"}
function poster(n){return "media/pg/"+n+".jpg"}
function ensure(){
  if(layer&&document.body.contains(layer))return;
  layer=document.createElement("div");layer.className="cine";layer.setAttribute("aria-hidden","true");
  layer.innerHTML='<video class="cv on" muted loop playsinline webkit-playsinline disablepictureinpicture preload="auto"></video><video class="cv" muted loop playsinline webkit-playsinline disablepictureinpicture preload="auto"></video><div class="cshade"></div>';
  document.body.prepend(layer);vs=[].slice.call(layer.querySelectorAll("video"));front=0;cur=null;
  vs.forEach(function(v){v.muted=true;v.addEventListener("error",function(){if(v.getAttribute("src"))bad()})});
}
function bad(){ /* a clip failed -> use the original animated scene instead */
  if(!alive)return;alive=false;hide();var s=FX.scene;orig.call(FX,s&&s!=="none"?s:"galaxy")}
function hide(){document.body.classList.remove("has-cine");if(layer){layer.remove();layer=null}vs=[];cur=null}
function show(name){
  ensure();if(!layer)return;document.body.classList.add("has-cine");
  var clip=MAP[name]||"deer";if(clip===cur)return;cur=clip;layer.style.backgroundImage="url("+poster(clip)+")";
  if(still){vs.forEach(function(v){v.removeAttribute("src");v.classList.remove("on")});return}
  var nxt=vs[1-front],old=vs[front];nxt.setAttribute("src",src(clip));nxt.poster=poster(clip);
  var go=function(){nxt.removeEventListener("playing",go);nxt.classList.add("on");setTimeout(function(){if(old!==nxt&&cur===clip){old.classList.remove("on");try{old.pause()}catch(e){}}},900)};
  nxt.addEventListener("playing",go);
  var p=nxt.play();if(p&&p.catch)p.catch(function(){});front=1-front}
FX.bg=function(name,variant){
  if(!alive)return orig.call(FX,name,variant);
  if(!name||name==="none"){orig.call(FX,"none");hide();return}
  orig.call(FX,"none");           /* stop canvas + 3D */
  document.body.classList.add("has-bg");FX.scene=name;show(name)};
document.addEventListener("visibilitychange",function(){if(!layer)return;vs.forEach(function(v){if(document.hidden)v.pause();else if(v.classList.contains("on")&&!still){var p=v.play();if(p&&p.catch)p.catch(function(){})}})});
/* welcome screen: a clip instead of the star-warp / 3D rings */
window.CINE={welcome:function(w){ if(!alive)return false;
  var v=document.createElement("video");v.className="wlvid";v.muted=true;v.loop=true;v.autoplay=!still;v.setAttribute("playsinline","");v.setAttribute("webkit-playsinline","");v.poster=poster("regrow");
  if(!still){v.src=src("regrow");var p=v.play();if(p&&p.catch)p.catch(function(){})}
  var sh=document.createElement("div");sh.className="wlshade";w.insertBefore(sh,w.firstChild);w.insertBefore(v,w.firstChild);return true}};
})();
