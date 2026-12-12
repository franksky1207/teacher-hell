import {readFormalEndingSequence} from "./phase22-ending-sequence.r-7d1563d9b090e183.js";
import {projectPhase20People} from "./phase20-people.r-7d1563d9b090e183.js";
import {projectNotebookTeacher} from "./notebook-teacher.r-5dc4b494a07ab653.js";
import {isDirectCareer,isIntegratedDirectCareer} from '../src/runtime/phase20-rules.js';
import {tgCurrentCareerReservation} from "../src/runtime/tg-career-state.r-5dc4b494a07ab653.js";
import {loadTgCareerResultSource} from "../src/runtime/tg-career-result.r-5dc4b494a07ab653.js";
/** Existing saved-session operations and read projections off the rendering thread. */
import {teacherDisplayName} from '../src/runtime/teacher-profile.js';
import {createIndexedDBStorage} from "../src/storage/indexeddb.r-7d1563d9b090e183.js";
import {rememberNames,readNameMemory} from '../src/storage/name-memory.js';
import {preferUnusedOpeningNames} from '../src/runtime/opening-name-memory.js';
import {createStoredSession} from "../src/storage/session.r-6808d906964b912f.js";
import {reviewDamagedSlotBackup,restoreDamagedSlotBackup} from "./save-recovery-worker.r-6808d906964b912f.js";
import {assessSaveWrite} from "./save-write-reconcile.r-6808d906964b912f.js";
import {sameToken,createSave,encodeSave} from "../src/storage/format.r-7d1563d9b090e183.js";
import {teacherTenure} from "../src/runtime/schedule.r-5dc4b494a07ab653.js";
import {careerResult} from "../src/runtime/career.r-5dc4b494a07ab653.js";
import {gradeAt,careerYears,planMode} from '../src/calendar/calendar.js';
import {projectNotebookAcademics} from "./notebook-academics.r-7d1563d9b090e183.js";
import {projectPhase20Journal} from "./phase20-journal.r-5dc4b494a07ab653.js";
import {projectNotebookReviews} from "./notebook-reviews.r-5dc4b494a07ab653.js";
import {projectPhase20CareerView} from "./phase20-career-view.r-7d1563d9b090e183.js";
async function inputText(input){if(typeof input==='string')return input;if(input instanceof Blob)return input.text();throw new TypeError('Expected a JSON string or immutable file');}
self.onmessage=async({data})=>{
 let storage;
 try{
  // Separate clean preview saves do not overwrite older development careers.
  storage=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'three-page-formal-integrated-v1'});
  if(['request','initialize','restart','replaceOpening','import','delete','retry','summerAdvance','recoveryReview','recoveryImport','writeCheck'].filter(k=>Object.hasOwn(data,k)).length>1)throw Error('One stored operation per worker request');
  if(Object.hasOwn(data,'recoveryReview')){
   self.postMessage({ok:true,review:await reviewDamagedSlotBackup(storage,data.slot,await inputText(data.recoveryReview))});return;
  }
  if(Object.hasOwn(data,'recoveryImport')){
   self.postMessage({ok:true,...await restoreDamagedSlotBackup(storage,data.slot,await inputText(data.recoveryImport),{expectedToken:data.expectedToken,confirmed:data.confirmed})});return;
  }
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
   const checked=session.snapshot();
   if(!sameToken(data.expectedToken,checked.token))throw Object.assign(Error('存檔已更新，請重新讀取失敗結果再重試'),{code:'STALE'});
   await session.retry(data.retry);
   // Retry restores saved people; no new names enter the cross-slot ledger.
  }
  if(data.summerAdvance)await session.advanceSummer({nodeId:data.summerAdvance,expectedToken:data.expectedToken});
  if(data.initialize)await saveNewCareer(data.initialize,()=>session.initialize(data.initialize));
  if(data.restart)await saveNewCareer(data.restart,()=>session.restart(data.restart,{expectedToken:data.expectedToken,confirmed:data.confirmed}));
  if(data.replaceOpening)await saveNewCareer(data.replaceOpening,()=>session.import(encodeSave(createSave(data.replaceOpening,data.replaceOpening)),{expectedToken:data.expectedToken,confirmed:data.confirmed}));
  if(Object.hasOwn(data,'import')){await session.import(await inputText(data.import),{expectedToken:data.expectedToken,confirmed:data.confirmed});await rememberCommitted(session.savedGivenNames());self.postMessage({ok:true,nameMemoryWarning});return;}
  if(data.delete){await session.delete({expectedToken:data.expectedToken,confirmed:data.confirmed});self.postMessage({ok:true});return;}
  if(data.export){self.postMessage({ok:true,blob:new Blob([await session.export()],{type:'application/json'})});return;}
  if(Object.hasOwn(data,'reviewImport')){self.postMessage({ok:true,review:await session.reviewImport(await inputText(data.reviewImport))});return;}

  const snap=session.snapshot(),w=snap.payload?.world;
  if(data.view){
   if(!sameToken(data.token,snap.token))throw Object.assign(Error('存檔已在其他頁面更新，請重新讀取'),{code:'STALE'});
   const summer=()=>snap.payload.postGraduation?session.summerState():null;
   const projections={teacher:()=>projectNotebookTeacher(w),academics:()=>projectNotebookAcademics(w,data.studentId??null,data.termId??null,{player:true,summer:summer()}),classSummary:()=>projectNotebookAcademics(w,null,null,{summary:true,summer:summer()}),people:()=>projectPhase20People(w),events:()=>projectPhase20Journal(w),reviews:()=>projectNotebookReviews(w),career:()=>projectPhase20CareerView(w,{summer:summer()}),ending:()=>readFormalEndingSequence(w)};
   if(!Object.hasOwn(projections,data.view))throw Error('Unknown notebook projection');
   self.postMessage({ok:true,projection:projections[data.view]()});
  }else if(data.summary){
   const plan=w?.extensions['teacher-hell/world'].plan;
   const summerNextId=snap.payload?.postGraduation?.stage==='admissions-pending'?session.summerState()?.next?.id??null:null;
   self.postMessage({ok:true,token:snap.token,summary:w?{prepared:isDirectCareer(w)&&!isIntegratedDirectCareer(w),completed:!!careerResult(w),graduationStage:snap.payload.postGraduation?.stage??null,summerNextId,maxYears:careerYears(planMode(plan)),subject:plan.subject,date:w.position.date,slotId:w.position.slotId,statisticsPeriodId:w.position.statisticsPeriodId,grade:gradeAt(w.position.date,plan.startYear),serviceYear:w.position.serviceYear,tenure:teacherTenure(w),teacherName:teacherDisplayName(w)}:null});
  }else self.postMessage({ok:true,record:{payload:w?{world:w,graduationStage:snap.payload.postGraduation?.stage??null,summer:snap.payload.postGraduation?session.summerState():null}:null,token:snap.token,retryStreams:Object.keys(snap.payload?.opening?.random??{})},nameMemoryWarning,...(data.writeCheck?{writeOutcome:assessSaveWrite(snap,data.writeCheck)}:{})});
 }catch(error){self.postMessage({ok:false,message:error.message,code:error.code});}
 finally{await storage?.close();}
};
