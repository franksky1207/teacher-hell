import {projectArchivedSlot} from "./archived-slot-view.r-2e067b9b1711157f.js";
import {projectionCost,READ_PROJECTION_LIMIT} from "./save-reading-session.r-2e067b9b1711157f.js";
import {readFormalEndingSequenceFromStoredWorld} from "./phase22-ending-sequence.r-2e067b9b1711157f.js";
import {packPeopleHistories,projectPhase20PeopleFromStoredWorld} from "./phase20-people.r-2e067b9b1711157f.js";
import {projectNotebookTeacher} from "./notebook-teacher.r-2e067b9b1711157f.js";
import {tgCurrentCareerReservation} from "../src/runtime/tg-career-state.r-2e067b9b1711157f.js";
import {loadTgCareerResultSource} from "../src/runtime/tg-career-result.r-2e067b9b1711157f.js";
/** Existing saved-session operations and read projections off the rendering thread. */
import {createIndexedDBStorage} from "../src/storage/indexeddb.r-2e067b9b1711157f.js";
import {rememberNames,readNameMemory} from '../src/storage/name-memory.js';
import {preferUnusedOpeningNames,generatedGivenNames} from '../src/runtime/opening-name-memory.js';
import {createStoredSession} from "../src/storage/session.r-2e067b9b1711157f.js";
import {reviewDamagedSlotBackup,restoreDamagedSlotBackup} from "./save-recovery-worker.r-2e067b9b1711157f.js";
import {assessSaveWrite} from "./save-write-reconcile.r-2e067b9b1711157f.js";
import {sameToken,createSave,encodeSave} from "../src/storage/format.r-2e067b9b1711157f.js";
import {academicReplayForStoredNotebook,projectStoredAcademicReading,storedAcademicReadingContext,projectNotebookAcademicsFromStoredWorld} from "./notebook-academics.r-2e067b9b1711157f.js";
import {projectPhase20JournalFromStoredWorld} from "./phase20-journal.r-2e067b9b1711157f.js";
import {projectNotebookReviews} from "./notebook-reviews.r-2e067b9b1711157f.js";
import {projectPhase20CareerView} from "./phase20-career-view.r-2e067b9b1711157f.js";
import {slotSummary} from "../src/storage/slot-summary.r-2e067b9b1711157f.js";
import {summerState} from "../src/storage/summer.r-2e067b9b1711157f.js";
import {prepareVerifiedImport} from "../src/storage/verified-import.r-2e067b9b1711157f.js";
import {canStageJSONBackup} from "../src/storage/backup-compression.r-2e067b9b1711157f.js";
import {largeSave} from "../src/storage/save-json-chunks.r-3167398ef2bdbf6b.js";
import {blobFromRestoredSave,gzipBlobFromRestoredSave} from "./save-export-blob.r-2e067b9b1711157f.js";

import {displayProjectionCache,READ_PRIME_DELAY_MS,READ_WORLD_LIMIT_MS,READ_PROJECTION_IDLE_MS,storageAuthorityMatches} from "./save-reading-session.r-2e067b9b1711157f.js";

let resident=null,review=null,reviewTimer,busy=false,transactionOwner=null,transactionTimer;
const TRANSACTION_IDLE_MS=45_000;
const memoryHint=Number(self.navigator?.deviceMemory);
const maxRetainedRawBytes=(memoryHint>0&&memoryHint<4?48:memoryHint>=4&&memoryHint<8?96:224)*1024*1024;
async function releaseTransactionOwner(){
 clearTimeout(transactionTimer);
 const owner=transactionOwner;transactionOwner=null;
 await owner?.storage.close();
}
const channel=typeof BroadcastChannel==='function'?new BroadcastChannel('teacher-hell:save-commit'):null;
const stale=()=>Object.assign(Error('存檔已在其他頁面更新，請重新讀取'),{code:'STALE'});
const fixedViews=['academic-context','teacher','events','people','classSummary','career','reviews','ending'];
// The journal has a plain, disclosure-filtered presentation contract.
// Pack its repeated text/entry keys as well as academic input, rather than
// enlarge the cache at the expense of the formal ending.
const rememberProjection=(owner,key,value)=>owner.views.put(key,key==='events'?JSON.stringify(value):value);
const cachedProjection=(owner,key)=>key==='events'?JSON.parse(owner.views.get(key)):owner.views.get(key);
function releaseWorld(owner){clearTimeout(owner.primeTimer);clearTimeout(owner.worldTimer);owner.record=null;delete owner.summer;}
function dropResident(){if(resident){clearTimeout(resident.idleTimer);releaseWorld(resident);resident=null;}}
function clearReview(){clearTimeout(reviewTimer);review=null;}
function touchReading(owner){
 clearTimeout(owner.idleTimer);owner.idleTimer=setTimeout(()=>{if(resident===owner)dropResident();},READ_PROJECTION_IDLE_MS);
}
function buildProjection(owner,view,data={}){
 const w=owner.record?.payload?.world;
 if(view==='academic-context')return storedAcademicReadingContext(w,summerOf(owner));
 if(view==='academics'||view==='classSummary'){
  const context=owner.views.get('academic-context');
  if(context)return projectStoredAcademicReading(context,data.studentId??null,data.termId??null,view==='classSummary');
  if(!w)throw Error('The verified academic read context has been released');
  return projectNotebookAcademicsFromStoredWorld(w,data.studentId??null,data.termId??null,{player:view==='academics',summary:view==='classSummary',summer:summerOf(owner)});
 }
 if(!w)throw Error('The verified projection input has been released');
 switch(view){
  case 'teacher':return projectNotebookTeacher(w);
  case 'people':return projectPhase20PeopleFromStoredWorld(w);
  case 'events':return projectPhase20JournalFromStoredWorld(w);
  case 'reviews':return projectNotebookReviews(w);
  case 'career':return projectPhase20CareerView(w,{summer:summerOf(owner),readAcademics:academicReplayForStoredNotebook});
  case 'ending':return readFormalEndingSequenceFromStoredWorld(w);
  default:throw Error('Unknown notebook projection');
 }
}
function prime(owner){
 if(resident!==owner||!owner.record)return;
 if(busy){owner.primeTimer=setTimeout(()=>prime(owner),100);return;}
 const next=fixedViews[owner.primed++];
 if(next===undefined){releaseWorld(owner);return;}
 try{
  if(!owner.views.has(next)&&!rememberProjection(owner,next,buildProjection(owner,next)))owner.omitted.push(next);
 }catch{owner.omitted.push(next);/* Strict fallback; do not publish a partial value. */}
 owner.primeTimer=setTimeout(()=>prime(owner),0);
}
async function strictView(storage,data){
 const {payload,token,projectSummer,authority}=await storage.read(data.slot,{readView:true,exportRead:data.archiveView===true});
 const record={token,projectSummer,retryStreams:Object.keys(payload?.opening?.random??{}),
  payload:payload?{world:payload.world,postGraduation:payload.postGraduation}:null};
 const owner={slot:data.slot,token,authority,record,views:displayProjectionCache(),primed:0,omitted:[]};
 if(authority){
  dropResident();resident=owner;touchReading(owner);
  owner.worldTimer=setTimeout(()=>releaseWorld(owner),READ_WORLD_LIMIT_MS);
  if(payload)owner.primeTimer=setTimeout(()=>prime(owner),READ_PRIME_DELAY_MS);
 }
 return owner;
}
async function fence(storage,data,owner){
 const live=await storage.inspect(data.slot,{readView:true});
 if(!live.token||!sameToken(data.token,live.token)){dropResident();throw stale();}
 if(owner&&live.authority&&(!sameToken(owner.token,live.token)||!storageAuthorityMatches(owner.authority,live.authority))){
  dropResident();
  // If the same token points at a different physical image, strict-read first
  // (corruption must still be rejected) and require a UI reload even if legal.
  await storage.read(data.slot);
  throw stale();
 }
 if(live.authority&&live.generation===live.token.generation&&
    (owner||storageAuthorityMatches(data.authority,live.authority)))return true;
 if(data.authority){dropResident();await storage.read(data.slot);throw stale();}
 if(owner&&!live.authority)dropResident();
 return false; // counterless / legacy: do not bless unverified data
}
const readingStats=(owner,mode,checked)=>({mode,authorityChecked:checked,bytes:owner?.views.bytes??0,
 entries:owner?.views.count??0,omitted:owner?.omitted??[],workerHoldsWorld:!!owner?.record});
function summerOf(owner){
 if(!Object.hasOwn(owner,'summer')){
  const {record}=owner,project=record.projectSummer;
  record.projectSummer=null;
  owner.summer=project?project():record.payload?.postGraduation?summerState(record.payload):null;
 }
 return owner.summer;
}
import {committedWorldDelta} from "../src/runtime/recorded-delta.r-3167398ef2bdbf6b.js";
const playerRecord=(record,summer)=>({payload:record.payload?{world:record.payload.world,
 graduationStage:record.payload.postGraduation?.stage??null,summer}:null,token:record.token,retryStreams:record.retryStreams});
async function inputText(input){if(typeof input==='string')return input;if(input instanceof Blob)return input.text();throw new TypeError('Expected a JSON string or immutable file');}
self.onmessage=async({data})=>{
 if(busy){self.postMessage({ok:false,code:'BUSY',message:'存檔工具正在處理另一項要求。'});return;}
 busy=true;let storage,keepTransaction=false;
 try{
  // Separate clean preview saves do not overwrite older development careers.
  const retainTransaction=data.transactionLease===true&&(Object.hasOwn(data,'request')||data.primeTransaction===true);
  const storyBase=new URL(data.storySourceBase??'../',self.location.href);
  if(transactionOwner&&(!retainTransaction||transactionOwner.slot!==data.slot||
     transactionOwner.client!==data.changeClient||transactionOwner.storyBase!==storyBase.href))await releaseTransactionOwner();
  clearTimeout(transactionTimer);
  storage=transactionOwner?.storage??createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'three-page-formal-integrated-v1',maxRetainedRawBytes,
    onCommit:change=>channel?.postMessage({...change,client:data.changeClient})});
  const operations=['request','initialize','restart','replaceOpening','import','reviewedImport','delete','retry','summerAdvance','recoveryReview','recoveryImport','writeCheck'].filter(k=>Object.hasOwn(data,k));
  if(operations.length>1||operations.length&&(data.openArchive||data.view||data.cacheRead||data.checkViewToken||data.export||Object.hasOwn(data,'reviewImport')))
   throw Error('One stored operation per worker request');
  async function replySlotSummary(){
   const {token,summary}=await storage.inspect(data.slot,{verifyPages:true});
   if(summary!==undefined){self.postMessage({ok:true,token,summary,metadataOnly:!!summary});return;}
   const record=await storage.read(data.slot,{exportRead:true});
   const checked=slotSummary(record.payload);
   await storage.backfillSummary(data.slot,record).catch(()=>false);
   self.postMessage({ok:true,token:record.token,summary:checked,metadataOnly:false});
  }
  if(data.summary&&!operations.length){await replySlotSummary();return;}
  if(Object.hasOwn(data,'reviewImport')){
   clearReview();dropResident();
   const {token,summary,generation}=await storage.inspect(data.slot,{verifyPages:true});
   // Drop the previous world's full fallback read before decoding the new file.
   if(summary===undefined&&!sameToken((await storage.read(data.slot)).token,token))
    throw Object.assign(Error('存檔已更新，請重新檢查匯入目標'),{code:'STALE'});
   const reviewAt=performance.now();
   const checked=await prepareVerifiedImport(data.reviewImport);
   globalThis.phase26gPerf?.('backup-v3-review-ready',reviewAt);
   const reviewId=crypto.randomUUID(),deadline=Date.now()+120_000;
   review={...checked,slot:data.slot,token,generation,reviewId,deadline};
   reviewTimer=setTimeout(clearReview,120_000);
   self.postMessage({ok:true,review:{incoming:checked.incoming,replacing:!!token,token,reviewId,sourceSha256:checked.sourceSha256}});return;
  }
  if(Object.hasOwn(data,'reviewedImport')){
   const accepted=review;clearReview();
   if(!accepted||Date.now()>=accepted.deadline||accepted.slot!==data.slot||
      accepted.reviewId!==data.reviewedImport?.id||accepted.sourceSha256!==data.reviewedImport?.sha256||
      !sameToken(accepted.token,data.expectedToken)||data.confirmed!==true)
    throw Object.assign(Error('原匯入審查已失效；請重新選擇檔案並確認。'),{code:'STALE'});
   const saved=await storage.writeVerified(data.slot,accepted.capsule,accepted.token,{expectedGeneration:accepted.generation});
   let nameMemoryWarning=false;
   try{await rememberNames({factory:indexedDB,namespace:'development',names:generatedGivenNames(saved.payload.world)});}
   catch{ nameMemoryWarning=true; }
   self.postMessage({ok:true,nameMemoryWarning});return;
  }
  if(data.openArchive){
   dropResident();clearReview();
   const started=performance.now();
   const owner=await strictView(storage,{...data,archiveView:true});
   const payload=owner.record.payload;
   const stage=payload?.postGraduation?.stage??null;
   const archive=payload&&(!stage||stage==='sealed')?projectArchivedSlot(payload.world):null;
   if(!archive||!sameToken(data.token,owner.token)){dropResident();throw stale();}
   if(!await fence(storage,{...data,token:owner.token,authority:owner.authority},owner)&&
      !sameToken((await storage.inspect(data.slot)).token,owner.token)){dropResident();throw stale();}
   const record={archive,payload:{graduationStage:stage,summer:summerOf(owner)},token:owner.token,authority:owner.authority};
   const cost=projectionCost(record,READ_PROJECTION_LIMIT);
   if(cost===null){dropResident();throw Error('完成槽查閱資料超過顯示上限。');}
   globalThis.phase26gPerf?.('archive-verified-projection',started,{bytes:cost,worldTransferred:false,transactionRetained:false});
   self.postMessage({ok:true,record});return;
  }
  if(data.export){
   // The disk reader already checks every formal rule, page checksum and
   // generation. Do not run the same logical validator again to serialize.
   const format=data.export===true?'json':data.export;
   if(format!=='gzip'&&format!=='json')throw Error('不支援的備份格式。');
   dropResident();clearReview();
   const readAt=performance.now();
   let record=await storage.read(data.slot,{exportRead:true});
   globalThis.phase26gPerf?.('export-verified-input',readAt,{format});
   if(!record.payload)throw Object.assign(Error('Slot is empty'),{code:'EMPTY'});
   // Large raw JSON and the validated world must not occupy the renderer
   // together. Stage only for the UI protocol; legacy direct consumers of
   // export:true still receive application/json. No on-disk changes.
   const stagedJSON=data.export==='json'&&largeSave(record.payload)&&canStageJSONBackup();
   const blobAt=performance.now(),detail={format,stagedJSON};
   globalThis.phase26gPerf?.('export-encode-start',blobAt,detail);
   const blob=stagedJSON?await gzipBlobFromRestoredSave(record.payload,{maxBytes:Infinity}):
    format==='gzip'?await gzipBlobFromRestoredSave(record.payload):blobFromRestoredSave(record.payload);
   record=null;
   globalThis.phase26gPerf?.('export-blob-ready',blobAt,{...detail,bytes:blob.size});
   const replyAt=performance.now();
   self.postMessage({ok:true,blob,...(stagedJSON?{stagedJSON:true}:{})});
   globalThis.phase26gPerf?.('export-blob-posted',replyAt,{...detail,bytes:blob.size});return;
  }
  if(data.checkViewToken){
   const owner=resident?.slot===data.slot?resident:null;
   if(data.maintainReading){
    const live=await storage.inspect(data.slot,{readView:true});
    if(!live.token||!sameToken(data.token,live.token)||
       !storageAuthorityMatches(data.authority,live.authority)){dropResident();throw stale();}
    if(owner&&sameToken(owner.token,live.token)&&storageAuthorityMatches(owner.authority,live.authority)&&owner.views.count)
     touchReading(owner);
    // No strict I/O on a quiet foreground heartbeat, even after eviction.
   }else if(!await fence(storage,data,owner)&&!sameToken((await storage.read(data.slot)).token,data.token))throw stale();
   self.postMessage({ok:true,viewTokenCurrent:true,reading:readingStats(owner,'fence',true)});return;
  }
  if(data.view||data.cacheRead){
   let owner=resident?.slot===data.slot?resident:null,mode='strict',checked=false;
   if(data.cacheRead){
    dropResident();owner=await strictView(storage,data);
    if(owner.token){
     if(owner.authority)await fence(storage,{...data,token:owner.token,authority:owner.authority},owner);
     else if(!sameToken((await storage.inspect(data.slot)).token,owner.token))throw stale();
    }
   }
   else{
    if((!fixedViews.includes(data.view)&&data.view!=='academics')||data.view==='academic-context')throw Error('Unknown notebook projection');
    if(data.view==='classSummary'&&(data.studentId!=null||data.termId!=null))throw Error('Invalid class summary selection');
    checked=await fence(storage,data,owner);
    const compact=key=>owner?.views.has(key)===true;
    const key=data.view==='academics'?'academic-context':data.view;
    if(owner===resident&&checked&&compact(key))mode='compact';
    else if(owner===resident&&checked&&owner?.record)mode='resident';
    else {dropResident();owner=await strictView(storage,data);}
    if(!sameToken(data.token,owner.token)){dropResident();throw stale();}
    if(data.authority&&!storageAuthorityMatches(data.authority,owner.authority)){dropResident();throw stale();}
   }
   if(data.view){
    const {view}=data;
    const started=performance.now();
    const projection=view!=='academics'&&owner.views.has(view)?cachedProjection(owner,view):buildProjection(owner,view,data);
    if(resident===owner){
     if(view!=='academics'&&!owner.views.has(view))rememberProjection(owner,view,projection);
     touchReading(owner);
    }
    if(performance.now()-started>100||mode==='strict'){
     if(owner.authority)await fence(storage,{...data,authority:owner.authority},owner);
     else {const live=await storage.inspect(data.slot);if(!sameToken(live.token,owner.token)){dropResident();throw stale();}}
    }
    const display=view==='people'&&data.packHistories===true?packPeopleHistories(projection):projection;
    self.postMessage({ok:true,projection:display,reading:readingStats(owner,mode,checked)});
   }else{
    self.postMessage({ok:true,record:{...playerRecord(owner.record,summerOf(owner)),authority:owner.authority},
     reading:readingStats(owner,mode,false)});
   }
   return;
  }
  dropResident();clearReview();
  const session=transactionOwner?.session??await createStoredSession(storage,data.slot,{transactionSource:Object.hasOwn(data,'request')||data.primeTransaction===true,resident:retainTransaction,async loadTgSource(world){
   const base=storyBase;
   if(base.origin!==self.location.origin)throw Error('正式故事來源必須同源');
   const reservation=tgCurrentCareerReservation(world);
   return loadTgCareerResultSource(reservation,async path=>{
    const url=new URL(path,base);url.searchParams.set('sha256',reservation.sourceSha256);
    const response=await fetch(url,{mode:'same-origin',redirect:'error'});
    if(!response.ok)throw Error('無法驗證正式結果來源（'+response.status+'）');
    return new Uint8Array(await response.arrayBuffer());
   });
  }});
  const previous=data.request?session.playerSnapshot({forTransport:true}):null;
  const before=data.request?new Set(session.savedGivenNames()):null;
  let nameMemoryWarning=false;
  async function rememberCommitted(names){try{await rememberNames({factory:indexedDB,namespace:'development',names});}catch(error){nameMemoryWarning=true;console.warn('Name history could not be updated',error);}}
  async function saveNewCareer(opening,persist){
   // Serialize competing new-career operations across tabs when Web Locks
   // exists; do not require Web Locks on browsers without the API.
   const work=async()=>{
    try{
     const names=await readNameMemory({factory:indexedDB,namespace:'development'});
     preferUnusedOpeningNames(opening,names);
    }catch(error){nameMemoryWarning=true;console.warn('Name history unavailable during opening',error);}
    await persist();
    await rememberCommitted(session.savedGivenNames()); // Only AFTER a committed save
   };
   return self.navigator?.locks?.request?self.navigator.locks.request('teacher-hell:development:career-names',work):work();
  }
  if(data.request){await session.execute(data.request,{expectedToken:data.expectedToken});
   const after=session.savedGivenNames();const fresh=after.filter(name=>!before.has(name));
   if(fresh.length)await rememberCommitted(fresh);
  }
  if(data.retry){
   // Fence the exact slot revision the player saw before authorizing a retry.
   if(!sameToken(data.expectedToken,session.token()))throw Object.assign(Error('存檔已更新，請重新讀取失敗結果再重試'),{code:'STALE'});
   await session.retry(data.retry);
   // Retry restores saved people; no new names enter the cross-slot ledger.
  }
  if(data.summerAdvance)await session.advanceSummer({nodeId:data.summerAdvance,expectedToken:data.expectedToken});
  if(data.initialize)await saveNewCareer(data.initialize,()=>session.initialize(data.initialize));
  if(data.restart)await saveNewCareer(data.restart,()=>session.restart(data.restart,{expectedToken:data.expectedToken,confirmed:data.confirmed}));
  if(data.replaceOpening)await saveNewCareer(data.replaceOpening,()=>session.import(encodeSave(createSave(data.replaceOpening,data.replaceOpening)),{expectedToken:data.expectedToken,confirmed:data.confirmed}));
  if(Object.hasOwn(data,'import')){await session.import(await inputText(data.import),{expectedToken:data.expectedToken,confirmed:data.confirmed});await rememberCommitted(session.savedGivenNames());self.postMessage({ok:true,nameMemoryWarning});return;}
  if(data.delete){await session.delete({expectedToken:data.expectedToken,confirmed:data.confirmed});self.postMessage({ok:true});return;}
  if(data.summary&&!data.writeCheck){await replySlotSummary();return;}
  const record=session.playerSnapshot({forTransport:true});
  if(data.primeTransaction){
   const t=performance.now(),slotAuthority=await storage.inspect(data.slot,{readView:true});
   if(!record.payload||!sameToken(record.token,slotAuthority.token))throw stale();
   record.authority=slotAuthority.authority;
   globalThis.phase26gPerf?.('current-worker-prime-fence',t);
  }
  if(retainTransaction&&(data.primeTransaction||session.canResume())){
   transactionOwner={storage,session,slot:data.slot,client:data.changeClient,storyBase:storyBase.href};
   transactionTimer=setTimeout(()=>{void releaseTransactionOwner();},TRANSACTION_IDLE_MS);
   keepTransaction=true;
  }
  const proposed=record.payload?.world,origin=previous?.payload?.world;
  const tick=performance.now();
  let worldDelta;
  if(origin&&proposed&&sameToken(data.expectedToken,previous.token)){
   worldDelta=committedWorldDelta(proposed,origin);
   if(worldDelta)record.payload.world=null;
  }
  globalThis.phase26gPerf?.(worldDelta?'worker-delta-reply':'worker-full-reply',tick,{edits:worldDelta?.length??null});
  self.postMessage({ok:true,record,...(worldDelta?{worldDelta,baseToken:previous.token}:{}),nameMemoryWarning,transactionRetained:keepTransaction,
   ...(data.writeCheck?{writeOutcome:session.inspectWrite(data.writeCheck,assessSaveWrite)}:{})});
 }catch(error){self.postMessage({ok:false,message:error.message,code:error.code});}
 finally{
  try{if(!keepTransaction){
    if(transactionOwner?.storage===storage)await releaseTransactionOwner();else await storage?.close();
  }}finally{busy=false;}
 }
};
