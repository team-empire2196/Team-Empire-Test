/* xlsxreader.js - read a (possibly password protected) .xlsx in the browser or Node, with openpyxl-compatible cell typing.
   Needs: JSZip, WebCrypto (crypto.subtle). Password protected files = Office "Agile" encryption (AES + SHA-512). */
(function(root,factory){ if(typeof module==="object"&&module.exports)module.exports=factory(); else root.XLSXR=factory(); })(typeof self!=="undefined"?self:this,function(){
"use strict";
const subtle=(typeof crypto!=="undefined"&&crypto.subtle)?crypto.subtle:require("crypto").webcrypto.subtle;
const JSZipRef=()=>typeof JSZip!=="undefined"?JSZip:require("jszip");
class XError extends Error{}
const u16=(b,o)=>b[o]|(b[o+1]<<8),u32=(b,o)=>(b[o]|(b[o+1]<<8)|(b[o+2]<<16)|(b[o+3]<<24))>>>0;
const cat=(...a)=>{let n=0;a.forEach(x=>n+=x.length);const o=new Uint8Array(n);let p=0;a.forEach(x=>{o.set(x,p);p+=x.length});return o};
const le32=n=>new Uint8Array([n&255,(n>>>8)&255,(n>>>16)&255,(n>>>24)&255]);
const b64=s=>{const bin=atob(s);const o=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)o[i]=bin.charCodeAt(i);return o};
const hash=async(alg,d)=>new Uint8Array(await subtle.digest(alg,d));
const eq=(a,b)=>a.length===b.length&&a.every((x,i)=>x===b[i]);
/* ---- OLE compound file (CFB) ---- */
function cfb(buf){
  const sig=[0xD0,0xCF,0x11,0xE0,0xA1,0xB1,0x1A,0xE1];if(!sig.every((x,i)=>buf[i]===x))throw new XError("Not an Office file");
  const ss=1<<u16(buf,30),ms=1<<u16(buf,32),nFat=u32(buf,44),dirStart=u32(buf,48),cutoff=u32(buf,56),miniStart=u32(buf,60),nMini=u32(buf,64),difStart=u32(buf,68),nDif=u32(buf,72);
  const sec=i=>buf.subarray((i+1)*ss,(i+2)*ss);
  let fatSecs=[];for(let i=0;i<109&&fatSecs.length<nFat;i++){const s=u32(buf,76+i*4);if(s<0xFFFFFFFA)fatSecs.push(s)}
  let d=difStart;for(let k=0;k<nDif&&d<0xFFFFFFFA;k++){const s=sec(d);for(let i=0;i<ss/4-1&&fatSecs.length<nFat;i++){const x=u32(s,i*4);if(x<0xFFFFFFFA)fatSecs.push(x)}d=u32(s,ss-4)}
  const fat=[];fatSecs.forEach(s=>{const b=sec(s);for(let i=0;i<ss/4;i++)fat.push(u32(b,i*4))});
  const chain=(start,table)=>{const o=[];let s=start,g=0;while(s<0xFFFFFFFA&&g++<1e6){o.push(s);s=table[s]}return o};
  const readChain=(start,size)=>{const c=chain(start,fat),o=new Uint8Array(c.length*ss);c.forEach((s,i)=>o.set(sec(s),i*ss));return size!=null?o.subarray(0,size):o};
  const dirb=readChain(dirStart);const ents=[];
  for(let i=0;i+128<=dirb.length;i+=128){const nl=u16(dirb,i+64);let name="";for(let k=0;k<(nl>>1)-1;k++)name+=String.fromCharCode(u16(dirb,i+k*2));ents.push({name,type:dirb[i+66],start:u32(dirb,i+116),size:u32(dirb,i+120)})}
  const root=ents[0];const miniStream=readChain(root.start,root.size);
  const mfatRaw=readChain(miniStart);const mfat=[];for(let i=0;i<mfatRaw.length;i+=4)mfat.push(u32(mfatRaw,i));
  const stream=e=>{if(e.size<cutoff){const c=chain(e.start,mfat),o=new Uint8Array(c.length*ms);c.forEach((s,i)=>o.set(miniStream.subarray(s*ms,(s+1)*ms),i*ms));return o.subarray(0,e.size)}return readChain(e.start,e.size)};
  return {get:n=>{const e=ents.find(x=>x.name===n&&x.type===2);if(!e)throw new XError("Missing stream "+n);return stream(e)},has:n=>ents.some(x=>x.name===n)};
}
/* ---- Agile encryption (ECMA-376 / MS-OFFCRYPTO) ---- */
const BK={vi:new Uint8Array([0xfe,0xa7,0xd2,0x76,0x3b,0x4b,0x9e,0x79]),vv:new Uint8Array([0xd7,0xaa,0x0f,0x6d,0x30,0x61,0x34,0x4e]),key:new Uint8Array([0x14,0x6e,0x0b,0xe7,0xab,0xac,0xd0,0xd6])};
const attr=(xml,tag,name)=>{const m=new RegExp("<(?:\\w+:)?"+tag+"\\b[^>]*?\\b"+name+'="([^"]*)"').exec(xml);return m?m[1]:null};
const hname=a=>({SHA512:"SHA-512",SHA384:"SHA-384",SHA256:"SHA-256",SHA1:"SHA-1"})[a]||"SHA-512";
const fit=(h,n,pad)=>{if(h.length>=n)return h.slice(0,n);const o=new Uint8Array(n).fill(pad);o.set(h);return o};
async function aesCbcNoPad(key,iv,data,decrypt){
  const k=await subtle.importKey("raw",key,{name:"AES-CBC"},false,["encrypt","decrypt"]);
  if(!decrypt){const o=new Uint8Array(await subtle.encrypt({name:"AES-CBC",iv},k,data));return o.slice(0,data.length)}
  // WebCrypto insists on PKCS7: append one block that decrypts to a valid pad block
  const last=data.slice(data.length-16),padEnc=new Uint8Array(await subtle.encrypt({name:"AES-CBC",iv:last},k,new Uint8Array(0))).slice(0,16);
  return new Uint8Array(await subtle.decrypt({name:"AES-CBC",iv},k,cat(data,padEnc)));
}
async function decryptAgile(buf,password,onProgress){
  const c=cfb(buf),info=c.get("EncryptionInfo");const xml=new TextDecoder().decode(info.subarray(8));
  const keyBits=+attr(xml,"encryptedKey","keyBits"),spin=+attr(xml,"encryptedKey","spinCount"),alg=hname(attr(xml,"encryptedKey","hashAlgorithm")),salt=b64(attr(xml,"encryptedKey","saltValue"));
  const dAlg=hname(attr(xml,"keyData","hashAlgorithm")),dSalt=b64(attr(xml,"keyData","saltValue")),blk=+attr(xml,"keyData","blockSize")||16;
  if(attr(xml,"encryptedKey","cipherChaining")!=="ChainingModeCBC"||!/AES/.test(attr(xml,"encryptedKey","cipherAlgorithm")||""))throw new XError("Unsupported encryption (only AES-CBC agile)");
  const pw=new Uint8Array(password.length*2);for(let i=0;i<password.length;i++){const ch=password.charCodeAt(i);pw[i*2]=ch&255;pw[i*2+1]=ch>>8}
  let h=await hash(alg,cat(salt,pw));
  for(let i=0;i<spin;i++){h=await hash(alg,cat(le32(i),h));if(onProgress&&i%25000===0)onProgress(i/spin)}
  const derive=async bk=>fit(await hash(alg,cat(h,bk)),keyBits/8,0x36);
  const evi=b64(attr(xml,"encryptedKey","encryptedVerifierHashInput")),evv=b64(attr(xml,"encryptedKey","encryptedVerifierHashValue")),ekv=b64(attr(xml,"encryptedKey","encryptedKeyValue"));
  const ivs=fit(salt,16,0x36);
  const vin=await aesCbcNoPad(await derive(BK.vi),ivs,evi,true),vval=await aesCbcNoPad(await derive(BK.vv),ivs,evv,true);
  const vh=await hash(alg,vin.slice(0,16));
  if(!eq(vh.slice(0,vh.length),vval.slice(0,vh.length)))throw new XError("Wrong Excel password");
  const key=(await aesCbcNoPad(await derive(BK.key),ivs,ekv,true)).slice(0,keyBits/8);
  const pkg=c.get("EncryptedPackage"),size=u32(pkg,0)+u32(pkg,4)*4294967296,data=pkg.subarray(8),out=new Uint8Array(Math.ceil(data.length/4096)*4096);
  for(let i=0,seg=0;i<data.length;i+=4096,seg++){
    const part=data.subarray(i,Math.min(i+4096,data.length)),iv=(await hash(dAlg,cat(dSalt,le32(seg)))).slice(0,blk);
    const p=part.length%16?cat(part,new Uint8Array(16-part.length%16)):part;
    out.set(await aesCbcNoPad(key,iv,p,true),i)}
  return out.subarray(0,size);
}
/* ---- XML helpers ---- */
const ent=s=>{s=s.replace(/\r\n?/g,"\n");return s.indexOf("&")<0?s:s.replace(/&(#x[0-9a-fA-F]+|#\d+|amp|lt|gt|quot|apos);/g,(m,e)=>e[0]==="#"?String.fromCodePoint(e[1]==="x"?parseInt(e.slice(2),16):+e.slice(1)):({amp:"&",lt:"<",gt:">",quot:'"',apos:"'"})[e])};
const textOf=x=>{let o="";const re=/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>|<t\s*\/>/g;let m;while((m=re.exec(x)))o+=m[1]===undefined?"":ent(m[1]);return o};
const colIdx=ref=>{let n=0;for(const ch of ref){const c=ch.charCodeAt(0);if(c<65||c>90)break;n=n*26+(c-64)}return n};
/* ---- openpyxl-compatible number-format classification ---- */
const BUILTIN={14:"mm-dd-yy",15:"d-mmm-yy",16:"d-mmm",17:"mmm-yy",18:"h:mm AM/PM",19:"h:mm:ss AM/PM",20:"h:mm",21:"h:mm:ss",22:"m/d/yy h:mm",45:"mm:ss",46:"[h]:mm:ss",47:"mmss.0"};
const STRIP_RE=/".*?"|\[(?!hh?\]|mm?\]|ss?\])[^\]]*\]/g, TD_RE=/\[hh?\](:mm(:ss(\.0*)?)?)?|\[mm?\](:ss(\.0*)?)?|\[ss?\](\.0*)?/;
const isDate=f=>{if(f==null)return false;f=f.split(";")[0].replace(STRIP_RE,"");return /(?<![_\\])[dmhysDMHYS]/.test(f)};
const isTd=f=>f!=null&&TD_RE.test(f.split(";")[0]);
const hRound=x=>{const r=Math.round(x);return Math.abs(x%1)===0.5?2*Math.round(x/2):r};   // python round(): half to even
const EPOCH=Date.UTC(1899,11,30);
function fromExcel(v,td){
  if(td){const us=hRound(v*86400e6);let sec=Math.floor(us/1e6),mic=us-sec*1e6;if(mic){mic=hRound(mic/1000)*1000}return {k:"td",sec:(sec*1e6+mic)/1e6}}
  let day=Math.floor(v),frac=v-day;const ms=hRound(frac*86400000);
  if(v>=0&&v<1&&ms<86400000){return {k:"time",s:Math.floor(ms/1000),us:(ms%1000)*1000}}
  if(v>0&&v<60)day+=1;
  return {k:"dt",ms:EPOCH+day*86400000+ms};
}
async function open(bytes,password,onProgress){
  let buf=bytes instanceof Uint8Array?bytes:new Uint8Array(bytes);
  if(buf[0]===0xD0&&buf[1]===0xCF){if(!password)throw new XError("Workbook is encrypted: type the Excel password");buf=await decryptAgile(buf,password,onProgress)}
  if(!(buf[0]===0x50&&buf[1]===0x4B))throw new XError("This is not an .xlsx file");
  const zip=await JSZipRef().loadAsync(buf);const rd=async p=>{const f=zip.file(p);if(!f)throw new XError("Missing part "+p);return f.async("string")};
  const wbx=await rd("xl/workbook.xml");if(/<workbookPr[^>]*date1904="(1|true)"/.test(wbx))throw new XError("1904 date system not supported");
  const rels=await rd("xl/_rels/workbook.xml.rels"),relMap={};for(const m of rels.matchAll(/<Relationship\b[^>]*>/g)){const id=/\bId="([^"]*)"/.exec(m[0]),t=/\bTarget="([^"]*)"/.exec(m[0]);if(id&&t)relMap[id[1]]=t[1].replace(/^\//,"").replace(/^(?!xl\/)/,"xl/")}
  const sheets=[];for(const m of wbx.matchAll(/<sheet\b[^>]*>/g)){const n=/\bname="([^"]*)"/.exec(m[0]),r=/\br:id="([^"]*)"/.exec(m[0]);if(n&&r)sheets.push({name:ent(n[1]),path:relMap[r[1]]})}
  let sst=[];if(zip.file("xl/sharedStrings.xml")){const x=await rd("xl/sharedStrings.xml");for(const m of x.matchAll(/<si\b[^>]*>([\s\S]*?)<\/si>|<si\s*\/>/g)){let body=m[1]||"";body=body.replace(/<rPh\b[\s\S]*?<\/rPh>/g,"");sst.push(textOf(body))}}
  const dateStyles=new Set(),tdStyles=new Set();
  if(zip.file("xl/styles.xml")){const sx=await rd("xl/styles.xml"),custom={};for(const m of sx.matchAll(/<numFmt\b[^>]*>/g)){const i=/numFmtId="(\d+)"/.exec(m[0]),c=/formatCode="([^"]*)"/.exec(m[0]);if(i&&c)custom[+i[1]]=ent(c[1])}
    const xfs=/<cellXfs\b[^>]*>([\s\S]*?)<\/cellXfs>/.exec(sx);if(xfs){let idx=0;for(const m of xfs[1].matchAll(/<xf\b[^>]*?(?:\/>|>[\s\S]*?<\/xf>)/g)){const nf=/numFmtId="(\d+)"/.exec(m[0]);const id=nf?+nf[1]:0;const code=id in custom?custom[id]:BUILTIN[id];if(isDate(code))dateStyles.add(idx);if(isTd(code))tdStyles.add(idx);idx++}}}
  const cache={};
  async function sheet(name){ if(cache[name])return cache[name];const s=sheets.find(x=>x.name===name);if(!s)throw new XError("No sheet "+name);
    const xml=await rd(s.path),cells=[];let maxR=0,maxC=0;
    for(const m of xml.matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)){const a=m[1],ref=/\br="([A-Z]+)(\d+)"/.exec(a);if(!ref)continue;const col=colIdx(ref[1]),row=+ref[2];const t=(/\bt="([^"]*)"/.exec(a)||[])[1]||"n",st=+((/\bs="(\d+)"/.exec(a)||[])[1]||0);
      let val=null;const body=m[2]||"";
      if(t==="inlineStr"){const is=/<is\b[^>]*>([\s\S]*?)<\/is>/.exec(body);val=is?textOf(is[1]):null}
      else{const v=/<v>([\s\S]*?)<\/v>/.exec(body);let raw=v?v[1]:null;if(raw===""||raw===null)raw=null;
        if(raw!==null){if(t==="n"){const f=/[.eE]/.test(raw)?parseFloat(raw):parseInt(raw,10);val=f;if(dateStyles.has(st))val=fromExcel(f,tdStyles.has(st))}
          else if(t==="s")val=sst[+raw];else if(t==="b")val=raw==="1";else if(t==="str"||t==="e")val=ent(raw);else if(t==="d")val=ent(raw);else val=ent(raw)}}
      cells.push([row,col,val]);if(row>maxR)maxR=row;if(col>maxC)maxC=col}
    const rows=Array.from({length:maxR},()=>new Array(maxC).fill(null));for(const [r,c,v] of cells)rows[r-1][c-1]=v;
    // openpyxl blanks every cell of a merged range except the top-left one
    for(const m of xml.matchAll(/<mergeCell\b[^>]*\bref="([A-Z]+)(\d+):([A-Z]+)(\d+)"/g)){const c1=colIdx(m[1]),r1=+m[2],c2=colIdx(m[3]),r2=+m[4];for(let r=r1;r<=r2;r++)for(let c=c1;c<=c2;c++){if((r!==r1||c!==c1)&&rows[r-1]&&c-1<maxC)rows[r-1][c-1]=null}}
    return cache[name]={title:name,rows,maxRow:maxR,maxCol:maxC}}
  return {sheetNames:sheets.map(s=>s.name),sheet};
}
return {open,XError,_t:{fromExcel,isDate,isTd,hRound}};
});
