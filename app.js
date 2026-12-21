/* Team Empire Performance Portal - Phase 2 core (plain JS, hash routing) */
(function(){
"use strict";
const $=(s,r)=> (r||document).querySelector(s);
const esc=s=>String(s==null?"":s).replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const H=s=>({html:s});
const cell=c=>c&&typeof c==="object"&&"html" in c?c.html:esc(c==null?"":c);
let DATA=null, MONTH=null, SES=null, SEL=null, SALMODE="prev";
let CFG={apkUrl:"apk/team-empire.apk",apkName:"TeamEmpire.apk"},APKOK=null;
const SKEY="tep_session";
const toast=m=>{const t=$("#toast");t.textContent=m;t.classList.add("on");clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove("on"),2600)};
const sha=async s=>[...new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(s)))].map(b=>b.toString(16).padStart(2,"0")).join("");

/* ---------- formatting ---------- */
const PCT=new Set(["ce","empathy","fcr","escalation","adherence","login","csat","break","dkb","quiz"]);
const num=v=>typeof v==="number"&&isFinite(v);
const pct=(v,d=1)=>num(v)?(v*100).toFixed(d)+"%":"-";
function fv(key,v){ if(v==null||v==="")return "-"; if(!num(v))return String(v);
  if(key==="ce")return (v*100).toFixed(2)+"%"; if(PCT.has(key))return pct(v); if(key==="aht")return v.toFixed(1)+"s";
  if(key==="service")return String(Math.round(v*100)/100); if(key==="final")return v.toFixed(2); return String(Math.round(v*100)/100)}
const pts=p=>p&&num(p.score)?`${+p.score.toFixed(3)} of ${p.max} pts`:"";
const hms=sec=>{if(sec==null)return "-";sec=Math.round(sec);const s=sec<0?"-":"";sec=Math.abs(sec);return s+Math.floor(sec/3600)+":"+String(Math.floor(sec%3600/60)).padStart(2,"0")+":"+String(sec%60).padStart(2,"0")};
const dstr=d=>{if(!d)return "-";const x=new Date(String(d).slice(0,10)+"T00:00:00");return x.toLocaleDateString("en-GB",{day:"2-digit",month:"short"})};
const M=()=>DATA.months[MONTH];
const AG=()=>M().order.map(e=>M().agents[e]);
const A=e=>M().agents[e];
const money=n=>"৳"+Number(n||0).toLocaleString("en-US",{minimumFractionDigits:2,maximumFractionDigits:2});
const photo=a=>a.photo?`<img src="${esc(a.photo)}" alt="" loading="lazy">`:`<img alt="" src="logo.png">`;

/* ---------- metric catalogue ---------- */
const METRICS=[
 {id:"final",label:"Final Score"},{id:"ce",label:"Critical Error (CE)"},{id:"empathy",label:"Empathy"},{id:"fcr",label:"FCR"},
 {id:"escalation",label:"Escalation Accuracy"},{id:"service",label:"Service Delivery"},{id:"adherence",label:"Schedule Adherence"},
 {id:"login",label:"Login Hour Compliance"},{id:"aht",label:"AHT"},{id:"csat",label:"CSAT / CFS"},{id:"break",label:"Break (KPI)"},
 {id:"dkb",label:"DKB Attendance"},{id:"quiz",label:"Quiz"},{id:"lag",label:"Lag"},{id:"rtc",label:"RTC Accuracy"},{id:"overbreak",label:"Overbreak"}];
const MLABEL=Object.fromEntries(METRICS.map(m=>[m.id,m.label]));
function info(a,m){ const k=a.kpi, p=k.params[m];
  if(m==="final")return {v:fv("final",k.final),sub:`Category ${k.category||"-"} · ${k.eligibility||""}`,st:null};
  if(m==="lag")return {v:hms(a.lag.totalSec),sub:`${a.lag.days.length} rostered days`,st:a.lag.totalSec>0?"yellow":"green"};
  if(m==="rtc")return {v:pct(a.quality.rtcPct),sub:`${a.quality.rtcPass} pass / ${a.quality.rtcFail} fail`,st:a.quality.rtcPct==null?null:(a.quality.rtcPct>=1?"green":"yellow")};
  if(m==="overbreak"){const n=a.overbreak.netSec;return {v:n>0?hms(n):"None",sub:`${a.overbreak.days.filter(d=>d.overSec>0).length} days over target`,st:n>0?"red":"green"}}
  if(!p)return {v:"-",sub:"",st:null};
  let sub=(m!=="login"&&m!=="break"&&p.target!=null&&p.target!=="")?"Target "+(m==="aht"?p.target+"s":(num(p.target)&&PCT.has(m)?pct(p.target,m==="ce"?2:0):p.target)):"";
  if(m==="dkb")sub=`${a.dkb.present} present · ${a.dkb.absent} absent`;
  if(m==="escalation")sub=`${a.escalation.invalid} invalid of ${a.escalation.valid+a.escalation.invalid}`;
  return {v:fv(m,p.value),sub,pts:pts(p),st:p.status}}
function teamInfo(m){ const ags=AG(); 
  if(m==="final"){const v=ags.map(a=>a.kpi.final).filter(num);return {v:fv("final",avg(v)),sub:`${ags.length} agents (team average)`,st:null}}
  if(m==="lag"){const t=ags.reduce((s,a)=>s+a.lag.totalSec,0);return {v:hms(t/ags.length),sub:"avg lag per agent",st:t>0?"yellow":"green"}}
  if(m==="rtc"){const p=sum(ags,a=>a.quality.rtcPass),f=sum(ags,a=>a.quality.rtcFail);return {v:p+f?pct(p/(p+f)):"-",sub:`${p} pass / ${f} fail`,st:f?"yellow":p?"green":null}}
  if(m==="overbreak"){const n=ags.filter(a=>a.overbreak.netSec>0).length;return {v:n+" agents",sub:"over their break target",st:n?"red":"green"}}
  const vals=ags.map(a=>a.kpi.params[m].value).filter(num), sc=ags.map(a=>a.kpi.params[m].score).filter(num), mx=ags[0].kpi.params[m].max;
  const av=avg(sc); const st=av==null?null:(av>=mx-1e-9?"green":av<=1e-9?"red":"yellow");
  const t0=ags[0].kpi.params[m].target; const noT=(m==="login"||m==="break"||t0==null||t0==="");
  let sub=noT?"":`Target ${ags[0].kpi.params[m].target!=null?(m==="aht"?ags[0].kpi.params[m].target+"s":num(ags[0].kpi.params[m].target)&&PCT.has(m)?pct(ags[0].kpi.params[m].target,m==="ce"?2:0):ags[0].kpi.params[m].target):"-"}`;
  if(m==="service"){const n=sum(ags,a=>a.service.length);return {v:n+" complaints",sub:`${ags.filter(a=>a.service.length).length} agents affected`,pts:`avg ${av!=null?+av.toFixed(3):"-"} of ${mx} pts`,st}}
  if(m==="dkb"){const p=sum(ags,a=>a.dkb.present),x=sum(ags,a=>a.dkb.absent);return {v:pct(p/(p+x)),sub:`${x} absences · ${p} present`,pts:`avg ${av!=null?+av.toFixed(3):"-"} of ${mx} pts`,st}}
  if(m==="ce"){const c=sum(ags,a=>a.quality.ceCalls),t=sum(ags,a=>a.quality.audits);return {v:t?pct(c/t,2):"No audits",sub:`${c} CE in ${t} audited calls`,pts:`avg ${av!=null?+av.toFixed(3):"-"} of ${mx} pts`,st}}
  if(m==="escalation"){const i=sum(ags,a=>a.escalation.invalid),v=sum(ags,a=>a.escalation.valid);return {v:i+v?pct(v/(i+v)):"-",sub:`${i} invalid of ${i+v}`,pts:`avg ${av!=null?+av.toFixed(3):"-"} of ${mx} pts`,st}}
  return {v:vals.length?fv(m,avg(vals)):"-",sub:(sub?sub+" · ":"")+"team avg",pts:`avg ${av!=null?+av.toFixed(3):"-"} of ${mx} pts`,st}}
const avg=a=>a.length?a.reduce((x,y)=>x+y,0)/a.length:null;
const sum=(a,f)=>a.reduce((s,x)=>s+(f(x)||0),0);

/* ---------- tables ---------- */
function tbl(h,rows,empty){ if(!rows.length)return `<div class="note">${esc(empty||"No records.")}</div>`;
  return `<div class="tw"><table class="tbl"><thead><tr>${h.map(x=>`<th>${esc(x)}</th>`).join("")}</tr></thead><tbody>${rows.map(r=>`<tr>${r.map(c=>`<td>${cell(c)}</td>`).join("")}</tr>`).join("")}</tbody></table></div>`}
const dot=s=>H(`<span class="st ${s||""}"></span>`);

/* ---------- detail views (one agent) ---------- */
function sec(t){const m=/^(\d{2})(\d{2})-(\d{2})(\d{2})$/.exec(t||"");return m?{s:+m[1]*3600+ +m[2]*60,e:+m[3]*3600+ +m[4]*60}:null}
const toSec=h=>{const m=/^(-?)(\d+):(\d+):(\d+)$/.exec(h||"");return m?(m[1]?-1:1)*(+m[2]*3600+ +m[3]*60+ +m[4]):null};
function reason(d){ if(!(d.rosterCount>0))return d.shift||"Day off"; const sh=sec(d.shift),li=toSec(d.login),lo=toSec(d.logout); if(d.state>=1)return "-";
  const r=[]; if(sh){ if(li!=null&&li>sh.s+60)r.push(`Late login ${Math.round((li-sh.s)/60)} min`); let e=sh.e<=sh.s?sh.e+86400:sh.e; let l=lo!=null&&lo<li?lo+86400:lo; if(l!=null&&l<e-60)r.push(`Early logout ${Math.round((e-l)/60)} min`)}
  if(li==null)r.push("No login"); return r.length?r.join(", "):(d.state===0?"Status 0":"Partial")}
function detail(a,m){ const k=a.kpi,p=k.params[m],q=a.quality; let h="";
  const summ=(items)=>`<div class="card">${items.map(([x,y])=>`<div class="kv"><span>${esc(x)}</span><b>${esc(y)}</b></div>`).join("")}</div>`;
  if(m==="final"){h=summ([["Final score",fv("final",k.final)],["Category",k.category],["Eligibility",k.eligibility],["Roster / present / absent",`${k.roster} / ${k.present} / ${k.absent}`],["Total KPI score",+k.totalScore?.toFixed(3)+" of "+k.totalScorable]])+"<h2>KPI breakdown</h2>"+
    tbl(["KPI","Value","Target","Points","Max",""],Object.keys(k.params).map(x=>[MLABEL[x]||x,fv(x,k.params[x].value),k.params[x].target==null?"-":(x==="aht"?k.params[x].target+"s":num(k.params[x].target)&&PCT.has(x)?pct(k.params[x].target,x==="ce"?2:0):k.params[x].target),+(k.params[x].score||0).toFixed(3),k.params[x].max,dot(k.params[x].status)]));}
  else if(m==="ce"){h=summ([["Audited calls",q.audits],["CE calls",q.ceCalls],["CE %",q.audits?pct(q.cePct,2):"No audit"],["Non-CE (NCE) calls",q.nceCalls],["KPI points",pts(p)]]);
    const ce=q.calls.filter(c=>c.ce),nce=q.calls.filter(c=>c.nce);
    h+="<h2>CE calls</h2>"+tbl(["Date","Call no.","Call ID","Topic","Reason"],ce.flatMap(c=>(c.ceItems.length?c.ceItems:[{topic:c.topic,reason:c.comments}]).map(i=>[dstr(c.callDate),c.callNo,c.callId,i.topic,i.reason])),"No critical-error calls this month.");
    h+="<h2>NCE (non-critical) calls</h2>"+tbl(["Date","Call no.","Call ID","Reason"],nce.flatMap(c=>c.nceItems.map(r=>[dstr(c.callDate),c.callNo,c.callId,r])),"No NCE remarks this month.");}
  else if(m==="empathy"){h=summ([["Parameters passed",q.empathyPass],["Parameters failed",q.empathyFail],["Empathy %",q.empathyPct==null?"No audit":pct(q.empathyPct)],["KPI points",pts(p)]])+"<h2>Calls with failed empathy parameters</h2>"+
    tbl(["Date","Call no.","Call ID","Failed parameters","Remark"],q.calls.filter(c=>c.empFail>0).map(c=>[dstr(c.callDate),c.callNo,c.callId,(c.empFailed.join("; ")||`${c.empFail} failed`),c.nceItems.join(" | ")]),"No failed empathy calls.");}
  else if(m==="rtc"){h=summ([["RTC passed",q.rtcPass],["RTC failed",q.rtcFail],["RTC accuracy",q.rtcPct==null?"No audit":pct(q.rtcPct)]])+"<h2>Calls with failed RTC</h2>"+tbl(["Date","Call no.","Call ID"],q.calls.filter(c=>c.rtcFail>0).map(c=>[dstr(c.callDate),c.callNo,c.callId]),"No failed RTC calls.");}
  else if(m==="adherence"){const days=a.attendance.days;h=summ([["Adherence",pct(a.attendance.adherence)],["Target",p.target==null?"-":pct(p.target,0)],["KPI points",pts(p)]])+"<h2>Day by day</h2>"+
    tbl(["Date","Shift","Required login","Login","Logout","State","Deduction reason"],days.map(d=>[dstr(d.date),d.shift,(sec(d.shift)?hms(sec(d.shift).s).slice(0,-3):"-"),d.login||"-",d.logout||"-",d.state==null?"-":d.state,reason(d)]),"No attendance rows (sheet covers up to "+(M().coverage["Schedule Attendance Raw"]||{}).last+").");}
  else if(m==="login"||m==="lag"){h=summ([["Login hour compliance",fv("login",k.params.login.value)],["Target hours",k.params.login.targetHour||"-"],["Ready hours",k.params.login.readyHour||"-"],["Total lag",hms(a.lag.totalSec)],["KPI points",pts(k.params.login)]])+"<h2>Lag per day</h2>"+
    tbl(["Date","Shift","Target ready","Ready (counted)","System ready","Lag"],a.lag.days.map(d=>[dstr(d.date),d.shift,d.target,d.ready,d.system,d.lag]),"No lag rows.")+`<div class="note">Lag = Target Ready − Ready Time (as in your KPI sheet).</div>`;}
  else if(m==="break"||m==="overbreak"){h=summ([["Break vs target",fv("break",k.params.break.value)],["Monthly extra break",k.params.break.extraBreak||"-"],["KPI points",pts(k.params.break)]])+"<h2>Break per day</h2>"+
    tbl(["Date","Target","Taken","Over / under"],a.overbreak.days.map(d=>[dstr(d.date),d.target,d.taken,H(`<b style="color:${d.overSec>0?"var(--bad)":"var(--ok)"}">${esc(d.over)}</b>`)]),"No break rows.");}
  else if(m==="dkb"){const d=a.dkb;h=summ([["DKB attendance",pct(d.pct)],["Present",d.present],["Absent",d.absent],["KPI points",pts(p)]])+(d.detailMissing?`<div class="note">${esc(d.note)}</div>`:"")+"<h2>Absent dates</h2>"+
    (d.absentDates.length?`<div class="chips">${d.absentDates.map(x=>`<span class="tag">${dstr(x)}</span>`).join("")}</div>`:`<div class="note">${d.absent?"Absent dates not available.":"No absences."}</div>`)+"<h2>All DKB days</h2>"+tbl(["Date","Status"],d.days.map(x=>[dstr(x.date),x.status]),"No per-date records.");}
  else if(m==="csat"){const c=a.cfs||{days:[]};h=summ([["Monthly CSAT",fv("csat",k.params.csat.value)],["CSAT / DSAT",`${c.csat??"-"} / ${c.dsat??"-"}`],["KPI points",pts(p)]])+"<h2>Day wise</h2>"+tbl(["Date","CSAT","DSAT","Score"],c.days.filter(x=>x.csat||x.dsat||x.score!=null).map(x=>[dstr(x.date),x.csat??"-",x.dsat??"-",num(x.score)?pct(x.score):"-"]),"No CFS days yet.");}
  else if(m==="aht"){const t=a.aht||{days:[]};h=summ([["Monthly AHT",fv("aht",k.params.aht.value)],["Target",k.params.aht.target+"s"],["KPI points",pts(p)]])+"<h2>Day wise</h2>"+tbl(["Date","Staff time","AUX","AHT"],t.days.filter(x=>x.aht!=null||x.note).map(x=>[dstr(x.date),x.staff,x.aux,x.aht!=null?x.aht.toFixed(1)+"s":x.note]),"No AHT days yet.");}
  else if(m==="fcr"){const f=a.fcr||{};h=summ([["FCR %",pct(f.pct)],["Calls",f.calls??"-"],["FCR",f.fcr??"-"],["Not FCR",f.nfcr??"-"],["KPI points",pts(p)]]);}
  else if(m==="escalation"){const e=a.escalation;h=summ([["Accuracy",pct(e.acc)],["Valid",e.valid],["Invalid",e.invalid],["KPI points",pts(p)]])+(e.detailMissing?`<div class="note">${esc(e.note)}</div>`:"")+"<h2>Invalid tickets</h2>"+
    tbl(["Ticket","MSISDN","Category","Sub category","Created","By","Accuracy","Front-line comment"],e.invalidTickets.map(t=>[t.ticket,t.msisdn,t.category,t.sub,dstr(t.created),t.by,t.acc,t.comment]),"No invalid tickets.");}
  else if(m==="service"){h=summ([["Complaints against you",a.service.length],["KPI points",pts(p)]])+"<h2>Complaints</h2>"+tbl(["Ticket","Customer","Received","Validation","Error by","Category","Topic","Frontliner comment","Findings"],a.service.map(s=>[s.ticket,s.customer,dstr(s.received),s.validation,s.errorBy,s.category,s.topic,s.frontliner,s.findings]),"No service-delivery complaints.");}
  else if(m==="quiz"){h=summ([["Quiz score",fv("quiz",p.value)],["KPI points",pts(p)]]);}
  return h}

/* ---------- team (all agents) views ---------- */
function teamDetail(m){ const ags=AG(); let h=""; 
  const base=ags.map(a=>{const i=info(a,m);return [H(`<a href="#/perf/${a.eid}/m/${m}">${esc(a.name)}</a>`),a.tl,i.v,i.pts||i.sub,dot(i.st)]});
  h+=tbl(["Agent","TL","Value","Points / info",""],base);
  if(m==="final"){h="<h2>Leaderboard & KPI matrix</h2>"+tbl(["#","Agent","Cat","Final",...Object.keys(ags[0].kpi.params).map(x=>MLABEL[x]||x)],[...ags].sort((x,y)=>(y.kpi.final||0)-(x.kpi.final||0)).map((a,i)=>[i+1,a.name,a.kpi.category,fv("final",a.kpi.final),...Object.keys(a.kpi.params).map(x=>{const p=a.kpi.params[x];return H(`<span class="st ${p.status||""}"></span>${+(p.score||0).toFixed(2)}/${p.max}`)})]));}
  if(m==="dkb"){h+="<h2>Who was absent on which date</h2>"+tbl(["Date","Absent agents"],absByDate(ags),"No absences recorded.");}
  if(m==="ce"||m==="empathy"||m==="rtc"){const rows=[];ags.forEach(a=>a.quality.calls.forEach(c=>{
      if(m==="ce"){c.ceItems.forEach(i=>rows.push([a.name,"CE",dstr(c.callDate),c.callNo,c.callId,i.topic,i.reason]));c.nceItems.forEach(r=>rows.push([a.name,"NCE",dstr(c.callDate),c.callNo,c.callId,"",r]))}
      if(m==="empathy"&&c.empFail>0)rows.push([a.name,"Empathy fail",dstr(c.callDate),c.callNo,c.callId,c.empFailed.join("; "),c.nceItems.join(" | ")]);
      if(m==="rtc"&&c.rtcFail>0)rows.push([a.name,"RTC fail",dstr(c.callDate),c.callNo,c.callId,"",""])}));
    h+="<h2>Underlying calls</h2>"+tbl(["Agent","Type","Date","Call no.","Call ID","Topic","Reason"],rows,"No such calls this month.");}
  if(m==="overbreak"||m==="break"){const rows=[];ags.forEach(a=>a.overbreak.days.filter(d=>d.overSec>0).forEach(d=>rows.push([a.name,dstr(d.date),d.target,d.taken,d.over])));
    h+="<h2>Who over-broke on which days</h2>"+tbl(["Agent","Date","Target","Taken","Over"],rows,"Nobody exceeded the break target on any day.");}
  if(m==="lag"||m==="login"){const rows=[];ags.forEach(a=>a.lag.days.filter(d=>d.lagSec>0).forEach(d=>rows.push([a.name,dstr(d.date),d.shift,d.target,d.ready,d.lag])));
    h+="<h2>Lag days</h2>"+tbl(["Agent","Date","Shift","Target ready","Ready","Lag"],rows,"No lag.");}
  if(m==="adherence"){const rows=[];ags.forEach(a=>a.attendance.days.filter(d=>d.rosterCount>0&&d.state<1).forEach(d=>rows.push([a.name,dstr(d.date),d.shift,d.login||"-",d.logout||"-",d.state,reason(d)])));
    h+="<h2>Days with adherence deduction</h2>"+tbl(["Agent","Date","Shift","Login","Logout","State","Reason"],rows,"No deductions.");}
  if(m==="service"){const rows=[];ags.forEach(a=>a.service.forEach(s=>rows.push([a.name,s.ticket,s.customer,dstr(s.received),s.validation,s.errorBy,s.topic,s.frontliner])));
    h+="<h2>All service-delivery complaints</h2>"+tbl(["Agent","Ticket","Customer","Received","Validation","Error by","Topic","Frontliner comment"],rows,"No complaints.");}
  if(m==="escalation"){const rows=[];ags.forEach(a=>a.escalation.invalidTickets.forEach(t=>rows.push([a.name,t.ticket,t.msisdn,t.category,t.sub,dstr(t.created),t.comment])));
    h+="<h2>All invalid tickets</h2>"+tbl(["Agent","Ticket","MSISDN","Category","Sub category","Created","Comment"],rows,"No invalid tickets.");
    const miss=ags.filter(a=>a.escalation.detailMissing);if(miss.length)h+=`<div class="note">Ticket lists are not in the raw sheet for: ${miss.map(a=>esc(a.name)).join(", ")} (counts come from the summary sheet).</div>`;}
  if(m==="csat"||m==="aht"||m==="fcr"||m==="quiz"){}
  return h}
function absByDate(ags){const map={};ags.forEach(a=>a.dkb.absentDates.forEach(d=>(map[d]=map[d]||[]).push(a.name)));return Object.keys(map).sort().map(d=>[dstr(d),map[d].join(", ")])}

/* ---------- pages ---------- */
function card(m,i,href){return `<a class="card tap" href="${href}" style="text-decoration:none;color:inherit"><div class="lb">${esc(MLABEL[m])}</div><div class="vl">${esc(i.v)}</div><div class="sb">${i.st?`<span class="st ${i.st}"></span>`:""}${esc(i.sub||"")}</div>${i.pts?`<div class="pts" style="color:var(--acc)">${esc(i.pts)}</div>`:""}</a>`}
function pgOverview(){ const ags=AG(); const cov=M().coverage, w=M().warnings||[];
  let h=`<h1>Team Overview · ${esc(M().label)}</h1><div class="grid">${METRICS.map(m=>card(m.id,teamInfo(m.id),"#/ov/t/"+m.id)).join("")}</div>`;
  const top=[...ags].sort((a,b)=>(b.kpi.final||0)-(a.kpi.final||0));
  h+=`<h2>Top 5 <a href="#/ov/t/final" style="float:right;font-size:13px;color:var(--acc)">view all</a></h2><div class="card">${top.slice(0,5).map((a,i)=>`<div class="lead"><b style="width:18px">${i+1}</b>${photo(a)}<div style="flex:1"><b>${esc(a.name)}</b><div class="mut" style="font-size:12px">${esc(a.tl)}</div></div><b style="color:var(--acc)">${fv("final",a.kpi.final)}</b><span class="cat">${esc(a.kpi.category||"")}</span></div>`).join("")}</div>`;
  h+=`<h2>Data coverage</h2><div class="card">${Object.entries(cov).map(([k,v])=>`<div class="kv"><span>${esc(k)}</span><b>${esc(v.first?dstr(v.first)+" – "+dstr(v.last):"no rows")}</b></div>`).join("")}</div>`;
  if(w.length)h+=w.map(x=>`<div class="note">${esc(x)}</div>`).join("");
  return h}
const viewBar=()=>SES&&SES.role==="admin"?`<button class="viewsel" id="vsel" type="button"><span>👤 Viewing: <b>${SEL&&A(SEL)?esc(A(SEL).name):"All agents"}</b></span><span>▾</span></button>`:"";
function pgPerfAll(){ const ags=AG(),top=[...ags].sort((x,y)=>(y.kpi.final||0)-(x.kpi.final||0));
  return viewBar()+`<h1>All Agents · ${esc(M().label)}</h1><div class="mut" style="margin:-4px 0 8px;font-size:13px">Team view. Tap a card for every agent's numbers, or tap an agent below (or use “Viewing”) to see one person.</div><div class="grid">${METRICS.map(m=>card(m.id,teamInfo(m.id),"#/perf/all/m/"+m.id)).join("")}</div>
  <h2>Agents (${ags.length})</h2><div class="list">${top.map((g,i)=>`<a class="row" href="#/perf/${g.eid}"><b style="width:22px;text-align:center">${i+1}</b>${photo(g)}<span class="g"><b>${esc(g.name)}</b><span class="mut" style="font-size:12px">${esc(g.eid)} · ${esc(g.tl)}</span></span><b style="color:var(--head)">${fv("final",g.kpi.final)}</b><span class="cat">${esc(g.kpi.category||"-")}</span></a>`).join("")}</div>`}
function pgTeam(m,back){back=back||"#/ov";return `<a class="back" href="${back}">‹ Back</a><h1>${esc(MLABEL[m])} · whole team</h1>`+teamDetail(m)}
function pgPerf(eid){ const a=A(eid); if(!a)return `<div class="note">Agent not found.</div>`;
  let h=viewBar()+`<div class="hero">${photo(a)}<div style="flex:1;min-width:0"><div class="nm">${esc(a.name)}</div><div class="mut">EID ${esc(a.eid)} · TL ${esc(a.tl)}</div><div class="mut">${esc(M().label)}</div></div><div style="text-align:right"><div class="fs">${fv("final",a.kpi.final)}</div><span class="cat">${esc(a.kpi.category||"-")}</span></div></div>`;
  if(SES&&SES.role==="agent")h+=`<div id="rbanner"></div>`;
  h+=`<div class="grid">${METRICS.filter(m=>m.id!=="final").map(m=>card(m.id,info(a,m.id),`#/perf/${eid}/m/${m.id}`)).join("")}</div>
  <h2>KPI breakdown</h2><a class="btn" href="#/perf/${eid}/m/final"><button class="chip on">Open full KPI breakdown</button></a>`;
  return h}
function pgDetail(eid,m){const a=A(eid);return `<a class="back" href="#/perf/${eid}">‹ Back</a><h1>${esc(MLABEL[m]||m)}</h1><div class="mut" style="margin-bottom:8px">${esc(a.name)} · ${esc(M().label)}</div>`+detail(a,m)}

/* ---------- salary ---------- */
function pgSalary(eid){ const S=DATA.salary[MONTH]; if(!S)return `<div class="note">No salary data.</div>`;
  const cyc=(SALMODE==="prev"&&S.cycles.length>1)?S.cycles[S.cycles.length-2]:S.cycles[S.cycles.length-1]; const modeLbl={prev:"Previous salary cycle",cur:"Current expected salary"};
  let h=viewBar()+`<h1>Salary Data</h1><div class="chips">${["prev","cur"].map(k=>`<button class="chip ${SALMODE===k?"on":""}" data-sm="${k}">${modeLbl[k]}</button>`).join("")}</div>`;
  const a=A(eid); const s=S.byAgent[eid][SALMODE];
  h+=`<div class="note">Cycle ${dstr(cyc.start)} – ${dstr(cyc.end)} · data up to ${dstr(cyc.lastDay)}${SALMODE==="cur"?" · <b>in progress</b> (days present in the data only)":""}. ${SALMODE==="prev"?"Uses the "+esc(S.kpiSideTitle||"previous KPI")+" bucket and each day's own skill.":"Uses the current KPI category and the Premium rate."}</div>`;
  h+=`<div class="hero">${photo(a)}<div style="flex:1"><div class="nm">${esc(a.name)}</div><div class="mut">KPI bucket ${esc(s.category)} · bonus ৳${s.bonusPerHour}/h</div></div></div><div class="big" id="bigtotal" data-v="${s.total}">${money(0)}</div>`;
  h+=`<div class="card">${Object.keys(s.basicBySkill).map(k=>`<div class="kv"><span>Basic · ${esc(k)} (${s.hoursBySkill[k].toFixed(2)} h × ৳${S.config.basicPerHour[k]})</span><b>${money(s.basicBySkill[k])}</b></div>`).join("")}<div class="kv"><span>KPI bonus (${s.hours.toFixed(2)} h × ৳${s.bonusPerHour})</span><b>${money(s.bonus)}</b></div><div class="kv"><span><b>Total</b> · ${s.hours.toFixed(2)} paid hours</span><b style="color:var(--acc)">${money(s.total)}</b></div></div>`;
  const mx=Math.max(1,...s.days.map(d=>d.pay)),bw=300/Math.max(1,s.days.length);
  h+=`<h2>Daily pay</h2><div class="card"><svg class="svgbar" viewBox="0 0 300 120" preserveAspectRatio="none">${s.days.map((d,i)=>{const hh=d.pay/mx*100;return `<rect x="${i*bw+1}" y="${110-hh}" width="${Math.max(2,bw-3)}" height="${hh}" rx="2" fill="var(--acc)"><title>${d.date}: ${money(d.pay)}</title></rect>`}).join("")}</svg></div>`;
  h+=tbl(["Date","Shift","Skill","Hours","Pay"],s.days.map(d=>[dstr(d.date),d.shift,d.skill,d.hours.toFixed(2),money(d.pay)]),"No paid days.");
  if(SES.role==="admin"){const rows=AG().map(g=>{const t=S.byAgent[g.eid][SALMODE];return [H(`<a href="#/sal/${g.eid}">${esc(g.name)}</a>`),t.category,t.hours.toFixed(2),money(t.basic),money(t.bonus),money(t.total)]});
    const T=AG().reduce((x,g)=>x+S.byAgent[g.eid][SALMODE].total,0);h+="<h2>Team table</h2>"+tbl(["Agent","Cat","Hours","Basic","Bonus","Total"],rows)+`<div class="kv"><span>Team total</span><b>${money(T)}</b></div>`}
  return h}
function pgSalaryAll(){ const S=DATA.salary[MONTH]; if(!S)return `<div class="note">No salary data.</div>`;
  const cyc=(SALMODE==="prev"&&S.cycles.length>1)?S.cycles[S.cycles.length-2]:S.cycles[S.cycles.length-1],modeLbl={prev:"Previous salary cycle",cur:"Current expected salary"},ags=AG();
  const sm=g=>S.byAgent[g.eid][SALMODE]; let tot=0,basic=0,bonus=0,hours=0;const bySkill={},hSkill={},byDay={};
  ags.forEach(g=>{const s=sm(g);tot+=s.total;basic+=s.basic;bonus+=s.bonus;hours+=s.hours;for(const k in s.basicBySkill){bySkill[k]=(bySkill[k]||0)+s.basicBySkill[k];hSkill[k]=(hSkill[k]||0)+s.hoursBySkill[k]}s.days.forEach(d=>byDay[d.date]=(byDay[d.date]||0)+d.pay)});
  const days=Object.keys(byDay).sort(),mx=Math.max(1,...days.map(d=>byDay[d])),bw=300/Math.max(1,days.length);
  let h=viewBar()+`<h1>Salary Data · All agents</h1><div class="chips">${["prev","cur"].map(k=>`<button class="chip ${SALMODE===k?"on":""}" data-sm="${k}">${modeLbl[k]}</button>`).join("")}</div>`;
  h+=`<div class="note">Cycle ${dstr(cyc.start)} – ${dstr(cyc.end)} · data up to ${dstr(cyc.lastDay)}${SALMODE==="cur"?" · <b>in progress</b> (days present in the data only)":""}.</div>`;
  h+=`<div class="mut" style="text-align:center;font-size:13px">Team total · ${ags.length} agents</div><div class="big" id="bigtotal" data-v="${tot}">${money(0)}</div>`;
  h+=`<div class="card">${Object.keys(bySkill).map(k=>`<div class="kv"><span>Basic · ${esc(k)} (${hSkill[k].toFixed(2)} h)</span><b>${money(bySkill[k])}</b></div>`).join("")}<div class="kv"><span>KPI bonus</span><b>${money(bonus)}</b></div><div class="kv"><span><b>Total</b> · ${hours.toFixed(2)} paid hours</span><b style="color:var(--head)">${money(tot)}</b></div></div>`;
  h+=`<h2>Daily pay (all agents)</h2><div class="card"><svg class="svgbar" viewBox="0 0 300 120" preserveAspectRatio="none">${days.map((d,i)=>{const hh=byDay[d]/mx*100;return `<rect x="${i*bw+1}" y="${110-hh}" width="${Math.max(2,bw-3)}" height="${hh}" rx="2" fill="var(--acc)"><title>${d}: ${money(byDay[d])}</title></rect>`}).join("")}</svg></div>`;
  h+="<h2>Agents</h2>"+tbl(["Agent","Cat","Hours","Basic","Bonus","Total"],ags.map(g=>{const t=sm(g);return [H(`<a href="#/sal/${g.eid}">${esc(g.name)}</a>`),t.category,t.hours.toFixed(2),money(t.basic),money(t.bonus),money(t.total)]}));
  return h}
function countUp(){const el=$("#bigtotal");if(!el)return;const to=+el.dataset.v,t0=performance.now();(function f(t){const p=Math.min(1,(t-t0)/900);el.textContent=money(to*(1-Math.pow(1-p,3)));if(p<1)requestAnimationFrame(f)})(t0)}
const pgStub=(t,p)=>`<h1>${esc(t)}</h1><div class="note">${esc(p)}</div>`;

/* ---------- FX glue ---------- */
const AUD=new Set(["ce","empathy","rtc"]);
function sceneFor(parts){ const r=parts[0], m=r==="perf"?(parts[2]==="m"?parts[3]:null):(r==="ov"&&parts[1]==="t"?parts[2]:null);
  if(m){ return ({ce:"aurora",empathy:"orbs",rtc:"radar",adherence:"gears",dkb:"tiles",lag:"tunnel",login:"tunnel",break:"digits",overbreak:"digits",csat:"waves",aht:"waves",fcr:"honey",escalation:"lens",service:"ripples",quiz:"honey",final:"crystals"})[m]||"honey"}
  if(r==="perf")return SES&&SES.role==="admin"&&(parts[1]==="all"||(!parts[1]&&!SEL))?"orbs":"crystals";
  return ({ov:"space",sal:"money",cb:"ripples",ob:"lens",req:SES&&SES.role==="admin"?"aurora":"digits"})[r]||"honey"}
function variantFor(parts){const r=parts[0],m=r==="perf"?(parts[2]==="m"?parts[3]:null):(r==="ov"&&parts[1]==="t"?parts[2]:null);return (m==="aht"||m==="login"||(r==="req"&&SES&&SES.role==="admin"))?1:0}
function powerMax(){const P=DATA.config.kpiParams,g=k=>(P.find(p=>p.key===k)||{}).max||0;const tot=["ce","empathy","fcr","service","adherence","login","aht","csat","break"].reduce((s,k)=>s+g(k),0);return tot*(1+g("dkb")+g("quiz")+g("escalation"))}
function welcomeInfo(){ const ags=AG(),f=a=>a.kpi.final||0,mx=powerMax();
  if(SES.role==="admin"){const av=avg(ags.map(f)),top=[...ags].sort((x,y)=>f(y)-f(x))[0];return {title:"Welcome to Team Empire",photo:null,power:Math.min(1,av/mx),powerLabel:`team avg ${av.toFixed(2)} of ${mx.toFixed(1)}`,stats:[["Agents",String(ags.length)],["Team avg",av.toFixed(2)],["Top score",top.name.split(" ")[0]],["Month",M().label.split(" ")[0]]]}}
  const a=A(SES.eid),rank=[...ags].sort((x,y)=>f(y)-f(x)).findIndex(x=>x.eid===a.eid)+1;
  return {title:"Welcome, "+a.name,photo:a.photo,power:Math.min(1,f(a)/mx),powerLabel:`${f(a).toFixed(2)} of ${mx.toFixed(1)}`,stats:[["Final score",fv("final",a.kpi.final)],["Category",a.kpi.category||"-"],["Team rank",`#${rank} of ${ags.length}`],["DKB",pct(a.dkb.pct,0)]]}}

/* ---------- Download APK ---------- */
const inApp=()=>{try{return matchMedia("(display-mode: standalone)").matches||window.navigator.standalone===true||(document.referrer||"").startsWith("android-app://")}catch(e){return false}};
const apkOn=()=>!!CFG.apkUrl&&!inApp();
const apkLink=cls=>`<a class="${cls}" data-apk href="${esc(CFG.apkUrl)}" download="${esc(CFG.apkName||"TeamEmpire.apk")}">⬇ Download APK</a>`;
const apkTop=()=>apkOn()?`<div class="apktop">${apkLink("apkbtn")}</div>`:"";
const apkStrip=()=>(apkOn()&&!sessionStorage.getItem("tep_apkx"))?`<div class="apkstrip"><span>📱 Android app</span>${apkLink("apkbtn sm")}<button class="apkx" id="apkx" aria-label="Hide">✕</button></div>`:"";
async function apkReady(){ if(APKOK!==null)return APKOK; try{const u=new URL(CFG.apkUrl,location.href);if(u.origin!==location.origin){APKOK=true;return true}const r=await fetch(u.href,{method:"HEAD",cache:"no-store"});APKOK=r.ok&&!/text\/html/.test(r.headers.get("content-type")||"")}catch(e){APKOK=false}return APKOK}
function bindApk(){ document.querySelectorAll("[data-apk]").forEach(l=>{l.onclick=async e=>{if(l.dataset.go){return}e.preventDefault();const ok=await apkReady();if(!ok){toast(navigator.onLine?"APK is not uploaded yet - please ask your admin.":"You are offline - connect to the internet to download.");return}toast("Downloading… open the file when it finishes, allow install, then log in with your Genex ID.");l.dataset.go="1";l.click();setTimeout(()=>{delete l.dataset.go},500)}});
  const x=$("#apkx");if(x)x.onclick=()=>{sessionStorage.setItem("tep_apkx","1");$(".apkstrip").remove()}}

/* ---------- shell ---------- */
function menu(){return SES.role==="admin"?[["ov","Overview"],["perf","My Performance"],["sal","Salary Data"],["cb","Callback Input"],["ob","Observation"],["req","Requests"]]:[["perf","My Performance"],["sal","Salary Data"],["cb","Callback Input"],["ob","Observation"],["req","Requirement"]]}
function curEid(){return SES.role==="agent"?SES.eid:SEL}
function shell(route,body){ const app=$("#app");
  app.innerHTML=apkStrip()+`<div class="hdr"><button class="ib" id="lo" aria-label="Log out">⏻ Logout</button><img class="logo" src="logo.png" alt="Team Empire"><span class="sp"></span>
  ${SES.role==="admin"?`<button class="ib" id="pick" aria-label="Choose agent" title="Choose agent">👤</button>`:""}<select class="ib" id="mon">${DATA.meta.months.map(m=>`<option value="${m}" ${m===MONTH?"selected":""}>${esc(new Date(m+"-01T00:00:00").toLocaleDateString("en-GB",{month:"short",year:"2-digit"}))}</option>`).join("")}</select><button class="ib" id="th" aria-label="Light/dark">☀</button>${SES.role==="admin"?`<button class="ib gold" id="upd" aria-label="Update data" title="Update data">⟳</button>`:""}</div>
  <main class="page">${body}</main><nav class="bar">${menu().map(([r,l])=>`<a href="#/${r}${r==="perf"?"":""}" class="${route===r?"on":""}">${l}</a>`).join("")}</nav>`;
  bindApk();
  $("#lo").onclick=()=>{sessionStorage.removeItem(SKEY);SES=null;SEL=null;location.hash="";render()};
  $("#th").onclick=()=>{const r=document.documentElement;const n=r.dataset.theme==="light"?"dark":"light";r.dataset.theme=n;try{localStorage.setItem("tep_theme",n)}catch(e){}if(window.FX)FX.light();render()};
  $("#mon").onchange=e=>{MONTH=e.target.value;render()};
  const up=$("#upd");if(up)up.onclick=()=>{if(window.Updater)Updater.open();else toast("Updater not loaded")};
  const pk=$("#pick");if(pk)pk.onclick=openPicker;const vs=$("#vsel");if(vs)vs.onclick=openPicker;
  document.querySelectorAll("[data-sm]").forEach(b=>b.onclick=()=>{SALMODE=b.dataset.sm;render()});
}
function openPicker(){ const mo=document.createElement("div");mo.className="modal";mo.innerHTML=`<div class="sheet"><input id="q" placeholder="Search name, EID, TL…" autocomplete="off"><div class="list" id="ql" style="margin-top:10px"></div></div>`;document.body.appendChild(mo);
  const draw=()=>{const q=$("#q",mo).value.toLowerCase().trim();const allRow=(!q||"all agents team".includes(q))?`<button class="row ${!SEL?"sel":""}" data-all="1"><span class="allic">👥</span><span class="g"><b>All agents</b><span class="mut" style="font-size:12px">${AG().length} agents · team view</span></span>${!SEL?"<b>✔</b>":""}</button>`:"";$("#ql",mo).innerHTML=allRow+AG().filter(a=>!q||[a.name,a.eid,a.tl,a.genex].join(" ").toLowerCase().includes(q)).map(a=>`<button class="row ${SEL===a.eid?"sel":""}" data-e="${a.eid}">${photo(a)}<span class="g"><b>${esc(a.name)}</b><span class="mut" style="font-size:12px">${esc(a.eid)} · ${esc(a.tl)}</span></span>${SEL===a.eid?"<b>✔</b>":""}</button>`).join("")};
  draw();$("#q",mo).oninput=draw;mo.onclick=e=>{const onSal=(location.hash||"").startsWith("#/sal"),pre=onSal?"#/sal/":"#/perf/",all=e.target.closest("[data-all]"),b=e.target.closest("[data-e]");
    if(all){SEL=null;mo.remove();location.hash=pre+"all"}else if(b){SEL=b.dataset.e;mo.remove();location.hash=pre+SEL}else if(e.target===mo)mo.remove()}}

function loginVideoHtml(){ if(window.FX&&FX.off)return "";const c=navigator.connection||{},dm=navigator.deviceMemory||8,lite=dm<=3||c.saveData||/2g|3g/.test(c.effectiveType||"")||(navigator.hardwareConcurrency||8)<=3;
  const still=!!(window.FX&&FX.reduced)||!!c.saveData;const port=innerHeight>innerWidth*1.05;const base="media/jungle-"+(port?"port":"land")+(lite?"-lite":"");const poster="media/jungle-poster-"+(port?"port":"land")+".jpg";
  return `<video class="vidbg" muted loop playsinline webkit-playsinline ${still?"":"autoplay"} preload="${still?"none":"auto"}" poster="${poster}" disablepictureinpicture aria-hidden="true"><source src="${base}.mp4" type="video/mp4"></video><div class="vidshade"></div>`}
function loginView(){ document.documentElement.dataset.pg="";const vh=loginVideoHtml();if(window.FX)FX.bg(vh?"none":"galaxy"); $("#app").innerHTML=vh+apkTop()+`<div class="login"><div class="box"><img src="logo.png" alt="Team Empire"><h1 style="text-align:center">Team Empire</h1>
  <label>Username / Genex ID</label><input id="u" autocomplete="username" autocapitalize="none"><label>Password</label><input id="p" type="password" autocomplete="current-password">
  <button class="ib gold" id="go" style="width:100%;margin-top:14px">Log in</button><div class="err" id="er"></div></div></div>`;
  const go=async()=>{const u=$("#u").value.trim().toLowerCase(),p=$("#p").value,C=window.AUTH_CONFIG;$("#er").textContent="";
    if(!u||!p){$("#er").textContent="Enter username and password";return}
    if(u===C.ADMIN_USER&&await sha("admin:"+u+":"+p)===C.ADMIN_HASH){SES={role:"admin",name:"Admin"}}
    else{const ag=AG().find(a=>(a.genex||"").toLowerCase()===u);
      if(ag){const own=C.AGENT_OWN&&C.AGENT_OWN[u];const ok=own?(await sha(u+":"+p))===own:(await sha("agent:"+p))===C.AGENT_COMMON_HASH;if(ok)SES={role:"agent",eid:ag.eid,name:ag.name}}}
    if(!SES){$("#er").textContent="Wrong username or password";return}
    sessionStorage.setItem(SKEY,JSON.stringify(SES));const enter=()=>{SEL=null;location.hash=SES.role==="admin"?"#/ov":"#/perf";lastKey=null;render(true)};(window.FX&&FX.welcome)?FX.welcome(welcomeInfo(),enter):enter()};
  $("#go").onclick=go;$("#p").onkeydown=e=>{if(e.key==="Enter")go()};bindApk();
  const vv=$(".vidbg");if(vv){vv.muted=true;const pl=()=>{const p=vv.play();if(p&&p.catch)p.catch(()=>{})};if(vv.hasAttribute("autoplay"))pl();
    const fail=()=>{if(!document.body.contains(vv))return;vv.remove();const sh=$(".vidshade");if(sh)sh.remove();if(window.FX)FX.bg("galaxy")};vv.addEventListener("error",fail);const ss=vv.querySelectorAll("source");if(ss.length)ss[ss.length-1].addEventListener("error",fail);
    document.addEventListener("visibilitychange",function h(){if(!document.body.contains(vv)){document.removeEventListener("visibilitychange",h);return}if(document.hidden)vv.pause();else if(vv.hasAttribute("autoplay"))pl()})}}

let lastKey=null;
function render(fresh){ if(!DATA)return; if(!SES){lastKey=null;loginView();return}
  const key=(location.hash||"#/").replace(/^#\/?/,"");
  if(window.FX&&lastKey!==null&&key!==lastKey&&fresh!==true){lastKey=key;FX.transition(()=>doRender(true));return}
  lastKey=key;doRender(fresh===true)}
function doRender(nav){ if(!DATA)return; if(!SES){loginView();return}
  const parts=(location.hash.replace(/^#\/?/,"")||"").split("/").filter(Boolean); let r=parts[0];
  if(!r||(r==="ov"&&SES.role!=="admin")){r=SES.role==="admin"?"ov":"perf";}
  let body="",route=r;
  try{
  if(r==="ov"){body=parts[1]==="t"&&MLABEL[parts[2]]?pgTeam(parts[2]):pgOverview()}
  else if(r==="perf"){let e;if(SES.role==="agent")e=SES.eid;else{if(parts[1]==="all")SEL=null;else if(parts[1])SEL=parts[1];e=SEL}
    if(!e)body=parts[2]==="m"&&MLABEL[parts[3]]?pgTeam(parts[3],"#/perf/all"):pgPerfAll();
    else body=parts[2]==="m"&&MLABEL[parts[3]]?pgDetail(e,parts[3]):pgPerf(e)}
  else if(r==="sal"){let e;if(SES.role==="agent")e=SES.eid;else{if(parts[1]==="all")SEL=null;else if(parts[1])SEL=parts[1];e=SEL}
    body=e?pgSalary(e):pgSalaryAll()}
  else if(r==="cb"||r==="ob"||r==="req")body=window.Forms?Forms.page(r):pgStub("Forms","forms.js missing");
  else body=`<div class="note">Page not found.</div>`;
  }catch(err){console.error(err);body=`<div class="note">Could not draw this page: ${esc(err.message)}</div>`}
  shell(route,body);window.scrollTo(0,0);countUp();
  if(window.Forms){if(r==="cb"||r==="ob"||r==="req")Forms.bind(r);if(r==="perf"&&SES.role==="agent"&&parts[2]!=="m")Forms.rosterBanner()}
  document.documentElement.dataset.pg=(r==="perf"&&parts[2]!=="m")?"perf":"";
  if(window.FX){FX.bg(sceneFor(parts.length?parts:[r]),variantFor(parts.length?parts:[r]));FX.counts($(".page"));
    const mm=r==="perf"&&parts[2]==="m"?parts[3]:(r==="ov"&&parts[1]==="t"?parts[2]:null);
    if(nav&&mm&&AUD.has(mm))FX.auditor(mm==="ce"?"Auditing a call for critical errors…":mm==="empathy"?"Auditing empathy on the call…":"Checking RTC on the call…")}}

async function init(){
  try{const t=localStorage.getItem("tep_theme");if(t)document.documentElement.dataset.theme=t}catch(e){}
  try{const cr=await fetch("config.json?v="+Date.now());if(cr.ok){const c=await cr.json();if("apkUrl" in c)CFG.apkUrl=c.apkUrl;if(c.apkName)CFG.apkName=c.apkName}}catch(e){}
  try{const res=await fetch("data/dashboard.json?v="+Date.now());if(!res.ok)throw new Error("HTTP "+res.status);DATA=await res.json()}
  catch(e){$("#app").innerHTML=`<div class="page"><div class="note">Could not load data/dashboard.json: ${esc(e.message)}</div></div>`;return}
  MONTH=DATA.meta.latest;try{SES=JSON.parse(sessionStorage.getItem(SKEY)||"null")}catch(e){SES=null}
  window.addEventListener("hashchange",render);render()}
window.TEP={ses:()=>SES,A,AG,M,month:()=>MONTH,esc,tbl,H,toast,setData:d=>{DATA=d;if(!DATA.months[MONTH])MONTH=DATA.meta.latest;lastKey=null;render(true);toast("New data loaded")}};
init();
})();
