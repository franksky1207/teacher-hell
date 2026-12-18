/** V5 slot authority. Journal fragments and legacy pages use the same database and atomic head. */
import {claimCheckedOpening,restoreMaterializedV3,restoreOwnedText,restoreSave,saveToken,sameToken} from "./format.r-46636d3fc51078bd.js";
import {consumeVerifiedImport} from "./verified-import.r-46636d3fc51078bd.js";
import {slotSummary,linkedSlotSummary,readLinkedSlotSummary,slotSummaryDigest} from "./slot-summary.r-46636d3fc51078bd.js";
import {ensure,WorldError} from "../runtime/model.r-46636d3fc51078bd.js";
import {promoteCommittedIndex,primeCommitIndex} from "../runtime/commit-index.r-3167398ef2bdbf6b.js";
import {split,recordChanges,assemble,createPartitionAssembly} from "../runtime/columns.r-3167398ef2bdbf6b.js";
import {beginValidation,publishDelta} from "../runtime/recorded-delta.r-3167398ef2bdbf6b.js";
import {PRIVATE_TIME_LAYOUT,STUDENT_APPEARANCE_LAYOUT,playbackStorageLayout} from "./p23-version.r-46636d3fc51078bd.js";

const zero=0n, same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), valid=n=>Number.isSafeInteger(n)&&n>=0;
const encoder=new TextEncoder(), mark=(k,t,x={})=>globalThis.phase26gPerf?.(k,t,x);
// The digest includes the same UTF-8 key, NUL separator and body as V5.
 // Keep the verified byte count from the same encoding instead of encoding
 // each JSON string twice, and bound the number of in-flight WebCrypto jobs.
const HEX=Array.from({length:256},(_,i)=>i.toString(16).padStart(2,'0'));
const bytesToHex=bytes=>{
 if(bytes.toHex)return bytes.toHex();
 let s='';for(let i=0;i<bytes.length;i++)s+=HEX[bytes[i]];return s;
};
const xorDigest=(acc,ab)=>{const dv=new DataView(ab);for(let i=0;i<8;i++)acc[i]^=dv.getUint32(i*4,false);};
const formatDigest=acc=>{let s='';for(let i=0;i<8;i++)s+=acc[i].toString(16).padStart(8,'0');return s;};
async function digestBuffer(key,body,expectedBytes){
 let data,n;
 if(expectedBytes!==undefined){
  data=new Uint8Array(key.length*3+1+expectedBytes);
  const k=encoder.encodeInto(key,data);
  ensure(k.read===key.length,'CORRUPT','Bad fragment key');
  data[k.written]=0;
  const part=encoder.encodeInto(body,data.subarray(k.written+1));
  ensure(part.read===body.length&&part.written===expectedBytes,'CORRUPT','Bad fragment payload');
  n=part.written;
  data=data.subarray(0,k.written+1+expectedBytes);
 }else{
  const prefixLen=encoder.encode(key+'\0').length;
  data=encoder.encode(key+'\0'+body);n=data.length-prefixLen;
 }
 return {ab:await crypto.subtle.digest('SHA-256',data),n};
}
async function digest(key,body,expectedBytes){
 const {ab,n}=await digestBuffer(key,body,expectedBytes);
 return {hash:BigInt('0x'+bytesToHex(new Uint8Array(ab))),n};
}
const HASH_BATCH=256;
const print=x=>x.toString(16).padStart(64,'0');
// IndexedDB owns these four canonical fields; compare exact strings and
// scalar metadata without constructing two large temporary JSON documents.
// The exact key set/order is checked too, as in the serialized comparison.
const sameRecord=(a,b)=>a===b||!!a&&!!b&&Object.keys(a).join(',')===Object.keys(b).join(',')&&
 Object.keys(a).length===4&&a.key===b.key&&a.body===b.body&&a.hash===b.hash&&a.bytes===b.bytes;
const V5_LAYOUT='materialized-v5';
const owns=h=>h?.layout===V5_LAYOUT||h?.layout===PRIVATE_TIME_LAYOUT||h?.layout===STUDENT_APPEARANCE_LAYOUT;
const auth=(h,n)=>!h?null:owns(h)?[h.layout===V5_LAYOUT?5:h.layout,h.nonce,h.last,h.digest,h.count,n]:
 ['legacy-pages',h.format??null,h.codec??null,h.rawBytes??null,h.sha256??null,h.chunkCount,n];
const oldPageSame=(a,b)=>typeof a==='string'?a===b:a instanceof Uint8Array&&b instanceof Uint8Array&&
 a.length===b.length&&a.every((value,i)=>value===b[i]);
const recordToken=h=>h?.token??null;
function checkHead(h,n){
 ensure(valid(n),'CORRUPT','Invalid save generation');
 if(!h)return;
 const t=h.token;
 ensure(t&&valid(t.generation)&&t.generation>0&&valid(t.revision)&&typeof t.careerId==='string'&&
  typeof t.attemptId==='string','CORRUPT','Invalid authoritative slot token');
 if(owns(h))ensure(h.last===n&&t.generation===n&&valid(h.count)&&h.count>0&&valid(h.bytes)&&
  typeof h.witness==='string'&&typeof h.nonce==='string'&&/^[a-f\d]{64}$/.test(h.digest),'CORRUPT','Invalid materialized head');
 else ensure(h.layout===undefined&&valid(h.chunkCount)&&h.chunkCount>0&&(n===0||t.generation===n),
  'CORRUPT','Invalid legacy pages or unknown physical layout');
}
async function verifyFragment(r){
 ensure(typeof r.key==='string'&&typeof r.body==='string'&&valid(r.bytes)&&r.bytes<=r.body.length*3,'CORRUPT','Bad fragment payload');
 const {ab}=await digestBuffer(r.key,r.body,r.bytes);
 ensure(bytesToHex(new Uint8Array(ab))===r.hash,'CORRUPT','Materialized fragment differs');
 return ab;
}
const EXPORT_READ_BATCH=2048,EXPORT_MAX_PENDING_BATCHES=2;
export function createMaterializedStorage({factory,namespace,testId,faults={},onCommit,registerWorld,unpackLegacy,maxRetainedRawBytes=224*1024*1024}){
 ensure(factory&&typeof factory.open==='function','STORAGE','IndexedDB unavailable');
 ensure(['player','development','test'].includes(namespace),'NAMESPACE','Explicit storage namespace required');
 ensure(namespace!=='test'||typeof testId==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(testId),
  'NAMESPACE','Unique test namespace required');
 const prefix=`teacher-hell:${namespace}${namespace==='test'?':'+testId:''}:v1`;
 const databases=new Map(),owned=new WeakMap(),claims=new WeakMap();
 let closed=false;
 function open(slot){
  ensure([1,2,3].includes(slot),'SLOT','Only slots 1, 2, 3 exist');
  ensure(!closed,'STORAGE','Storage closed');
  if(!databases.has(slot))databases.set(slot,new Promise((yes,no)=>{
   const q=factory.open(prefix+':slot'+slot,1);
   let rejected=false;
   q.onupgradeneeded=()=>{q.result.createObjectStore('state');q.result.createObjectStore('pages');};
   q.onblocked=()=>{rejected=true;databases.delete(slot);no(new WorldError('BLOCKED','Close other save connections'));};
   q.onsuccess=()=>{const db=q.result;if(closed||rejected){db.close();no(new WorldError('STORAGE','Closed'));return;}db.onversionchange=()=>{db.close();databases.delete(slot);};yes(db);};
   q.onerror=()=>{databases.delete(slot);no(q.error);};
  }));
  return databases.get(slot);
 }
 async function readPhysicalHead(slot,{all=false,recordKey=null}={}){
  const t=performance.now(),db=await open(slot);
  const out=await new Promise((yes,no)=>{
   const tx=db.transaction(['state','pages'],'readonly'),s=tx.objectStore('state'),r=tx.objectStore('pages');
   const head=s.get('save'),generation=s.get('generation');
   const data=all?r.getAll():recordKey===null?null:r.get(recordKey);
   const keys=all?r.getAllKeys():null;
   tx.oncomplete=()=>yes({head:head.result,generation:generation.result??0,data:data?.result,keys:keys?.result});
   tx.onabort=()=>no(tx.error??new WorldError('ABORT','Native current read aborted'));tx.onerror=()=>{};
  });
  checkHead(out.head,out.generation);
  mark('current-idb-read',t,{mode:all?'all-current-records':recordKey===null?'head':'witness',
    bytes:Array.isArray(out.data)?out.data.reduce((a,b)=>a+(b?.bytes??b?.byteLength??(typeof b==='string'?b.length*2:0)),0):out.data?.bytes??0,records:Array.isArray(out.data)?out.data.length:null});
  return out;
 }
 // Export reads batches from ONE read-only transaction with bounded backpressure
 // (at most EXPORT_MAX_PENDING_BATCHES unverified batches and 1 in-flight IDB read).
 // No physical rows survive into V3 validation.
 async function readExportSnapshot(slot){
  const db=await open(slot),start=performance.now();
  const snapshot=await new Promise((yes,no)=>{
   const tx=db.transaction(['state','pages'],'readonly'),state=tx.objectStore('state'),pages=tx.objectStore('pages');
   const h=state.get('save'),g=state.get('generation');
   let head,generation,snapshot,failure,txEnded=false;
   const fail=error=>{if(!failure){failure=error;try{tx.abort();}catch{}}};
   tx.oncomplete=()=>{txEnded=true;yes(snapshot);};
   tx.onabort=()=>{txEnded=true;no(failure??tx.error??new WorldError('ABORT','Export snapshot read aborted'));};
   tx.onerror=()=>{};
   g.onsuccess=()=>{
    try{
     head=h.result;generation=g.result??0;checkHead(head,generation);
     if(!owns(head)){
      const legacy=pages.getAll();legacy.onsuccess=()=>{snapshot={head,generation,data:legacy.result};};
      return;
     }
     const assembly=createPartitionAssembly(),acc=new Uint32Array(8);
     let last,count=0,bytes=0,witness=false,chain=Promise.resolve();
     let reading=false,eof=false,pinging=false,finalizing=false;
     let pendingBatches=0,pendingFragments=0,pendingBytes=0;
     const report=()=>faults.onExportSnapshotState?.({
      inFlightReadBatches:reading?1:0,pendingVerifyBatches:pendingBatches,pendingFragments,pendingBytes
     });
     const needsKeepAlive=()=>!failure&&!txEnded&&!reading&&((eof&&(pendingBatches>0||finalizing))||(!eof&&pendingBatches>=EXPORT_MAX_PENDING_BATCHES));
     function keepAlive(){
      if(pinging||!needsKeepAlive())return;
      pinging=true;
      const req=state.get('generation');
      req.onsuccess=()=>{pinging=false;if(needsKeepAlive())keepAlive();};
      req.onerror=()=>{pinging=false;};
     }
     const readBatch=faults.exportReadBatch??EXPORT_READ_BATCH;
     function maybeReadNext(){
      if(failure||txEnded||reading||eof||pendingBatches>=EXPORT_MAX_PENDING_BATCHES){
       keepAlive();return;
      }
      reading=true;report();
      const range=last===undefined?null:IDBKeyRange.lowerBound(last,true);
      const keys=pages.getAllKeys(range,readBatch),rows=pages.getAll(range,readBatch);
      rows.onsuccess=()=>{
       reading=false;
       if(failure||txEnded)return;
       const entries=rows.result,ids=keys.result;
       if(entries.length!==ids.length){fail(new WorldError('CORRUPT','Export keys differ from rows'));return;}
       if(!entries.length){
        eof=true;finalizing=true;report();keepAlive();
        chain=chain.then(()=>{
         if(failure||txEnded)return;
         ensure(count===head.count&&bytes===head.bytes&&witness&&formatDigest(acc)===head.digest,
          'CORRUPT','Export snapshot differs from head');
         try{snapshot={head,generation,values:assembly.finish()};}
         catch(e){throw new WorldError('CORRUPT','Invalid export layout: '+e.message);}
         finalizing=false;
        }).catch(e=>{finalizing=false;fail(e);});
        return;
       }
       let batchBytes=0;
       for(let i=0;i<entries.length;i++)batchBytes+=Number.isFinite(entries[i]?.bytes)?entries[i].bytes:0;
       const batchLen=entries.length;
       last=ids.at(-1);
       pendingBatches++;pendingFragments+=batchLen;pendingBytes+=batchBytes;
       report();
       chain=chain.then(async()=>{
        try{
         for(let at=0;at<entries.length;at+=HASH_BATCH){
          if(failure||txEnded)return;
          const end=Math.min(at+HASH_BATCH,entries.length);
          const checks=await Promise.all(entries.slice(at,end).map((r,i)=>{
           ensure(r&&ids[at+i]===r.key,'CORRUPT','Export fragment key differs');
           return verifyFragment(r);
          }));
          for(let i=at;i<end;i++){
           const r=entries[i];bytes+=r.bytes;count++;xorDigest(acc,checks[i-at]);
           ensure(bytes<=head.bytes&&count<=head.count,'CORRUPT','Export snapshot exceeds head');
           witness||=r.key===head.witness;
           try{assembly.append(r);}catch(e){throw new WorldError('CORRUPT','Invalid export fragment: '+e.message);}
           entries[i]=null;
          }
         }
        }finally{
         pendingBatches--;pendingFragments-=batchLen;pendingBytes-=batchBytes;
         report();
         if(!failure&&!txEnded)maybeReadNext();
        }
       }).catch(e=>{fail(e);});
       maybeReadNext();
      };
     }
     maybeReadNext();
    }catch(error){fail(error);}
   };
  });
  mark('current-export-snapshot',start,{records:snapshot.head?.count??null,bytes:snapshot.head?.bytes??null});
  return snapshot;
 }
 async function inspect(slot,{verifyPages=false,readView=false}={}){
  const start=performance.now(),{head,generation}=await readPhysicalHead(slot);
  // Slot menu previews are linked to the current token; don't full-read for
  // a title. Selecting the slot validates the loaded records before play.
  mark('input-inspect',start);
  let summary=verifyPages&&!head?null:undefined;
  if(verifyPages&&owns(head)){
   summary=readLinkedSlotSummary(head.token,head.summary)??undefined;
   if(summary&&await slotSummaryDigest(summary,auth(head,generation))!==head.summary.digest)summary=undefined;
  }
  return {token:recordToken(head),generation,summary,...(readView?{authority:auth(head,generation)}:{})};
 }
 async function read(slot,{readView=false,transactionSource=false,exportRead=false}={}){
  const start=performance.now();
  const bounded=exportRead&&!transactionSource;
  let {head,generation,data,keys,values}=bounded?await readExportSnapshot(slot):await readPhysicalHead(slot,{all:true});
  if(!head){ensure(data.length===0,'CORRUPT','Orphan current records');mark('input-read',start);return {payload:null,token:null};}
  if(!owns(head)){
   let projectSummer;
   const payload=await restoreOwnedText(()=>unpackLegacy(head,data),{
    transactionSource:transactionSource&&!readView,
    retainAcademic:readView&&!transactionSource?'readOnly':(transactionSource&&!readView),
    ...(readView?{onVerifiedSummer:x=>{projectSummer=x;}}:{})});
   ensure(!playbackStorageLayout(payload),'VERSION','Presentation-journal saves require native materialized storage');
   const token=saveToken({generation:head.token.generation,payload});
   ensure(sameToken(token,head.token),'CORRUPT','Legacy metadata differs from strict V3 world');
   registerWorld(payload.world);
   const record={payload,token,...(readView?{authority:auth(head,generation)}:{}),...(projectSummer?{projectSummer}:{})};
   if(transactionSource&&!readView){primeCommitIndex(payload.world);owned.set(record,{slot,head,generation,legacy:{data,keys},payload});}
   mark('input-read',start,{legacyPages:true});return record;
  }
  const count=head.count,retainPhysical=transactionSource&&!readView;
  let map=null;
  if(!bounded){
   ensure(data.length===count&&keys.every((k,i)=>k===data[i]?.key)&&keys.includes(head.witness)&&
    data.reduce((sum,row)=>sum+(row?.bytes??NaN),0)===head.bytes,'CORRUPT','Current records do not agree with head');
   keys=null;
   const t=performance.now(),acc=new Uint32Array(8);
   for(let at=0;at<data.length;at+=HASH_BATCH){
    const checks=await Promise.all(data.slice(at,at+HASH_BATCH).map(verifyFragment));
    for(const ab of checks)xorDigest(acc,ab);
   }
   ensure(formatDigest(acc)===head.digest,'CORRUPT','Materialized set differs from head');
   mark('current-integrity',t,{records:count});
   const dec=performance.now();
   try{values=assemble(data,{consume:!retainPhysical});}catch(e){throw new WorldError('CORRUPT','Invalid current fragment order: '+e.message);}
   mark('current-decode',dec,{records:count,journalReplayed:0});
   const indexStart=performance.now();map=retainPhysical?new Map(data.map(x=>[x.key,x])):null;
   data=null;
   mark('current-fragment-index',indexStart,{records:count,retained:retainPhysical});
  }
  let projectSummer;const chk=performance.now();
  const payload=restoreMaterializedV3(values,{transactionSource:transactionSource&&!readView,
   retainAcademic:readView&&!transactionSource?'readOnly':(transactionSource&&!readView),
   ...(readView?{onVerifiedSummer:x=>{projectSummer=x;}}:{})});
  values=null;
  mark('current-strict-readback',chk,{records:count,journalReplayed:0});
  ensure((playbackStorageLayout(payload)??V5_LAYOUT)===head.layout,'CORRUPT','Slot writer fence differs from its verified V3 state');
  const token=saveToken({generation,payload});ensure(sameToken(token,head.token),'CORRUPT','Identity differs from native head');
  registerWorld(payload.world);
  const record={payload,token,...(readView?{authority:auth(head,generation)}:{}),...(projectSummer?{projectSummer}:{})};
  if(transactionSource&&!readView){const indexStart=performance.now();primeCommitIndex(payload.world);
   mark('current-commit-index',indexStart);owned.set(record,{slot,head,map,payload,generation});}
  mark('input-read',start);return record;
 }
 function claimTransactionSource(slot,record,live){
  const o=owned.get(record);owned.delete(record);
  if(!o)return null;
  ensure(!closed&&o.slot===slot&&record.payload===o.payload&&sameToken(record.token,live.token)&&
   same(live.authority,auth(o.head,o.generation))&&live.generation===o.generation,'STALE','Current lease changed');
  const cap=Object.freeze({openingClaim:claimCheckedOpening(record.payload)});claims.set(cap,o);return cap;
 }
 async function inspectTransactionSuccessor(slot,record){
  const start=performance.now(),o=owned.get(record);
  ensure(!closed&&o?.slot===slot,'STALE','No current owned slot');
  const v=await readPhysicalHead(slot,o.legacy?{all:true}:{recordKey:o.head.witness});
  ensure(same(o.head,v.head)&&v.generation===o.generation&&
   (o.legacy?same(o.legacy.keys,v.keys)&&o.legacy.data.length===v.data.length&&
     o.legacy.data.every((x,i)=>oldPageSame(x,v.data[i])):sameRecord(o.map.get(o.head.witness),v.data)),
   'STALE','Current head witness changed');
  mark('input-inspectTransactionSuccessor',start);
  return {token:v.head.token,generation:v.generation,authority:auth(v.head,v.generation)};
 }
 async function writeOwned(slot,payload,expected,o,resident,reviewGeneration){
  const start=performance.now(),db=await open(slot),observed=o?{head:o.head,generation:o.generation}:await readPhysicalHead(slot);
  const n=Math.max(observed.generation,observed.head?.token?.generation??0)+1;
  ensure(valid(n),'VERSION','Current generation exhausted');
  ensure(reviewGeneration===undefined||reviewGeneration===observed.generation,'STALE','Reviewed generation changed');
  let head=null,delta=null,fullFence=false,updates=new Map(),removes=new Set(),writes=0;
  if(payload){
   const t=performance.now();
   const witness=o&&!o.legacy&&payload.opening===o.payload.opening?beginValidation(payload.world,o.payload.world):null;
   // Non-core operations, imports and opening replacements use a scoped
   // complete materialization. Never fabricate a compiler-originated delta.
   if(witness&&Object.isFrozen(payload)){
    delta=witness;
    const patch=delta.patch.map(([op,p,...r])=>[op,['world',...p],...r]);
    const data=recordChanges(o.payload,payload,patch);removes=data.drop;updates=data.replace;
    for(const [key,row] of updates)if(key.startsWith('["row",')&&o.map.has(key))
      ensure(data.releasedRows.has(key),'LEDGER','A new row collides with an unchanged stable id');
   }else updates=split(payload);
   let total=delta?BigInt('0x'+o.head.digest):zero,count=delta?o.head.count:0,bytes=delta?o.head.bytes:0;
   for(const key of removes){const existing=o.map.get(key);
    ensure(existing,'CORRUPT','A removal lacks its sealed fragment');total^=BigInt('0x'+existing.hash);count--;bytes-=existing.bytes;}
   const rows=[],entries=[...updates];
   for(let at=0;at<entries.length;at+=HASH_BATCH){
    const batch=await Promise.all(entries.slice(at,at+HASH_BATCH).map(async([key,v])=>{
     const body=JSON.stringify(v);ensure(typeof body==='string','CORRUPT','Cannot serialize current fragment');
     // Identical bytes from the still-bound validated source need no rehash.
     // On full rewrite they are still re-written; the native CAS is unchanged.
     const old=o?.map?.get(key);
     if(old?.body===body)return old;
     const {ab,n}=await digestBuffer(key,body);
     return {key,body,hash:bytesToHex(new Uint8Array(ab)),bytes:n};
    }));
    for(const row of batch)rows.push(row);
   }
   updates=new Map(rows.map(r=>[r.key,r]));
   for(const row of rows){
    const old=delta?o.map.get(row.key):null;
    if(old){total^=BigInt('0x'+old.hash);bytes-=old.bytes;}else count++;
    total^=BigInt('0x'+row.hash);bytes+=row.bytes;writes+=row.bytes;
   }
   ensure(valid(count)&&count>0&&valid(bytes),'CORRUPT','Invalid fragment manifest');
   const token=saveToken({generation:n,payload}),summary=slotSummary(payload);
   const witnessKey=updates.keys().next().value??o.head.witness;
   head={layout:(playbackStorageLayout(payload)??V5_LAYOUT),last:n,token,nonce:crypto.randomUUID(),digest:print(total),count,bytes,witness:witnessKey};
   const summaryHash=await slotSummaryDigest(summary,auth(head,n));
   if(summaryHash)head.summary=linkedSlotSummary(token,summary,summaryHash);
   if(!delta&&o?.map){
    // Strict opening changes still validate and materialize the whole
    // proposal. Keep equal fragments only after an exact ALL-row preimage
    // check in the same native write transaction (not a head-only shortcut).
    fullFence=true;writes=0;
    for(const key of o.map.keys())if(!updates.has(key))removes.add(key);
    const changed=new Map();
    for(const [key,row] of updates)if(!sameRecord(row,o.map.get(key))){changed.set(key,row);writes+=row.bytes;}
    updates=changed;
   }
   mark(delta?'current-serialize-delta':fullFence?'current-serialize-limited-write':'current-serialize-base',t,{bytes:writes,records:updates.size,rows:delta?.rows??null});
  }
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(['state','pages'],'readwrite'),st=tx.objectStore('state'),rs=tx.objectStore('pages');
   const fetched=st.get('save'),gen=st.get('generation');let why;
   const abort=e=>{why=e;tx.abort();};
   function queue(){
    try{
     if(!head||!delta&&!fullFence)rs.clear();
     for(const key of removes)rs.delete(key);
     for(const [key,r] of updates)rs.put(r,key);
     if(head)st.put(head,'save');else st.delete('save');
     st.put(n,'generation');
     faults.beforeCommit?.({slot,transaction:tx});
    }catch(e){abort(e);}
   }
   gen.onsuccess=()=>{
    try{
     const current=fetched.result,version=gen.result??0;checkHead(current,version);
     ensure(sameToken(current?.token??null,expected)&&version===observed.generation&&same(current,observed.head),'STALE','Native revision changed before write');
     if(!o){queue();return;}
     if(o.legacy){
      const old=rs.getAll(),oldKeys=rs.getAllKeys();
      oldKeys.onsuccess=()=>{try{
       ensure(same(oldKeys.result,o.legacy.keys)&&old.result.length===o.legacy.data.length&&
        old.result.every((value,i)=>oldPageSame(o.legacy.data[i],value)),'STALE','Legacy bytes changed before migration');
       queue();
      }catch(e){abort(e);}};return;
     }
     if(fullFence){
      const t=performance.now(),old=rs.getAll(),keys=rs.getAllKeys();
      keys.onsuccess=()=>{try{
       ensure(keys.result.length===o.map.size&&old.result.length===o.map.size&&keys.result.every((key,i)=>
        sameRecord(old.result[i],o.map.get(key))),'STALE','Materialized preimage changed before opening update');
       mark('current-full-write-fence',t,{records:keys.result.length});queue();
      }catch(e){abort(e);}};return;
     }
     const keys=new Set([o.head.witness,...(delta?[...updates.keys(),...removes]:[])]);
     let left=keys.size;
     for(const key of keys){
      const request=rs.get(key);
      request.onsuccess=()=>{
       try{ensure(sameRecord(request.result,o.map.get(key)),'STALE','Current fragment changed before write');
        if(--left===0)queue();}
       catch(e){abort(e);}
      };
     }
    }catch(e){abort(e);}
   };
   tx.onabort=()=>reject(why??tx.error??new WorldError('ABORT','Native update aborted'));tx.onerror=()=>{};
   tx.oncomplete=()=>{
    const record={payload,token:head?.token??null};
    if(payload)registerWorld(payload.world);
    if(delta){
     publishDelta(payload.world,o.payload.world,delta);promoteCommittedIndex(o.payload.world,payload.world);
    }
    if(delta||fullFence){
     for(const key of removes)o.map.delete(key);for(const [k,v] of updates)o.map.set(k,v);
    }
    if(resident&&o&&payload&&Object.isFrozen(payload)&&head.bytes<=maxRetainedRawBytes)
     owned.set(record,{slot,head,map:delta||fullFence?o.map:updates,payload,generation:n});
    try{onCommit?.({slot,namespace:prefix});}catch{}
    mark('current-persisted',start,{revision:head?.token.revision,generation:n,delta:!!delta,fullFence,bytes:writes,fragments:updates.size,logicalBytes:head?.bytes??0});
    mark('writeOwned',start);resolve(record);
   };
  });
 }
 function writeVerified(slot,cap,expected,authority,resident=false){
  const o=claims.get(authority);claims.delete(authority);
  let reviewGeneration;
  if(o)ensure(o.slot===slot&&sameToken(o.head.token,expected),'STALE','Unbound native source');
  else if(authority!==null&&authority!==undefined){
   ensure(Object.keys(authority).length===1&&valid(authority.expectedGeneration),'STALE','Invalid or consumed native source');
   reviewGeneration=authority.expectedGeneration;
  }
  return writeOwned(slot,consumeVerifiedImport(cap),expected,o,resident,reviewGeneration);
 }
 async function write(slot,payload,expected){return writeOwned(slot,payload===null?null:restoreSave(payload),expected,null,false);}
 return Object.freeze({namespace:prefix,read,write,writeVerified,inspect,claimTransactionSource,inspectTransactionSuccessor,
  hasTransactionSource:r=>!closed&&owned.has(r),async backfillSummary(){return false;},
  async close(){closed=true;for(const x of databases.values())try{(await x).close();}catch{}databases.clear();}});
}
