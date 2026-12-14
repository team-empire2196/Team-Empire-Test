/* updater.js - admin "Update Data": Excel (+password) -> same JSON as scripts/build_data.py -> publish to GitHub (contents API). */
(function(){
"use strict";
const $=(s,r)=>(r||document).querySelector(s),enc=s=>new TextEncoder().encode(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const b64e=u8=>{let s="";for(let i=0;i<u8.length;i+=0x8000)s+=String.fromCharCode.apply(null,u8.subarray(i,i+0x8000));return btoa(s)};
const b64d=s=>{const b=atob(s.replace(/\s/g,"")),o=new Uint8Array(b.length);for(let i=0;i<b.length;i++)o[i]=b.charCodeAt(i);return o};
const TK="tep_gh_token",CK="tep_gh_cfg";
/* ---- token kept encrypted on this device, key derived from the Excel password (AES-GCM + PBKDF2) ---- */
async function kdf(pw,salt){const k=await crypto.subtle.importKey("raw",enc(pw),"PBKDF2",false,["deriveKey"]);return crypto.subtle.deriveKey({name:"PBKDF2",salt,iterations:200000,hash:"SHA-256"},k,{name:"AES-GCM",length:256},false,["encrypt","decrypt"])}
async function sealToken(token,pw){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12)),k=await kdf(pw,salt);const ct=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},k,enc(token)));return {v:1,salt:b64e(salt),iv:b64e(iv),ct:b64e(ct)}}
async function openToken(o,pw){const k=await kdf(pw,b64d(o.salt));return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv:b64d(o.iv)},k,b64d(o.ct)))}
const loadCfg=()=>{try{return JSON.parse(localStorage.getItem(CK)||"{}")}catch(e){return{}}};
/* ---- GitHub contents API ---- */
function gh(token){const H={"Authorization":"Bearer "+token,"Accept":"application/vnd.github+json","X-GitHub-Api-Version":"2022-11-28"};
  const fail=async(r,what)=>{let m="";try{m=(await r.json()).message||""}catch(e){}
    if(r.status===401)throw new Error("GitHub rejected the token (401). Make a new token and try again.");
    if(r.status===403)throw new Error("GitHub refused ("+(m||"403")+"). The token needs 'Contents: Read and write' for this repository.");
    if(r.status===404)throw new Error("GitHub says not found (404) for "+what+". Check owner, repository, branch and file path - and that the token can access this repository.");
    const e=new Error("GitHub error "+r.status+": "+m);e.status=r.status;throw e};
  return {async get(o){const u=`https://api.github.com/repos/${o.owner}/${o.repo}/contents/${o.path.split("/").map(encodeURIComponent).join("/")}?ref=${encodeURIComponent(o.branch)}`;let r;try{r=await fetch(u,{headers:H,cache:"no-store"})}catch(e){throw new Error("Could not reach GitHub (no internet?).")}
      if(r.status===404)return null;if(!r.ok)await fail(r,"the file");const j=await r.json();let content=j.content;
      if(!content||j.encoding==="none"){const b=await fetch(`https://api.github.com/repos/${o.owner}/${o.repo}/git/blobs/${j.sha}`,{headers:H,cache:"no-store"});if(!b.ok)await fail(b,"the file");content=(await b.json()).content}
      return {sha:j.sha,text:new TextDecoder().decode(b64d(content))}},
    async put(o,text,sha,msg){const u=`https://api.github.com/repos/${o.owner}/${o.repo}/contents/${o.path.split("/").map(encodeURIComponent).join("/")}`;const body={message:msg,content:b64e(enc(text)),branch:o.branch};if(sha)body.sha=sha;
      let r;try{r=await fetch(u,{method:"PUT",headers:Object.assign({"Content-Type":"application/json"},H),body:JSON.stringify(body)})}catch(e){throw new Error("Could not reach GitHub (no internet?).")}
      if(!r.ok)await fail(r,"the repository");return r.json()}}}
async function probePhotos(eids){const have=new Set();await Promise.all(eids.map(async e=>{try{const r=await fetch(`photos/${e}.jpg`,{method:"HEAD",cache:"no-store"});if(r.ok)have.add(e)}catch(x){}}));return have}
/* ---- UI ---- */
const loadJs=src=>new Promise((res,rej)=>{const s=document.createElement("script");s.src=src;s.onload=res;s.onerror=()=>rej(new Error("Could not load "+src));document.head.appendChild(s)});
async function open(){
  try{if(!window.JSZip)await loadJs("vendor/jszip.min.js");if(!window.XLSXR)await loadJs("xlsxreader.js");if(!window.BUILD)await loadJs("builddata.js")}
  catch(e){alert("Updater files could not be loaded: "+e.message+". Check your internet connection.");return}
  const cfg0=Object.assign({owner:"",repo:"",branch:"main",path:"data/dashboard.json"},window.__ghdefaults||{},loadCfg());
  const hasTok=!!localStorage.getItem(TK);
  const mo=document.createElement("div");mo.className="modal";mo.id="updm";
  mo.innerHTML=`<div class="sheet"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">Update Data</h2><button class="chip" id="u-x">Close</button></div>
  <div class="mut" style="font-size:12px;margin:6px 0">Choose the new KPI Excel file, type its password and press the button. Nothing leaves your phone except the finished data file sent to your GitHub.</div>
  <div class="fld"><label>Excel file (.xlsx)</label><input id="u-file" type="file" accept=".xlsx"></div>
  <div class="fld"><label>Excel password</label><input id="u-pw" type="password" autocomplete="off"></div>
  ${hasTok?'<div class="mut" style="font-size:12px;margin:4px 0" id="u-tokn">🔒 A GitHub token is saved on this device (encrypted with your Excel password). <a href="#" id="u-forget" style="color:var(--link)">Forget it</a></div>':""}
  <details class="card" ${cfg0.owner&&cfg0.repo?"":"open"}><summary><b>GitHub settings</b></summary>
   <div class="fld"><label>Owner (your GitHub user name)</label><input id="u-owner" value="${esc(cfg0.owner)}" autocapitalize="none"></div>
   <div class="fld"><label>Repository</label><input id="u-repo" value="${esc(cfg0.repo)}" autocapitalize="none"></div>
   <div class="fld"><label>Branch</label><input id="u-branch" value="${esc(cfg0.branch)}" autocapitalize="none"></div>
   <div class="fld"><label>Data file path</label><input id="u-path" value="${esc(cfg0.path)}" autocapitalize="none"></div>
   <div class="fld" id="u-tokf" ${hasTok?'style="display:none"':""}><label>GitHub token (asked only the first time; then kept encrypted on this device)</label><input id="u-token" type="password" autocomplete="off"></div>
  </details>
  <button class="ib gold" id="u-go" style="width:100%;margin-top:12px;min-height:46px">Update everything</button>
  <ul id="u-log" class="ulog" aria-live="polite"></ul><div id="u-after"></div></div>`;
  document.body.appendChild(mo);
  const log=(t,cls)=>{const li=document.createElement("li");li.className=cls||"";li.textContent=t;$("#u-log",mo).appendChild(li);li.scrollIntoView({block:"nearest"});return li};
  $("#u-x",mo).onclick=()=>mo.remove();
  const fg=$("#u-forget",mo);if(fg)fg.onclick=e=>{e.preventDefault();localStorage.removeItem(TK);$("#u-tokf",mo).style.display="";$("#u-tokn",mo).remove();log("Saved token removed from this device.")};
  let busy=false;
  $("#u-go",mo).onclick=async()=>{ if(busy)return;const file=$("#u-file",mo).files[0],pw=$("#u-pw",mo).value;$("#u-log",mo).innerHTML="";$("#u-after",mo).innerHTML="";
    const o={owner:$("#u-owner",mo).value.trim(),repo:$("#u-repo",mo).value.trim(),branch:$("#u-branch",mo).value.trim()||"main",path:$("#u-path",mo).value.trim()};
    if(!file){log("Choose the Excel file first.","bad");return}if(!pw){log("Type the Excel password.","bad");return}if(!o.owner||!o.repo||!o.path){log("Fill in the GitHub settings (owner, repository, file path).","bad");$("details",mo).open=true;return}
    busy=true;$("#u-go",mo).disabled=true;
    try{
      log("1/6 Reading the file…");const bytes=new Uint8Array(await file.arrayBuffer());
      const l2=log("2/6 Unlocking the workbook (a few seconds)…");const wb=await XLSXR.open(bytes,pw,p=>{l2.textContent=`2/6 Unlocking the workbook… ${Math.round(p*100)}%`});l2.textContent="2/6 Workbook unlocked ✔";
      log("3/6 Reading sheets and building the data…");let r=await BUILD.build(wb,{photos:new Set()});const eids=Object.keys(r.doc.months[r.report.month].agents);
      const photos=await probePhotos(eids);r=await BUILD.build(wb,{photos});
      const rep=r.report,bad=Object.entries(rep.verification).filter(([k,v])=>v.mismatches>0);
      log(`   Month ${rep.month} · ${rep.agents} agents · ${Object.keys(rep.verification).length} checks, ${bad.length} with differences · ${photos.size} photos found`);
      bad.forEach(([k,v])=>log(`   ⚠ ${k}: ${v.mismatches} of ${v.compared}`,"warn"));rep.warnings.forEach(w=>log("   ⚠ "+w,"warn"));
      if(!rep.agents)throw new Error("No agents found in the KPI sheet - nothing published.");
      /* token */
      let token=$("#u-token",mo).value.trim(),stored=localStorage.getItem(TK);
      if(!token&&stored){try{token=await openToken(JSON.parse(stored),pw)}catch(e){log("   The saved token cannot be opened with this password - please paste the token again.","warn");$("#u-tokf",mo).style.display="";$("details",mo).open=true;throw new Error("Paste the GitHub token, then press the button again.")}}
      if(!token){$("#u-tokf",mo).style.display="";$("details",mo).open=true;throw new Error("Paste the GitHub token (needed only this first time).")}
      const api=gh(token);log("4/6 Reading the file that is online now…");let cur=await api.get(o),old=null;
      if(cur){try{old=JSON.parse(cur.text)}catch(e){log("   (online file is not valid JSON; it will be replaced)","warn")}}else log("   (no file online yet - it will be created)");
      const final=BUILD.mergeDoc(old,r.doc);final.meta.generated=new Date().toISOString().slice(0,19);
      const text=JSON.stringify(final);
      log(`5/6 Publishing to GitHub (${(text.length/1024).toFixed(0)} KB)…`);
      const msg=`Update data ${rep.month} (${new Date().toISOString().slice(0,16).replace("T"," ")} UTC)`;
      try{await api.put(o,text,cur&&cur.sha,msg)}catch(e){if(e.status===409||e.status===422){log("   Someone changed the file meanwhile - retrying once…","warn");cur=await api.get(o);await api.put(o,text,cur&&cur.sha,msg)}else throw e}
      localStorage.setItem(CK,JSON.stringify(o));
      if($("#u-token",mo).value.trim()||!stored)localStorage.setItem(TK,JSON.stringify(await sealToken(token,pw)));
      log("6/6 Done ✔ GitHub Pages needs about a minute to show it everywhere (then press Ctrl+F5).","ok");
      window.__lastUpdate=final;
      $("#u-after",mo).innerHTML=`<button class="chip on" id="u-show" style="margin-top:8px">Show the new data now</button>`;$("#u-show",mo).onclick=()=>{if(window.TEP&&TEP.setData)TEP.setData(final);mo.remove()};
    }catch(e){log("✖ "+(e&&e.message||e),"bad")}
    finally{ // never keep secrets or the file around
      $("#u-pw",mo).value="";$("#u-token",mo).value="";$("#u-file",mo).value="";busy=false;$("#u-go",mo).disabled=false}
  };
}
window.Updater={open,_t:{sealToken,openToken}};
})();
