/* Phase 4: Callback, Observation, Requirement, Requests + shared storage client (Google Apps Script or this-device fallback) */
(function(){
"use strict";
const T=()=>window.TEP, $=(s,r)=>(r||document).querySelector(s), $$=(s,r)=>[...(r||document).querySelectorAll(s)];
const SHIFTS=["07:00-16:00","08:00-17:00","09:00-17:00","12:00-21:00","14:00-23:00","15:00-23:00","16:00-23:00","17:00-23:00","18:00-00:00","Night (21:00-07:00)","DayOff"];
const SUPS=["Md Ariful Islam Niloy","Mohammad Imam Hossain","Nusrat Jahan Tamanna","Sattazit Gosh","Shajjadul Rhythm","Fahad Hridoy","Sanjida Islam Tinny","Antar Das"];
const ADJ=["Only Login Adjustment","Only Logout Adjustment","Only Lag Adjustment","Login Adherence + Lag Adjustment","Logout Adjustment + Lag Adjustment"];
const OPTS=["CE Observation","Empathy Fail Call Observation","Invalid Complaint Observation","DKB Absent Observation"];
const LOGIN_T=new Set([ADJ[0],ADJ[3]]),LOGOUT_T=new Set([ADJ[1],ADJ[4]]);
const pad=n=>String(n).padStart(2,"0"),ymd=d=>`${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`,addD=(d,n)=>{const x=new Date(d);x.setDate(x.getDate()+n);return x};
const dayStr=n=>ymd(addD(new Date(),n)),dtLocal=d=>`${ymd(d)}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const esc=s=>T().esc(s),nice=d=>{try{return new Date(d+"T00:00:00").toLocaleDateString("en-GB",{weekday:"short",day:"2-digit",month:"short"})}catch(e){return d}};

/* ---------- storage client ---------- */
const NET="Could not reach the Google Script (Failed to fetch). Check: 1) deployment access is 'Anyone'; 2) the link ends with /exec; 3) you are online.";
const OLD_SCRIPT_MSG="The Google Script deployment answered \"Unknown action\" – it is running an older Code.gs than this page expects. Open the Apps Script project, paste the latest backend/Code.gs from this repository, then Deploy → Manage deployments → Edit → Version: New version → Deploy. (Meanwhile this page can also talk to the old script format.)";
const friendly=m=>/Unknown (action|kind)/i.test(String(m||""))?OLD_SCRIPT_MSG:String(m||"Server refused");
const keyErr=m=>/admin key|key required|unauthori[sz]ed|invalid key|wrong key|bad key|access denied|^denied$/i.test(String(m||""))&&!/not set/i.test(String(m||""));
/* old sheet column names -> the field names this page uses */
const LEGACY_FIELDS={ro:{eid:"agentEid"},adj:{eid:"agentEid",forDate:"date",shiftDone:"shift",adjType:"kind",minutes:"duration"},ob:{eid:"agentEid",itemLabel:"itemTitle",observation:"text"},cb:{eid:"agentEid",ctype:"type",customerNumber:"number",customerName:"name"}};
const STR_FIELDS={ro:["id","ts","eid","agentName","tl","forDate","shift"],adj:["id","ts","eid","agentName","tl","forDate","shiftDone","adjType","punchIn","login","punchOut","logout","minutes","fromTime","toTime","supervisor"],ob:["id","ts","eid","agentName","tl","month","option","itemKey","itemLabel","itemSummary","observation"],cb:["id","ts","eid","agentName","tl","ctype","customerNumber","customerName","issue","due","supervisor","notes"]};
const isDate=v=>/^\d{4}-\d{2}-\d{2}$/.test(String(v||"")),isEid=v=>/^\d{5,}$/.test(String(v||""));
const shiftList=()=>SHIFTS.concat(["DayOff","Dayoff","Day Off"]);
function normRow(kind,r){ if(!r||typeof r!=="object")return r; const o=Object.assign({},r);
  o.id=o.id==null?"":String(o.id);
  if(!o.eid&&r.agentEid!=null)o.eid=String(r.agentEid);
  if(o.eid==null)o.eid="";
  if(!o.ts)o.ts=r.createdAt||r.updatedAt||r.ts||"";
  const m=LEGACY_FIELDS[kind]||{};for(const f in m){if((o[f]==null||o[f]==="")&&r[m[f]]!=null)o[f]=r[m[f]]}
  (STR_FIELDS[kind]||[]).forEach(f=>{if(o[f]==null)o[f]=""});
  if(kind==="ro"){
    /* some script builds appended roster rows one column left
       (sheet columns: forDate, agentEid, agentName, tl, shift) -> undoes that */
    if(isEid(o.forDate)&&isDate(o.agentName)){ const eid=o.forDate;o.forDate=o.agentName;o.agentName=o.eid||"";o.eid=eid;if(!o.shift&&o.tl)o.shift=o.tl;o.tl="" }
    else if(isDate(o.eid)&&isEid(o.agentName)&&!isDate(o.forDate)){ const d=o.eid,id=o.agentName,nm=o.forDate;o.eid=id;o.forDate=d;o.agentName=nm;if(o.shift&&!shiftList().includes(String(o.shift)))o.shift="" }
  }
  if(kind==="cb"&&o.ctype==="sup")o.ctype="supervisor";
  (STR_FIELDS[kind]||[]).forEach(f=>{o[f]=o[f]==null?"":String(o[f])});
  return o}
function normRows(kind,rows){ const out=(rows||[]).map(r=>normRow(kind,r));
  const key=kind==="ro"?r=>[r.eid,r.forDate].join("|"):kind==="ob"?r=>[r.eid,r.month,r.option,r.itemKey].join("|"):null;
  if(!key)return out;
  const groups={},order=[];
  out.forEach(r=>{const k=key(r);if(!k||/^\|*$/.test(k)||k.indexOf("||")>=0){order.push({r});return}if(!groups[k]){groups[k]=[];order.push({k})}groups[k].push(r)});
  return order.map(g=>{ if(!g.k)return g.r; const grp=groups[g.k];
    let best=grp[0]; grp.forEach(r=>{if(String(r.ts||"")>String(best.ts||""))best=r});
    const b=Object.assign({},best);
    if(kind==="ro"){ if(!b.shift){const w=grp.find(r=>r.shift);if(w)b.shift=w.shift} if(!b.agentName){const w=grp.find(r=>r.agentName);if(w)b.agentName=w.agentName} }
    return b })}
const toLegacyRec=(kind,row)=>{ const r=Object.assign({},row,{id:row.id||("L"+Date.now().toString(36)+Math.random().toString(36).slice(2,7)),createdAt:row.createdAt||new Date().toISOString(),agentEid:row.eid||row.agentEid||"",agentName:row.agentName||"",tl:row.tl||""});
  if(kind==="ro")Object.assign(r,{forDate:row.forDate,shift:row.shift});
  else if(kind==="adj")Object.assign(r,{date:row.forDate,shift:row.shiftDone,kind:row.adjType,punchIn:row.punchIn||"",login:row.login||"",punchOut:row.punchOut||"",logout:row.logout||"",duration:row.minutes||"",fromTime:row.fromTime||"",toTime:row.toTime||"",supervisor:row.supervisor||""});
  else if(kind==="ob")Object.assign(r,{option:row.option,month:row.month,itemKey:row.itemKey,itemTitle:row.itemLabel||"",itemSummary:"",text:row.observation||""});
  else if(kind==="cb")Object.assign(r,{type:row.ctype,number:row.customerNumber||"",name:row.customerName||"",issue:row.issue||"",due:row.due||"",supervisor:row.supervisor||"",notes:row.notes||""});
  return r};
const toLegacyReq=p=>{ const L={a:p.action,kind:p.kind};
  if(p.action==="list"){L.agent=p.eid||"";if(p.adminKey)L.key=p.adminKey}
  else if(p.action==="add"){L.rec=toLegacyRec(p.kind,p.row||{})}
  else if(p.action==="del"){L.id=p.id;if(p.adminKey)L.key=p.adminKey}
  return L};
const JSONE=async res=>{ const txt=await res.text(); try{return JSON.parse(txt)}catch(e){throw new Error("The link answered with a web page, not data. Set the deployment access to 'Anyone' and use the /exec link.")} };
const Store={url:"",ready:null,legacy:false,
  init(){ if(this.ready)return this.ready; this.ready=(async()=>{let u="";try{u=localStorage.getItem("tep_backend")||""}catch(e){} if(!u){try{const r=await fetch("config.json?v="+Date.now());if(r.ok)u=(await r.json()).backendUrl||""}catch(e){}} this.url=u;this.legacy=false})();return this.ready},
  cloud(){return !!this.url},
  async raw(p){ let res; try{res=await fetch(this.url,{method:"POST",headers:{"Content-Type":"text/plain;charset=utf-8"},body:JSON.stringify(p)})}catch(e){throw new Error(NET)} return JSONE(res)},
  async rawLegacy(p){ if(p.action==="ping"){ let res; try{res=await fetch(this.url,{method:"GET",cache:"no-store"})}catch(e){throw new Error(NET)} const j=await JSONE(res); return j&&j.ok!==false?j:{ok:false,error:(j&&j.error)||"No answer"} }
    return this.raw(toLegacyReq(p))},
  async probe(){ const j=await this.raw({action:"ping"});
    if(j&&j.ok){ this.legacy=false; return j }
    if(j&&j.ok===false&&/Unknown (action|kind)/i.test(j.error||"")){
      const k=await this.raw({action:"list",kind:"ro",eid:"00000"});
      if(k&&k.ok){ this.legacy=false; return {ok:true,service:"team-empire-portal",adminKeySet:!!(j.adminKeySet)} }
      if(k&&k.ok===false&&/Unknown (action|kind)/i.test(k.error||"")){ this.legacy=true; const g=await this.rawLegacy({action:"ping"}); g.legacy=true; return g }
      return k}
    return j},
  async tryCall(p){ if(this.legacy){ const j=await this.rawLegacy(p);
      if(j&&j.ok)return j;
      if(j&&j.ok===false&&/Unknown (action|kind)/i.test(j.error||"")){ this.legacy=false; return this.raw(p) }
      return j}
    const j=await this.raw(p);
    if(j&&j.ok===false&&/Unknown (action|kind)/i.test(j.error||"")){ const jj=await this.rawLegacy(p); if(jj&&jj.ok){ this.legacy=true; return jj } }
    return j},
  async ping(){ await this.init(); if(!this.cloud())return Local.call({action:"ping"});
    const p=await this.probe(); return p||{ok:false,error:"No answer"}},
  async call(p,admin){ await this.init(); if(!this.cloud())return Local.call(p,admin);
    const shape=j=>{ j=j||{}; if(j.ok&&p.action==="list")j.rows=normRows(p.kind,j.rows); return j };
    if(admin){let key=sessionStorage.getItem("tep_adminkey")||await askKey();if(!key)throw new Error("Admin key needed");
      for(let t=0;t<2;t++){const j=await this.tryCall(Object.assign({},p,{adminKey:key}));
        if(j&&j.ok)return shape(j);
        if(j&&keyErr(j.error)){sessionStorage.removeItem("tep_adminkey");key=await askKey("That key was not accepted. Try again (the ADMIN_KEY from Script properties).");if(!key)throw new Error("Admin key needed");continue}
        throw new Error(friendly(j&&j.error))}
      throw new Error("Wrong admin key")}
    const j=await this.tryCall(p);if(!j||!j.ok)throw new Error(friendly(j&&j.error));return shape(j)}};
function askKey(msg){return new Promise(res=>{const mo=document.createElement("div");mo.className="modal";mo.innerHTML=`<div class="sheet"><h2 style="margin-top:0">Admin key</h2><div class="mut" style="font-size:13px;margin-bottom:8px">${esc(msg||"Enter the ADMIN_KEY you set in the Google Script (kept only for this browser session).")}</div><input id="ak" type="password" autocomplete="off"><div style="display:flex;gap:8px;margin-top:10px"><button class="chip on" id="ok" style="flex:1">OK</button><button class="chip" id="no" style="flex:1">Cancel</button></div></div>`;document.body.appendChild(mo);const f=v=>{mo.remove();res(v)};$("#ok",mo).onclick=()=>{const v=$("#ak",mo).value.trim();if(v)sessionStorage.setItem("tep_adminkey",v);f(v||null)};$("#no",mo).onclick=()=>f(null);$("#ak",mo).focus();$("#ak",mo).onkeydown=e=>{if(e.key==="Enter")$("#ok",mo).click()}})}
/* this-device fallback: same behaviour as Code.gs, data stays in this browser */
const Local={rd(k){try{return JSON.parse(localStorage.getItem("tep_local_"+k)||"[]")}catch(e){return[]}},wr(k,v){localStorage.setItem("tep_local_"+k,JSON.stringify(v))},
  call(p,admin){const k=p.kind;if(p.action==="ping")return{ok:true,local:true};const rows=this.rd(k);
    if(p.action==="add"){const r=Object.assign({},p.row,{ts:new Date().toISOString()});const key=k==="ro"?["eid","forDate"]:k==="ob"?["eid","month","option","itemKey"]:null;
      const i=key?rows.findIndex(x=>key.every(f=>x[f]===r[f])):-1;if(i>=0){r.id=rows[i].id;rows[i]=r;this.wr(k,rows);return{ok:true,id:r.id,updated:true}}r.id="L"+Date.now()+Math.random().toString(36).slice(2,7);rows.push(r);this.wr(k,rows);return{ok:true,id:r.id,updated:false}}
    if(p.action==="list"){if(admin||T().ses().role==="admin")return{ok:true,rows:p.eid?rows.filter(r=>r.eid===p.eid):rows};if(k==="cb")return{ok:false,error:"Admin only"};return{ok:true,rows:rows.filter(r=>r.eid===String(p.eid))}}
    if(p.action==="del"){if(T().ses().role!=="admin")return{ok:false,error:"Admin only"};this.wr(k,rows.filter(r=>r.id!==p.id));return{ok:true}}return{ok:false,error:"Unknown action"}}};
const banner=()=>Store.cloud()?`<div class="note" style="border-color:var(--ok)">✔ Shared storage connected (Google Sheet).${Store.legacy?' <b style="color:var(--warn)">The script is an older version – running in compatible mode. Update Code.gs from backend/Code.gs and redeploy.</b>':""}</div>`:`<div class="note">⚠ Not connected to the shared Google Sheet: forms are saved <b>on this device only</b>.${T().ses().role==="admin"?" Connect it in <a href=\"#/req\" style=\"color:var(--acc)\">Requests → Setup</a>.":" Tell your admin."}</div>`;
const ses=()=>T().ses(),me=()=>{const s=ses();return s.role==="agent"?T().A(s.eid):null};
const fld=(label,inner,id,req)=>`<div class="fld" data-f="${id||""}"><label>${label}${req?' <b class="rq">*</b>':""}</label>${inner}</div>`;
const opts=(arr,sel,ph)=>(ph?`<option value="">${ph}</option>`:"")+arr.map(x=>`<option ${x===sel?"selected":""}>${esc(x)}</option>`).join("");
const chips=(arr,cur,attr)=>`<div class="chips">${arr.map(([v,l])=>`<button type="button" class="chip ${cur===v?"on":""}" ${attr}="${esc(v)}">${esc(l)}</button>`).join("")}</div>`;
const err=(e)=>`<div class="note" style="border-color:var(--bad)">⚠ ${esc(e.message||e)}</div>`;
const hhmm=h=>{const m=/^(\d+):(\d+)/.exec(h||"");return m?pad(+m[1])+":"+m[2]:""};
const shiftFmt=s=>{const m=/^(\d{2})(\d{2})-(\d{2})(\d{2})$/.exec(s||"");return m?`${m[1]}:${m[2]}-${m[3]}:${m[4]}`:(s&&s!=="Dayoff"?s:"")};
const mins=(a,b)=>{const x=/^(\d+):(\d+)/.exec(a||""),y=/^(\d+):(\d+)/.exec(b||"");if(!x||!y)return"";let d=(+y[1]*60+ +y[2])-(+x[1]*60+ +x[2]);if(d<0)d+=1440;return String(d)};
const mark=(root,bad)=>{$$(".fld",root).forEach(f=>f.classList.toggle("bad",bad.includes(f.dataset.f)));const f=$(".fld.bad",root);if(f)f.scrollIntoView({block:"center",behavior:"smooth"})};

/* ---------- Callback ---------- */
const CB={type:"24h",flt:"all",agent:""};
async function pgCallback(box){ const s=ses();
  if(s.role==="agent"){const a=me();
    box.innerHTML=`<h1>Pending Callback Input</h1>${banner()}${chips([["24h","24 Hours Callback"],["supervisor","Supervisor Callback"]],CB.type,"data-ct")}
    <div class="card">${fld("Customer number","<input id="+"c-num"+' inputmode="tel" placeholder="01XXXXXXXXX">',"num",1)}${fld("Customer name",'<input id="c-name">',"name")}${fld("Issue",'<textarea id="c-issue" rows="3"></textarea>',"issue",1)}
    ${fld("Due date & time",`<input id="c-due" type="datetime-local" value="${dtLocal(addD(new Date(),1))}">`,"due",1)}${CB.type==="supervisor"?fld("Supervisor name",`<select id="c-sup">${opts(SUPS,"","Choose…")}</select>`,"sup",1):""}${fld("Notes",'<textarea id="c-notes" rows="2"></textarea>',"notes")}
    <button class="ib gold" id="c-go" style="width:100%;margin-top:10px;min-height:46px">Save callback</button></div>`;
    $$("[data-ct]",box).forEach(b=>b.onclick=()=>{CB.type=b.dataset.ct;pgCallback(box)});
    $("#c-go",box).onclick=async()=>{const v=id=>($("#"+id,box)||{value:""}).value.trim(),bad=[];if(!/^[0-9+\-\s]{6,20}$/.test(v("c-num")))bad.push("num");if(!v("c-issue"))bad.push("issue");if(!v("c-due"))bad.push("due");if(CB.type==="supervisor"&&!v("c-sup"))bad.push("sup");mark(box,bad);if(bad.length){T().toast("Please fill the highlighted fields");return}
      try{await Store.call({action:"add",kind:"cb",row:{eid:a.eid,agentName:a.name,ctype:CB.type,customerNumber:v("c-num"),customerName:v("c-name"),issue:v("c-issue"),due:v("c-due"),supervisor:CB.type==="supervisor"?v("c-sup"):"",notes:v("c-notes")}});T().toast("Callback saved");pgCallback(box)}catch(e){box.insertAdjacentHTML("afterbegin",err(e))}};
    return}
  box.innerHTML=`<h1>Pending Callbacks</h1>${banner()}<div class="note">Loading…</div>`;
  let rows;try{rows=(await Store.call({action:"list",kind:"cb"},true)).rows}catch(e){box.innerHTML=`<h1>Pending Callbacks</h1>${banner()}${err(e)}<button class="chip" id="rt">Try again</button>`;$("#rt",box).onclick=()=>pgCallback(box);return}
  const agents=[...new Set(rows.map(r=>r.agentName))].sort();const now=Date.now();
  let list=rows.filter(r=>CB.flt==="all"||r.ctype===CB.flt).filter(r=>!CB.agent||r.agentName===CB.agent).sort((x,y)=>Date.parse(x.due)-Date.parse(y.due));
  box.innerHTML=`<h1>Pending Callbacks</h1>${banner()}${chips([["all","All"],["24h","24 Hours"],["supervisor","Supervisor"]],CB.flt,"data-cf")}<select id="c-ag" style="margin:6px 0"><option value="">All agents</option>${opts(agents,CB.agent)}</select>
  <div class="mut" style="margin:4px 0">${list.length} pending</div><div class="list">${list.map(r=>{const od=Date.parse(r.due)<now;return `<div class="card" ${od?'style="border-color:var(--bad)"':""}><div class="kv"><b>${esc(r.customerName||"Customer")}</b><a href="tel:${esc(r.customerNumber.replace(/[^\d+]/g,""))}" style="color:var(--acc);font-weight:700">📞 ${esc(r.customerNumber)}</a></div><div>${esc(r.issue)}</div><div class="mut" style="font-size:12px;margin-top:4px">${r.ctype==="supervisor"?"Supervisor: "+esc(r.supervisor)+" · ":""}Agent: ${esc(r.agentName)} · Due ${esc(r.due.replace("T"," "))} ${od?'<span class="tag" style="color:var(--bad)">OVERDUE</span>':""}</div>${r.notes?`<div class="mut" style="font-size:12px">${esc(r.notes)}</div>`:""}<button class="chip" data-del="${esc(r.id)}" style="margin-top:8px">✔ Done – Delete</button></div>`}).join("")||'<div class="note">No pending callbacks.</div>'}</div>`;
  $$("[data-cf]",box).forEach(b=>b.onclick=()=>{CB.flt=b.dataset.cf;pgCallback(box)});$("#c-ag",box).onchange=e=>{CB.agent=e.target.value;pgCallback(box)};
  $$("[data-del]",box).forEach(b=>b.onclick=async()=>{try{await Store.call({action:"del",kind:"cb",id:b.dataset.del},true);T().toast("Deleted");pgCallback(box)}catch(e){box.insertAdjacentHTML("afterbegin",err(e))}})}

/* ---------- Observation ---------- */
const OB={opt:OPTS[0],drill:""};
function items(a,opt){const q=a.quality,month=T().month();
  if(opt===OPTS[0])return q.calls.filter(c=>c.ce).flatMap(c=>c.ceItems.map((i,n)=>({key:`ce|${c.callId}|${n}`,label:`${nice(c.callDate)} · call ${c.callNo} · ${i.topic}`,detail:i.reason})));
  if(opt===OPTS[1])return q.calls.filter(c=>c.empFail>0).map(c=>({key:`emp|${c.callId}`,label:`${nice(c.callDate)} · call ${c.callNo}`,detail:(c.empFailed.join("; ")||c.empFail+" failed parameter(s)")}));
  if(opt===OPTS[2])return a.escalation.invalidTickets.map(t=>({key:`inv|${t.ticket}`,label:`Ticket ${t.ticket} · ${t.category}`,detail:t.comment}));
  return a.dkb.absentDates.map(d=>({key:`dkb|${d}`,label:`Absent on ${nice(d)}`,detail:""}))}
async function pgObs(box){const s=ses(),month=T().month();
  const head=`<h1>Agent Observation</h1>${banner()}${chips(OPTS.map(o=>[o,o.replace(" Observation","")]),OB.opt,"data-oo")}`;
  const wire=()=>$$("[data-oo]",box).forEach(b=>b.onclick=()=>{OB.opt=b.dataset.oo;OB.drill="";pgObs(box)});
  box.innerHTML=head+'<div class="note">Loading…</div>';wire();
  if(s.role==="agent"){const a=me();let mine=[];try{mine=(await Store.call({action:"list",kind:"ob",eid:a.eid})).rows}catch(e){box.innerHTML=head+err(e);wire();return}
    const its=items(a,OB.opt),by=Object.fromEntries(mine.filter(r=>r.month===month&&r.option===OB.opt).map(r=>[r.itemKey,r.observation]));
    box.innerHTML=head+`<div class="mut" style="margin:4px 0">${esc(a.name)} · ${esc(T().M().label)} · ${its.length} item(s)</div>`+(its.length?`<div class="list">${its.map((i,n)=>`<div class="card" data-k="${esc(i.key)}"><b>${esc(i.label)}</b>${i.detail?`<div class="mut" style="font-size:12px;margin:4px 0">${esc(i.detail)}</div>`:""}<textarea rows="2" data-t="${n}" placeholder="Write your observation…">${esc(by[i.key]||"")}</textarea>${by[i.key]?'<div class="mut" style="font-size:11px">✔ submitted – edit and resubmit to update</div>':""}</div>`).join("")}</div><button class="ib gold" id="o-go" style="width:100%;margin-top:10px;min-height:46px">Submit</button>`:`<div class="note">Nothing to observe here for ${esc(T().M().label)} 🎉</div>`);wire();
    const go=$("#o-go",box);if(go)go.onclick=async()=>{let n=0;try{for(const [k,i] of its.entries()){const v=$(`[data-t="${k}"]`,box).value.trim();if(!v||v===by[i.key])continue;await Store.call({action:"add",kind:"ob",row:{eid:a.eid,agentName:a.name,month,option:OB.opt,itemKey:i.key,itemLabel:i.label,observation:v}});n++}T().toast(n?`${n} observation(s) saved`:"Nothing new to submit");pgObs(box)}catch(e){box.insertAdjacentHTML("afterbegin",err(e))}};
    return}
  let rows;try{rows=(await Store.call({action:"list",kind:"ob"},true)).rows}catch(e){box.innerHTML=head+err(e)+'<button class="chip" id="rt">Try again</button>';wire();$("#rt",box).onclick=()=>pgObs(box);return}
  rows=rows.filter(r=>r.month===month&&r.option===OB.opt);const AGS=T().AG();
  if(OB.drill){const a=T().A(OB.drill),its=items(a,OB.opt),by=Object.fromEntries(rows.filter(r=>r.eid===a.eid).map(r=>[r.itemKey,r]));
    box.innerHTML=head+`<button class="back" id="bk">‹ All agents</button><h2>${esc(a.name)}</h2>`+T().tbl(["Item","Detail","Observation"],its.map(i=>[i.label,i.detail,by[i.key]?by[i.key].observation:T().H('<span class="tag" style="color:var(--warn)">pending</span>')]),"No items for this agent.");wire();$("#bk",box).onclick=()=>{OB.drill="";pgObs(box)};return}
  const cov=AGS.map(a=>{const its=items(a,OB.opt),keys=new Set(rows.filter(r=>r.eid===a.eid).map(r=>r.itemKey)),done=its.filter(i=>keys.has(i.key)).length;return{a,total:its.length,done,pend:its.length-done}}).filter(x=>x.total>0);
  box.innerHTML=head+`<h2>Coverage · ${esc(OB.opt)}</h2>`+T().tbl(["Agent","Items","Observed","Pending"],cov.map(x=>[T().H(`<a href="#" data-dr="${x.a.eid}">${esc(x.a.name)}</a>`),x.total,x.done,T().H(`<b style="color:${x.pend?"var(--warn)":"var(--ok)"}">${x.pend}</b>`)]),"No agent has items for this observation type this month.")+`<div class="mut" style="margin-top:6px">Total ${cov.reduce((s,x)=>s+x.total,0)} · observed ${cov.reduce((s,x)=>s+x.done,0)} · pending ${cov.reduce((s,x)=>s+x.pend,0)}</div>`;wire();
  $$("[data-dr]",box).forEach(l=>l.onclick=e=>{e.preventDefault();OB.drill=l.dataset.dr;pgObs(box)})}

/* ---------- Requirement (agent) ---------- */
const RQ={tile:""};
async function pgReq(box){const a=me();
  box.innerHTML=`<h1>Requirement</h1>${banner()}<div class="cols"><button class="card tap ${RQ.tile==="roster"?"sel":""}" id="t1"><div class="vl">📅</div><b>Next Day Roster Requirement</b></button><button class="card tap ${RQ.tile==="adj"?"sel":""}" id="t2"><div class="vl">⏱</div><b>Lag &amp; Adherence Adjustment</b></button></div><div id="rf" style="margin-top:12px"></div>`;
  $("#t1",box).onclick=()=>{RQ.tile="roster";pgReq(box)};$("#t2",box).onclick=()=>{RQ.tile="adj";pgReq(box)};
  const rf=$("#rf",box);if(RQ.tile==="roster")await formRoster(rf,a);if(RQ.tile==="adj")await formAdj(rf,a)}
async function formRoster(rf,a){const fd=dayStr(1);let mine=[];try{mine=(await Store.call({action:"list",kind:"ro",eid:a.eid})).rows}catch(e){rf.innerHTML=err(e);return}
  const cur=mine.find(r=>r.forDate===fd);
  rf.innerHTML=`<div class="card"><h2 style="margin-top:0;color:var(--tx)">আগামীকালের রোস্টার রিকোয়ারমেন্ট</h2><div class="mut" style="margin-bottom:6px">তোমার আগামীকাল রোস্টার রিকোয়ারমেন্ট সাবমিট করো</div><div class="mut" style="font-size:12px;margin-bottom:6px">${nice(fd)}${cur?" · ✔ already submitted – you can change it":""}</div>${fld("Shift",`<select id="r-shift">${opts(SHIFTS,cur&&cur.shift,"Choose shift…")}</select>`,"shift",1)}<button class="ib gold" id="r-go" style="width:100%;margin-top:10px;min-height:46px">${cur?"Update":"Submit"}</button></div><h2>Recent</h2>${T().tbl(["For date","Shift"],mine.sort((x,y)=>y.forDate.localeCompare(x.forDate)).slice(0,7).map(r=>[nice(r.forDate),r.shift]),"No submissions yet.")}`;
  $("#r-go",rf).onclick=async()=>{const v=$("#r-shift",rf).value;mark(rf,v?[]:["shift"]);if(!v){T().toast("Choose a shift");return}try{await Store.call({action:"add",kind:"ro",row:{eid:a.eid,agentName:a.name,forDate:fd,shift:v}});T().toast("Roster requirement saved");formRoster(rf,a)}catch(e){rf.insertAdjacentHTML("afterbegin",err(e))}}}
async function formAdj(rf,a){let mine=[];try{mine=(await Store.call({action:"list",kind:"adj",eid:a.eid})).rows}catch(e){rf.innerHTML=err(e);return}
  const D=[["Today",0],["Today-1",-1],["Today-2",-2]];
  rf.innerHTML=`<div class="card"><h2 style="margin-top:0;color:var(--tx)">Lag &amp; Adherence Adjustment</h2>
  ${fld("Date",`<select id="a-date">${D.map(([l,n])=>`<option value="${dayStr(n)}">${l} (${nice(dayStr(n))})</option>`).join("")}</select>`,"date",1)}
  ${fld("Employee ID",`<input id="a-eid" readonly value="${esc(a.eid)}">`)}${fld("Name",`<input id="a-name" readonly value="${esc(a.name)}">`)}
  ${fld("Which shift you did",`<input id="a-shift" list="shl" placeholder="e.g. 08:00-16:00"><datalist id="shl">${SHIFTS.filter(x=>x!=="DayOff").map(x=>`<option>${x}</option>`).join("")}</datalist>`,"shift",1)}
  ${fld("What kind of Adjustment you Needed",`<select id="a-type">${opts(ADJ,"","Choose…")}</select>`,"type",1)}
  ${fld("Your Punch In Time",'<input id="a-pin" type="time">',"pin")}${fld("Your Login Time",'<input id="a-login" type="time">',"login")}${fld("Your Punch Out Time",'<input id="a-pout" type="time">',"pout")}${fld("Your Logout Time",'<input id="a-logout" type="time">',"logout")}
  ${fld("কতটুকু এডজাস্টমেন্ট লাগবে / How much adjustment needed",'<input id="a-min" type="number" min="0" inputmode="numeric" placeholder="minutes">',"min",1)}
  ${fld("কোন টাইম থেকে কোন টাইম পর্যন্ত এডজাস্টমেন্ট লাগবে / From which time to which time adjustment needed",'<div style="display:flex;gap:8px"><input id="a-from" type="time"><input id="a-to" type="time"></div>',"fromto",1)}
  ${fld("Floor Supervisor Name",`<select id="a-sup">${opts(SUPS,"","Choose…")}</select>`,"sup",1)}
  <button class="ib gold" id="a-go" style="width:100%;margin-top:10px;min-height:46px">Submit</button></div><h2>My recent submissions</h2><div id="a-hist"></div>`;
  const g=id=>$("#"+id,rf);
  const hist=rows=>{$("#a-hist",rf).innerHTML=T().tbl(["Date","Type","Minutes","From–To","Supervisor"],rows.sort((x,y)=>(y.ts||"").localeCompare(x.ts||"")).slice(0,8).map(r=>[nice(r.forDate),r.adjType,r.minutes,`${r.fromTime}–${r.toTime}`,r.supervisor]),"No submissions yet.")};hist(mine);
  const stars=()=>{const t=g("a-type").value;[["pin",LOGIN_T],["login",LOGIN_T],["pout",LOGOUT_T],["logout",LOGOUT_T]].forEach(([f,set])=>{const el=$(`[data-f="${f}"] label`,rf);el.innerHTML=el.innerHTML.replace(/ <b class="rq">\*<\/b>/,"")+(set.has(t)?' <b class="rq">*</b>':"")})};
  const prefill=()=>{const d=g("a-date").value,row=a.attendance.days.find(x=>x.date===d&&x.rosterCount>0);g("a-shift").value=row?shiftFmt(row.shift):"";g("a-login").value=row?hhmm(row.login):"";g("a-logout").value=row?hhmm(row.logout):"";g("a-pin").value="";g("a-pout").value=""};
  const calc=()=>{const m=mins(g("a-from").value,g("a-to").value);if(m!=="")g("a-min").value=m};
  g("a-date").onchange=prefill;g("a-type").onchange=stars;g("a-from").oninput=g("a-to").oninput=g("a-from").onchange=g("a-to").onchange=calc;prefill();stars();
  g("a-go").onclick=async()=>{const t=g("a-type").value,v=id=>g(id).value.trim(),bad=[];if(!v("a-shift"))bad.push("shift");if(!t)bad.push("type");if(LOGIN_T.has(t)){if(!v("a-pin"))bad.push("pin");if(!v("a-login"))bad.push("login")}if(LOGOUT_T.has(t)){if(!v("a-pout"))bad.push("pout");if(!v("a-logout"))bad.push("logout")}if(!v("a-min")||+v("a-min")<=0)bad.push("min");if(!v("a-from")||!v("a-to"))bad.push("fromto");if(!v("a-sup"))bad.push("sup");mark(rf,bad);if(bad.length){T().toast("Please fill the highlighted fields");return}
    try{await Store.call({action:"add",kind:"adj",row:{eid:a.eid,agentName:a.name,forDate:v("a-date"),shiftDone:v("a-shift"),adjType:t,punchIn:v("a-pin"),login:v("a-login"),punchOut:v("a-pout"),logout:v("a-logout"),minutes:v("a-min"),fromTime:v("a-from"),toTime:v("a-to"),supervisor:v("a-sup")}});T().toast("Adjustment submitted");formAdj(rf,a)}catch(e){rf.insertAdjacentHTML("afterbegin",err(e))}}}

/* ---------- Requests (admin) ---------- */
const RS={tab:"ro",date:"",dflt:"all",sup:"",agent:""};
async function pgRequests(box){ await Store.init(); if(!RS.date)RS.date=dayStr(1);
  const head=`<h1>Requests</h1>${banner()}<details class="card" id="setup" ${Store.cloud()?"":"open"}><summary><b>Setup · shared storage</b></summary><div style="margin-top:8px">${fld("Google Script link (ends with /exec) – saved in this browser",`<input id="s-url" value="${esc(Store.url)}" placeholder="https://script.google.com/macros/s/…/exec">`)}<div style="display:flex;gap:8px;margin-top:8px"><button class="chip on" id="s-save">Save</button><button class="chip" id="s-test">Test connection</button><button class="chip" id="s-clear">Use this device only</button></div><div id="s-out" style="margin-top:8px"></div></div></details>${chips([["ro","Roster Requirements"],["adj","Adjustment Forms"]],RS.tab,"data-rt")}`;
  box.innerHTML=head+'<div class="note">Loading…</div>';
  const wire=()=>{$$("[data-rt]",box).forEach(b=>b.onclick=()=>{RS.tab=b.dataset.rt;pgRequests(box)});
    $("#s-save",box).onclick=()=>{const u=$("#s-url",box).value.trim();if(u&&!/^https:\/\/script\.google\.com\/.+\/exec$/.test(u)&&!/^\/exec$|^https?:\/\/localhost/.test(u)){$("#s-out",box).innerHTML=err("The link should look like https://script.google.com/macros/s/…/exec");return}try{u?localStorage.setItem("tep_backend",u):localStorage.removeItem("tep_backend")}catch(e){}Store.ready=null;Store.init().then(()=>{T().toast("Saved");pgRequests(box)})};
    $("#s-clear",box).onclick=()=>{try{localStorage.removeItem("tep_backend")}catch(e){}Store.ready=null;Store.url="";Store.ready=Promise.resolve();T().toast("Using this device only");pgRequests(box)};
    $("#s-test",box).onclick=async()=>{const o=$("#s-out",box);o.innerHTML='<div class="note">Testing…</div>';await Store.init();if(!Store.cloud()){o.innerHTML='<div class="note">No link saved: running in this-device mode (that works, but data is not shared).</div>';return}
      try{const p=await Store.ping();if(!p||!p.ok)throw new Error((p&&p.error)||"No answer");let msg=`✔ Connected${Store.legacy?" – the script answered in the OLD format (compatible mode is on). Paste backend/Code.gs and redeploy a new version to fix it properly.":` · new format. ${p.adminKeySet?"ADMIN_KEY is set.":"⚠ ADMIN_KEY is NOT set (Project Settings → Script properties) – admin pages will refuse."}`}`;
        try{await Store.call({action:"list",kind:"ro",eid:"00000"},true);msg+=" ✔ Admin key accepted."}catch(e){msg+=" ⚠ "+e.message}
        o.innerHTML=`<div class="note" style="border-color:var(--ok)">${esc(msg)}</div>`}catch(e){o.innerHTML=err(e)}}};
  let rows;try{rows=(await Store.call({action:"list",kind:RS.tab},true)).rows}catch(e){box.innerHTML=head+err(e)+'<button class="chip" id="rt">Try again</button>';wire();$("#rt",box).onclick=()=>pgRequests(box);return}
  if(RS.tab==="ro"){const AGS=T().AG(),day=rows.filter(r=>r.forDate===RS.date),by={};day.forEach(r=>(by[r.shift]=by[r.shift]||[]).push(r.agentName));const done=new Set(day.map(r=>r.eid)),pend=AGS.filter(a=>!done.has(a.eid));
    box.innerHTML=head+`<div style="margin:8px 0"><input id="r-d" type="date" value="${esc(RS.date)}"></div><h2>${esc(nice(RS.date))} · ${day.length} of ${AGS.length} submitted</h2>`+T().tbl(["Shift","Count","Agents"],SHIFTS.filter(s=>by[s]).map(s=>[s,by[s].length,by[s].sort().join(", ")]),"Nobody has submitted for this date yet.")+`<h2>Not submitted (${pend.length})</h2><div class="chips">${pend.map(a=>`<span class="tag">${esc(a.name)}</span>`).join("")||'<span class="mut">Everyone submitted ✔</span>'}</div>`;
    wire();$("#r-d",box).onchange=e=>{RS.date=e.target.value;pgRequests(box)};return}
  const ds={all:null,0:dayStr(0),1:dayStr(-1),2:dayStr(-2)},agents=[...new Set(rows.map(r=>r.agentName))].sort();let list=rows.filter(r=>RS.dflt==="all"||r.forDate===ds[RS.dflt]).filter(r=>!RS.sup||r.supervisor===RS.sup).filter(r=>!RS.agent||r.agentName===RS.agent).sort((x,y)=>(y.ts||"").localeCompare(x.ts||""));
  box.innerHTML=head+chips([["all","All"],["0","Today"],["1","Today-1"],["2","Today-2"]],RS.dflt,"data-df")+`<div class="cols" style="margin:6px 0"><select id="f-sup"><option value="">All supervisors</option>${opts(SUPS,RS.sup)}</select><select id="f-ag"><option value="">All agents</option>${opts(agents,RS.agent)}</select></div><div class="mut">${list.length} form(s)</div>`+T().tbl(["Agent","Date","Shift","Type","Punch in/out","Login/Logout","Min","From–To","Supervisor"],list.map(r=>[r.agentName,nice(r.forDate),r.shiftDone,r.adjType,`${r.punchIn||"-"} / ${r.punchOut||"-"}`,`${r.login||"-"} / ${r.logout||"-"}`,r.minutes,`${r.fromTime}–${r.toTime}`,r.supervisor]),"No adjustment forms match.");
  wire();$$("[data-df]",box).forEach(b=>b.onclick=()=>{RS.dflt=b.dataset.df;pgRequests(box)});$("#f-sup",box).onchange=e=>{RS.sup=e.target.value;pgRequests(box)};$("#f-ag",box).onchange=e=>{RS.agent=e.target.value;pgRequests(box)}}

/* ---------- public API used by app.js ---------- */
window.Forms={page(r){return `<div id="fm"><div class="note">Loading…</div></div>`},
  async bind(r){const box=$("#fm");if(!box)return;await Store.init();const s=ses();try{
    if(r==="cb")await pgCallback(box);else if(r==="ob")await pgObs(box);else if(r==="req")await(s.role==="admin"?pgRequests(box):pgReq(box))}catch(e){box.innerHTML=err(e)}},
  async rosterBanner(){const box=$("#rbanner"),a=me();if(!box||!a)return;try{await Store.init();const rows=(await Store.call({action:"list",kind:"ro",eid:a.eid})).rows;if(!rows.some(r=>r.forDate===dayStr(1)))box.innerHTML=`<a href="#/req" class="note" style="display:block;text-decoration:none;color:inherit">📅 <b>Submit tomorrow's roster requirement</b> (${esc(nice(dayStr(1)))}) – tap here</a>`}catch(e){}},
  Store,_t:{items,mins,shiftFmt}};
})();
