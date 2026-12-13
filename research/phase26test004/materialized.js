// TEST-004: one current revision; no replayable transaction journal.
import {claimCheckedOpening,restoreMaterializedV3,restoreSave,saveToken,sameToken} from './format.js';
import {consumeVerifiedImport} from './verified-import.js';
import {slotSummary} from './slot-summary.js';
import {ensure,WorldError} from '../runtime/model.js';
import {promoteCommittedIndex,primeCommitIndex} from '../runtime/commit-index.js';
import {split,recordChanges,assemble} from '../runtime/columns.js';
import {beginValidation,publishDelta} from '../runtime/recorded-delta.js';

const zero=0n, same=(a,b)=>JSON.stringify(a)===JSON.stringify(b), valid=n=>Number.isSafeInteger(n)&&n>=0;
const encoder=new TextEncoder(), mark=(k,t,x={})=>globalThis.phase26gPerf?.(k,t,x);
async function digest(key,body){
 const hashed=await crypto.subtle.digest('SHA-256',encoder.encode(key+'\0'+body));
 return BigInt('0x'+Array.from(new Uint8Array(hashed),x=>x.toString(16).padStart(2,'0')).join(''));
}
const print=x=>x.toString(16).padStart(64,'0');
const auth=(h,n)=>h?[4,h.nonce,h.last,h.digest,h.count,n]:null;
function checkHead(h,n){
 ensure(valid(n),'CORRUPT','Invalid save generation');
 if(h)ensure(h.last===n&&h.token?.generation===n&&valid(h.count)&&h.count>0&&
  typeof h.nonce==='string'&&/^[a-f\d]{64}$/.test(h.digest),'CORRUPT','Invalid materialized head');
}
export function createMaterializedStorage({factory,namespace,testId,faults={},onCommit,registerWorld,maxRetainedRawBytes=224*1024*1024}){
 ensure(namespace==='test'&&/^[a-zA-Z0-9_-]{1,80}$/.test(testId),'NAMESPACE','Materialized storage runs only on test slots');
 const prefix='teacher-hell:test:'+testId+':test004';
 const databases=new Map(),owned=new WeakMap(),claims=new WeakMap();
 let closed=false;
 function open(slot){
  ensure([1,2,3].includes(slot)&&!closed,'STORAGE','Invalid slot or closed storage');
  if(!databases.has(slot))databases.set(slot,new Promise((yes,no)=>{
   const q=factory.open(prefix+':slot'+slot,1);
   q.onupgradeneeded=()=>{q.result.createObjectStore('state');q.result.createObjectStore('records');};
   q.onsuccess=()=>{const db=q.result;if(closed){db.close();no(new WorldError('STORAGE','Closed'));return;}db.onversionchange=()=>{db.close();databases.delete(slot);};yes(db);};
   q.onerror=()=>{databases.delete(slot);no(q.error);};
  }));
  return databases.get(slot);
 }
 async function fetch(slot,{all=false,recordKey=null}={}){
  const t=performance.now(),db=await open(slot);
  const out=await new Promise((yes,no)=>{
   const tx=db.transaction(['state','records'],'readonly'),s=tx.objectStore('state'),r=tx.objectStore('records');
   const head=s.get('save'),generation=s.get('generation');
   const data=all?r.getAll():recordKey===null?null:r.get(recordKey);
   tx.oncomplete=()=>yes({head:head.result,generation:generation.result??0,data:data?.result});
   tx.onabort=()=>no(tx.error??new WorldError('ABORT','Native current read aborted'));tx.onerror=()=>{};
  });
  checkHead(out.head,out.generation);
  mark('current-idb-read',t,{mode:all?'all-current-records':recordKey===null?'head':'witness',
    bytes:Array.isArray(out.data)?out.data.reduce((a,b)=>a+(b?.bytes??0),0):out.data?.bytes??0,records:Array.isArray(out.data)?out.data.length:null});
  return out;
 }
 async function inspect(slot,{verifyPages=false,readView=false}={}){
  const start=performance.now(),{head,generation}=await fetch(slot);
  // Slot menu previews are linked to the current token; don't full-read for
  // a title. Selecting the slot validates the loaded records before play.
  mark('input-inspect',start);
  return {token:head?.token??null,generation,summary:verifyPages?(head?.summary??null):undefined,
   ...(readView?{authority:auth(head,generation)}:{})};
 }
 async function read(slot,{readView=false,transactionSource=false}={}){
  const start=performance.now(),{head,generation,data}=await fetch(slot,{all:true});
  if(!head){ensure(data.length===0,'CORRUPT','Orphan current records');mark('input-read',start);return {payload:null,token:null};}
  ensure(data.length===head.count,'CORRUPT','Current record count does not agree with head');
  const t=performance.now();
  const checks=await Promise.all(data.map(async r=>{
   ensure(typeof r.key==='string'&&typeof r.body==='string'&&valid(r.bytes)&&encoder.encode(r.body).length===r.bytes,'CORRUPT','Bad fragment payload');
   const value=await digest(r.key,r.body);
   ensure(print(value)===r.hash,'CORRUPT','Materialized fragment differs');return value;
  }));
  ensure(print(checks.reduce((a,b)=>a^b,zero))===head.digest,'CORRUPT','Materialized set differs from head');
  mark('current-integrity',t,{records:data.length});
  const dec=performance.now();
  let values;
  try{values=assemble(data);}catch(e){throw new WorldError('CORRUPT','Invalid current fragment order: '+e.message);}
  mark('current-decode',dec,{records:data.length,journalReplayed:0});
  const indexStart=performance.now(),map=new Map(data.map(x=>[x.key,x]));
  mark('current-fragment-index',indexStart,{records:data.length});
  let projectSummer;const chk=performance.now();
  const payload=restoreMaterializedV3(values,{transactionSource:transactionSource&&!readView,
   ...(readView?{onVerifiedSummer:x=>{projectSummer=x;}}:{})});
  values=null;
  mark('current-strict-readback',chk,{records:data.length,journalReplayed:0});
  const token=saveToken({generation,payload});ensure(sameToken(token,head.token),'CORRUPT','Identity differs from native head');
  registerWorld(payload.world);
  const record={payload,token,...(readView?{authority:auth(head,generation)}:{}),...(projectSummer?{projectSummer}:{})};
  if(transactionSource&&!readView){const indexStart=performance.now();primeCommitIndex(payload.world);
   mark('current-commit-index',indexStart);owned.set(record,{slot,head,map,payload});}
  mark('input-read',start);return record;
 }
 function claimTransactionSource(slot,record,live){
  const o=owned.get(record);owned.delete(record);
  if(!o)return null;
  ensure(!closed&&o.slot===slot&&record.payload===o.payload&&sameToken(record.token,live.token)&&
   same(live.authority,auth(o.head,o.head.last))&&live.generation===o.head.last,'STALE','Current lease changed');
  const cap=Object.freeze({openingClaim:claimCheckedOpening(record.payload)});claims.set(cap,o);return cap;
 }
 async function inspectTransactionSuccessor(slot,record){
  const start=performance.now(),o=owned.get(record),v=await fetch(slot,{recordKey:o?.head.witness??null});
  ensure(!closed&&o?.slot===slot&&same(o.head,v.head)&&same(o.map.get(o.head.witness),v.data),'STALE','Current head witness changed');
  mark('input-inspectTransactionSuccessor',start);
  return {token:v.head.token,generation:v.generation,authority:auth(v.head,v.generation)};
 }
 async function writeOwned(slot,payload,expected,o,resident){
  const start=performance.now(),db=await open(slot),observed=o?{head:o.head,generation:o.head.last}:await fetch(slot);
  const n=observed.generation+1;ensure(valid(n),'VERSION','Current generation exhausted');
  let head=null,delta=null,updates=new Map(),removes=new Set(),writes=0;
  if(payload){
   const t=performance.now();
   const witness=o&&payload.opening===o.payload.opening?beginValidation(payload.world,o.payload.world):null;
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
   const rows=await Promise.all([...updates].map(async([key,v])=>{
    const body=JSON.stringify(v);ensure(typeof body==='string','CORRUPT','Cannot serialize current fragment');
    const hash=print(await digest(key,body));return {key,body,hash,bytes:encoder.encode(body).length};
   }));
   updates=new Map(rows.map(r=>[r.key,r]));
   for(const row of rows){
    const old=delta?o.map.get(row.key):null;
    if(old){total^=BigInt('0x'+old.hash);bytes-=old.bytes;}else count++;
    total^=BigInt('0x'+row.hash);bytes+=row.bytes;writes+=row.bytes;
   }
   ensure(valid(count)&&count>0&&valid(bytes),'CORRUPT','Invalid fragment manifest');
   const token=saveToken({generation:n,payload}),summary=slotSummary(payload);
   const witnessKey=updates.keys().next().value??o.head.witness;
   head={last:n,token,nonce:crypto.randomUUID(),digest:print(total),count,bytes,summary,witness:witnessKey};
   mark(delta?'current-serialize-delta':'current-serialize-base',t,{bytes:writes,records:updates.size,rows:delta?.rows??null});
  }
  return new Promise((resolve,reject)=>{
   const tx=db.transaction(['state','records'],'readwrite'),st=tx.objectStore('state'),rs=tx.objectStore('records');
   const fetched=st.get('save'),gen=st.get('generation');let why;
   const abort=e=>{why=e;tx.abort();};
   function queue(){
    try{
     if(!head||!delta)rs.clear();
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
     const keys=new Set([o.head.witness,...(delta?[...updates.keys(),...removes]:[])]);
     let left=keys.size;
     for(const key of keys){
      const request=rs.get(key);
      request.onsuccess=()=>{
       try{ensure(same(request.result,o.map.get(key)),'STALE','Current fragment changed before write');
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
     for(const key of removes)o.map.delete(key);for(const [k,v] of updates)o.map.set(k,v);
    }
    if(resident&&o&&payload&&Object.isFrozen(payload)&&head.bytes<=maxRetainedRawBytes)
     owned.set(record,{slot,head,map:delta?o.map:updates,payload});
    try{onCommit?.({slot,namespace:prefix});}catch{}
    mark('current-persisted',start,{revision:head?.token.revision,generation:n,delta:!!delta,bytes:writes,fragments:updates.size,logicalBytes:head?.bytes??0});
    mark('writeOwned',start);resolve(record);
   };
  });
 }
 function writeVerified(slot,cap,expected,authority,resident=false){
  const o=claims.get(authority);claims.delete(authority);
  if(authority)ensure(o?.slot===slot&&sameToken(o.head.token,expected),'STALE','Unbound native source');
  return writeOwned(slot,consumeVerifiedImport(cap),expected,o,resident);
 }
 async function write(slot,payload,expected){return writeOwned(slot,payload===null?null:restoreSave(payload),expected,null,false);}
 return Object.freeze({namespace:prefix,read,write,writeVerified,inspect,claimTransactionSource,inspectTransactionSuccessor,
  hasTransactionSource:r=>!closed&&owned.has(r),async backfillSummary(){return false;},
  async close(){closed=true;for(const x of databases.values())try{(await x).close();}catch{}databases.clear();}});
}
