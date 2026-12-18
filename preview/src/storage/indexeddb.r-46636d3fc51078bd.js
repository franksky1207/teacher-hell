/** Platform adapter. Each slot has its own DB, so large transactions cannot lock other slots.
 * A permanent generation record survives deletion to prevent stale-token ABA writes. */
import { claimCheckedOpening, restoreSave, restoreOwnedText, saveToken, sameToken } from "./format.r-46636d3fc51078bd.js";
import { consumeVerifiedImport } from "./verified-import.r-46636d3fc51078bd.js";
import { linkedSlotSummary, readLinkedSlotSummary, slotSummary, slotSummaryDigest } from "./slot-summary.r-46636d3fc51078bd.js";
import { ensure, WorldError } from "../runtime/model.r-46636d3fc51078bd.js";
import {largeSave,portableSaveChunks} from "./save-json-chunks.r-3167398ef2bdbf6b.js";
import {playbackStorageLayout} from "./p23-version.r-46636d3fc51078bd.js";
const validatedWorlds=new WeakSet();
import {createMaterializedStorage} from "./materialized.r-46636d3fc51078bd.js";
export function createIndexedDBStorage(opts){
 // The V5 adapter uses the same per-slot DB and V3 exchange format. Legacy
 // packing remains available to exercises that explicitly test the old physical codec.
 return opts.legacyPages===true?createWholeIndexedDBStorage(opts):createMaterializedStorage({
   ...opts,unpackLegacy:unpackStoredText,registerWorld:w=>validatedWorlds.add(w)});
}
export function requireDurablyValidatedWorld(world){
  ensure(validatedWorlds.has(world),'UNVERIFIED_VIEW','Load and validate the authoritative stored world before reading its projections');
}
// Physical storage v2 wraps a complete logical v3 save. Compression and
// verification run outside IDB transactions. Export/import remain portable JSON.
const PAGE_BYTES=262144;
// An optional transaction witness retains only the already-read compressed
// bytes until CAS, never another logical world. Large/legacy saves simply use
// the ordinary complete opening check.
const MAX_OPENING_WITNESS_BYTES=32*1024*1024;
const MAX_RETAINED_RAW_BYTES=224*1024*1024;
function sameStoredBytePages(expected,actual){
  if(expected.length!==actual.length)return false;
  return expected.every((page,i)=>{
    const other=actual[i];
    if(!(other instanceof Uint8Array)||other.length!==page.length)return false;
    for(let j=0;j<page.length;j++)if(page[j]!==other[j])return false;
    return true;
  });
}
const physicalLink=head=>[head?.format??null,head?.codec??null,head?.rawBytes??null,head?.sha256??null,head?.chunkCount??null];
// A view lease is never a save, a CAS credential, or a replacement for the
// first strict read. Only current physical headers can support a lease.
function viewAuthority(head,counter,count){
  if(counter!==head?.token?.generation||head?.format!==2||head.codec!=='gzip'||
     !Number.isSafeInteger(head.rawBytes)||head.rawBytes<=0||!(/^[0-9a-f]{64}$/).test(head.sha256??'')||
     !Number.isSafeInteger(count)||count<=0||count!==head.chunkCount)return null;
  return physicalLink(head);
}
async function pageDigest(pages){
  // SubtleCrypto needs a contiguous buffer, but a Blob then arrayBuffer would also retain a full Blob copy.
  const bytes=new Uint8Array(pages.reduce((size,page)=>size+page.byteLength,0));
  let cursor=0;for(const page of pages){bytes.set(page,cursor);cursor+=page.byteLength;}
  return Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
const codecAvailable=()=>typeof globalThis.CompressionStream==='function'&&typeof globalThis.DecompressionStream==='function'&&!!globalThis.crypto?.subtle;
export async function packStoredText(text){
  // Older engines retain the original format; never write a codec they cannot read.
  if(!codecAvailable()){
    const pages=[];for(let i=0;i<text.length;i+=PAGE_BYTES)pages.push(text.slice(i,i+PAGE_BYTES));
    return {pages,metadata:{chunkCount:pages.length}};
  }
  function* chunks(){
    for(let i=0;i<text.length;){
      let end=Math.min(i+PAGE_BYTES,text.length);
      const last=text.charCodeAt(end-1);
      if(end<text.length&&last>=0xd800&&last<=0xdbff)end--;
      yield text.slice(i,end);i=end;
    }
  }
  return packGzipChunks(chunks());
}
// Physical encoding only; callers must still use the strictly validated write path.
export function packStoredPayload(payload){
  return largeSave(payload)&&codecAvailable()?
    packGzipChunks(portableSaveChunks(payload)):packStoredText(JSON.stringify(payload));
}
async function packGzipChunks(chunks){
  let rawBytes=0;
  const encoder=new TextEncoder(),source=new ReadableStream({pull(controller){
    const {value,done}=chunks.next();
    if(done){controller.close();return;}
    const bytes=encoder.encode(value);rawBytes+=bytes.length;controller.enqueue(bytes);
  },cancel(){chunks.return?.();}}),pages=[];
  let pending=new Uint8Array(PAGE_BYTES),used=0;
  const reader=source.pipeThrough(new globalThis.CompressionStream('gzip')).getReader();
  try{for(;;){const {done,value:bytes}=await reader.read();if(done)break;
    for(let i=0;i<bytes.length;){const count=Math.min(PAGE_BYTES-used,bytes.length-i);pending.set(bytes.subarray(i,i+count),used);used+=count;i+=count;
      if(used===PAGE_BYTES){pages.push(pending);pending=new Uint8Array(PAGE_BYTES);used=0;}
    }
  }}finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  if(used)pages.push(pending.slice(0,used));
  return {pages,metadata:{format:2,codec:'gzip',rawBytes,sha256:await pageDigest(pages),chunkCount:pages.length}};
}
async function verifyStoredPages(head,pages){
  ensure(Number.isSafeInteger(head.chunkCount)&&head.chunkCount>0&&head.chunkCount===pages.length,'CORRUPT','Missing save pages');
  if(head.format===undefined){ensure(pages.every(p=>typeof p==='string'),'CORRUPT','Invalid legacy pages');return;}
  ensure(head.format===2&&head.codec==='gzip','VERSION','Unsupported physical save format/codec');
  ensure(Number.isSafeInteger(head.rawBytes)&&head.rawBytes>0&&typeof head.sha256==='string'&&/^[0-9a-f]{64}$/.test(head.sha256)&&pages.every(p=>p instanceof Uint8Array&&p.length>0&&p.length<=PAGE_BYTES),'CORRUPT','Invalid compressed metadata/pages');
  ensure(typeof globalThis.DecompressionStream==='function'&&globalThis.crypto?.subtle,'CODEC','This browser cannot decompress this save; use a supported browser');
  ensure(await pageDigest(pages)===head.sha256,'CORRUPT','Compressed save checksum differs');
}
export async function unpackStoredText(head,pages){
  await verifyStoredPages(head,pages);
  if(head.format===undefined)return pages.join('');
  let index=0,total=0;const decoder=new TextDecoder('utf-8',{fatal:true}),parts=[];
  const source=new ReadableStream({pull(controller){if(index===pages.length)controller.close();else controller.enqueue(pages[index++]);}});
  const reader=source.pipeThrough(new globalThis.DecompressionStream('gzip')).getReader();
  try{
    for(;;){const {done,value:bytes}=await reader.read();if(done)break;
      total+=bytes.length;ensure(total<=head.rawBytes,'CORRUPT','Save expands beyond declared size');parts.push(decoder.decode(bytes,{stream:true}));
    }
    parts.push(decoder.decode());
  }catch(error){throw new WorldError('CORRUPT','Damaged compressed save: '+error.message);}
  finally{await reader.cancel().catch(()=>{});reader.releaseLock();}
  ensure(total===head.rawBytes,'CORRUPT','Expanded save size differs');return parts.join('');
}
function createWholeIndexedDBStorage({factory,namespace,testId, faults={},onCommit,maxRetainedRawBytes=MAX_RETAINED_RAW_BYTES}) {
  ensure(factory&&typeof factory.open==='function','STORAGE','IndexedDB unavailable');
  ensure(['player','development','test'].includes(namespace),'NAMESPACE','Explicit storage namespace required');
  ensure(namespace!=='test'||(typeof testId==='string'&&/^[a-zA-Z0-9_-]{1,80}$/.test(testId)),'NAMESPACE','Unique test namespace required');
  const prefix=`teacher-hell:${namespace}${namespace==='test'?':'+testId:''}:v1`;
  const connections=new Map(),verifiedReads=new WeakMap(),transactionReads=new WeakMap(),transactionClaims=new WeakMap();let closed=false;
  function open(slot){
    ensure([1,2,3].includes(slot),'SLOT','Only slots 1, 2, 3 exist');ensure(!closed,'STORAGE','Storage closed');
    if(!connections.has(slot))connections.set(slot,new Promise((resolve,reject)=>{
      let rejected=false;const request=factory.open(`${prefix}:slot${slot}`,1);
      request.onupgradeneeded=()=>{request.result.createObjectStore('state');request.result.createObjectStore('pages');};
      request.onerror=()=>{connections.delete(slot);reject(request.error);};
      request.onblocked=()=>{rejected=true;connections.delete(slot);reject(new WorldError('BLOCKED','Close older tabs before opening storage'));};
      request.onsuccess=()=>{const db=request.result;if(closed||rejected){db.close();reject(new WorldError('STORAGE','Storage closed'));return;}db.onversionchange=()=>{db.close();connections.delete(slot);};resolve(db);};
    }));
    return connections.get(slot);
  }
  async function read(slot,{readView=false,transactionSource=false}={}){
    const db=await open(slot);
    const record=await new Promise((resolve,reject)=>{
      const tx=db.transaction(['state','pages'],'readonly'),state=tx.objectStore('state'),head=state.get('save'),counter=state.get('generation'),pages=tx.objectStore('pages').getAll();
      tx.oncomplete=()=>resolve({head:head.result,counter:counter.result,pages:pages.result});tx.onabort=()=>reject(tx.error??new WorldError('ABORT','Read aborted'));tx.onerror=()=>{};
    });
    ensure(record.counter===undefined||Number.isSafeInteger(record.counter)&&record.counter>=0,'CORRUPT','Unreadable slot generation');
    if(!record.head){ensure(record.pages.length===0,'CORRUPT','Orphan save pages');return {payload:null,token:null};}
    ensure(record.head.layout===undefined,'VERSION','Legacy page adapter cannot read a native materialized slot');
    ensure(record.counter===undefined||record.counter===record.head.token?.generation,'CORRUPT','Slot generation disagrees with save metadata');
    const authority=(readView||transactionSource)?viewAuthority(record.head,record.counter,record.pages.length):null;
    const canWitness=transactionSource&&!readView&&authority&&record.pages.length*PAGE_BYTES<=MAX_OPENING_WITNESS_BYTES;
    const witnessPages=canWitness?record.pages:null;
    let projectSummer;
    const payload=await restoreOwnedText(async()=>{
      const unpacking=unpackStoredText(record.head,record.pages);
      record.pages=null;
      return unpacking;
    },{transactionSource:transactionSource&&!readView&&!!authority,
      retainAcademic:!transactionSource&&readView&&!!authority?'readOnly':(transactionSource&&!readView&&!!authority),
      ...(readView?{onVerifiedSummer:view=>{projectSummer=view;}}:{})}),token=saveToken({generation:record.head.token?.generation,payload});
    ensure(sameToken(token,record.head.token),'CORRUPT','Save metadata disagrees with world');
    const result={payload,token,...(readView?{authority}:{}),...(projectSummer?{projectSummer}:{})};
    validatedWorlds.add(payload.world);
    if(transactionSource&&!readView&&authority)
      transactionReads.set(result,{slot,world:payload.world,rules:payload.world.versions.rules,token:structuredClone(token),authority:Object.freeze(authority),witnessPages});
    const metadata=readLinkedSlotSummary(token,record.head.slotSummary),physical=physicalLink(record.head);
    if(record.counter===token.generation&&record.head.format===2&&(!metadata||await slotSummaryDigest(metadata,physical)!==record.head.slotSummary.digest))
      verifiedReads.set(result,{slot,token:structuredClone(token),summary:slotSummary(payload),physical});
    return result;
  }

  // Metadata-only inspection lets a confirmed backup replace an unreadable payload.
  // This does not return or install an unvalidated world.
  async function inspect(slot,{verifyPages=false,readView=false}={}){
    const db=await open(slot),record=await new Promise((resolve,reject)=>{
      const tx=db.transaction(['state','pages'],'readonly'),states=tx.objectStore('state'),store=tx.objectStore('pages');
      const r=states.get('save'),generation=states.get('generation'),count=store.count();let pages;
      r.onsuccess=()=>{
        const head=r.result;
        if(verifyPages&&head?.format===2&&readLinkedSlotSummary(head.token,head.slotSummary))pages=store.getAll();
      };
      tx.oncomplete=()=>resolve({head:r.result,counter:generation.result,count:count.result,pages:pages?.result});tx.onabort=()=>reject(tx.error??new WorldError('ABORT','Inspection aborted'));tx.onerror=()=>{};
    });
    const {head,count,counter,pages}=record,generation=counter===undefined?0:counter;
    ensure(head?.layout===undefined,'VERSION','Legacy page adapter cannot inspect a native materialized slot');
    ensure(Number.isSafeInteger(generation)&&generation>=0,'CORRUPT','Unreadable slot generation');
    if(!head){ensure(count===0,'CORRUPT','Orphan save pages');return {token:null,generation,summary:null};}
    const token=head.token;
    ensure(token&&Number.isSafeInteger(token.generation)&&token.generation>0&&Number.isSafeInteger(token.revision)&&token.revision>=0&&typeof token.careerId==='string'&&typeof token.attemptId==='string','CORRUPT','Unreadable slot metadata; refusing blind overwrite');
    let summary=counter===token.generation&&count>0&&count===head.chunkCount?readLinkedSlotSummary(token,head.slotSummary):undefined;
    if(summary&&await slotSummaryDigest(summary,physicalLink(head))!==head.slotSummary.digest)summary=undefined;
    // Verify the compressed pages without inflating or validating the large world.
    // Plain legacy pages cannot be authenticated at this boundary; use the full read.
    if(summary&&verifyPages){
      if(head.format!==2||!pages)summary=undefined;
      else try{await verifyStoredPages(head,pages);}catch{summary=undefined;}
    }
    return {token:structuredClone(token),generation,summary,...(readView?{authority:viewAuthority(head,counter,count)}:{})};
  }
  async function inspectTransactionSuccessor(slot,record){
    const stored=transactionReads.get(record);
    ensure(!closed&&stored?.slot===slot&&stored.witnessPages,'STALE','No durable transaction witness for this slot');
    const db=await open(slot);
    const live=await new Promise((resolve,reject)=>{
      const tx=db.transaction(['state','pages'],'readonly'),state=tx.objectStore('state');
      const head=state.get('save'),counter=state.get('generation');
      // Bounded by the original witness, including one extra row to detect growth.
      const pages=tx.objectStore('pages').getAll(undefined,stored.witnessPages.length+1);
      tx.oncomplete=()=>resolve({head:head.result,counter:counter.result,pages:pages.result});
      tx.onabort=()=>reject(tx.error??new WorldError('ABORT','Verification read aborted'));tx.onerror=()=>{};
    });
    const authority=viewAuthority(live.head,live.counter,live.pages.length);
    ensure(sameToken(live.head?.token??null,stored.token)&&authority&&
      stored.authority.every((value,i)=>value===authority[i])&&sameStoredBytePages(stored.witnessPages,live.pages),
      'STALE','The retained slot changed; reload the saved career before continuing');
    return {token:structuredClone(stored.token),generation:live.counter,authority};
  }
  // Adapter-local, single-use authority. Identity, revision and attempt are
  // part of the token; the immutable world cannot outlive its checked rule set.
  function claimTransactionSource(slot,record,live){
    const source=transactionReads.get(record);
    transactionReads.delete(record);
    if(!source)return null;
    ensure(!closed&&source.slot===slot&&source.world===record.payload.world&&source.rules===source.world.versions.rules&&
      sameToken(source.token,record.token)&&sameToken(source.token,live.token)&&
      live.generation===source.token.generation&&source.authority.every((v,i)=>v===live.authority?.[i]),
      'STALE','Transaction source no longer matches the slot');
    const openingClaim=source.witnessPages?claimCheckedOpening(record.payload):null;
    const claim=Object.freeze({expectedGeneration:source.token.generation,expectedAuthority:source.authority,openingClaim});
    transactionClaims.set(claim,{slot,token:source.token,pages:openingClaim?source.witnessPages:null});
    return claim;
  }
  async function backfillSummary(slot,record){
    const verified=verifiedReads.get(record);
    if(verified?.slot!==slot||!verified.summary)return false;
    verifiedReads.delete(record);
    const digest=await slotSummaryDigest(verified.summary,verified.physical);if(!digest)return false;
    const db=await open(slot);
    return new Promise((resolve,reject)=>{
      const tx=db.transaction('state','readwrite'),store=tx.objectStore('state'),r=store.get('save'),counter=store.get('generation');let updated=false;
      counter.onsuccess=()=>{
        const head=r.result;
        if(head&&counter.result===verified.token.generation&&sameToken(head.token,verified.token)&&physicalLink(head).every((value,index)=>value===verified.physical[index])){
          const existing=readLinkedSlotSummary(head.token,head.slotSummary);
          if(!existing||head.slotSummary.digest!==digest||JSON.stringify(existing)!==JSON.stringify(verified.summary)){
            store.put({...head,slotSummary:linkedSlotSummary(verified.token,verified.summary,digest)},'save');updated=true;
          }
        }
      };
      tx.oncomplete=()=>resolve(updated);tx.onabort=()=>reject(tx.error??new WorldError('ABORT','Summary backfill aborted'));tx.onerror=()=>{};
    });
  }
  async function write(slot,payload,expectedToken){
    // The untrusted input path still checks the entire formal logical save.
    return writeOwned(slot,payload===null?null:restoreSave(payload),expectedToken);
  }
  function writeVerified(slot,capsule,expectedToken,options={},resident=false){
    const source=transactionClaims.get(options);
    transactionClaims.delete(options);
    const {expectedGeneration,expectedAuthority}=options;
    if(expectedAuthority)ensure(!closed&&source?.slot===slot&&sameToken(source.token,expectedToken),
      'STALE','Transaction write requires its original slot claim');
    // Unforgeable, one-use proof of v3 validation on detached data.
    return writeOwned(slot,consumeVerifiedImport(capsule),expectedToken,expectedGeneration,expectedAuthority,source?.pages,resident&&!!source?.pages);
  }
  async function writeOwned(slot,checked,expectedToken,expectedGeneration,expectedAuthority,witnessPages,retainWitness=false){
    ensure(!playbackStorageLayout(checked),'VERSION','Presentation-journal saves require native materialized storage');
    const packed=checked?await packStoredPayload(checked):null;
    const summary=packed?.metadata.format===2?slotSummary(checked):null;
    const digest=await slotSummaryDigest(summary,physicalLink(packed?.metadata));
    const db=await open(slot);
    return new Promise((resolve,reject)=>{
      const tx=db.transaction(['state','pages'],'readwrite'),store=tx.objectStore('state'),pages=tx.objectStore('pages');let failure,result;
      const abort=error=>{failure=error;tx.abort();};
      tx.oncomplete=()=>{
        // Only this adapter's confirmed IDB commit can arm a successor.
        if(retainWitness&&!closed&&Object.isFrozen(result.payload)&&result.payload.opening&&!result.payload.postGraduation&&
           packed.metadata.format===2&&packed.metadata.rawBytes<=Math.min(MAX_RETAINED_RAW_BYTES,maxRetainedRawBytes)&&
           packed.pages.length*PAGE_BYTES<=MAX_OPENING_WITNESS_BYTES){
          Object.freeze(result.token);Object.freeze(result);
          transactionReads.set(result,{slot,world:result.payload.world,rules:result.payload.world.versions.rules,
            token:result.token,authority:Object.freeze(physicalLink(packed.metadata)),witnessPages:packed.pages});
        }
        try{onCommit?.({slot,namespace:prefix});}catch{/* Notification cannot affect a committed write. */}resolve(result);};tx.onabort=()=>reject(failure??tx.error??new WorldError('ABORT','Write aborted'));tx.onerror=()=>{};
      const r=store.get('save');r.onsuccess=()=>{
        try{
          ensure(r.result?.layout===undefined,'VERSION','Legacy page adapter cannot replace a native materialized slot');
          ensure(sameToken(r.result?.token??null,expectedToken),'STALE','Slot changed in another tab; reload before writing');
          if(expectedAuthority){
            const physical=physicalLink(r.result);
            ensure(expectedAuthority.every((value,i)=>value===physical[i]),'STALE','Physical save source changed before commit');
          }
          const counter=store.get('generation');
          const contents=witnessPages?pages.getAll(undefined,witnessPages.length+1):null,count=!contents&&expectedAuthority?pages.count():null;
          const replace=()=>{
            try{
              if(count)ensure(count.result===expectedAuthority[4],'STALE','Physical save pages changed before commit');
              if(contents)ensure(sameStoredBytePages(witnessPages,contents.result),'STALE','Physical save page bytes changed before commit');
              const previous=counter.result===undefined?0:counter.result,headGeneration=r.result?.token?.generation??0;
              ensure(Number.isSafeInteger(previous)&&previous>=0&&Number.isSafeInteger(headGeneration)&&headGeneration>=0,'CORRUPT','Unreadable storage generation');
              ensure(expectedGeneration===undefined||previous===expectedGeneration,'STALE','Slot generation changed since review; review again');
              const generation=Math.max(previous,headGeneration)+1;ensure(Number.isSafeInteger(generation)&&generation>0,'VERSION','Generation exhausted');
              pages.clear();
              if(checked){const token=saveToken({generation,payload:checked});packed.pages.forEach((chunk,index)=>pages.put(chunk,index));store.put({token,...packed.metadata,...(digest?{slotSummary:linkedSlotSummary(token,summary,digest)}:{})},'save');result={payload:checked,token};}
              else {store.delete('save');result={payload:null,token:null};}
              store.put(generation,'generation');
              // Test-only synchronous fault point, after requests are queued but before commit.
              faults.beforeCommit?.({slot,transaction:tx});
            }catch(error){abort(error);}
          };
          if(contents)contents.onsuccess=replace;else if(count)count.onsuccess=replace;else counter.onsuccess=replace;
        }catch(error){abort(error);}
      };
    });
  }
  return Object.freeze({namespace:prefix,read,write,writeVerified,inspect,backfillSummary,claimTransactionSource,inspectTransactionSuccessor,hasTransactionSource:record=>!closed&&transactionReads.has(record),async close(){closed=true;for(const connection of connections.values())try{(await connection).close();}catch{}connections.clear();}});
}
