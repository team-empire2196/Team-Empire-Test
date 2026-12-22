/* builddata.js - JS port of scripts/build_data.py (must produce the SAME dashboard.json). UMD: window.BUILD / require().
   Input: a workbook object from xlsxreader.js ({sheetNames, sheet(name)->{title,rows}}). */
(function(root,factory){ if(typeof module==="object"&&module.exports)module.exports=factory(); else root.BUILD=factory(); })(typeof self!=="undefined"?self:this,function(){
"use strict";
class DataError extends Error{}
const SALARY_CFG={cycleStartDay:16,breakPct:0.115,basicPerHour:{Premium:57,Mass:50},bonusPerHour:{"A+":10,A:10,B:8,C:5,D:0},currentExpectedSkill:"Premium"};
const SHEET_ALIASES=[["kpi",["KPI"]],["cfs_day",["Day Wise CFS Tracker"]],["aht_day",["Day Wise AHT Tracker"]],["qsummary",["Quality & DKB & Quiz Report"]],["escfcr",["Escalation Accuracy & FCR"]],["ort",["ORT Raw"]],["attendance",["Schedule Attendance Raw"]],["quality",["CE & NCE & RTC Raw","Quality Raw"]],["dkb",["DKB Attendance Raw","dkb attedance raw"]],["service",["Service Delivery Raw"]],["escraw",["Escalation Accuracy Raw"]],["salary",["Salary Data"]],["punch",["Punch Data"]]];
const OPTIONAL=new Set(["punch"]);
/* ---------------- python-semantics helpers ---------------- */
const isDt=v=>v!==null&&typeof v==="object"&&v.k==="dt",isTime=v=>v!==null&&typeof v==="object"&&v.k==="time",isTd=v=>v!==null&&typeof v==="object"&&v.k==="td";
const p2=n=>String(n).padStart(2,"0");
const truthy=v=>{if(v===null||v===undefined)return false;if(typeof v==="number")return v!==0;if(typeof v==="string")return v.length>0;if(typeof v==="boolean")return v;if(isTd(v))return v.sec!==0;return true};
const dtParts=ms=>{const d=new Date(ms);return {Y:d.getUTCFullYear(),M:d.getUTCMonth()+1,D:d.getUTCDate(),h:d.getUTCHours(),m:d.getUTCMinutes(),s:d.getUTCSeconds(),ms:((ms%1000)+1000)%1000}};
function pystr(v){ if(v===null||v===undefined)return "None"; if(typeof v==="boolean")return v?"True":"False"; if(typeof v==="number")return String(v);if(typeof v==="string")return v;
  if(isDt(v)){const p=dtParts(v.ms);return `${String(p.Y).padStart(4,"0")}-${p2(p.M)}-${p2(p.D)} ${p2(p.h)}:${p2(p.m)}:${p2(p.s)}${p.ms?"."+String(p.ms*1000).padStart(6,"0"):""}`}
  if(isTime(v)){return `${p2(Math.floor(v.s/3600))}:${p2(Math.floor(v.s%3600/60))}:${p2(v.s%60)}${v.us?"."+String(v.us).padStart(6,"0"):""}`}
  if(isTd(v)){const t=Math.round(v.sec*1e6),days=Math.floor(t/864e8),r=t-days*864e8,s=Math.floor(r/1e6),us=r-s*1e6;return `${days?days+" day"+(days===1?"":"s")+", ":""}${Math.floor(s/3600)}:${p2(Math.floor(s%3600/60))}:${p2(s%60)}${us?"."+String(us).padStart(6,"0"):""}`}
  return String(v)}
const orStr=v=>truthy(v)?pystr(v):"";                       // str(v or "")
const norm=s=>orStr(s).replace(/\xa0/g," ").replace(/\s+/g," ").trim().toLowerCase();
const clean=s=>pystr(s===null||s===undefined?"":s).replace(/\xa0/g," ").replace(/\s+/g," ").trim();
const hRound=x=>{const r=Math.round(x);return Math.abs(x%1)===0.5?2*Math.round(x/2):r};
const pyRound=(x,n)=>{ if(!isFinite(x))return x;const neg=x<0,ax=Math.abs(x),ex=ax.toFixed(Math.min(100,n+60)),dot=ex.indexOf("."),tail=ex.slice(dot+1+n);
  let r;if(/^50*$/.test(tail)){const trunc=ex.slice(0,dot+1+n);r=(+trunc.slice(-1))%2===0?Number(trunc):Number(ax.toFixed(n))}else r=Number(ax.toFixed(n));   // exact ties -> half to even, like Python
  r=neg?-r:r;return r===0?0:r};
function pySum(a){let f=0,c=0;for(const x of a){const t=f+x;if(Math.abs(f)>=Math.abs(x))c+=(f-t)+x;else c+=(x-t)+f;f=t}return (c&&isFinite(c))?f+c:f}   // CPython 3.12 sum() of floats
const secs=v=>{ if(v===null||v===undefined||v==="")return null; if(isTd(v))return v.sec; if(isDt(v)){const p=dtParts(v.ms);return p.h*3600+p.m*60+p.s} if(isTime(v))return v.s;
  if(typeof v==="number"||typeof v==="boolean")return Math.abs(+v)<5?(+v)*86400:null;
  const m=/^(?:(\d+) days?, )?(\d+):(\d+):(\d+)$/.exec(String(v).trim());if(m)return (+(m[1]||0))*86400+(+m[2])*3600+(+m[3])*60+(+m[4]);return null};
const num=v=>{ if(typeof v==="boolean"||v===null||v===undefined)return null; if(typeof v==="number")return v;
  const s=pystr(v).trim();return /^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s)?parseFloat(s):null};
function toFloat(v){ if(v===null||v===undefined)throw new Error("float(None)");if(typeof v==="boolean")return v?1:0;if(typeof v==="number")return v;
  if(typeof v==="string"){const s=v.trim();if(/^[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?$/.test(s))return parseFloat(s)}throw new Error("float()")}
const intStr=v=>{const f=toFloat(v);if(!isFinite(f))throw new Error("int()");return String(Math.trunc(f)||0)};
const tryIntStr=v=>{try{return intStr(v)}catch(e){return null}};
/* dates as ISO strings 'YYYY-MM-DD' */
const dateOfMs=ms=>{const p=dtParts(ms);return `${String(p.Y).padStart(4,"0")}-${p2(p.M)}-${p2(p.D)}`};
const validDate=(y,m,d)=>{const t=new Date(Date.UTC(y,m-1,d));return t.getUTCFullYear()===y&&t.getUTCMonth()===m-1&&t.getUTCDate()===d};
const STRP=[[/^(\d{4})-(\d{1,2})-(\d{1,2}) (\d{1,2}):(\d{1,2}):(\d{1,2})$/,21,m=>[+m[1],+m[2],+m[3],+m[4],+m[5],+m[6]]],[/^(\d{4})-(\d{1,2})-(\d{1,2})$/,12,m=>[+m[1],+m[2],+m[3]]],[/^(\d{1,2})-(\d{1,2})-(\d{4})$/,12,m=>[+m[3],+m[2],+m[1]]],[/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/,12,m=>[+m[3],+m[1],+m[2]]]];
function day(v){ if(isDt(v))return dateOfMs(v.ms);
  const s=orStr(v).trim().replace(/T/g," ");
  for(const [re,L,f] of STRP){const sl=Array.from(s).slice(0,L).join("").trim(),m=re.exec(sl);if(!m)continue;const a=f(m);if(!validDate(a[0],a[1],a[2]))continue;if(a.length>3&&(a[3]>23||a[4]>59||a[5]>61))continue;return `${String(a[0]).padStart(4,"0")}-${p2(a[1])}-${p2(a[2])}`}
  return null}
const iso=d=>d||null;
function hms(sec){ if(sec===null||sec===undefined)return null; let s=hRound(sec);const neg=s<0?"-":"";s=Math.abs(s);return `${neg}${Math.floor(s/3600)}:${p2(Math.floor(s%3600/60))}:${p2(s%60)}`}
const PHONE_RE=/(?<![\p{L}\p{N}_])(?:\+?880)?0?1\p{Nd}{9}(?![\p{L}\p{N}_])|(?<![\p{L}\p{N}_])\p{Nd}{10,13}(?![\p{L}\p{N}_])/gu;
const maskDigits=s=>{const d=orStr(s).replace(/\P{Nd}/gu,"");return d?("•".repeat(Math.max(d.length-3,0))+d.slice(-3)):""};
const maskText=t=>orStr(t).replace(PHONE_RE,m=>maskDigits(m));
const GPS_RE=/(?<![\p{L}\p{N}_])(lat(itude)?|lng|long(itude)?)(?![\p{L}\p{N}_])\s*[:=]?\s*-?\d{1,3}\.\d+[,;\s]*/giu,GPS_PAIR=/-?\d{1,2}\.\d{4,}\s*[,;]\s*-?\d{2,3}\.\d{4,}/g;
const stripGps=t=>orStr(t).replace(GPS_PAIR,"").replace(GPS_RE,"").replace(/[ \t]{2,}/g," ").trim();
const cut=(s,n)=>{const a=Array.from(s);return a.length>n?a.slice(0,n).join(""):s};
const title=s=>s.replace(/[\p{L}\p{N}]+/gu,w=>w[0].toUpperCase()+w.slice(1).toLowerCase());   // str.title()
function jv(v){ if(isTd(v))return hms(v.sec); if(isDt(v)){const p=dtParts(v.ms);return `${String(p.Y).padStart(4,"0")}-${p2(p.M)}-${p2(p.D)}T${p2(p.h)}:${p2(p.m)}:${p2(p.s)}${p.ms?"."+String(p.ms*1000).padStart(6,"0"):""}`}
  if(isTime(v))return `${p2(Math.floor(v.s/3600))}:${p2(Math.floor(v.s%3600/60))}:${p2(v.s%60)}`;
  if(typeof v==="number"&&!Number.isInteger(v))return pyRound(v,10); return v===undefined?null:v}
const colLetter=n=>{let s="";while(n>0){const r=(n-1)%26;s=String.fromCharCode(65+r)+s;n=Math.floor((n-1)/26)}return s};
const blank=v=>v===null||v===undefined||v==="";
const at=(r,c)=>(c!==null&&c!==undefined&&c<r.length&&c>=-r.length)?(r[c]===undefined?null:r[c]):null;
const first=(a,f)=>{for(let i=0;i<a.length;i++)if(f(a[i],i))return i;return -1};
/* ---------------- sheet wrapper ---------------- */
class Sheet{
  constructor(ws,header_row=1,first_data=null){ this.title=ws.title;let rows=ws.rows.length>20001?ws.rows.slice(0,20001):ws.rows.slice();
    while(rows.length&&rows[rows.length-1].every(blank))rows.pop();this.rows=rows;this.hdr=new Map();
    if(header_row&&header_row<=rows.length){rows[header_row-1].forEach((v,i)=>{const k=norm(v);if(k){if(!this.hdr.has(k))this.hdr.set(k,[]);this.hdr.get(k).push(i)}})}
    this.data=rows.length?rows.slice((first_data||header_row+1)-1):[]}
  col(names,nth=0,required=true){ for(const n of names){const idx=this.hdr.get(norm(n));if(idx&&idx.length>nth)return idx[nth]}
    if(required)throw new DataError(`Sheet '${this.title}': missing column ${names.join(" / ")} (found: ${[...this.hdr.keys()].slice(0,25).join(", ")}...)`);return null}
  get(row,names,o={}){const c=this.col(Array.isArray(names)?names:[names],o.nth||0,o.required!==false);return (c!==null&&c<row.length)?(row[c]===undefined?null:row[c]):null}
}
const rowsOf=(ws,maxRow)=>maxRow?ws.rows.slice(0,maxRow):ws.rows.slice();
/* ---------------- KPI ---------------- */
const PARAMS=[["ce","Critical Error (CE)","critical error","ce"],["empathy","Empathy","empathy","empathy"],["fcr","FCR","first call resulotion (fcr)","score"],["escalation","Escalation Accuracy","complain escalation accuracy","score"],["service","Service Delivery","service delivery","score"],["adherence","Schedule Adherence","schedule adherence","adherence"],["login","Login Hour Compliance","login hour compliance","compliance%"],["aht","AHT","aht","aht"],["csat","CSAT / CFS","csat","csat"],["break","Break (Overbreak)","break time","break"],["dkb","DKB Attendance","dkb attendance","attendance"],["quiz","Quiz","quiz scores","quiz scores"]];
function parseKpi(ws){
  const rows=rowsOf(ws,400);let hr=null;
  for(let i=0;i<rows.length;i++){const t=rows[i].map(norm);if(t.includes("id")&&t.includes("name")&&t.includes("tl")){hr=i;break}}
  if(hr===null)throw new DataError("KPI sheet: cannot find header row with ID / Name / TL");
  const grp=rows.at(hr-1),hdr=rows[hr],ncol=hdr.length;
  const starts=[];grp.forEach((v,i)=>{if(!blank(v)&&norm(v))starts.push([i,norm(v)])});
  const span=title=>{for(let k=0;k<starts.length;k++)if(starts[k][1]===title){const j=k+1<starts.length?starts[k+1][0]:ncol;return [starts[k][0],j]}return null};
  const hcol=(name,lo=0,hi=null,last=false)=>{const hits=[];for(let i=lo;i<(hi||ncol);i++)if(norm(hdr[i])===name)hits.push(i);return hits.length?(last?hits[hits.length-1]:hits[0]):null};
  const base={};for(const n of ["id","name","tl","roster count","present count","absent count","eligibility","score","bucket"])base[n]=hcol(n);
  for(const k of ["id","name","tl"])if(base[k]===null)throw new DataError(`KPI sheet: missing column ${k}`);
  const tail={};for(const t of ["total scorable","total score","final score","category"])grp.forEach((v,i)=>{if(norm(v)===t)tail[t]=i});
  const slab=rows.slice(0,hr-1);
  const maxpts=(c,lo)=>{for(const r of slab.slice(0,1)){for(let cc=c;cc>=lo;cc--){const v=cc<r.length?num(r[cc]):null;if(v!==null)return [v,`slab row1 col ${colLetter(cc+1)}`]}}return [null,null]};
  const params=[];
  for(const [key,label,ttl,vh] of PARAMS){const sp=span(ttl);if(!sp)throw new DataError(`KPI sheet: missing parameter group '${ttl}'`);const [lo,hi]=sp;
    const vcol=hcol(vh,lo,hi,["fcr","escalation","service","dkb","quiz"].includes(key));let scol=hi-1;while(scol>lo&&!["kpi score","score"].includes(norm(hdr[scol])))scol--;
    let tcol=hcol("target",lo,hi);if(tcol===null)tcol=hcol("target hour",lo,hi);
    if(vcol===null)throw new DataError(`KPI sheet: group '${ttl}' has no '${vh}' column`);
    const [mp,src]=maxpts(scol,lo);let extra={};
    if(key==="login")extra={readyHour:hcol("ready hour",lo,hi),lag:hcol("lag",lo,hi),targetHour:hcol("target hour",lo,hi)};
    if(key==="break")extra={extraBreak:hcol("extra break",lo,hi)};
    params.push({key,label,vcol,scol,tcol,max:mp,maxSrc:src,extra})}
  const agents=[];
  for(const r of rows.slice(hr+1)){let eid=r[base.id];
    if(!(typeof eid==="number"||typeof eid==="boolean")&&!/^\p{Nd}+$/u.test(orStr(eid).trim()))continue;
    eid=intStr(eid);
    const a={eid,name:clean(r[base.name]),tl:clean(r[base.tl]),roster:base["roster count"]!==null?num(r[base["roster count"]]):null,present:base["present count"]!==null?num(r[base["present count"]]):null,absent:base["absent count"]!==null?num(r[base["absent count"]]):null,eligibility:base.eligibility!==null?clean(r[base.eligibility]):null};
    a.final="final score" in tail?num(r[tail["final score"]]):null;a.category="category" in tail?clean(r[tail.category]):null;a.totalScore="total score" in tail?num(r[tail["total score"]]):null;a.totalScorable="total scorable" in tail?num(r[tail["total scorable"]]):null;a.params={};
    for(const p of params){const v=r[p.vcol],s=num(r[p.scol]),t=p.tcol!==null?r[p.tcol]:null;let st=null;
      if(s!==null&&p.max!==null)st=(s>=p.max-1e-9&&p.max>0)?"green":((Math.abs(s)<1e-9||s<0)?"red":"yellow");
      const item={value:jv(v),target:jv(t),score:s,max:p.max,status:st};
      for(const [k,c] of Object.entries(p.extra))if(c!==null)item[k]=jv(r[c]);
      a.params[p.key]=item}
    agents.push(a)}
  return [agents,params];
}
/* ---------------- day-wise trackers ---------------- */
function dateRow(rows){const i=first(rows.slice(0,6),r=>r.filter(isDt).length>=1);return i}
function parseCfsDay(ws){const rows=rowsOf(ws,200),di=dateRow(rows);if(di<0)throw new DataError("Day Wise CFS Tracker: no date row found");const hi=di+1,hdr=rows[hi].map(norm);
  const idc=hdr.indexOf("id"),gc=first(hdr,v=>v.startsWith("agent vdi"));if(idc<0||gc<0)throw new DataError("Day Wise CFS Tracker: missing ID / Agent VDI header");
  const idx=n=>{const i=hdr.indexOf(n);if(i<0)throw new DataError("Day Wise CFS Tracker: missing "+n);return i};
  const dcols=[];rows[di].forEach((v,i)=>{if(isDt(v))dcols.push([i,dateOfMs(v.ms)])});const out=new Map();
  for(const r of rows.slice(hi+1)){if(!truthy(r[idc]))continue;const eid=intStr(r[idc]);const days=[];
    for(const [c,d] of dcols)days.push({date:d,csat:num(r[c]),dsat:num(r[c+1]),score:c+2<r.length?num(r[c+2]):null});
    out.set(eid,{genex:clean(r[gc]).toLowerCase(),csat:num(r[idx("csat")]),dsat:num(r[idx("dsat")]),score:num(r[idx("score")]),days})}
  return out}
function parseAhtDay(ws){const rows=rowsOf(ws,200),di=dateRow(rows);if(di<0)throw new DataError("Day Wise AHT Tracker: no date row found");const hdr=rows[di+1].map(norm),idc=hdr.indexOf("id");if(idc<0)throw new DataError("Day Wise AHT Tracker: missing ID");
  const idx=n=>{const i=hdr.indexOf(n);if(i<0)throw new DataError("Day Wise AHT Tracker: missing "+n);return i};
  const dcols=[];rows[di].forEach((v,i)=>{if(isDt(v))dcols.push([i,dateOfMs(v.ms)])});const out=new Map();
  for(const r of rows.slice(di+2)){if(!truthy(r[idc]))continue;const eid=intStr(r[idc]);const days=[];
    for(const [c,d] of dcols){const a=num(r[c+2]);days.push({date:d,staff:hms(secs(r[c])),aux:hms(secs(r[c+1])),aht:a,note:a!==null?null:clean(r[c+2])})}
    out.set(eid,{staff:hms(secs(r[idx("staff time")])),aux:hms(secs(r[idx("aux")])),aht:num(r[idx("aht")]),days})}
  return out}
/* ---------------- summaries ---------------- */
function parseQsummary(ws){const rows=rowsOf(ws,400);const hr=first(rows.slice(0,10),r=>r.some(v=>norm(v)==="agent name"));if(hr<0)throw new DataError("Quality summary: no 'Agent Name' header");
  const hdr=rows[hr],blocks=[];hdr.forEach((v,i)=>{if(norm(v)==="agent name")blocks.push(i)});if(blocks.length<3)throw new DataError("Quality summary: expected 3 'Agent Name' blocks");
  const [b0,b1,b2]=blocks;const idx=(lo,hi,name)=>{for(let i=lo;i<hi;i++)if(norm(hdr[i])===name)return i;return null};
  const c={};for(const k of ["total audit","pass","fail","ce%"])c[k]=idx(b0,b1,k);let ec=null;for(let i=b0;i<b1;i++)if(norm(hdr[i]).includes("accuracy")){ec=i;break}
  const d={};for(const k of ["absent","present","grand total","dkb attendance %"])d[k]=idx(b1,b2,k);
  const ce=new Map(),dkb=new Map();
  for(const r of rows.slice(hr+1)){let n=norm(r[b0]);if(n)ce.set(n,{total:num(r[c["total audit"]]),passed:num(r[c.pass]),failed:num(r[c.fail]),cePct:num(r[c["ce%"]]),empathy:num(r[ec])});
    n=norm(r[b1]);if(n)dkb.set(n,{absent:num(r[d.absent])||0,present:num(r[d.present])||0,pct:num(r[d["dkb attendance %"]])})}
  return [ce,dkb]}
function parseEscfcr(ws){const rows=rowsOf(ws,400);const er=first(rows.slice(0,8),r=>r.some(v=>norm(v)==="agent name")),fr=first(rows.slice(0,8),r=>r.some(v=>norm(v)==="fcr%"));
  if(er<0)throw new DataError("Escalation Accuracy & FCR: missing 'Agent Name' header");if(fr<0)throw new DataError("Escalation Accuracy & FCR: missing 'FCR%' header");
  const esc=new Map(),fcr=new Map();let h=rows[er];const a0=first(h,v=>norm(v)==="agent name");const ci={};h.forEach((v,i)=>{if(norm(v)&&i>=a0)ci[norm(v)]=i});
  for(const need of ["invalid","valid","accuracy"])if(!(need in ci))throw new DataError(`Escalation Accuracy & FCR: missing column '${need}'`);
  for(const r of rows.slice(er+1)){const n=norm(r[a0]);if(n&&n!=="grand total")esc.set(n,{invalid:num(r[ci.invalid])||0,valid:num(r[ci.valid])||0,acc:num(r[ci.accuracy])})}
  h=rows[fr];let idc=-1;h.forEach((v,i)=>{if(norm(v)==="id")idc=i});const cf={};h.forEach((v,i)=>{if(norm(v)&&i>=idc)cf[norm(v)]=i});
  for(const r of rows.slice(fr+1)){if(blank(r[idc]))continue;const eid=tryIntStr(r[idc]);if(eid===null)continue;fcr.set(eid,{calls:num(r[cf["calls count"]]),fcr:num(r[cf["fcr count"]]),nfcr:num(r[cf["nfcr count"]]),pct:num(r[cf["fcr%"]])})}
  return [esc,fcr]}
function parseOrt(ws){const sh=new Sheet(ws),out=new Map();
  for(const r of sh.data){let eid=sh.get(r,"ID");if(blank(eid))continue;eid=tryIntStr(eid);if(eid===null)continue;
    out.set(eid,{roster:num(sh.get(r,"Roster Count")),present:num(sh.get(r,"Present Count")),absent:num(sh.get(r,"Absent Count")),targetReady:secs(sh.get(r,"Target Ready")),readyTime:secs(sh.get(r,"Ready Time")),lag:secs(sh.get(r,"Lag Time")),targetBreak:secs(sh.get(r,"Target Break")),breakTime:secs(sh.get(r,"Break Time")),extraBreak:sh.get(r,"Extra Break"),adherence:num(sh.get(r,"Adherence%")),aht:num(sh.get(r,"AHT")),breakPct:num(sh.get(r,"Break Achievement%")),loginPct:num(sh.get(r,"Login Compliance%"))})}
  return out}
/* ---------------- attendance ---------------- */
const byDate=(a,b)=>a.date<b.date?-1:a.date>b.date?1:0;
function parseAttendance(ws,eids){const sh=new Sheet(ws),out=new Map();
  for(const r of sh.data){let eid=sh.get(r,"ID");if(blank(eid))continue;eid=tryIntStr(eid);if(eid===null)continue;if(!eids.has(eid))continue;
    const d=day(sh.get(r,"Date"));if(!d)continue;
    const o={date:d,shift:clean(sh.get(r,"Roster")),rosterCount:num(sh.get(r,"Roster Count")),state:num(sh.get(r,"LoginLogout Status")),presentCount:num(sh.get(r,"Present Count",{required:false})),absentCount:num(sh.get(r,"Absent Count",{required:false})),
      login:hms(secs(sh.get(r,"Login Time"))),logout:hms(secs(sh.get(r,"Logout Time"))),loginRaw:jv(sh.get(r,"Login Time")),logoutRaw:jv(sh.get(r,"Logout Time"))};
    const tr=secs(sh.get(r,"Target Ready")),sr=secs(sh.get(r,"System Ready Time")),tb=secs(sh.get(r,"Target Break")),bt=secs(sh.get(r,"Break Time"));
    Object.assign(o,{targetReady:tr,systemReady:sr,readyTime:secs(sh.get(r,"Ready Time")),targetBreak:tb,breakTime:bt,skill:clean(sh.get(r,"Skill"))});
    if(!out.has(eid))out.set(eid,[]);out.get(eid).push(o)}
  for(const v of out.values())v.sort(byDate);return out}
/* ---------------- quality ---------------- */
const CE_LINE=/^\s*CE\s*:\s*(.*)$/is,NCE_LINE=/^\s*Non\s*CE\s*:\s*(.*)$/is;
function parseRemarks(txt){const items=[];for(const line of orStr(txt).replace(/\r/g,"").split("\n")){let m=NCE_LINE.exec(line);if(m){items.push(["nce",m[1]]);continue}m=CE_LINE.exec(line);if(m){items.push(["ce",m[1]]);continue}if(items.length&&line.trim())items[items.length-1][1]+=" "+line.trim()}return items}
const spl1=s=>{const i=s.indexOf(",");return i<0?null:[s.slice(0,i),s.slice(i+1)]};
function parseQuality(ws,g2e){const sh=new Sheet(ws),tl=sh.col(["Team Leader","TL Name","TL"],0,false),ceC=sh.col(["Critical Error"]),vdi=sh.col(["VDI ID","Evaluatee NT Login"]);
  const empCols=[];sh.rows[0].forEach((v,i)=>{const c=clean(v);if(/^1\.[1-9](?![\p{L}\p{N}_])/u.test(c))empCols.push([i,c])});
  const out=new Map(),unm=new Map();
  for(const r of sh.data){const g=clean(r[vdi]).toLowerCase();if(!g)continue;const eid=g2e.get(g);if(!eid){unm.set(g,(unm.get(g)||0)+1);continue}
    const items=parseRemarks(sh.get(r,"Error Remarks",{required:false})),topic=clean(sh.get(r,"Topic",{required:false})),ceFail=clean(r[ceC]).toLowerCase()==="fail";
    const pas=num(sh.get(r,"Total Emp Parameter Pass Count"))||0,fai=num(sh.get(r,"Total Emp Parameter Fail Count"))||0,rp=num(sh.get(r,"RTC Pass",{required:false}))||0,rf=num(sh.get(r,"RTC Fail",{required:false}))||0;
    const failed=empCols.filter(([i])=>clean(r[i]).toLowerCase()==="fail").map(x=>x[1]);
    const call={eid,evalDate:clean(sh.get(r,"Eval Date",{required:false})),callDate:iso(day(r[sh.col(["Local Start Time","Contact Date"])])),callId:clean(sh.get(r,"Call ID String",{required:false})),callNo:maskDigits(sh.get(r,"ANI",{required:false})),
      result:clean(sh.get(r,"Pass or Fail",{required:false})),score:num(sh.get(r,"Evaluation Score",{required:false})),ce:ceFail,empPass:pas,empFail:fai,rtcPass:rp,rtcFail:rf,empFailed:failed,auditor:clean(sh.get(r,"Auditor",{required:false})),tl:tl!==null?clean(r[tl]):"",topic,comments:maskText(sh.get(r,"Audit Comments",{required:false})),
      ceItems:items.filter(x=>x[0]==="ce").map(x=>{const sp=spl1(x[1]);return {topic:sp?sp[0].trim():topic,reason:maskText((sp?sp[1]:x[1]).trim())}}),nceItems:items.filter(x=>x[0]==="nce").map(x=>maskText(x[1].trim()))};
    call.nce=call.nceItems.length>0;if(!out.has(eid))out.set(eid,[]);out.get(eid).push(call)}
  return [out,unm]}
function parseDkb(ws,eids){const sh=new Sheet(ws);sh.col(["TL","Team Leader"],0,false);const out=new Map();
  for(const r of sh.data){const eid=tryIntStr(sh.get(r,"ID"));if(eid===null)continue;if(!eids.has(eid))continue;const d=day(sh.get(r,"Date"));
    if(!out.has(eid))out.set(eid,[]);out.get(eid).push({date:iso(d),status:title(clean(sh.get(r,"Status")))})}
  for(const v of out.values())v.sort(byDate);return out}
function parseEscraw(ws,g2e){const sh=new Sheet(ws),msisdn=sh.col(["MSISDN"]),ticket=sh.col(["TicketId","Ticket Id"]),by=sh.col(["TicketCreatedBy","Created By"]),out=new Map(),unm=new Map();
  for(const r of sh.data){if(!clean(r[ticket]))continue;const eid=g2e.get(clean(r[by]).toLowerCase());if(!eid){const k=clean(r[by]);unm.set(k,(unm.get(k)||0)+1);continue}
    const acc=clean(sh.get(r,"EscalationAccuracy"));if(!out.has(eid))out.set(eid,[]);
    out.get(eid).push({ticket:clean(r[ticket]),msisdn:maskDigits(r[msisdn]),category:clean(sh.get(r,"Category")),sub:clean(sh.get(r,"SubCategory")),created:jv(sh.get(r,"TicketCreatedDate")),by:clean(r[by]),acc,comment:maskText(stripGps(sh.get(r,"FrontLineComments",{required:false})))})}
  return [out,unm]}
function parseService(ws,eids){const sh=new Sheet(ws),idc=sh.col(["ID"]),out=new Map();
  for(const r of sh.data){if(!clean(r[sh.col(["STS ticket"])]))continue;const ids=orStr(r[idc]).split(",").map(x=>x.trim());
    for(const eid of ids){if(!eids.has(eid))continue;const g=(n,o)=>sh.get(r,n,o);
      const o={ticket:clean(r[sh.col(["STS ticket"])]),customer:maskDigits(g("Customer Number")),received:jv(g("Complaint received date")),incident:clean(g("Incident date")),
        frontliner:cut(maskText(stripGps(g("Frontliner's Comment",{required:false}))),1500),mgt:cut(maskText(g("Complaint mgt. agent's comment",{required:false})),1500),tl:clean(g("TL name",{required:false})),tenure:clean(g("Tenure",{required:false})),
        findings:cut(maskText(g(["Incident Findings from line function","Incident Findings from line functio"],{required:false})),1500),
        validation:clean(g(["Complaint Validation (Valid/Invalid)","Complaint Validation (Valid/Invalid"],{required:false})),errorBy:clean(g(["Service delivery Error By (Agent/Non-Agent)","Service delivery Error By (Agent/No"],{required:false})),
        category:clean(g("Service Gap Category",{required:false})),subCategory:clean(g("Service Gap Sub Category",{required:false})),topic:clean(g("Topic",{required:false})),action:clean(g("Action Taken",{required:false})),multi:ids.filter(x=>x).length>1};
      if(!out.has(eid))out.set(eid,[]);out.get(eid).push(o)}}
  return out}
/* ---------------- salary ---------------- */
const utc=iso=>{const [y,m,d]=iso.split("-").map(Number);return Date.UTC(y,m-1,d)};
const isoOfUtc=t=>{const d=new Date(t);return `${String(d.getUTCFullYear()).padStart(4,"0")}-${p2(d.getUTCMonth()+1)}-${p2(d.getUTCDate())}`};
function cycleOf(d){const s=SALARY_CFG.cycleStartDay,[y,m,dd]=d.split("-").map(Number);let a;
  if(dd>=s)a=Date.UTC(y,m-1,s);else{const prev=new Date(Date.UTC(y,m-1,1)-86400000);a=Date.UTC(prev.getUTCFullYear(),prev.getUTCMonth(),s)}
  const ad=new Date(a),t=Date.UTC(ad.getUTCFullYear(),ad.getUTCMonth(),28)+4*86400000,td=new Date(t),nm=Date.UTC(td.getUTCFullYear(),td.getUTCMonth(),s);return [isoOfUtc(a),isoOfUtc(nm-86400000)]}
function parseSalary(ws){const sh=new Sheet(ws,2),dcol=sh.col(["Date"]),idc=sh.col(["ID"],0),sk=sh.col(["Skill"]),rs=sh.col(["Roster"]),pu=sh.col(["Payroll Updated"]),br=sh.col(["Break"]),tt=sh.col(["Total"]),rows=[];
  for(const r of sh.data){const d=day(r[dcol]);if(!d||blank(r[idc]))continue;const eid=tryIntStr(r[idc]);if(eid===null)continue;rows.push({date:d,eid,skill:clean(r[sk]),roster:clean(r[rs]),payroll:secs(r[pu])||0,brk:secs(r[br])||0,total:secs(r[tt])||0})}
  const side=new Map();const ids=sh.hdr.get("id")||[];
  if(ids.length>1){const i2=ids[1],sk2=sh.col(["Agent-Skill"],0,false),ct=sh.col(["Category"],0,false);for(const r of sh.data){if(blank(r[i2]))continue;const eid=tryIntStr(r[i2]);if(eid===null)continue;side.set(eid,{skill:sk2!==null?clean(r[sk2]):"",category:ct!==null?clean(r[ct]):""})}}
  const t=sh.rows[0].find(v=>truthy(v)&&norm(v).includes("kpi"));return [rows,side,clean(t===undefined?"":t)]}
const money=x=>pyRound(x+1e-9,2);
function salaryForAgent(rows,side,curCat,eid,mode,rg){const cfg=SALARY_CFG,mine=rows.filter(r=>r.eid===eid&&(!rg||(r.date>=rg[0]&&r.date<=rg[1]))).slice().sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:0),days=[],basic=new Map(),hours=new Map();
  const sc=side.get(eid);const cat=(mode==="prev"?(sc?sc.category:undefined):curCat)||"D";const rate=cat in cfg.bonusPerHour?cfg.bonusPerHour[cat]:0;let tot=0,bp=0,bo2=0;
  for(const r of mine){const h=r.total/3600;if(h<=0)continue;const sk=mode==="prev"?r.skill:cfg.currentExpectedSkill;const b=h*(sk in cfg.basicPerHour?cfg.basicPerHour[sk]:0),bo=h*rate;
    days.push({date:r.date,shift:r.roster,skill:sk,hours:pyRound(h,4),basic:pyRound(b,4),bonus:pyRound(bo,4),pay:pyRound(b+bo,4)});
    basic.set(sk,(basic.get(sk)||0)+b);hours.set(sk,(hours.get(sk)||0)+h);tot+=h;bp+=b;bo2+=bo}
  const bbs={},hbs={};for(const [k,v] of basic)bbs[k]=pyRound(v,2);for(const [k,v] of hours)hbs[k]=pyRound(v,4);
  return {category:cat,bonusPerHour:rate,hours:pyRound(tot,4),basicBySkill:bbs,hoursBySkill:hbs,basic:money(bp),bonus:money(bo2),total:money(bp+bo2),days}}
/* ---------------- main ---------------- */
const MONTHS=["January","February","March","April","May","June","July","August","September","October","November","December"];
const pyList=a=>"["+a.map(x=>typeof x==="string"?`'${x}'`:String(x)).join(", ")+"]";
function findSheets(wb){const by=new Map(wb.sheetNames.map(n=>[norm(n),n]));const out={};
  for(const [key,names] of SHEET_ALIASES){let found=false;for(const n of names)if(by.has(norm(n))){out[key]=by.get(norm(n));found=true;break}
    if(!found&&!OPTIONAL.has(key))throw new DataError(`Missing sheet: ${names.join(" / ")}. Sheets in file: ${wb.sheetNames.join(", ")}`)}
  return out}
async function build(wb,opts={}){
  const photoSet=opts.photos instanceof Set?opts.photos:new Set(opts.photos||[]);const warn=[],rep={};
  const names=findSheets(wb),S={};for(const k of Object.keys(names))S[k]=await wb.sheet(names[k]);
  const [kagents,kparams]=parseKpi(S.kpi),eids=new Set(kagents.map(a=>a.eid));
  const cfs=parseCfsDay(S.cfs_day),aht=parseAhtDay(S.aht_day);
  const genex=new Map();for(const [e,v] of cfs)if(eids.has(e))genex.set(e,v.genex);const g2e=new Map();for(const [e,g] of genex)if(g)g2e.set(g,e);
  const missG=[...eids].filter(e=>!genex.has(e)).sort();if(missG.length)warn.push(`No Genex/VDI id in Day Wise CFS Tracker for EID ${pyList(missG)}`);
  const [qsumCe,qsumDkb]=parseQsummary(S.qsummary),[escSum,fcr]=parseEscfcr(S.escfcr),ort=parseOrt(S.ort),att=parseAttendance(S.attendance,eids);
  const [qcalls,qUnm]=parseQuality(S.quality,g2e),dkb=parseDkb(S.dkb,eids),[escr,eUnm]=parseEscraw(S.escraw,g2e),svc=parseService(S.service,eids),[salRows,side,sideTitle]=parseSalary(S.salary);
  const dates=[];for(const v of cfs.values())for(const d of v.days)dates.push(d.date);
  const cnt=new Map();for(const d of dates){const m=d.slice(0,7);cnt.set(m,(cnt.get(m)||0)+1)}let month=null,best=-1;for(const [m,c] of cnt)if(c>best){best=c;month=m}
  const mlabel=`${MONTHS[+month.slice(5,7)-1]} ${month.slice(0,4)}`;const cov={};
  const rng=(name,ds)=>{ds=ds.filter(d=>d);let mn=null,mx=null;for(const d of ds){if(mn===null||d<mn)mn=d;if(mx===null||d>mx)mx=d}cov[name]={first:mn,last:mx,rows:ds.length}};
  rng("Day Wise CFS Tracker",dates);rng("Schedule Attendance Raw",[...att.values()].flat().map(x=>x.date));rng("DKB Attendance Raw",[...dkb.values()].flat().filter(x=>x.date).map(x=>x.date));
  rng("Quality calls",[...qcalls.values()].flat().filter(c=>c.callDate).map(c=>c.callDate));rng("Escalation Raw",[...escr.values()].flat().map(x=>day(x.created)));rng("Salary Data",salRows.map(r=>r.date));
  for(const [k,v] of Object.entries(cov))if(v.first&&v.first.slice(0,7)!==month&&k!=="Salary Data")warn.push(`${k} covers ${v.first}..${v.last} (other month than KPI month ${month}) - kept separate`);
  const agents=new Map();
  for(const a of kagents){const e=a.eid,n=norm(a.name),calls=qcalls.get(e)||[],ceCalls=calls.filter(c=>c.ce),nceCalls=calls.filter(c=>c.nce);
    const empP=pySum(calls.map(c=>c.empPass)),empF=pySum(calls.map(c=>c.empFail)),rtcP=pySum(calls.map(c=>c.rtcPass)),rtcF=pySum(calls.map(c=>c.rtcFail));
    const daysAtt=att.get(e)||[],sdays=daysAtt.filter(d=>(d.rosterCount||0)>0);
    const adh=sdays.length?pySum(sdays.map(d=>d.state||0))/pySum(sdays.map(d=>d.rosterCount||0)):null;
    const lagDays=[],brkDays=[];
    for(const d of daysAtt){
      if(d.targetReady!==null&&d.readyTime!==null&&(d.rosterCount||0)>0)lagDays.push({date:d.date,shift:d.shift,target:hms(d.targetReady),system:hms(d.systemReady),ready:hms(d.readyTime),lag:hms(d.targetReady-d.readyTime),lagSec:d.targetReady-d.readyTime,login:d.login,logout:d.logout});
      if(d.breakTime!==null&&d.targetBreak!==null&&(d.rosterCount||0)>0)brkDays.push({date:d.date,target:hms(d.targetBreak),taken:hms(d.breakTime),over:hms(d.breakTime-d.targetBreak),overSec:d.breakTime-d.targetBreak})}
    const dk=dkb.get(e)||[],sdk=dk.length?null:(qsumDkb.get(n)||null),dAbs=dk.filter(x=>x.status==="Absent").map(x=>x.date),dPre=dk.filter(x=>x.status==="Present").map(x=>x.date);
    const er=escr.get(e)||[],inv=er.filter(x=>x.acc.toLowerCase()==="invalid"),esum=er.length?null:(escSum.get(n)||null);
    agents.set(e,{eid:e,name:a.name,tl:a.tl,genex:genex.has(e)?genex.get(e):null,photo:photoSet.has(e)?`photos/${e}.jpg`:null,
      kpi:{final:a.final,category:a.category,eligibility:a.eligibility,roster:a.roster,present:a.present,absent:a.absent,totalScore:a.totalScore,totalScorable:a.totalScorable,params:a.params},
      quality:{audits:calls.length,ceCalls:ceCalls.length,nceCalls:nceCalls.length,cePct:calls.length?ceCalls.length/calls.length:null,empathyPass:empP,empathyFail:empF,empathyPct:empP+empF?empP/(empP+empF):null,rtcPass:rtcP,rtcFail:rtcF,rtcPct:rtcP+rtcF?rtcP/(rtcP+rtcF):null,
        calls:calls.slice().sort((x,y)=>{const a1=x.callDate||"",b1=y.callDate||"";return a1<b1?-1:a1>b1?1:0})},
      attendance:{days:daysAtt,adherence:adh},lag:{days:lagDays,totalSec:pySum(lagDays.map(x=>x.lagSec))},overbreak:{days:brkDays,extraSec:pySum(brkDays.map(x=>Math.max(x.overSec,0))),netSec:pySum(brkDays.map(x=>x.overSec))},
      dkb:sdk?{present:Math.trunc(sdk.present),absent:Math.trunc(sdk.absent),pct:sdk.pct,absentDates:[],days:[],detailMissing:true,note:"Per-date records are not in 'DKB Attendance Raw' for this agent; totals come from the summary sheet."}
          :{present:dPre.length,absent:dAbs.length,pct:(dPre.length+dAbs.length)?dPre.length/(dPre.length+dAbs.length):null,absentDates:dAbs,days:dk},
      cfs:cfs.get(e)||null,aht:aht.get(e)||null,fcr:fcr.get(e)||null,
      escalation:esum?{valid:Math.trunc(esum.valid),invalid:Math.trunc(esum.invalid),acc:esum.acc,invalidTickets:[],detailMissing:true,note:"Ticket list is not in 'Escalation Accuracy Raw' for this agent; counts come from the summary sheet."}
          :{valid:er.length-inv.length,invalid:inv.length,acc:er.length?(er.length-inv.length)/er.length:null,invalidTickets:inv},
      service:svc.get(e)||[]})}
  /* reconcile: where the KPI sheet value is MISSING or DIFFERENT from the raw sheets, the RAW (actual) value is used (twin of build_data.py) */
  const recon=[],kby=new Map(kagents.map(a=>[a.eid,a])),isN=x=>typeof x==="number"&&isFinite(x);
  const secOf=x=>{if(typeof x!=="string")return null;if(x.trim().toLowerCase().startsWith("no extra"))return 0;const q=x.split(":").map(Number);return(q.length===3&&q.every(isFinite))?q[0]*3600+q[1]*60+q[2]:null};
  const CATS=[["A+",3.5],["A",2.99],["B",2.48],["C",1.97]],catOf=f=>{for(const [n,t] of CATS)if(f>=t-1e-9)return n;return"D"};
  const catOk=kagents.every(a=>!(isN(a.final)&&["A+","A","B","C","D"].includes(a.category))||catOf(a.final)===a.category);
  const r10=x=>Math.round(x*1e10)/1e10;
  for(const [e,ag] of agents){const k=ag.kpi,ps=k.params,ka=kby.get(e);
    const put=(key,raw,label)=>{const old=ps[key].value;ps[key].kpiSheetValue=old;ps[key].value=r10(raw);ps[key].src="raw";recon.push({eid:e,name:ag.name,metric:label,kpiSheet:old,raw:Math.round(raw*1e6)/1e6})};
    const need=(key,raw,tol=1e-6)=>{const v=ps[key].value;return raw!==null&&raw!==undefined&&(!isN(v)||Math.abs(v-raw)>tol)};
    const q=ag.quality;
    if(q.audits){if(need("ce",q.cePct))put("ce",q.cePct,"CE %");if(need("empathy",q.empathyPct))put("empathy",q.empathyPct,"Empathy %")}
    if(need("dkb",ag.dkb.pct))put("dkb",ag.dkb.pct,"DKB attendance %");
    if(need("adherence",ag.attendance.adherence))put("adherence",ag.attendance.adherence,"Schedule adherence");
    if(need("escalation",ag.escalation.acc))put("escalation",ag.escalation.acc,"Escalation accuracy");
    const days=ag.attendance.days;
    if(days.length)for(const [fld,rk,label] of [["roster","rosterCount","Roster days"],["present","presentCount","Present days"],["absent","absentCount","Absent days"]]){const rv=pySum(days.map(d=>d[rk]||0));if(!isN(k[fld])||Math.abs(k[fld]-rv)>1e-6){recon.push({eid:e,name:ag.name,metric:label,kpiSheet:k[fld],raw:rv});k[fld]=rv;ka[fld]=rv}}
    const ob=ag.overbreak;
    if(ob.days.length){const net=ob.netSec,rawx=Math.max(net,0),kvs=secOf(ps.break.extraBreak);
      if(kvs===null||Math.abs(kvs-rawx)>1){const tgt=pySum(days.filter(d=>d.targetBreak!==null&&d.targetBreak!==undefined&&(d.rosterCount||0)>0).map(d=>d.targetBreak));
        const b=ps.break;b.kpiSheetValue=b.value;b.kpiSheetExtraBreak=b.extraBreak;b.src="raw";b.extraBreak=rawx>0?hms(rawx):"No Extra Break";if(tgt>0)b.value=r10(1+net/tgt);
        recon.push({eid:e,name:ag.name,metric:"Extra break",kpiSheet:kvs!==null?hms(kvs):null,raw:b.extraBreak});
        const ns=net<=0?b.max:0;
        if(b.max!==null&&b.max!==undefined&&Math.abs(ns-(b.score||0))>1e-9){b.score=ns;b.status=(ns>=b.max-1e-9&&b.max>0)?"green":"red";
          const tot=pySum(["ce","empathy","fcr","service","adherence","login","aht","csat","break"].map(x=>ps[x].score||0)),ext=(ps.dkb.score||0)+(ps.quiz.score||0)+(ps.escalation.score||0);
          k.totalScore=tot;k.final=ext*tot+tot;ka.final=k.final;ka.totalScore=tot;
          if(catOk){k.category=catOf(k.final);ka.category=k.category}else warn.push(`${ag.name}: break score changed after using raw data, final score updated but the category could not be re-derived.`)}}}}
  if(recon.length){const by=new Map();for(const r of recon){if(!by.has(r.metric))by.set(r.metric,[]);by.get(r.metric).push(r.name)}
    for(const [m,names] of by)warn.push(`KPI sheet value missing/different from the raw sheets for ${m} (${names.length} agent${names.length!==1?"s":""}: ${names.slice(0,6).join(", ")}${names.length>6?"...":""}) - the raw (actual) value is shown.`)}
  const sal={config:SALARY_CFG,kpiSideTitle:sideTitle,side:{},byAgent:{}};for(const [e,v] of side)sal.side[e]=v;
  const cset=new Map();for(const r of salRows){const c=cycleOf(r.date);cset.set(c.join("|"),c)}const cycles=[...cset.values()].sort((x,y)=>x[0]<y[0]?-1:x[0]>y[0]?1:x[1]<y[1]?-1:x[1]>y[1]?1:0);
  sal.cycles=cycles.map(([a,b])=>{const ds=salRows.filter(r=>{const c=cycleOf(r.date);return c[0]===a&&c[1]===b}).map(r=>r.date);return {start:a,end:b,firstDay:ds.reduce((m,x)=>x<m?x:m),lastDay:ds.reduce((m,x)=>x>m?x:m)}});
  const curCyc=cycles[cycles.length-1],prevCyc=cycles.length>1?cycles[cycles.length-2]:curCyc;for(const a of kagents)sal.byAgent[a.eid]={prev:salaryForAgent(salRows,side,a.category,a.eid,"prev",prevCyc),cur:salaryForAgent(salRows,side,a.category,a.eid,"cur",curCyc)};
  if(cycles.length<2)warn.push(`Salary Data has ${cycles.length} payroll cycle(s): [${cycles.map(c=>`('${c[0]}', '${c[1]}')`).join(", ")}]. Not two side-by-side blocks; both dropdown views use the same dates.`);
  /* verification (same checks as the Python script) */
  const ver={};ver["Values taken from RAW because the KPI sheet value was missing/different (now shown as raw)"]={compared:agents.size,mismatches:recon.length,detail:recon.slice(0,12)};const A=e=>agents.get(e);const byeid=new Map(kagents.map(a=>[a.eid,a]));
  const check=(name,pairs,tol=1e-6)=>{const mism=[];for(const [e,kv,mine] of pairs){if(kv===null&&mine===null)continue;let ok;try{ok=Math.abs(toFloat(kv)-toFloat(mine))<=tol}catch(x){ok=(kv===mine)}if(!ok)mism.push([e,A(e).name,kv,mine])}ver[name]={compared:pairs.length,mismatches:mism.length,detail:mism.slice(0,12)}};
  const P=(a,k)=>a.params[k].value,isNum=v=>typeof v==="number"||typeof v==="boolean";
  const cePairs=[],empPairs=[],dkPairs=[],adhPairs=[],escPairs=[];
  for(const [e,ag] of agents){const k=byeid.get(e),n=norm(k.name),s=qsumCe.get(n);
    if(s){cePairs.push([e,s.cePct,ag.quality.audits?ag.quality.cePct:null]);empPairs.push([e,s.empathy,ag.quality.empathyPct]);cePairs.push([e,isNum(P(k,"ce"))?P(k,"ce"):null,ag.quality.cePct])}
    const d=qsumDkb.get(n);if(d)dkPairs.push([e,d.pct,ag.dkb.pct]);if(ort.get(e))adhPairs.push([e,ort.get(e).adherence,ag.attendance.adherence]);
    const es=escSum.get(n);if(es)escPairs.push([e,es.invalid+es.valid,(escr.get(e)||[]).length])}
  check("CE% : summary sheet / KPI sheet vs raw calls",cePairs);check("Empathy % : summary sheet vs raw calls",empPairs);check("DKB % : summary sheet vs raw DKB",dkPairs);check("Schedule adherence : KPI(ORT) vs attendance raw",adhPairs,1e-6);check("Escalation total tickets : summary vs raw",escPairs);
  check("Escalation INVALID count : summary vs raw",[...agents.keys()].filter(e=>escSum.has(norm(byeid.get(e).name))).map(e=>[e,escSum.get(norm(byeid.get(e).name)).invalid,A(e).escalation.invalid]));
  check("Escalation accuracy : KPI sheet vs raw",[...agents.keys()].filter(e=>isNum(P(byeid.get(e),"escalation"))).map(e=>[e,P(byeid.get(e),"escalation"),A(e).escalation.acc]));
  check("Lag seconds : KPI/ORT vs attendance raw (target ready - ready time)",[...agents.keys()].filter(e=>ort.has(e)&&ort.get(e).lag!==null&&truthy(ort.get(e).roster)).map(e=>[e,ort.get(e).lag,A(e).lag.totalSec]),1.0);
  const ob2=[];for(const e of agents.keys()){const o=ort.get(e);if(o&&o.breakTime!==null&&o.targetBreak!==null)ob2.push([e,Math.max(o.breakTime-o.targetBreak,0),A(e).overbreak.netSec>0?A(e).overbreak.netSec:0])}
  check("Extra break (monthly net = total break - total target) : KPI/ORT vs attendance raw",ob2,1.0);
  const withAtt=[...agents.keys()].filter(e=>A(e).attendance.days.length);
  check("Present days : KPI sheet vs attendance raw 'Present Count' column",withAtt.map(e=>[e,byeid.get(e).present,pySum(A(e).attendance.days.map(d=>d.presentCount||0))]));
  check("Absent days : KPI sheet vs attendance raw 'Absent Count' column",withAtt.map(e=>[e,byeid.get(e).absent,pySum(A(e).attendance.days.map(d=>d.absentCount||0))]));
  check("Roster days : KPI sheet vs attendance raw",withAtt.map(e=>[e,byeid.get(e).roster,pySum(A(e).attendance.days.map(d=>d.rosterCount||0))]));
  const km=[];for(const [e,ag] of agents){const ps=ag.kpi.params;const total=pySum(["ce","empathy","fcr","service","adherence","login","aht","csat","break"].map(x=>ps[x].score||0));const extra=(ps.dkb.score||0)+(ps.quiz.score||0)+(ps.escalation.score||0);km.push([e,ag.kpi.final,extra*total+total])}
  check("Final score : KPI sheet vs recomputed (sum of KPI scores, bonus multiplier)",km,1e-6);
  check("Agents missing from audit summary = agents with zero audited calls",[...agents.keys()].filter(e=>!qsumCe.has(norm(byeid.get(e).name))).map(e=>[e,"Zero Audit",A(e).quality.audits?"has audits":"Zero Audit"]));
  check("KPI CE cell 'Zero Audit' <=> no audited call in raw",[...agents.keys()].map(e=>[e,A(e).quality.audits?"x":"Zero Audit",typeof P(byeid.get(e),"ce")==="string"?P(byeid.get(e),"ce"):"x"]));
  ver["Quality raw rows not matched to a team agent (other TLs, ignored)"]={compared:[...qUnm.values()].reduce((a,b)=>a+b,0),mismatches:0,detail:qUnm.size};
  ver["Escalation raw rows not matched to a team agent (other TLs, ignored)"]={compared:[...eUnm.values()].reduce((a,b)=>a+b,0),mismatches:0,detail:eUnm.size};
  const agentsObj={};for(const [e,v] of agents)agentsObj[e]=v;
  const now=new Date(),gen=`${now.getFullYear()}-${p2(now.getMonth()+1)}-${p2(now.getDate())}T${p2(now.getHours())}:${p2(now.getMinutes())}:${p2(now.getSeconds())}`;
  const doc={meta:{team:"Team Empire",generated:gen,schema:1,months:[month],latest:month,sourceNote:"Built from the KPI workbook. Client-side portal; data file is public."},
    config:{salary:SALARY_CFG,kpiParams:kparams.map(p=>({key:p.key,label:p.label,max:p.max,maxSrc:p.maxSrc})),categories:["A+","A","B","C","D"]},
    months:{[month]:{label:mlabel,coverage:cov,warnings:warn,order:kagents.map(a=>a.eid),agents:agentsObj}},salary:{[month]:sal}};
  return {doc,report:{verification:ver,coverage:cov,warnings:warn,agents:agents.size,month}};
}
/* merge a freshly built month into the existing published file (keeps other months, never mixes them) */
function mergeDoc(old,neu){ if(!old||!old.meta||old.meta.schema!==neu.meta.schema||!old.months)return neu;
  const months=Object.assign({},old.months,neu.months),salary=Object.assign({},old.salary||{},neu.salary),order=Object.keys(months).sort();
  const out=JSON.parse(JSON.stringify(neu));out.months={};out.salary={};for(const k of order){out.months[k]=months[k];if(salary[k])out.salary[k]=salary[k]}out.meta.months=order;out.meta.latest=order[order.length-1];return out}
return {build,mergeDoc,DataError,_t:{day,secs,hms,jv,pySum,pyRound,maskText,stripGps,parseRemarks}};
});
