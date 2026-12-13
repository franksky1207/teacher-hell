/** TEST-003 selected-slot checkpoint + atomic, hash-linked journal.
 * External restore still uses the unchanged strict logical V3 reader.
 * No original IDB database is opened by this adapter. */
import {claimCheckedOpening,restoreOwnedText,restoreSave,saveToken,sameToken} from './format.js';
import {consumeVerifiedImport} from './verified-import.js';
import {slotSummary} from './slot-summary.js';
import {ensure,WorldError} from '../runtime/model.js';
import {deltaBetween,applyDelta} from '../runtime/delta.js';
import {promoteCommittedIndex} from '../runtime/commit-index.js';

const equal=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const encoder=new TextEncoder();
const instrument=(stage,t,fields={})=>globalThis.phase26gPerf?.(stage,t,fields);
const auth=(h,n)=>h?[3,h.first,h.last,h.digest,h.last-h.first+1,n]:null;
const digest=async r=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',
 encoder.encode(JSON.stringify([r.generation,r.prev,r.kind,r.body])))),x=>x.toString(16).padStart(2,'0')).join('');
const validCounter=n=>Number.isSafeInteger(n)&&n>=0;
function checkHead(h,g){
 ensure(validCounter(g),'CORRUPT','Invalid native generation');
 if(!h)return;
 ensure(h.token?.generation===g&&h.last===g&&validCounter(h.first)&&h.first<=h.last&&
  typeof h.digest==='string'&&/^[a-f0-9]{64}$/.test(h.digest),'CORRUPT','Invalid native journal head');
}
export function createJournalStorage({factory,namespace,testId,faults={},onCommit,registerWorld,maxRetainedRawBytes=224*1024*1024}){
 ensure(namespace==='test'&&/^[a-zA-Z0-9_-]{1,80}$/.test(testId),'NAMESPACE','Journal only available in isolated test storage');
 const prefix='teacher-hell:test:'+testId+':test003';
 const dbs=new Map(),owned=new WeakMap(),claims=new WeakMap();
 let closed=false;
 function open(slot){
  ensure([1,2,3].includes(slot)&&!closed,'STORAGE','Invalid slot or closed storage');
  if(!dbs.has(slot))dbs.set(slot,new Promise((resolve,reject)=>{
   const request=factory.open(prefix+':slot'+slot,1);
   request.onupgradeneeded=()=>{request.result.createObjectStore('state');request.result.createObjectStore('journal');};
   request.onsuccess=()=>{const db=request.result;if(closed){db.close();reject(new WorldError('STORAGE','Closed while opening'));return;}
    db.onversionchange=()=>{db.close();dbs.delete(slot);};resolve(db);};
   request.onerror=()=>{dbs.delete(slot);reject(request.error);};
  }));
  return dbs.get(slot);
 }
 async function fetch(slot,mode='head'){
  const start=performance.now(),db=await open(slot);
  const v=await new Promise((resolve,reject)=>{
   const tx=db.transaction(['state','journal'],'readonly'),state=tx.objectStore('state'),journal=tx.objectStore('journal');
   const h=state.get('save'),g=state.get('generation');let rr;
   if(mode==='all')rr=journal.getAll();
   if(mode==='tail')h.onsuccess=()=>{if(h.result&&validCounter(h.result.last))rr=journal.get(h.result.last);};
   tx.oncomplete=()=>resolve({head:h.result,generation:g.result??0,data:rr?.result});
   tx.onabort=()=>reject(tx.error??new WorldError('ABORT','Read aborted'));tx.onerror=()=>{};
  });
  checkHead(v.head,v.generation);
  const bytes=Array.isArray(v.data)?v.data.reduce((n,r)=>n+(r?.bytes??0),0):v.data?.bytes??0;
  instrument('journal-native-read',start,{mode,bytes});return v;
 }
 async function inspect(slot,{verifyPages=false,readView=false}={}){
  const start=performance.now(),{head,generation,data}=await fetch(slot,verifyPages?'tail':'head');
  let summary=head?undefined:null;
  if(verifyPages&&head&&data&&data.hash===head.digest&&await digest(data)===head.digest)summary=head.summary;
  instrument('input-inspect',start);
  return {token:head?.token??null,generation,summary,...(readView?{authority:auth(head,generation)}:{})};
 }
 async function read(slot,{readView=false,transactionSource=false}={}){
  const start=performance.now(),{head,generation,data}=await fetch(slot,'all');
  if(!head){ensure(data.length===0,'CORRUPT','Orphan journal records');instrument('input-read',start);return {payload:null,token:null};}
  ensure(data.length===head.last-head.first+1,'CORRUPT','Missing journal record');
  let prev=null,value;
  // Strict cold recovery: verify every stored link and reconstruct into new
  // ownership. Normal commits only read and compare the authoritative tail.
  const hashes=await Promise.all(data.map(digest));
  for(let i=0;i<data.length;i++){
   const r=data[i],k=i===0?'base':'delta';
   ensure(r.generation===head.first+i&&r.kind===k&&r.prev===prev&&r.hash===hashes[i]&&
    typeof r.body==='string'&&Number.isSafeInteger(r.bytes)&&r.bytes>=0,'CORRUPT','Journal link or bytes changed');
   const parsed=JSON.parse(r.body);
   value=i===0?parsed:applyDelta(value,parsed);
   prev=r.hash;
  }
  ensure(prev===head.digest,'CORRUPT','Journal tail is not the authoritative one');
  let projectSummer;
  const startRestore=performance.now();
  const payload=await restoreOwnedText(()=>JSON.stringify(value),{transactionSource:transactionSource&&!readView,
    ...(readView?{onVerifiedSummer:x=>{projectSummer=x;}}:{})});
  instrument('journal-cold-restore',startRestore,{records:data.length});
  const token=saveToken({generation,payload});ensure(sameToken(token,head.token),'CORRUPT','V3 identity and head differ');
  registerWorld(payload.world);
  const authority=auth(head,generation),record={payload,token,...(readView?{authority}:{}),...(projectSummer?{projectSummer}:{})};
  if(transactionSource&&!readView)owned.set(record,{slot,head,tail:data.at(-1),payload});
  instrument('input-read',start);
  return record;
 }
 function claimTransactionSource(slot,record,live){
  const o=owned.get(record);owned.delete(record);
  if(!o)return null;
  ensure(!closed&&o.slot===slot&&record.payload===o.payload&&sameToken(record.token,live.token)&&
   equal(live.authority,auth(o.head,o.head.last))&&live.generation===o.head.last,'STALE','Native journal lease changed');
  const openingClaim=claimCheckedOpening(record.payload);
  const cap=Object.freeze({openingClaim});
  claims.set(cap,o);return cap;
 }
 async function inspectTransactionSuccessor(slot,record){
  const start=performance.now(),o=owned.get(record),v=await fetch(slot,'tail');
  ensure(!closed&&o?.slot===slot&&equal(o.head,v.head)&&equal(o.tail,v.data),'STALE','Journal tail changed');
  instrument('input-inspectTransactionSuccessor',start);
  return {token:v.head.token,generation:v.generation,authority:auth(v.head,v.generation)};
 }
 async function writeOwned(slot,payload,expected,o,resident){
  const start=performance.now(),db=await open(slot);
  let computed=null;
  const observed=o?{head:o.head,generation:o.head.last}:await fetch(slot);
  const n=observed.generation+1;
  ensure(validCounter(n),'VERSION','Journal generation exhausted');
  if(payload){
   const delta=!!(o&&payload.opening===o.payload.opening&&Object.isFrozen(payload));
   const tick=performance.now();
   const p=delta?deltaBetween(o.payload,payload,{ledger:true}):null;
   const body=JSON.stringify(delta?p.edits:payload);
   const row={generation:n,prev:delta?observed.head.digest:null,kind:delta?'delta':'base',body,bytes:encoder.encode(body).length};
   row.hash=await digest(row);
   const token=saveToken({generation:n,payload}),summary=slotSummary(payload),first=delta?observed.head.first:n;
   const head={token,first,last:n,digest:row.hash,summary,bytes:row.bytes};
   computed={row,head,delta};
   instrument(delta?'journal-serialize-delta':'journal-serialize-base',tick,{bytes:row.bytes,paths:p?.edits.length??null,visited:p?.visited??null});
  }
  const result=await new Promise((resolve,reject)=>{
   const tx=db.transaction(['state','journal'],'readwrite'),state=tx.objectStore('state'),j=tx.objectStore('journal');
   const current=state.get('save'),g=state.get('generation');let tail,why;
   const abort=e=>{why=e;tx.abort();};
   function queue(){
    try{
     const h=current.result,k=g.result??0;checkHead(h,k);
     ensure(sameToken(h?.token??null,expected)&&k===observed.generation&&equal(h,observed.head),'STALE','Slot changed before commit');
     if(o)ensure(equal(tail?.result,o.tail),'STALE','Authoritative tail bytes changed before commit');
     if(!computed||!computed.delta)j.clear();
     if(computed){j.add(computed.row,n);state.put(computed.head,'save');}
     else state.delete('save');
     state.put(n,'generation');
     faults.beforeCommit?.({slot,transaction:tx});
    }catch(e){abort(e);}
   }
   g.onsuccess=()=>{if(o){tail=j.get(o.head.last);tail.onsuccess=queue;}else queue();};
   tx.onabort=()=>reject(why??tx.error??new WorldError('ABORT','Native delta write aborted'));tx.onerror=()=>{};
   tx.oncomplete=()=>{
    const saved={payload,token:computed?.head.token??null};
    if(resident&&o&&payload&&Object.isFrozen(payload)&&computed.row.bytes<=maxRetainedRawBytes)
     owned.set(saved,{slot,head:computed.head,tail:computed.row,payload});
    if(payload)registerWorld(payload.world);
    if(o&&computed?.delta)promoteCommittedIndex(o.payload.world,payload.world);
    try{onCommit?.({slot,namespace:prefix});}catch{}
    instrument('journal-persisted',start,{revision:saved.token?.revision,generation:n,bytes:computed?.row.bytes??0,delta:computed?.delta??false});
    instrument('writeOwned',start);
    resolve(saved);
   };
  });
  return result;
 }
 function writeVerified(slot,cap,expected,authority,resident=false){
  const o=claims.get(authority);claims.delete(authority);
  if(authority)ensure(o?.slot===slot&&sameToken(o.head.token,expected),'STALE','Unbound journal proposal');
  return writeOwned(slot,consumeVerifiedImport(cap),expected,o,resident);
 }
 async function write(slot,payload,expected){return writeOwned(slot,payload===null?null:restoreSave(payload),expected,null,false);}
 return Object.freeze({namespace:prefix,read,write,writeVerified,inspect,claimTransactionSource,inspectTransactionSuccessor,
  hasTransactionSource:r=>!closed&&owned.has(r),async backfillSummary(){return false;},
  async close(){closed=true;for(const c of dbs.values())try{(await c).close();}catch{}dbs.clear();}});
}
