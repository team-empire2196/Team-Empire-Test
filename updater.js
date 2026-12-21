/* updater.js - admin "Update Data": Excel (+password) -> same JSON as scripts/build_data.py -> the finished dashboard.json is DOWNLOADED.
   No GitHub settings, no token: upload the downloaded file to the repository yourself (replace data/dashboard.json). */
(function(){
"use strict";
const $=(s,r)=>(r||document).querySelector(s);
const loadJs=src=>new Promise((res,rej)=>{const s=document.createElement("script");s.src=src;s.onload=res;s.onerror=()=>rej(new Error("Could not load "+src));document.head.appendChild(s)});
async function probePhotos(eids){const have=new Set();await Promise.all(eids.map(async e=>{try{const r=await fetch(`photos/${e}.jpg`,{method:"HEAD",cache:"no-store"});if(r.ok)have.add(e)}catch(x){}}));return have}
function saveFile(text,name){const blob=new Blob([text],{type:"application/json"}),url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=name;a.style.display="none";document.body.appendChild(a);a.click();setTimeout(()=>{a.remove();URL.revokeObjectURL(url)},4000)}
async function open(){
  try{if(!window.JSZip)await loadJs("vendor/jszip.min.js");if(!window.XLSXR)await loadJs("xlsxreader.js");if(!window.BUILD)await loadJs("builddata.js")}
  catch(e){alert("Updater files could not be loaded: "+e.message+". Check your internet connection.");return}
  const mo=document.createElement("div");mo.className="modal";mo.id="updm";
  mo.innerHTML=`<div class="sheet"><div style="display:flex;justify-content:space-between;align-items:center"><h2 style="margin:0">Update Data</h2><button class="chip" id="u-x">Close</button></div>
  <div class="mut" style="font-size:12px;margin:6px 0">Choose the new KPI Excel file, type its password and press the button. The finished <b>dashboard.json</b> downloads automatically - then upload that one file to your GitHub repository. Nothing is sent anywhere from here.</div>
  <div class="fld"><label>Excel file (.xlsx)</label><input id="u-file" type="file" accept=".xlsx"></div>
  <div class="fld"><label>Excel password</label><input id="u-pw" type="password" autocomplete="off"></div>
  <button class="ib gold" id="u-go" style="width:100%;margin-top:12px;min-height:46px">Make data file</button>
  <ul id="u-log" class="ulog" aria-live="polite"></ul><div id="u-after"></div></div>`;
  document.body.appendChild(mo);
  const log=(t,cls)=>{const li=document.createElement("li");li.className=cls||"";li.textContent=t;$("#u-log",mo).appendChild(li);li.scrollIntoView({block:"nearest"});return li};
  $("#u-x",mo).onclick=()=>mo.remove();
  let busy=false;
  $("#u-go",mo).onclick=async()=>{ if(busy)return;const file=$("#u-file",mo).files[0],pw=$("#u-pw",mo).value;$("#u-log",mo).innerHTML="";$("#u-after",mo).innerHTML="";
    if(!file){log("Choose the Excel file first.","bad");return}if(!pw){log("Type the Excel password.","bad");return}
    busy=true;$("#u-go",mo).disabled=true;
    try{
      log("1/5 Reading the file…");const bytes=new Uint8Array(await file.arrayBuffer());
      const l2=log("2/5 Unlocking the workbook (a few seconds)…");const wb=await XLSXR.open(bytes,pw,p=>{l2.textContent=`2/5 Unlocking the workbook… ${Math.round(p*100)}%`});l2.textContent="2/5 Workbook unlocked ✔";
      log("3/5 Reading sheets and building the data…");let r=await BUILD.build(wb,{photos:new Set()});const eids=Object.keys(r.doc.months[r.report.month].agents);
      const photos=await probePhotos(eids);r=await BUILD.build(wb,{photos});
      const rep=r.report,bad=Object.entries(rep.verification).filter(([k,v])=>v.mismatches>0);
      log(`   Month ${rep.month} · ${rep.agents} agents · ${Object.keys(rep.verification).length} checks, ${bad.length} with differences · ${photos.size} photos found`);
      bad.forEach(([k,v])=>log(`   ⚠ ${k}: ${v.mismatches} of ${v.compared}`,"warn"));rep.warnings.forEach(w=>log("   ⚠ "+w,"warn"));
      if(!rep.agents)throw new Error("No agents found in the KPI sheet - nothing was made.");
      log("4/5 Keeping the earlier months that are already on the site…");let old=null;
      try{const res=await fetch("data/dashboard.json?v="+Date.now(),{cache:"no-store"});if(res.ok)old=await res.json()}catch(e){}
      if(!old)log("   (could not read the current data - the file will contain only the new month)","warn");
      const final=BUILD.mergeDoc(old,r.doc);final.meta.generated=new Date().toISOString().slice(0,19);
      const text=JSON.stringify(final);
      log(`5/5 Done ✔ dashboard.json (${(text.length/1024).toFixed(0)} KB) is downloading. Months inside: ${final.meta.months.join(", ")}`,"ok");
      saveFile(text,"dashboard.json");window.__lastUpdate=final;
      $("#u-after",mo).innerHTML=`<div class="mut" style="font-size:12px;margin:8px 0">Next: open your GitHub repository → go to the <b>data</b> folder → <b>Add file → Upload files</b> → choose this <b>dashboard.json</b> (same name replaces the old one) → <b>Commit changes</b>. The site shows it after about a minute (then Ctrl+F5).<br>New agent photos: upload them to the <b>photos</b> folder (EID.jpg).</div>
        <button class="chip on" id="u-dl" style="margin:4px 6px 0 0">Download again</button><button class="chip on" id="u-show" style="margin-top:4px">Show the new data now</button>`;
      $("#u-dl",mo).onclick=()=>saveFile(text,"dashboard.json");
      $("#u-show",mo).onclick=()=>{if(window.TEP&&TEP.setData)TEP.setData(final);mo.remove()};
    }catch(e){log("✖ "+(e&&e.message||e),"bad")}
    finally{ // never keep the password or the file around
      $("#u-pw",mo).value="";$("#u-file",mo).value="";busy=false;$("#u-go",mo).disabled=false}
  };
}
window.Updater={open};
})();
