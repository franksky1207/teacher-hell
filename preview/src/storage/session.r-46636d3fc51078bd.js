import {STUDENT_APPEARANCE_OPS} from "../runtime/student-appearance-journal.r-46636d3fc51078bd.js";
import {PRIVATE_TIME_OPS} from "../runtime/private-time-journal.r-8865a87d3cef0033.js";
import {publishCompilerHistory} from "../runtime/history-query.r-3167398ef2bdbf6b.js";
import {promoteStoredAcademicProjection} from "../runtime/academics.r-aeb9187944b9c4de.js";
import {findIndexedCommit} from "../runtime/commit-index.r-3167398ef2bdbf6b.js";
import {prepareVerifiedCommit,prepareVerifiedStoredCommit} from "./verified-import.r-46636d3fc51078bd.js";
import {summerState,advanceSummer} from "./summer.r-46636d3fc51078bd.js";
import {isDirectCareer,isIntegratedDirectCareer} from '../runtime/phase20-rules.js';
import { semesterRetry,captureRetryCheckpoint,validateRetryCheckpoint } from "../runtime/retry-checkpoint.r-aeb9187944b9c4de.js";
const PHASE20_PLAYER_OPS=new Set([...PRIVATE_TIME_OPS,...STUDENT_APPEARANCE_OPS,'academic','advance-time','admit-event','aftercare-week','campus','finish-slot',
 'p-adopt','p-complete','p-draw','p-page','panel-settlement-read','phase20-avg-finish','phase20-avg-page','phase21d-narration-page','plan-vacation',
 'read-semester-review','rescue-card-use','rescue-card-ack','rescue-reminder-defer','rescue-supply-draw','rescue-supply-ack','register-event-catalogue','school-action','settle-school-year','story','tg-career-confirm',
 'tg-career-draw','tg-career-finish','tg-career-start','transition-school-year']);
const allowedDirectOp=op=>PHASE20_PLAYER_OPS.has(op?.type)&&
 (op.type!=='register-event-catalogue'||op.catalogueId==='aftercare:representatives-v1'&&op.engineering===false)&&
 (op.type!=='academic'||op.action==='open');
import {generatedGivenNames} from '../runtime/opening-name-memory.js';
import {teacherDisplayName} from '../runtime/teacher-profile.js';
import { careerResult } from "../runtime/career.r-aeb9187944b9c4de.js";
import { authorizeRetry } from "../runtime/homeroom.r-aeb9187944b9c4de.js";
/** Application boundary: serialize prepare → disk CAS → memory publication per session.
 * Disk success is never reported as a rollback when publication fails. */
import { prepareWorldOperation, prepareWorldDraftForStoredCommit, forkWorldAttempt } from "../runtime/transactions.r-46636d3fc51078bd.js";
import { createId } from "../contracts/foundation.r-3167398ef2bdbf6b.js";
import { runtimeOf, ensure } from "../runtime/model.r-46636d3fc51078bd.js";
import { ANNUAL_KEY } from "../runtime/annual.r-aeb9187944b9c4de.js";
import { createSave, restoreSave, encodeSave, sameToken, sameRequest } from "./format.r-46636d3fc51078bd.js";
// Bound native serialization buffers to one world while preserving full detached
// inspection/publication. The two validated worlds are independent save records.
function copyStored(record){
  const copy=structuredClone({...record,payload:null});if(record.payload===null)return copy;
  const {world,opening,...envelope}=record.payload;
  copy.payload={...structuredClone(envelope),world:structuredClone(world),opening:structuredClone(opening)};return copy;
}
export async function createStoredSession(storage,slot,{afterPersist,loadTgSource,transactionSource=false,resident=false}={}) {
  let current=await storage.read(slot,transactionSource?{transactionSource:true}:undefined),recoveryRequired=false,tail=Promise.resolve(),sourceAvailable=transactionSource,retained=false,residentUsed=false;
  const serial=fn=>{const result=tail.then(fn);tail=result.catch(()=>{});return result;};
  const ready=()=>ensure(!recoveryRequired,'RECOVERY_REQUIRED','Disk committed; recover before continuing');
  async function publish(payload,expectedToken,receipt=null,duplicate=false,verified=false,authority){
    const writing=verified?storage.writeVerified(slot,payload,expectedToken,authority,resident):storage.write(slot,payload,expectedToken);payload=null;
    const saved=await writing; // The adapter's detached result owns the proposal.
    try{afterPersist?.();current=saved;retained=sourceAvailable=!!(resident&&verified&&storage.hasTransactionSource?.(saved));
      if(retained){promoteStoredAcademicProjection(saved.payload.world);publishCompilerHistory(saved.payload.world);}}
    catch{recoveryRequired=true;return {committed:true,recoveryRequired:true,receipt:structuredClone(receipt),duplicate,token:saved.token};}
    return {committed:true,recoveryRequired:false,receipt:structuredClone(receipt),duplicate,token:structuredClone(saved.token)};
  }
  const publishWorld=(world,opening,token,receipt=null,authority)=>storage.writeVerified?
    publish((authority?.openingClaim||resident&&authority)?prepareVerifiedStoredCommit(world,opening,authority.openingClaim,{resident}):prepareVerifiedCommit(world,opening),
      token,receipt,false,true,authority):publish(createSave(world,opening),token,receipt);
  return Object.freeze({
    restart:(world,{expectedToken,confirmed=false}={})=>serial(async()=>{
      ready();ensure(confirmed===true,'CONFIRM','Review and confirm replacement of the completed career');
      ensure(current.payload&&careerResult(current.payload.world),'CAREER','Only a completed career can restart');
      const disk=await (storage.inspect?storage.inspect(slot):storage.read(slot));ensure(sameToken(disk.token,expectedToken)&&sameToken(current.token,expectedToken),'STALE','Restart target changed');
      const fresh=createSave(world,world),r=runtimeOf(fresh.world);
      ensure(fresh.world.identity.careerId!==current.payload.world.identity.careerId&&fresh.world.position.serviceYear===1&&r.revision===1&&r.history.length===1&&(isDirectCareer(fresh.world)||fresh.world.extensions[ANNUAL_KEY]),'CAREER','Supply an untouched new formal career');
      return publish(fresh,expectedToken);
    }),
    snapshot(){ready();return copyStored(current);},
    canResume:()=>!recoveryRequired&&retained&&sourceAvailable,
    token(){ready();return structuredClone(current.token);},
    playerSnapshot({forTransport=false}={}){ready();const p=current.payload;
      // Only a verified, deeply frozen envelope can cross the worker's
      // structured-clone boundary without a redundant first full clone.
      return {payload:p?{world:forTransport&&Object.isFrozen(p)?p.world:structuredClone(p.world),graduationStage:p.postGraduation?.stage??null,
        summer:summerState(p)}:null,token:structuredClone(current.token),retryStreams:Object.keys(p?.opening?.random??{})};},
    inspectWrite(check,assess){ready();return assess({token:structuredClone(current.token),payload:current.payload?{world:{identity:structuredClone(current.payload.world.identity)},opening:current.payload.opening?{identity:structuredClone(current.payload.opening.identity)}:null,postGraduation:structuredClone(current.payload.postGraduation)}:null},check);},
    summerState(){ready();return summerState(current.payload);},
    advanceSummer:({nodeId,expectedToken})=>serial(async()=>{
      ready();ensure(current.payload?.postGraduation,'POST_GRADUATION','Complete teacher career before summer admissions');
      const disk=await storage.read(slot);
      ensure(disk.token?.careerId===current.token.careerId&&expectedToken?.careerId===disk.token.careerId&&expectedToken?.attemptId===disk.token.attemptId,
        'STALE','Summer admissions belong to another slot');
      const next=advanceSummer(disk.payload,nodeId);
      if(next.duplicate){current=disk;return {committed:true,recoveryRequired:false,receipt:next.settled,duplicate:true,token:structuredClone(disk.token)};}
      ensure(sameToken(disk.token,expectedToken)&&sameToken(current.token,expectedToken),'STALE','Summer milestone changed; recover first');
      return publish(next.payload,expectedToken,next.settled);
    }),
    // Tiny name-only projection prevents cloning the entire three-year save
    // merely to detect newly generated people for the independent LRU ledger.
    savedGivenNames(){ready();return generatedGivenNames(current.payload?.world);},
    recover:()=>serial(async()=>{current=await storage.read(slot);sourceAvailable=retained=false;recoveryRequired=false;return copyStored(current);}),
    initialize:(world)=>serial(async()=>{ready();ensure(current.payload===null,'OVERWRITE','Slot occupied; use reviewed import');return publishWorld(world,world,null);}),
    execute:(request,{captureOpening=false,expectedToken}={})=>serial(async()=>{
      // Do not reuse the read proof for a second operation, including failure
      // before preparation or a failed write.
      if(resident){
        ensure(!residentUsed||retained&&sourceAvailable,'RECOVERY_REQUIRED','Reopen the saved career before another transaction');
        residentUsed=true;
      }
      const useSource=sourceAvailable,verifyRetained=retained;sourceAvailable=retained=false;
      ready();ensure(current.payload,'EMPTY','Slot is empty');
      ensure(!isDirectCareer(current.payload.world)||isIntegratedDirectCareer(current.payload.world)&&request.operations?.length&&request.operations.every(allowedDirectOp),'PHASE20_NOT_ACTIVE','This prepared profile or operation is not part of the formal direct career');
      const already=!!findIndexedCommit(current.payload.world,request.id,request.attemptId);
      // A caller's displayed token may be old only for a committed replay.
      if(expectedToken!==undefined&&!sameToken(current.token,expectedToken)){
        ensure(expectedToken?.careerId===current.token?.careerId&&already,'STALE','Displayed slot changed; reload before continuing');
      }
      // New transactions are speculative on the private immutable world.
      // Confirm head/generation here, then compare the exact old pages inside
      // the same native CAS that publishes the result. A replay does not write,
      // so it still needs its own exact byte inspection before acknowledging.
      const inspected=verifyRetained&&already?await storage.inspectTransactionSuccessor(slot,current):
        await (storage.inspect?storage.inspect(slot,useSource?{readView:true}:undefined):storage.read(slot));
      ensure(inspected.token,'STALE','Slot was deleted');
      if(verifyRetained)ensure(sameToken(inspected.token,current.token),'STALE','The retained slot changed; reload the saved career before continuing');
      if(!sameToken(inspected.token,current.token)){
        const disk=storage.inspect?await storage.read(slot):inspected;
        ensure(disk.payload&&disk.token?.careerId===current.token.careerId,'STALE','Slot now belongs to another career; do not replay an old career request');
        const prior=runtimeOf(disk.payload.world).commits.find(c=>c.id===request.id&&c.attemptId===request.attemptId);
        ensure(prior,'STALE','Slot changed; recover first');
        const repeated=prepareWorldOperation(disk.payload.world,request);
        current=disk;return {committed:true,recoveryRequired:false,receipt:repeated.receipt,duplicate:true,token:structuredClone(disk.token)};
      }
      const authority=useSource&&storage.writeVerified?storage.claimTransactionSource?.(slot,current,inspected):null;
      if(verifyRetained)ensure(authority,'STALE','The retained slot no longer has its native CAS authority');
      const needsTg=!already&&request.operations?.some(op=>['tg-career-start','tg-career-confirm','tg-career-finish'].includes(op.type));
      const tgSource=needsTg&&loadTgSource?await loadTgSource(current.payload.world):null;
      const next=authority?prepareWorldDraftForStoredCommit(current.payload.world,request,{tgSource,shareLedger:resident}):
        prepareWorldOperation(current.payload.world,request,{tgSource});
      if(next.duplicate)return {committed:true,recoveryRequired:false,receipt:next.receipt,duplicate:true,token:structuredClone(current.token)};
      return publishWorld(next.world,(semesterRetry(next.world)?captureRetryCheckpoint(current.payload.world,next.world,current.payload.opening):captureOpening||captureRetryCheckpoint(current.payload.world,next.world,current.payload.opening))?next.world:current.payload.opening,current.token,next.receipt,authority);
    }),
    captureOpening:()=>serial(async()=>{ready();ensure(current.payload,'EMPTY','Slot is empty');ensure(!careerResult(current.payload.world),'CAREER_COMPLETE','Completed teacher archive cannot replace its opening checkpoint');validateRetryCheckpoint(current.payload.world);if(semesterRetry(current.payload.world))return {committed:true,duplicate:true,token:structuredClone(current.token)};return publish(createSave(current.payload.world,current.payload.world),current.token);}),
    retry:options=>serial(async()=>{ready();ensure(current.payload?.opening,'SNAPSHOT','No opening snapshot');
      ensure(!careerResult(current.payload.world),'CAREER_COMPLETE','Completed teacher archive cannot retry');
      const inspected=await (storage.inspect?storage.inspect(slot):storage.read(slot));ensure(sameToken(inspected.token,current.token),'STALE','Retry target changed; recover first');
      const prior=runtimeOf(current.payload.world).commits.find(c=>c.id===createId('operation',[options.attemptId,'initialize-retry'])&&c.attemptId===options.attemptId);
      if(prior){const recorded=JSON.parse(prior.request);if(recorded.authorization)ensure(sameRequest(recorded.authorization,{failureId:options.failureId,failedAttemptId:options.failedAttemptId,schoolYearId:options.schoolYearId,expectedRevision:options.expectedRevision}),'CONFLICT','Retry authorization changed');ensure(sameRequest(recorded.seeds,options.seeds),'CONFLICT','Retry attempt reused with different seeds');return {committed:true,recoveryRequired:false,receipt:structuredClone(prior),duplicate:true,token:structuredClone(current.token)};}
      if(current.payload.world.extensions[ANNUAL_KEY]||current.payload.opening.extensions[ANNUAL_KEY])authorizeRetry(current.payload.world,options);
      ensure(options.attemptId!==current.payload.world.identity.attemptId,'ATTEMPT','Retry requires a fresh attempt');
      let next=forkWorldAttempt(current.payload.opening,options,current.payload.world);const receipt=runtimeOf(next).commits.at(-1);let payload=createSave(next,current.payload.opening);next=null;
      const publishing=publish(payload,current.token,receipt);payload=null;return publishing;}),
    export:()=>serial(async()=>{ready();ensure(current.payload,'EMPTY','Slot is empty');return encodeSave(current.payload);}),
    // UI shows reviewImport() summary first, then passes the exact token after a second confirmation.
    reviewImport:input=>serial(async()=>{ready();const incoming=restoreSave(input),disk=await storage.read(slot);return {incoming:{identity:structuredClone(incoming.world.identity),position:structuredClone(incoming.world.position)},replacing:disk.payload?{identity:structuredClone(disk.payload.world.identity),position:structuredClone(disk.payload.world.position)}:null,token:disk.token};}),
    import:(input,{expectedToken,confirmed=false}={})=>serial(async()=>{ready();let incoming=restoreSave(input);input=null;let disk=await storage.read(slot);
      ensure(sameToken(disk.token,expectedToken),'STALE','Import target changed');ensure(!disk.payload||confirmed===true,'CONFIRM','Review existing career and confirm overwrite');
      disk=null;const publishing=publish(incoming,expectedToken);incoming=null;return publishing;}),
    delete:({expectedToken,confirmed=false}={})=>serial(async()=>{ready();ensure(confirmed===true,'CONFIRM','Deletion requires confirmation');ensure(sameToken(current.token,expectedToken),'STALE','Recover the reviewed deletion target first');return publish(null,expectedToken);}),
  });
}

/** Explicit recovery path when a damaged payload prevents creating a normal session.
 * Validate the backup first, show the retained identity/revision metadata, confirm,
 * and CAS the reviewed generation. Never clear the old slot to try loading it. */
export async function reviewRecoveryImport(storage,slot,input){
  const incoming=restoreSave(input),existing=await storage.inspect(slot);
  return {incoming:{identity:structuredClone(incoming.world.identity),position:structuredClone(incoming.world.position),teacherName:teacherDisplayName(incoming.world)},replacing:existing.token,token:existing.token};
}
export async function importRecoveryBackup(storage,slot,input,{expectedToken,confirmed=false}={}){
  const incoming=restoreSave(input);ensure(confirmed===true,'CONFIRM','Recovery overwrite requires review and confirmation');
  const existing=await storage.inspect(slot);ensure(sameToken(existing.token,expectedToken),'STALE','Recovery target changed');
  const saved=await storage.write(slot,incoming,expectedToken);return {committed:true,token:saved.token};
}
