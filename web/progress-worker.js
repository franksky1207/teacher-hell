import {readFormalEndingSequenceFromStoredWorld} from './phase22-ending-sequence.js';
import {projectPhase20PeopleFromStoredWorld} from './phase20-people.js';
import {projectNotebookTeacher} from './notebook-teacher.js';
import {tgCurrentCareerReservation} from '../src/runtime/tg-career-state.js';
import {loadTgCareerResultSource} from '../src/runtime/tg-career-result.js';
/** Existing saved-session operations and read projections off the rendering thread. */
import {createIndexedDBStorage} from '../src/storage/indexeddb.js';
import {rememberNames,readNameMemory} from '../src/storage/name-memory.js';
import {preferUnusedOpeningNames,generatedGivenNames} from '../src/runtime/opening-name-memory.js';
import {createStoredSession} from '../src/storage/session.js';
import {reviewDamagedSlotBackup,restoreDamagedSlotBackup} from './save-recovery-worker.js';
import {assessSaveWrite} from './save-write-reconcile.js';
import {sameToken,createSave,encodeSave} from '../src/storage/format.js';
import {projectNotebookAcademicsFromStoredWorld} from './notebook-academics.js';
import {projectPhase20JournalFromStoredWorld} from './phase20-journal.js';
import {projectNotebookReviews} from './notebook-reviews.js';
import {projectPhase20CareerView} from './phase20-career-view.js';
import {slotSummary} from '../src/storage/slot-summary.js';
import {summerState} from '../src/storage/summer.js';
import {prepareVerifiedImport} from '../src/storage/verified-import.js';
import {blobFromRestoredSave} from './save-export-blob.js';

let resident=null,residentTimer,review=null,reviewTimer,busy=false;
function dropResident(){clearTimeout(residentTimer);resident=null;}
function clearReview(){clearTimeout(reviewTimer);review=null;}
function keepResident(slot,record){
 // One slot only; never reused for writes. A hit still inspects the live
 // generation. The main thread owns only a structured-cloned display copy.
 if(resident?.record!==record){dropResident();resident={slot,record};}
 clearTimeout(residentTimer);residentTimer=setTimeout(dropResident,20_000);
 return resident;
}
async function withRead(storage,data){
 const {slot}=data;
 if(resident?.slot===slot){
  const owner=resident;
  // Capture the owner before yielding: its timer can expire during inspect.
  const {token,generation}=await storage.inspect(slot);
  if(resident===owner&&token?.generation===generation&&sameToken(owner.record.token,token))return keepResident(slot,owner.record);
 }
 dropResident();
 const {payload,token,projectSummer}=await storage.read(slot,{readView:true});
 // The independent opening archive was checked by the full reader. Only
 // its stream IDs are needed on the read-only worker path; don't retain it.
 const record={token,projectSummer,retryStreams:Object.keys(payload?.opening?.random??{}),
  payload:payload?{world:payload.world,postGraduation:payload.postGraduation}:null};
 return keepResident(slot,record);
}
function summerOf(owner){
 if(!Object.hasOwn(owner,'summer')){
  const {record}=owner,project=record.projectSummer;
  record.projectSummer=null;
  owner.summer=project?project():record.payload?.postGraduation?summerState(record.payload):null;
 }
 return owner.summer;
}
const playerRecord=(record,summer)=>({payload:record.payload?{world:record.payload.world,
 graduationStage:record.payload.postGraduation?.stage??null,summer}:null,token:record.token,retryStreams:record.retryStreams});
async function inputText(input){if(typeof input==='string')return input;if(input instanceof Blob)return input.text();throw new TypeError('Expected a JSON string or immutable file');}
self.onmessage=async({data})=>{
 if(busy){self.postMessage({ok:false,code:'BUSY',message:'存檔工具正在處理另一項要求。'});return;}
 busy=true;let storage;
 try{
  // Separate clean preview saves do not overwrite older development careers.
  storage=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
  const operations=['request','initialize','restart','replaceOpening','import','reviewedImport','delete','retry','summerAdvance','recoveryReview','recoveryImport','writeCheck'].filter(k=>Object.hasOwn(data,k));
  if(operations.length>1||operations.length&&(data.view||data.cacheRead||data.checkViewToken||data.export||Object.hasOwn(data,'reviewImport')))
   throw Error('One stored operation per worker request');
  async function replySlotSummary(){
   const {token,summary}=await storage.inspect(data.slot,{verifyPages:true});
   if(summary!==undefined){self.postMessage({ok:true,token,summary,metadataOnly:!!summary});return;}
   const record=await storage.read(data.slot);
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
   const checked=await prepareVerifiedImport(data.reviewImport);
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
  if(data.export){
   // The disk reader already checks every formal rule, page checksum and
   // generation. Do not run the same logical validator again to serialize.
   dropResident();const record=await storage.read(data.slot);
   if(!record.payload)throw Object.assign(Error('Slot is empty'),{code:'EMPTY'});
   self.postMessage({ok:true,blob:blobFromRestoredSave(record.payload)});return;
  }
  if(data.checkViewToken){
   const {token,generation}=await storage.inspect(data.slot);
   const stale=()=>Object.assign(Error('存檔已在其他頁面更新，請重新讀取'),{code:'STALE'});
   if(!token||!sameToken(token,data.token)){dropResident();throw stale();}
   // An older occupied header can predate the permanent counter. Revalidate
   // (and discard) instead of calling it stale or blessing corrupt metadata.
   if(token.generation!==generation){
    dropResident();
    if(!sameToken((await storage.read(data.slot)).token,data.token))throw stale();
   }
   self.postMessage({ok:true,viewTokenCurrent:true});return;
  }
  if(data.view||data.cacheRead){
   const owner=await withRead(storage,data),{record}=owner,w=record.payload?.world;
   if(data.view){
    if(!sameToken(data.token,record.token))throw Object.assign(Error('存檔已在其他頁面更新，請重新讀取'),{code:'STALE'});
    const projections={teacher:()=>projectNotebookTeacher(w),academics:()=>projectNotebookAcademicsFromStoredWorld(w,data.studentId??null,data.termId??null,{player:true,summer:summerOf(owner)}),classSummary:()=>projectNotebookAcademicsFromStoredWorld(w,null,null,{summary:true,summer:summerOf(owner)}),people:()=>projectPhase20PeopleFromStoredWorld(w),events:()=>projectPhase20JournalFromStoredWorld(w),reviews:()=>projectNotebookReviews(w),career:()=>projectPhase20CareerView(w,{summer:summerOf(owner)}),ending:()=>readFormalEndingSequenceFromStoredWorld(w)};
    if(!Object.hasOwn(projections,data.view))throw Error('Unknown notebook projection');
    const projection=projections[data.view]();
    // The lifetime is measured from the last completed use, never from
    // the start of a projection that itself can take longer than the lease.
    keepResident(data.slot,record);
    self.postMessage({ok:true,projection});
   }else{
    const visible=playerRecord(record,summerOf(owner));
    keepResident(data.slot,record);
    self.postMessage({ok:true,record:visible});
   }
   return;
  }
  dropResident();clearReview();
  const session=await createStoredSession(storage,data.slot,{async loadTgSource(world){
   const base=new URL(data.storySourceBase??'../',self.location.href);
   if(base.origin!==self.location.origin)throw Error('正式故事來源必須同源');
   const reservation=tgCurrentCareerReservation(world);
   return loadTgCareerResultSource(reservation,async path=>{
    const url=new URL(path,base);url.searchParams.set('sha256',reservation.sourceSha256);
    const response=await fetch(url,{mode:'same-origin',redirect:'error'});
    if(!response.ok)throw Error('無法驗證正式結果來源（'+response.status+'）');
    return new Uint8Array(await response.arrayBuffer());
   });
  }});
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
  self.postMessage({ok:true,record:session.playerSnapshot(),nameMemoryWarning,
   ...(data.writeCheck?{writeOutcome:session.inspectWrite(data.writeCheck,assessSaveWrite)}:{})});
 }catch(error){self.postMessage({ok:false,message:error.message,code:error.code});}
 finally{try{await storage?.close();}finally{busy=false;}}
};
