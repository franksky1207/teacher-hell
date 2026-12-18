import {studentAppearanceOpportunity,studentAppearancePending,studentAppearanceRequest,studentAppearanceState} from "./student-appearance.r-46636d3fc51078bd.js";
import {isStudentAppearanceOperation,proposeStudentAppearance,STUDENT_APPEARANCE_HISTORY,STUDENT_APPEARANCE_VERSION,STUDENT_APPEARANCE_OPS} from "./student-appearance-journal.r-46636d3fc51078bd.js";
import {canRollPrivateTime,privateTimePending} from "./private-time.r-aeb9187944b9c4de.js";
import {isPrivateTimeOperation,proposePrivateTime,PRIVATE_TIME_HISTORY,PRIVATE_TIME_VERSION} from "./private-time-journal.r-8865a87d3cef0033.js";
import {withCompilerHistory,firstJournalRow,lastJournalRow,indexedReference} from "./history-query.r-3167398ef2bdbf6b.js";
import {COMPLETE_RECORDS,COMPLETE_RECORDS_KEY} from "../academics/complete-records.r-5dc4b494a07ab653.js";
import {INITIAL_ACADEMIC_LEVEL,INITIAL_ACADEMIC_KEY} from "../academics/learning.r-aeb9187944b9c4de.js";
import {phase21dNarrationStep} from "./phase21d-narration.r-5dc4b494a07ab653.js";
import {BALANCE_21D,BALANCE_21D_KEY,hasBalance21D,openingStates21D} from "../player/phase21d-balance.r-5dc4b494a07ab653.js";
import {RESCUE_CARD_KEY,annualRescueAward,annualRescueDay,openingRescueCards,rescueCardInventory,rescueCardReceiptId,rescueSupplyRoll} from "./rescue-card-state.r-8865a87d3cef0033.js";
import {completedRescueSupplyDay,rescueCardOptions,rescueCardSupplyOpportunity,rescueReminderDeferred} from "./rescue-card-window.r-aeb9187944b9c4de.js";
import {pendingPhase20Avg,planPhase20Avg,isPhase20AvgOperation} from "./phase20-avg-state.r-3167398ef2bdbf6b.js";
import {movementAt,planAcademicMovement,academicMovementOperations,TRANSFER_ACADEMIC_POLICY,transferPolicyBoundary,isSeniorTransferStart,legacySeniorTransferChecked} from "./academic-movement.r-8865a87d3cef0033.js";
import {storyAbilityAverage} from "../player/p-state.r-5dc4b494a07ab653.js";
import {PHASE20_RATING_KEY,capturePhase20RatingOpening,capturePhase20RatingTerminal} from "./phase20-rating-data.r-5dc4b494a07ab653.js";
import {isDirectCareer,isIntegratedDirectCareer} from './phase20-rules.js';
import {directStateCareer,finalHolidaySlot,stateOpening,teacherStatePolicyId} from "./teacher-state-policy.r-aeb9187944b9c4de.js";
import {INITIAL_STATES} from '../player/creation.js';
import {capturesSchoolPanel,withDraftPanelSettlementIndex,pendingPanelSettlement,formalPanelSnapshot,panelSettlementReadRecord,schoolPanelRecord} from "./panel-settlement.r-3167398ef2bdbf6b.js";
import {TG_INTERACTION_FACT} from "./student-exposure.r-aeb9187944b9c4de.js";
import {planTgCareerResult,verifyTgCareerPresentedPages,tgCareerVerifiedEventOptions,tgOutcomeWeights} from "./tg-career-result.r-aeb9187944b9c4de.js";
import {enableTgCareerHistoryIndex,guardTgCareerTime,tgDrawRecord,tgCurrentCareerReservation,tgCareerStatus} from "./tg-career-state.r-aeb9187944b9c4de.js";
import {indexProgressionDraft,guardPCareerTime,pendingPCareerH4,pH4DrawRecord,pAdoptRecord,pDrawRecord,pPageRecord,pCompletion,pAllowsTG,pCareerConsumesSlot} from "./p-career-state.r-8865a87d3cef0033.js";
import { captureStoryNumeric } from "./story-history-view.r-3167398ef2bdbf6b.js";
import { storyDigest } from "./story-content.r-aeb9187944b9c4de.js";
import { captureRetryCheckpoint,validateRetryPair } from "./retry-checkpoint.r-aeb9187944b9c4de.js";
import {academicTermStatus} from "./academics.r-aeb9187944b9c4de.js";
import { progressionContext } from "./progression.r-aeb9187944b9c4de.js";
import { adoptionData,activeAftercareWeek,weekStartData,weekSummary } from "./aftercare.r-aeb9187944b9c4de.js";
import { aftercareActive,aftercareAdoption,runtimeCalendarDay } from "./aftercare-calendar.r-8865a87d3cef0033.js";
import { pendingSchoolEvent } from "./campus.r-aeb9187944b9c4de.js";
import { entranceCalendarEnabled,nextEntranceOperations } from "./entrance.r-aeb9187944b9c4de.js";
import { validateCohortArchive } from "./cohort.r-aeb9187944b9c4de.js";
import { initializePrehistory } from "../world/prehistory.r-5dc4b494a07ab653.js";
import { careerResult,compileThreeYearCareerCompletion } from "./career.r-aeb9187944b9c4de.js";
import { HOMEROOM_KEY,initializeHomeroom,failureResult,compileFailure,crisisObservation,authorizeRetry } from "./homeroom.r-aeb9187944b9c4de.js";
import { initializeSemesterReviews, pendingSemesterReview, semesterReviewData, acknowledgeSemesterReview } from "./reviews.r-8865a87d3cef0033.js";
import { initializeAnnualObservations,compileAnnualSuccess,compileThreeYearCohortCompletion,annualResult,ANNUAL_KEY,openAnnualObservations } from "./annual.r-aeb9187944b9c4de.js";
import { compileInstitution,tickOperation } from "./procedures.r-8865a87d3cef0033.js";
import { compileAcademic,academicState,academicSupportDueForWorld,withAcademicProjection,withDraftAcademicProjection,withStoredDraftAcademicProjection,academicVersion } from "./academics.r-aeb9187944b9c4de.js";
import { compileCampus,schoolEnabled,schoolActions,schoolEventOccupied } from "./campus.r-aeb9187944b9c4de.js";
import { formalSlot,calendarMilestones,teacherTenureAt } from "./schedule.r-aeb9187944b9c4de.js";
import { assessmentCalendar,planMode,THREE_YEAR,newThreeYearStart,semester,teachingTerm,yearData,nextPosition } from "../calendar/calendar.r-8865a87d3cef0033.js";
import { createRelationship, createReputation, directedKey, contactKey } from '../world/relationships.js';
import { compileNpcUpdate, checkNpcGroup, compileNpcClarification } from "./autonomy.r-aeb9187944b9c4de.js";
import { compileStory, guardStoryOperation, storyContent } from "./story.r-aeb9187944b9c4de.js";
import { registerEventCatalogue, selectWorldEvents, admissionEvent, lifecycleChange, eventExposure, guardSelectedProgress, selectedEvent } from "./event-selection.r-aeb9187944b9c4de.js";
import { careerRange } from "../calendar/calendar.r-8865a87d3cef0033.js";
import { executeSchool, arrangeReplenishment, dueTransfers } from "./school.r-46636d3fc51078bd.js";
import { deriveWorldPanel } from "../social/reputation.r-5dc4b494a07ab653.js";
import { ABILITY_NAMES, STATE_NAMES } from '../player/panel.js';
import { isCampOpeningPosition,isFormal, planPosition, planVacation, createCalendarBaseline, guardCalendarOperation, calendarAdmission, finishCalendarSlot, advanceFormalSlot } from "./schedule.r-aeb9187944b9c4de.js";
import { createId, validateId, validateEventEnvelope, restoreFoundationEnvelope, schoolEnrollmentReferences } from "../contracts/foundation.r-3167398ef2bdbf6b.js";
import { canonicalData, createSettlementSession, createCompilerSettlementSession, compilerDirectPanel, compilerSettlementSnapshot, startSettlement } from "../changes/settlement.r-3167398ef2bdbf6b.js";
import { targetRecord } from '../changes/targets.js';
import { createRandom, restoreRandom } from '../numeric/random.js';
import { assertShape, identifier } from '../player/panel.js';
import { probability } from '../numeric/math.js';
import { validateRoles } from '../world/roles.js';
import { WORLD_KEY, ATTEMPT_LINEAGE_KEY, worldAttemptIds, WorldError, ensure, same, runtimeOf, key, momentOf, knownActor, findEvent, findFact, findClaim, findKnowledge, syncWorldKnowledgeReferences, commitCompilerCow, sealStoredTransactionDraft, certifyExperimentalTransition, withDraftReferenceIndexes, validatePlan, validateSource, restoreWorldState,validateWorldState,cloneCheckedTransactionSource } from "./model.r-46636d3fc51078bd.js";

const clone=value=>structuredClone(value);
const verifiedTgCommands=new WeakMap(),isolatedHeadless=new WeakSet(),syncedNumbers=new WeakMap(),trustedDrafts=new WeakSet(),syncedEnrollments=new WeakMap();
function sessionPanel(world,session){const t=performance.now();try{return sessionPanelV4(world,session);}finally{globalThis.phase26gPerf?.('v4-panel-before',t);}}
function sessionPanelV4(world,session){
 return compilerDirectPanel(session)??(isolatedHeadless.has(world)?session.directPanel():null)??deriveWorldPanel(session.world());
}
function checkedPanel(world,n){const t=performance.now();try{return checkedPanelV4(world,n);}finally{globalThis.phase26gPerf?.('v4-panel-after',t);}}
function checkedPanelV4(world,n){
 if((isolatedHeadless.has(world)||trustedDrafts.has(world))&&n.player.abilities&&n.teacherStates&&!n.pTeacherState)
  return {...n.player.abilities,...n.teacherStates};
 return deriveWorldPanel(n);
}
function history(world,command,type,eventId,stageId,factIds,data) {
  const r=runtimeOf(world),order=r.history.length+1;
  const entry={id:createId('history',[world.identity.attemptId,command.id,String(order)]),order,operationId:command.id,attemptId:world.identity.attemptId,
    type,eventId,stageId,factIds:[...factIds],at:momentOf(world),cursor:r.plan.cursor,data:clone(data)};
  r.history.push(entry);return entry;
}
function atCurrentStage(world,eventId,stageId) {
  const event=findEvent(world,eventId);ensure(event.stageId===stageId,'STAGE','Operation targets a different current stage');return event;
}
function involve(event,...ids) { event.participantIds=[...new Set([...event.participantIds,...ids])]; }
const knownEmptyCarrierKnowledge=new WeakSet();
function syncReferences(world) {
  // The strictly validated base had no knowledge rows and therefore only
  // empty carrier projections. open-event enforces an empty carrier, and a
  // fact/link can only affect the projection after a knowledge row exists.
  if(knownEmptyCarrierKnowledge.has(world)&&runtimeOf(world).knowledge.length===0)return;
  syncWorldKnowledgeReferences(world);
}
function syncNumeric(world,session){const t=performance.now();try{return syncNumericV4(world,session);}finally{globalThis.phase26gPerf?.('v4-sync-numeric',t);}}
function syncNumericV4(world,session){
  const cache=isolatedHeadless.has(world)||trustedDrafts.has(world),prior=cache?syncedNumbers.get(world):null;
  const generation=cache?session.projectionGeneration():null;
  if(prior?.session===session&&prior.generation===generation&&prior.numeric===world.numeric)return;
  const {receiptCount,...current}=session.checkpoint();
  world.numeric={...current,receipts:world.numeric.receipts};
  if(cache)syncedNumbers.set(world,{session,generation,numeric:world.numeric});
}
const naturalSessions=new WeakMap();
function naturalAt(world,numericSession,position){const t=performance.now();try{return naturalAtV4(world,numericSession,position);}finally{globalThis.phase26gPerf?.('v4-natural-boundary',t);}}
function naturalAtV4(world,numericSession,position) {
  const stamp=key(position.date,position.schoolYearId,position.openingId,position.serviceYear);
  if(naturalSessions.get(numericSession)===stamp)return;
  numericSession.advanceDay({date:position.date,schoolYearId:position.schoolYearId,openingId:position.openingId,serviceYear:position.serviceYear,...(runtimeOf(world).plan.validation==='fixed-calendar-v2'?{teacherTenure:teacherTenureAt(world,position)}:{})});
  naturalSessions.set(numericSession,stamp);
}
function applyTeacherPolicy(world,command,numericSession,receipt,kind) {
  const date=world.position.date,attemptId=world.identity.attemptId;
  const states=numericSession.teacherStates();
  if(kind!=='adopt'&&(!states||STATE_NAMES.some(k=>states[k]===0)))return;
  const id=teacherStatePolicyId(attemptId,command.id,kind,date);
  const saved=numericSession.settle({attemptId,id,date,sequence:numericSession.cursor().nextSequence,operation:{type:'teacher-state-policy',kind,...(kind==='semester'&&hasBalance21D(world)?{difficulty:runtimeOf(world).plan.career.difficulty}:{})}});
  // Some internal operations replace the settlement session by restoring the
  // draft; keep its checkpoint and the in-flight receipt visible to them.
  syncNumeric(world,numericSession);
  if(!world.numeric.receipts.some(r=>r.id===id))world.numeric.receipts.push(saved);
  receipt.numericReceiptIds.push(id);
  history(world,command,'teacher-state-policy',null,null,[],{kind,receiptId:id});
}
function applyDepartureHoliday(world,command,numericSession,receipt) {
  if(!hasBalance21D(world)||!finalHolidaySlot(world))return;
  const {history:rows,plan}=runtimeOf(world),date=world.position.date;
  if(rows.some(h=>h.type==='slot-complete'&&h.cursor===plan.cursor)&&
     !rows.some(h=>h.type==='teacher-state-policy'&&h.data.kind==='holiday'&&h.at.date===date))
    applyTeacherPolicy(world,command,numericSession,receipt,'holiday');
}
function preconditions(world,conditions) {
  ensure(Array.isArray(conditions),'SCHEMA','Preconditions required');
  for(const c of conditions){
    if(c.type==='at') {assertShape(c,['type','date','slotId']);ensure(same(momentOf(world),{date:c.date,slotId:c.slotId}),'PRECONDITION','Wrong date/slot');}
    else if(c.type==='fact') {assertShape(c,['type','id']);findFact(world,c.id);}
    else if(c.type==='knows') {assertShape(c,['type','actorId','claimId','versionId']);ensure(findKnowledge(world,c.actorId,c.claimId,c.versionId),'PRECONDITION','Actor lacks required information');}
    else if(c.type==='choice-open') {assertShape(c,['type','eventId','stageId']);const e=atCurrentStage(world,c.eventId,c.stageId);ensure(e.choice&&e.choice.confirmedOptionId===null,'PRECONDITION','Choice is not open');}
    else throw new WorldError('PRECONDITION','Unknown precondition');
  }
}
function applyAcademicMovement(world,command,numericSession,receipt,boundary){
 const modern=boundary==='enter'&&world.extensions[COMPLETE_RECORDS_KEY]===COMPLETE_RECORDS;
 const r=runtimeOf(world);
 const direction=isIntegratedDirectCareer(world)?movementAt(world.position.date,boundary,{historical:!modern,
  seniorWinterAlreadyChecked:modern&&isSeniorTransferStart(world.position.date)&&legacySeniorTransferChecked(r.history)}):null;
 if(!direction)return numericSession;
 const n=numericSession.world(),decision=planAcademicMovement(world,n,direction);
 history(world,command,'school-movement-check',null,null,[],decision);
 if(direction==='out')return numericSession; // Commit departure only when the locked scene finishes.
 for(const op of academicMovementOperations(world,n,decision))numericSession=execute(world,command,op,numericSession,receipt,false,false,true);
 if(modern&&decision.gender){
  const school=r.history.findLast(h=>h.type==='school'&&h.operationId===command.id&&h.data.change.type==='school-enroll');
  const entry=numericSession.world().registry.enrollments.find(e=>e.from===world.position.date&&e.reason===school?.data.basisFactId);
  ensure(school&&entry,'SCHOOL_MOVEMENT','Transfer academic records require the actual enrollment receipt');
  numericSession=execute(world,command,{type:'academic',action:'recognize',personId:entry.personId,transferReceiptId:school.id},numericSession,receipt,false,false,true);
 }
 return numericSession;
}
function execute(world,command,op,numericSession,receipt,selectedAdmission=false,storyInternal=false,npcInternal=false) {
  const r=runtimeOf(world);
  if(isPhase20AvgOperation(op)){
    ensure(command.operations.length===1&&command.actorId===world.identity.playerId&&command.calendarContext?.kind==='routine',
      'PHASE20_AVG_PENDING','制度演出必須獨立保存');
    const state=planPhase20Avg(world,op);
    history(world,command,op.type,null,null,[],{sourceId:state.id,page:state.page});
    if(op.type==='phase20-avg-finish'&&state.kind==='out'){
      const n=numericSession.world();
      for(const child of academicMovementOperations(world,n,state.source.data))
        numericSession=execute(world,command,child,numericSession,receipt,false,false,true);
    }
    return numericSession;
  }
  if(op.type==='panel-settlement-read'){
    ensure(command.operations.length===1&&command.actorId===world.identity.playerId&&command.calendarContext?.kind==='routine',
      'PANEL_SETTLEMENT','結算已讀必須是教師的獨立操作');
    history(world,command,op.type,null,null,[],panelSettlementReadRecord(world,op));
    return numericSession;
  }
  if(['rescue-supply-draw','rescue-supply-ack','rescue-card-ack'].includes(op.type)){
    assertShape(op,op.type==='rescue-supply-draw'?['type']:['type','resultId']);
    ensure(command.operations.length===1&&command.actorId===world.identity.playerId&&command.calendarContext?.kind==='routine','RESCUE_CARD','救命卡須由玩家教師獨立提交');
    const inventory=rescueCardInventory(world);
    ensure(inventory,'RESCUE_CARD','找不到正式存檔裡的救命卡');
    if(op.type==='rescue-supply-draw'){
      const eligible=rescueCardSupplyOpportunity(world);
      ensure(eligible,'RESCUE_CARD','目前不是合法補給時點');
      const {attempts,random}=inventory.supply;
      const roll=rescueSupplyRoll(world.identity.careerId,random,attempts);
      const resultId=createId('effect',[command.attemptId,command.id,op.type]);
      const data={resultId,...eligible,...roll,beforeCount:inventory.count,afterCount:inventory.count+Number(roll.success)};
      inventory.version=2;inventory.count=data.afterCount;
      inventory.supply={attempts:attempts+1,random:roll.randomAfter,pending:data};
      history(world,command,op.type,null,null,[],data);
    }else{
      const pending=op.type==='rescue-card-ack'?inventory.pendingUse:inventory.supply.pending;
      ensure(pending?.resultId===op.resultId,'RESCUE_CARD','需確認原已保存的顯示內容');
      if(op.type==='rescue-card-ack')inventory.pendingUse=null;else inventory.supply.pending=null;
      history(world,command,op.type,null,null,[],{resultId:op.resultId});
    }
    return numericSession;
  }
  if(op.type==='phase21d-narration-page'){
    ensure(command.operations.length===1&&command.actorId===world.identity.playerId&&
      command.calendarContext?.kind==='routine'&&!pendingPanelSettlement(world)&&!pendingSemesterReview(world),
      'NARRATION','目前不能翻閱這段旁白');
    history(world,command,op.type,null,null,[],phase21dNarrationStep(world,op));
    return numericSession;
  }
  if(op.type==='rescue-reminder-defer'){
    assertShape(op,['type']);
    ensure(hasBalance21D(world)&&command.operations.length===1&&command.actorId===world.identity.playerId&&
      command.calendarContext?.kind==='routine'&&!rescueReminderDeferred(world)&&rescueCardOptions(world).length,
      'RESCUE_CARD','目前沒有可延後的救命卡提醒');
    history(world,command,op.type,null,null,[],{});
    return numericSession;
  }
  if(op.type==='rescue-card-use'){
    assertShape(op,['type','state']);
    ensure(command.operations.length===1&&command.actorId===world.identity.playerId&&command.calendarContext?.kind==='routine',
      'RESCUE_CARD','救命卡必須由玩家教師逐張提交');
    ensure(rescueCardOptions(world).includes(op.state),'RESCUE_CARD','此狀態或目前時段無法使用救命卡');
    const inventory=rescueCardInventory(world),beforeCount=inventory.count,receiptId=rescueCardReceiptId(command.attemptId,command.id);
    const saved=numericSession.settle({attemptId:command.attemptId,id:receiptId,date:world.position.date,
      sequence:numericSession.cursor().nextSequence,operation:{type:op.type,state:op.state,...(hasBalance21D(world)?{balance:BALANCE_21D}:{})}});
    syncNumeric(world,numericSession);
    if(!world.numeric.receipts.some(r=>r.id===receiptId))world.numeric.receipts.push(saved);
    inventory.version=2;inventory.count--;
    inventory.pendingUse={resultId:receiptId,state:op.state,before:saved.rescueCardState.before[op.state],after:saved.rescueCardState.after[op.state]};
    receipt.numericReceiptIds.push(receiptId);
    history(world,command,op.type,null,null,[],{state:op.state,beforeCount,afterCount:inventory.count,receiptId,presentation:2});
    return numericSession;
  }
  if(!aftercareAdoption(world)){const adoption=adoptionData(world);if(adoption)history(world,command,'aftercare-adoption',null,null,[],adoption);}
  ensure(storyInternal||npcInternal||['story','institution-tick'].includes(op.type)||!firstJournalRow(world,'homeroom-result',h=>h.data.effectiveAt),'YEAR_FAILED','No ordinary actions after effective interruption');
  ensure(!pendingSemesterReview(world)||['read-semester-review','institution-tick'].includes(op.type),'REVIEW_PENDING','Read the saved semester review before continuing');
  if(['finish-slot','advance-time','school-action','campus'].includes(op.type)){guardPCareerTime(world);guardTgCareerTime(world);}
  if(['draw-events','admit-event','story'].includes(op.type))ensure(pAllowsTG(world),'P_DATE_OWNERSHIP','P 日期不能執行 T/G 正式故事');
  if(op.type==='tg-career-draw'){
    assertShape(op,['type']);guardCalendarOperation(world,command,op);
    ensure(command.operations.length===1&&command.actorId===world.identity.playerId&&command.calendarContext?.kind==='formal-event','TG_CAREER','正式抽選必須是教師的獨立交易');
    history(world,command,'tg-career-draw',null,null,[],tgDrawRecord(world));
    return numericSession;
  }
  if(['tg-career-start','tg-career-confirm','tg-career-finish'].includes(op.type)){
    const confirm=op.type==='tg-career-confirm',finish=op.type==='tg-career-finish';
    assertShape(op,['type','storyId',...(confirm?['optionId','pages']:finish?['pages']:[])]);
    guardCalendarOperation(world,command,op);
    ensure(command.operations.length===1&&command.actorId===world.identity.playerId&&command.calendarContext?.kind==='formal-event',
      'TG_CAREER','正式故事只能由教師獨立操作');
    const reservation=tgCurrentCareerReservation(world),source=verifiedTgCommands.get(command);
    ensure(reservation?.storyId===op.storyId&&source?.storyId===op.storyId&&source.sourceSha256===reservation.sourceSha256&&source.type===reservation.type,
      'TG_CAREER','正式故事資料未驗證或不符目前預約');
    const status=tgCareerStatus(world,reservation),{eventId,stageId}=status;
    const participantIds=[world.identity.playerId,...new Set(Object.values(reservation.bindings).filter(id=>id!==world.identity.playerId&&!id.startsWith('tg-local:')))];
    function interact(pages){
      const ids=new Set(pages.map(page=>page.id));
      for(const fact of r.facts)if(fact.eventId===eventId&&fact.data.type===TG_INTERACTION_FACT)for(const id of fact.data.students)ids.delete(id);
      for(const id of ids)numericSession=execute(world,command,{type:'fact',id:createId('fact',[eventId,TG_INTERACTION_FACT,id]),
        eventId,stageId,subjectIds:[id],witnessIds:[world.identity.playerId],description:'正式劇情中已呈現有標註的直接互動',
        data:{type:TG_INTERACTION_FACT,storyId:op.storyId,sourceSha256:source.sourceSha256,students:[id]},categoryCodes:[],causeIds:[]},numericSession,receipt,false,eventId);
    }
    if(!confirm&&!finish){
      ensure(!status.started,'TG_CAREER','此篇正式故事已開始');
      const options=tgCareerVerifiedEventOptions(source).map(({id,emotional})=>({id,emotional}));
      numericSession=execute(world,command,{type:'open-event',event:{schemaVersion:1,id:eventId,stageId,definitionId:`formal-tg:${op.storyId}`,
        contentVersion:source.sourceSha256,type:'direct',participantIds,choice:{nodeId:'main',options,confirmedOptionId:null},facts:[],knowledge:[],results:[]}},
        numericSession,receipt,true,eventId);
      history(world,command,op.type,eventId,stageId,[],{storyId:op.storyId,sourceSha256:source.sourceSha256});
    }else if(confirm){
      ensure(status.started&&!status.confirmed,'TG_CAREER','尚未開始或已經確認此正式選項');
      const beforeRandom=structuredClone(world.random.events),outcome=planTgCareerResult(world,reservation,source,op.optionId,beforeRandom);
      ensure(outcome.status==='ready','TG_VALUE_UNAVAILABLE','正式結果缺少合法數值持有者：'+(outcome.unresolved??[]).map(x=>x.role+':'+x.code).join('、'));
      const proof=verifyTgCareerPresentedPages(world,reservation,source,op.pages);
      const optionText=tgCareerVerifiedEventOptions(source).find(x=>x.id===op.optionId).text;
      const panelBefore=formalPanelSnapshot(sessionPanel(world,numericSession));
      const {result}=outcome,factId=createId('fact',[eventId,'formal-outcome',result.resultId]);
      const effects=[];
      if(outcome.changes.length)effects.push({id:createId('effect',[eventId,'formal-deltas']),operation:{type:'direct',changes:outcome.changes}});
      const direct=isDirectCareer(world);
      // State uses the verified pre-result panel. Keep it before the C effect
      // in the same atomic result so the receipt verifier sees the same head.
      effects.push({id:createId('effect',[eventId,'formal-states']),operation:{type:'tg-teacher-state',storyType:reservation.type,raw:outcome.states,
        ...(direct?{abilityAverage:storyAbilityAverage(Object.fromEntries(ABILITY_NAMES.map(k=>[k,panelBefore[k]]))),...(hasBalance21D(world)?{balance:BALANCE_21D}:{})}:{})}});
      if(direct)effects.push({id:createId('effect',[eventId,'formal-abilities']),
        operation:{type:'tg-teacher-abilities',raw:outcome.teacherRaw}});
      world.random.events=result.randomAfter;
      numericSession=execute(world,command,{type:'confirm-choice',eventId,stageId,optionId:op.optionId,optionText},numericSession,receipt,false,eventId);
      numericSession=execute(world,command,{type:'fact',id:factId,eventId,stageId,subjectIds:participantIds,witnessIds:[world.identity.playerId],
        description:result.authored.consequence,data:{type:'tg-formal-outcome',storyId:op.storyId,resultId:result.resultId,sourceSha256:source.sourceSha256},categoryCodes:[],causeIds:[]},
        numericSession,receipt,false,eventId);
      numericSession=execute(world,command,{type:'result',id:createId('result',[eventId,'formal-outcome']),eventId,stageId,factId,
        subjectId:world.identity.playerId,facet:result.resultId,effects},numericSession,receipt,false,eventId);
      interact(proof);
      history(world,command,op.type,eventId,stageId,[factId],{storyId:op.storyId,sourceSha256:source.sourceSha256,optionId:op.optionId,resultId:result.resultId,
        beforeRandom,afterRandom:result.randomAfter,weights:tgOutcomeWeights(source,op.optionId),panelBefore,panelAfter:formalPanelSnapshot(sessionPanel(world,numericSession))});
    }else{
      ensure(status.confirmed&&!status.finished,'TG_CAREER','只有已確認且未完成的結果能結束');
      interact(verifyTgCareerPresentedPages(world,reservation,source,op.pages,{branch:status.confirmed.resultId}));
      history(world,command,op.type,eventId,stageId,[],{storyId:op.storyId,resultId:status.confirmed.resultId,sourceSha256:source.sourceSha256,
        receiptId:createId('settlement',[eventId,'visible-panel']),before:status.confirmed.panelBefore,after:status.confirmed.panelAfter});
    }
    return numericSession;
  }
  if(['p-adopt','p-draw','p-page','p-complete'].includes(op.type)){
    guardCalendarOperation(world,command,op);
    ensure(command.operations.length===1&&command.actorId===world.identity.playerId&&(command.calendarContext?.kind??'formal-event')==='formal-event','P_CAREER','P 事件必須由教師發出獨立正式操作');
    if((op.type==='p-page'||op.type==='p-complete')&&pendingPCareerH4(world))ensure(!pendingSchoolEvent(world),'AFTERCARE','請先完成本日優先的校務事件');
    let data;
    if(op.type==='p-adopt'){assertShape(op,['type']);data=pAdoptRecord(world);}
    else if(op.type==='p-draw'){assertShape(op,['type']);data=pDrawRecord(world);}
    else if(op.type==='p-page')data=pPageRecord(world,op);
    else {
      const compiled=pCompletion(world,op);data=compiled.data;
      if(compiled.numericOperation){
        naturalAt(world,numericSession,world.position);
        const settled=numericSession.settle({attemptId:world.identity.attemptId,id:data.receiptId,sequence:numericSession.cursor().nextSequence,date:world.position.date,operation:{...compiled.numericOperation,
          ...(isDirectCareer(world)?{abilityAverage:storyAbilityAverage(numericSession.world().player.abilities),...(hasBalance21D(world)?{balance:BALANCE_21D}:{})}:{})}});
        // Keep the ordered draft's receipt view current, as in the v3 worker.
        // Otherwise an earlier P panel appears only at final replay and makes
        // a later acknowledgement incorrectly jump the required FIFO order.
        if(!world.numeric.receipts.some(r=>r.id===settled.id))world.numeric.receipts.push(settled);
        receipt.numericReceiptIds.push(data.receiptId);
      }
    }
    history(world,command,'p-career-'+op.type.slice(2),null,null,[],data);
    return numericSession;
  }
  if(op.type==='institution-tick'){
    assertShape(op,['type']);syncNumeric(world,numericSession);const tick=tickOperation(world);if(!tick)return numericSession;
    for(const child of [{type:'open-event',event:tick.event},tick.fact,tick.operation])numericSession=execute(world,command,child,numericSession,receipt,false,false,true);
    return numericSession;
  }
  guardStoryOperation(world,op,storyInternal||npcInternal);
  if(op.eventId&&world.events.some(event=>event.id===op.eventId&&event.definitionId.startsWith('formal-tg:')))
    ensure(storyInternal===op.eventId,'TG_CAREER','正式事件只允許已驗證交易操作');
  if(!npcInternal&&!(storyInternal&&['academic','institution','school','homeroom-result'].includes(op.type)))guardCalendarOperation(world,command,op);
  guardSelectedProgress(world,op);
  if(op.type==='homeroom-result'){
    ensure(storyInternal&&op.eventId===storyInternal,'DUTY_SOURCE','Duty results require a confirmed registered story');history(world,command,'homeroom-result',op.eventId,findEvent(world,op.eventId).stageId,[op.basisFactId],op.data);
  } else if(op.type==='transition-school-year'){
    assertShape(op,['type']);ensure(command.actorId===world.identity.playerId,'ACTOR','Only the player continues a year');
    syncNumeric(world,numericSession);const n=numericSession.world(),target=n.registry.academicYear+1,y=yearData(target),next=nextPosition(world.position,r.plan.startYear,planMode(r.plan),r.plan.calendarVersion);
    ensure(world.extensions[ANNUAL_KEY]&&annualResult(world),'ANNUAL_PENDING','A verified annual success is required');
    ensure(next.date===y.summerCamp&&isCampOpeningPosition(r.plan,next)&&firstJournalRow(world,r.plan.cursor,h=>h.type==='slot-complete','cursor'),'TIME','Transition immediately before the next summer camp');
    ensure(world.position.serviceYear<3,'ANNUAL','The original cohort ends after its third year; no new cohort opens');
    applyDepartureHoliday(world,command,numericSession,receipt);
    numericSession=execute(world,command,{type:'school',basisFactId:null,change:{type:'school-year',academicYear:target}},numericSession,receipt,false,false,true);
    history(world,command,'year-transition',null,null,[],{academicYear:target,previousClassId:n.registry.homeClassId,classId:numericSession.world().registry.homeClassId,successId:annualResult(world).id});
    return numericSession;
  } else if(op.type==='settle-school-year'){
    assertShape(op,['type']);ensure(command.actorId===world.identity.playerId,'ACTOR','Only the player settles a year');
    syncNumeric(world,numericSession);history(world,command,'annual-success',null,null,[],compileAnnualSuccess(world));
    if(planMode(r.plan)===THREE_YEAR&&world.position.serviceYear===3){
      const completion=compileThreeYearCohortCompletion(world,command.id);
      if(isIntegratedDirectCareer(world)){
        const h=r.history;
        ensure(h.filter(row=>row.type==='aftercare-week-summary').length===4&&
          h.filter(row=>row.type==='p-career-complete'&&row.data.storyId?.startsWith('P6-')).length===4,'AFTERCARE','Finish four H4 weeks and four P6 stories before the direct terminal');
        world.extensions[PHASE20_RATING_KEY].terminal=capturePhase20RatingTerminal(world);
      }
      for(const child of completion.operations)numericSession=execute(world,command,child,numericSession,receipt,false,false,true);
      const a=completion.archive;const archive=history(world,command,'cohort-completion',a.eventId,a.stageId,a.factIds,a.data);
      syncNumeric(world,numericSession);validateCohortArchive(world,archive);
      history(world,command,'career-completion',null,null,[],compileThreeYearCareerCompletion(world));
    }
  } else if(op.type==='read-semester-review'){
    ensure(command.actorId===world.identity.playerId,'ACTOR','Only the player can acknowledge a report');
    history(world,command,'semester-review-read',null,null,[],acknowledgeSemesterReview(world,op));
    numericSession=applyAcademicMovement(world,command,numericSession,receipt,'review');
    if(directStateCareer(world)&&stateOpening('winter',world.position.date,r.plan.calendarVersion)){
      naturalAt(world,numericSession,world.position);
      applyTeacherPolicy(world,command,numericSession,receipt,'semester');
    }
  } else if(op.type==='institution'){
    syncNumeric(world,numericSession);const data=compileInstitution(world,op);history(world,command,'institution',null,null,[op.basisFactId],data);
  } else if(op.type==='academic'){
    ensure(command.actorId===world.identity.playerId,'ACTOR','Academic operations belong to the teacher');
    if(Object.hasOwn(op,'transferReceiptId'))ensure(npcInternal&&op.action==='recognize','SCHOOL_MOVEMENT','Transfer recognition is internal to the legal enrollment');
    syncNumeric(world,numericSession);const data=compileAcademic(world,op);world.random.academics=data.randomAfter;history(world,command,'academic',null,null,op.basisFactId?[op.basisFactId]:[],data);
    if(op.action==='publish'){
      const make=kind=>createId(kind,[world.identity.attemptId,'academic-report',data.input.termId,op.personId]),eventId=make('event'),stageId=make('stage'),factId=make('fact'),claimId=make('claim'),accessId=createId('fact',[factId,'student-access']),teacher=world.identity.playerId;
      const children=[{type:'open-event',event:{schemaVersion:1,id:eventId,definitionId:'procedure:academic-report',contentVersion:'school-v1',type:'direct',participantIds:[teacher,op.personId],stageId,facts:[],knowledge:[],results:[],choice:null}},
       {type:'fact',id:factId,eventId,stageId,subjectIds:[teacher,op.personId],witnessIds:[teacher],description:'學校完成當期客觀成績通知。',data:{type:'academic-report',...data.result},categoryCodes:[],causeIds:[]},
       {type:'claim',id:claimId,versionId:'report-v1',factId,statement:'學生取得本學期成績通知，平均為'+data.result.average+'。',sourceId:teacher},
       {type:'learn',actorId:teacher,claimId,versionId:'report-v1',source:{kind:'observation',actorId:teacher,basisFactId:factId},belief:'believed',confidence:1},
       {type:'fact',id:accessId,eventId,stageId,subjectIds:[op.personId],witnessIds:[op.personId],description:'學生取得自己的成績通知。',data:{type:'access',claimRefs:[{id:claimId,versionId:'report-v1'}]},categoryCodes:[],causeIds:[factId]},
       {type:'learn',actorId:op.personId,claimId,versionId:'report-v1',source:{kind:'document',actorId:op.personId,basisFactId:accessId},belief:'believed',confidence:1}];
      for(const child of children)numericSession=execute(world,command,child,numericSession,receipt,false,false,true);
    }
  } else if(op.type==='campus'){
    ensure(!pCareerConsumesSlot(world)||formalSlot(world).slot.protected||['exam','assembly','class-meeting'].includes(formalSlot(world).slot.kind)||['lunch','noon','dinner'].includes(world.position.slotId),'P_SLOT_CONSUMED','P 已經涵蓋這個時段，不能再獲取自由活動結果');
    assertShape(op,['type','activity']);syncNumeric(world,numericSession);const data=compileCampus(world,op.activity);
    for(const child of data.operations)numericSession=execute(world,command,child,numericSession,receipt,false,false,true);
    world.random.campus=data.randomAfter;history(world,command,'campus',null,null,[],data);
  } else if(op.type==='school-action'){
    assertShape(op,['type','activity']);ensure(schoolEnabled(world),'SCHOOL','Open academic term before school actions');
    if(formalSlot(world).slot.kind==='period'){
      ensure(op.activity==='automatic'&&schoolActions(world).includes('automatic'),'SCHOOL_ACTION','A pending event or unavailable routine blocks this period');
    }else numericSession=execute(world,command,{type:'campus',activity:op.activity},numericSession,receipt);
    numericSession=execute(world,command,{type:'finish-slot',completedActivityIds:formalSlot(world).slot.activityIds},numericSession,receipt);
    if(pendingSemesterReview(world))return numericSession;
    return execute(world,command,{type:'advance-time',planId:r.plan.id,steps:1},numericSession,receipt);
  } else if(op.type==='npc-update'){
    assertShape(op,['type']);syncNumeric(world,numericSession);
    const data=compileNpcUpdate(world);
    if(data.duplicate)return numericSession;
    if(!data.decisions.length)return numericSession;
    for(const child of data.operations)numericSession=execute(world,command,child,numericSession,receipt,false,false,true);
    world.random.social=data.randomAfter;
    history(world,command,'npc-update',null,null,[],data);
  } else if(op.type==='npc-clarify'){
    const beforeOrder=r.history.length+1,operations=compileNpcClarification(world,op);
    for(const child of operations)numericSession=execute(world,command,child,numericSession,receipt,false,false,true);
    history(world,command,'npc-clarify',null,null,[],{operation:op,operations,beforeOrder});
  } else if(op.type==='npc-group'){
    history(world,command,'npc-group',null,null,[op.basisFactId],checkNpcGroup(world,op));
  } else if(op.type==='story'){
    ensure(command.actorId===world.identity.playerId,'ACTOR','Only the player operates a story');
    if(op.action==='confirm')naturalAt(world,numericSession,world.position);
    syncNumeric(world,numericSession);
    const panelWitness=r.plan.validation==='fixed-calendar-v2'&&op.action==='confirm'&&!isDirectCareer(world);
    const beforeOrder=r.history.length+1,compilerContract=storyContent(world,op.eventId)?.compilerContract??1;
    const numericContext=compilerContract===2?captureStoryNumeric(world,op,{operationId:command.id,beforeOrder,contentDigest:storyDigest(storyContent(world,op.eventId))}):null;
    const compiled=compileStory(world,op,{panelWitness,compilerContract,numericContext});
    const numericWitness=numericContext?.finish()??null;
    const beforePanel=sessionPanel(world,numericSession);
    for(const child of compiled.operations)numericSession=execute(world,command,child,numericSession,receipt,false,op.eventId);
    const panel=sessionPanel(world,numericSession);
    compiled.state.panelDelta=Object.fromEntries(Object.keys(panel).map(k=>[k,compiled.state.panelDelta[k]+(op.action==='confirm'?panel[k]-beforePanel[k]:0)]));
    history(world,command,'story',op.eventId,world.events.find(e=>e.id===op.eventId).stageId,[],{action:clone(op),state:compiled.state,operations:compiled.operations,inputs:compiled.inputs,...(compilerContract===2?{compilerContract:2,beforeOrder,numericWitness}:{}),...(panelWitness?{panelWitnessVersion:1}:{}),...(op.action==='confirm'&&numericSession.teacherStates()?{directStatePanel:true}:{})});
  } else if(op.type==='register-event-catalogue'){
    history(world,command,'event-catalogue',null,null,[],registerEventCatalogue(world,op));
  } else if(op.type==='draw-events'){
    ensure(!firstJournalRow(world,world.position.date,h=>h.type==='tg-career-draw','date'),
      'TG_CAREER','正式 T/G 日鎖不接受舊代表事件的抽選');
    syncNumeric(world,numericSession);
    const data=selectWorldEvents(world,op,command,receipt);
    history(world,command,'event-selection',null,null,[],data);
  } else if(op.type==='admit-event'){
    let event;
    try{event=admissionEvent(world,op);}catch(error){
      if(error.code!=='ISSUE_ADMISSION_REJECTED')throw error;
      const s=selectedEvent(world,op.eventId);
      history(world,command,'event-admission-rejection',null,null,[],{bindingContract:1,eventId:s.eventId,issueIds:s.issueBindings.map(b=>b.issueId),reason:error.message});return numericSession;
    }

    numericSession=execute(world,command,{type:'open-event',event},numericSession,receipt,true);
    history(world,command,'event-lifecycle',event.id,event.stageId,[],{previous:'reserved',status:'active',basisFactId:null});
    if(storyContent(world,event.id))numericSession=execute(world,command,{type:'story',eventId:event.id,action:'start',optionId:null},numericSession,receipt);
  } else if(op.type==='event-exposure'){
    const data=eventExposure(world,op),event=findEvent(world,op.eventId);
    history(world,command,'event-exposure',event.id,event.stageId,[op.basisFactId],data);
  } else if(op.type==='event-lifecycle'){
    const data=lifecycleChange(world,op),event=findEvent(world,op.eventId);
    history(world,command,'event-lifecycle',event.id,event.stageId,[op.basisFactId],data);
  } else if(op.type==='school'){
    if(isIntegratedDirectCareer(world)&&['school-enroll','school-leave','school-transfer-plan','school-transfer-complete'].includes(op.change.type))
      ensure(npcInternal,'SCHOOL_MOVEMENT','The formal calendar owns student movements');
    if(op.change.type==='school-end-homeroom')ensure(npcInternal,'ANNUAL','Normal duty completion is internal to the atomic completion transaction');
    if(world.extensions[ANNUAL_KEY]&&['school-year','school-cohort','school-graduate'].includes(op.change.type))ensure(npcInternal,'ANNUAL','Formal affiliations require the annual transition');
    if(world.extensions[HOMEROOM_KEY]&&op.change.type==='school-assignment'){const n=numericSession.world(),current=n.registry.assignments.find(a=>a.id===op.change.endsId);if(current?.personId===world.identity.playerId&&current.roleId===9&&[world.extensions[HOMEROOM_KEY].classId,n.registry.homeClassId].includes(current.classId))ensure(storyInternal,'DUTY_SOURCE','Original duty execution requires its registered story consequence');if(op.change.personId===world.identity.playerId&&op.change.roleId===9&&op.change.classId!==null)ensure(npcInternal,'DUTY_SOURCE','Only a lawful annual transition assigns the formal homeroom');}
    const result=executeSchool(world,op,numericSession);
    if(op.change.type==='school-initialize'&&r.plan.career?.version===2&&r.plan.career.difficulty!=='hard'){
      const c=r.plan.career;initializePrehistory(result.snapshot.evolution.world,{seed:c.backgroundSeed,count:c.difficulty==='normal'?4:6,subject:r.plan.subject});
    }
    history(world,command,'school',null,null,op.basisFactId===null?[]:[op.basisFactId],result.data);
    world.numeric=clone(result.snapshot);
    numericSession=createSettlementSession(result.snapshot);
    if(schoolEnabled(world)&&['school-enroll','school-leave','school-transfer-complete'].includes(op.change.type)){const term=teachingTerm(world.position.date);if(term&&academicTermStatus(world,term.id)&&!academicTermStatus(world,term.id).closed)return execute(world,command,{type:'academic',action:'sync',termId:term.id},numericSession,receipt,false,false,true);}
    return numericSession;
  } else if(op.type==='open-event') {
    assertShape(op,['type','event']);validateEventEnvelope(op.event);
    ensure(selectedAdmission||/^(synthetic:|procedure:|activity:)/.test(op.event.definitionId),'EVENT_SELECTION','Formal events must use a locked selection admission');
    ensure(!indexedReference(world,'events',op.event.id),'DUPLICATE','Event ID already exists');
    ensure(!op.event.facts.length&&!op.event.knowledge.length&&!op.event.results.length&&op.event.choice?.confirmedOptionId==null,'SCHEMA','Open an empty event; create facts/results through operations');
    ensure(!indexedReference(world,'stages',op.event.stageId),'DUPLICATE','Stage already exists');
    op.event.participantIds.forEach(id=>knownActor(world,id));world.events.push(clone(op.event));
    const admission=npcInternal?null:calendarAdmission(world,command);
    const h=history(world,command,'stage',op.event.id,op.event.stageId,[],{definitionId:op.event.definitionId,...(admission?{calendarAdmission:admission}:{})});
    r.stages.push({id:op.event.stageId,eventId:op.event.id,order:h.order});
  } else if(op.type==='fact') {
    ensure(op.data?.type!==TG_INTERACTION_FACT||storyInternal,'TG_CAREER','Formal exposure facts require an actual story transaction');
    assertShape(op,['type','id','eventId','stageId','subjectIds','witnessIds','description','data','categoryCodes','causeIds']);
    const event=atCurrentStage(world,op.eventId,op.stageId);validateId(op.id,'fact');identifier(op.description);
    ensure(!indexedReference(world,'facts',op.id),'DUPLICATE','Objective fact already exists');
    ensure(Array.isArray(op.subjectIds)&&op.subjectIds.length>0&&Array.isArray(op.witnessIds)&&Array.isArray(op.causeIds),'SCHEMA','Explicit fact subjects, witnesses and causes required');
    [...op.subjectIds,...op.witnessIds].forEach(id=>knownActor(world,id));op.causeIds.forEach(id=>findFact(world,id));
    involve(event,...op.subjectIds,...op.witnessIds);
    const h=history(world,command,'fact',event.id,event.stageId,op.causeIds,{factId:op.id});
    const fact={id:op.id,eventId:event.id,stageId:event.stageId,subjectIds:clone(op.subjectIds),witnessIds:clone(op.witnessIds),description:op.description,
      occurredAt:momentOf(world),cursor:r.plan.cursor,order:h.order,categoryCodes:clone(op.categoryCodes),causeIds:clone(op.causeIds),data:clone(op.data)};
    r.facts.push(fact);event.facts.push({id:fact.id,subjectIds:clone(fact.subjectIds),occurredAt:momentOf(world)});
    if(fact.data.type==='contact'){
      const snapshot=numericSession.snapshot(),n=snapshot.evolution.world,rng=restoreRandom(n.random.relationships);
      for(const a of fact.subjectIds)for(const b of fact.subjectIds)if(a!==b&&!n.relationships[directedKey(a,b)]){
        const contact=contactKey(a,b);n.contacts[contact]??={a,b,reference:fact.id};
        n.relationships[directedKey(a,b)]=createRelationship(n,a,b,rng);
        if(b===world.identity.playerId)n.reputations[directedKey(a,b)]=createReputation(n,a,b,rng);
      }
      n.random.relationships=rng.snapshot();numericSession=createSettlementSession(snapshot);world.numeric=clone(snapshot);
    }

  } else if(op.type==='link-fact') {
    assertShape(op,['type','eventId','stageId','factId']);const e=atCurrentStage(world,op.eventId,op.stageId),f=findFact(world,op.factId);
    ensure(!e.facts.some(ref=>ref.id===f.id),'DUPLICATE','Fact already linked');involve(e,...f.subjectIds);
    e.facts.push({id:f.id,subjectIds:clone(f.subjectIds),occurredAt:clone(f.occurredAt)});
    history(world,command,'link',e.id,e.stageId,[f.id],{});
  } else if(op.type==='claim') {
    assertShape(op,['type','id','versionId','factId','statement','sourceId']);validateId(op.id,'claim');identifier(op.versionId);identifier(op.statement);knownActor(world,op.sourceId);
    const fact=findFact(world,op.factId);ensure(!indexedReference(world,'claims',op.id,op.versionId),'DUPLICATE','Claim version already exists');
    const h=history(world,command,'claim',fact.eventId,fact.stageId,[fact.id],{claimId:op.id,versionId:op.versionId});
    r.claims.push({id:op.id,versionId:op.versionId,factId:fact.id,statement:op.statement,sourceId:op.sourceId,at:momentOf(world),cursor:r.plan.cursor,order:h.order});
  } else if(op.type==='learn') {
    assertShape(op,['type','actorId','claimId','versionId','source','belief','confidence']);const c=findClaim(world,op.claimId,op.versionId),f=findFact(world,c.factId);
    ensure(['believed','rejected','uncertain'].includes(op.belief),'KNOWLEDGE','Invalid belief');probability(op.confidence);
    ensure(!findKnowledge(world,op.actorId,c.id,c.versionId),'DUPLICATE','Version already known; revise belief explicitly');
    validateSource(world,op.actorId,f.id,c.id,c.versionId,op.source,momentOf(world),r.plan.cursor,r.history.length+1);
    const h=history(world,command,'knowledge',f.eventId,f.stageId,[f.id],{actorId:op.actorId,claimId:c.id,versionId:c.versionId,belief:op.belief,confidence:op.confidence});
    r.knowledge.push({actorId:op.actorId,factId:f.id,claimId:c.id,versionId:c.versionId,acquiredAt:momentOf(world),cursor:r.plan.cursor,order:h.order,source:clone(op.source),belief:op.belief,confidence:op.confidence});
    if(op.belief==='believed')for(const old of r.knowledge.filter(k=>k.actorId===op.actorId&&k.claimId===c.id&&k.versionId!==c.versionId&&k.belief==='believed')){
      const before={belief:old.belief,confidence:old.confidence};old.belief='uncertain';old.confidence=.4;
      history(world,command,'belief',f.eventId,f.stageId,[f.id],{actorId:old.actorId,claimId:old.claimId,versionId:old.versionId,before,after:{belief:old.belief,confidence:old.confidence}});
    }
    for(const event of world.events)if(event.facts.some(ref=>ref.id===f.id)&&!storyContent(world,event.id))involve(event,op.actorId,op.source.actorId);
  } else if(op.type==='belief') {
    assertShape(op,['type','actorId','claimId','versionId','belief','confidence']);
    ensure(['believed','rejected','uncertain'].includes(op.belief),'KNOWLEDGE','Invalid belief');probability(op.confidence);
    const k=findKnowledge(world,op.actorId,op.claimId,op.versionId);ensure(k,'KNOWLEDGE','Cannot believe an unknown version');
    const f=findFact(world,k.factId);const before={belief:k.belief,confidence:k.confidence};k.belief=op.belief;k.confidence=op.confidence;
    history(world,command,'belief',f.eventId,f.stageId,[f.id],{actorId:k.actorId,claimId:k.claimId,versionId:k.versionId,before,after:{belief:k.belief,confidence:k.confidence}});
    if(k.belief==='believed')for(const old of r.knowledge.filter(x=>x!==k&&x.actorId===k.actorId&&x.claimId===k.claimId&&x.belief==='believed')){
      const before={belief:old.belief,confidence:old.confidence};old.belief='uncertain';old.confidence=.4;
      history(world,command,'belief',f.eventId,f.stageId,[f.id],{actorId:old.actorId,claimId:old.claimId,versionId:old.versionId,before,after:{belief:old.belief,confidence:old.confidence}});
    }

  } else if(op.type==='reveal') {
    assertShape(op,['type','actorId','factId','source']);const f=findFact(world,op.factId);
    ensure(!r.disclosures.some(d=>d.actorId===op.actorId&&d.factId===f.id),'DUPLICATE','Fact already disclosed');
    validateSource(world,op.actorId,f.id,null,null,op.source,momentOf(world),r.plan.cursor,r.history.length+1);
    const h=history(world,command,'disclosure',f.eventId,f.stageId,[f.id],{actorId:op.actorId});
    r.disclosures.push({actorId:op.actorId,factId:f.id,at:momentOf(world),cursor:r.plan.cursor,order:h.order,source:clone(op.source)});
  } else if(op.type==='result') {
    assertShape(op,['type','id','eventId','stageId','factId','subjectId','facet','effects']);const event=atCurrentStage(world,op.eventId,op.stageId),fact=findFact(world,op.factId);
    validateId(op.id,'result');identifier(op.facet);knownActor(world,op.subjectId);
    ensure(event.facts.some(ref=>ref.id===fact.id)&&fact.subjectIds.includes(op.subjectId),'REFERENCE','Result lacks linked fact/subject');
    ensure(!world.events.some(e=>e.results.some(result=>result.id===op.id||(e.id===op.eventId&&result.stageId===op.stageId&&key(result.factId,result.subjectId,result.facet)===key(op.factId,op.subjectId,op.facet)))),'DUPLICATE','Result or semantic consequence already settled');
    ensure(Array.isArray(op.effects),'SCHEMA','Effects required');
    const result={id:op.id,stageId:op.stageId,factId:fact.id,subjectId:op.subjectId,facet:op.facet,effectIds:[],settlementId:createId('settlement',[world.identity.attemptId,command.id])};
    for(const effect of op.effects){
      assertShape(effect,['id','operation']);
      ensure(!['teacher-state-policy','rescue-card-use'].includes(effect.operation.type)&&(!directStateCareer(world)||effect.operation.type!=='recovery'),'STATE_POLICY','Teacher recovery is not an event result');
      if(effect.operation.type==='tg-teacher-abilities')ensure(isDirectCareer(world)&&verifiedTgCommands.has(command)&&
        command.operations[0].type==='tg-career-confirm'&&effect.id===createId('effect',[event.id,'formal-abilities']),
        'TG_CAREER','C ability settlement requires a verified formal T/G choice');
      validateId(effect.id,'effect');ensure(!indexedReference(world,'effects',effect.id),'DUPLICATE','Effect already settled');
      naturalAt(world,numericSession,world.position);const cursor=numericSession.cursor();
      const observeAll=!isolatedHeadless.has(world)||!['p-teacher-state','tg-teacher-state','tg-teacher-abilities'].includes(effect.operation.type);
      const before=observeAll?numericSession.world():null;
      const numerical=numericSession.settle({attemptId:world.identity.attemptId,id:effect.id,sequence:cursor.nextSequence,date:world.position.date,operation:effect.operation});
      const after=numerical.changes.length?numericSession.world():null,observed=new Map();
      for(const change of numerical.changes)observed.set(key(change.target,change.code),{target:change.target,code:change.code,before:targetRecord(before,change.target)[change.code],after:targetRecord(after,change.target)[change.code]});
      const h=history(world,command,'effect',event.id,event.stageId,[fact.id],{resultId:result.id,effectId:effect.id,numericReceiptId:numerical.id,changes:numerical.changes,observed:[...observed.values()]});
      r.effects.push({id:effect.id,resultId:result.id,attemptId:world.identity.attemptId,numericReceiptId:numerical.id,order:h.order});result.effectIds.push(effect.id);receipt.numericReceiptIds.push(effect.id);
    }
    event.results.push(result);history(world,command,'result',event.id,event.stageId,[fact.id],{resultId:result.id});
  } else if(op.type==='confirm-choice') {
    assertShape(op,['type','eventId','stageId','optionId','optionText']);identifier(op.optionText);
    ensure(command.actorId===world.identity.playerId,'ACTOR','Only the player confirms teacher choices');
    const event=atCurrentStage(world,op.eventId,op.stageId),choice=event.choice;
    ensure(choice&&choice.confirmedOptionId===null,'CHOICE','Decision already locked or absent');
    ensure(choice.options.some(o=>o.id===op.optionId),'CHOICE','Unknown option');choice.confirmedOptionId=op.optionId;
    history(world,command,'choice',event.id,event.stageId,[],{actorId:command.actorId,nodeId:choice.nodeId,optionId:op.optionId,optionText:op.optionText});
  } else if(op.type==='stage') {
    assertShape(op,['type','eventId','fromStageId','stageId','choice']);const event=atCurrentStage(world,op.eventId,op.fromStageId);validateId(op.stageId,'stage');
    ensure(op.choice?.confirmedOptionId==null,'CHOICE','A new stage cannot pre-confirm a choice');
    ensure(event.choice===null||event.choice.confirmedOptionId!==null,'CHOICE','Cannot abandon an unresolved decision');
    ensure(!indexedReference(world,'stages',op.stageId),'DUPLICATE','Stage ID already used');event.stageId=op.stageId;event.choice=clone(op.choice);
    const h=history(world,command,'stage',event.id,event.stageId,[],{previousStageId:op.fromStageId});r.stages.push({id:op.stageId,eventId:event.id,order:h.order});
  } else if(op.type==='aftercare-week') {
    assertShape(op,['type',...(Object.hasOwn(op,'includeP6')?['includeP6']:[]),...(Object.hasOwn(op,'deferBoundary')?['deferBoundary']:[])]);
    ensure((!Object.hasOwn(op,'includeP6')||op.includeP6===true)&&(!Object.hasOwn(op,'deferBoundary')||op.deferBoundary===true)&&command.actorId===world.identity.playerId&&command.operations.length===1&&command.calendarContext?.kind==='routine','AFTERCARE','Advance one week in its own routine transaction');
    ensure(aftercareActive(world),'AFTERCARE','Not in senior aftercare');
    ensure(!pendingPCareerH4(world),'P_STORY_PENDING','請先讀完本時段的 P6 事件');
    const priorTask=activeAftercareWeek(world);
    let task=priorTask?.data;
    const owner=priorTask&&findIndexedCommit(world,priorTask.operationId,priorTask.attemptId);
    const includeP6=priorTask?JSON.parse(owner.request).operations[0].includeP6===true:op.includeP6===true;
    ensure(!isIntegratedDirectCareer(world)||includeP6,'AFTERCARE','The full direct career requires the four P6 weeks');
    if(!task){task=weekStartData(world);history(world,command,'aftercare-week-start',null,null,[],task);}
    for(let count=0;count<160;count++){
      syncNumeric(world,numericSession);
      if(!isDirectCareer(world)&&world.extensions[HOMEROOM_KEY]&&!firstJournalRow(world,world.position.date,h=>h.type==='crisis-observation','date')&&!annualResult(world))history(world,command,'crisis-observation',null,null,[],crisisObservation(world));
      if(pendingSchoolEvent(world))break;
      if(!firstJournalRow(world,world.position.date,h=>h.type==='event-selection','date')){
        const catalogue=lastJournalRow(world,'event-catalogue');
        const draw=catalogue?{type:'draw-events',catalogueId:catalogue.data.catalogueId}:{type:'draw-events',definitions:[],bindings:[],engineering:true};
        // Selection keeps its original formal channel; the weekly driver owns no story decisions.
        numericSession=execute(world,{...command,calendarContext:{kind:'formal-event'}},draw,numericSession,receipt);
        if(pendingSchoolEvent(world))break;
      }
      const complete=firstJournalRow(world,r.plan.cursor,h=>h.type==='slot-complete','cursor');
      if(!complete){
        const draw=includeP6?pH4DrawRecord(world):null;
        if(draw){history(world,command,'p-career-h4-draw',null,null,[],draw);break;}
        if(pendingPCareerH4(world))break;
        const day=runtimeCalendarDay(world);
        if(day.slots.at(-1).id===world.position.slotId&&!firstJournalRow(world,r.plan.cursor,h=>h.type==='campus','cursor')&&!schoolEventOccupied(world))numericSession=execute(world,command,{type:'campus',activity:world.position.date===task.startDate?'aftercare-admin':'rest'},numericSession,receipt);
        numericSession=execute(world,command,{type:'finish-slot',completedActivityIds:[]},numericSession,receipt);
      }
      if(world.position.date===task.endDate&&runtimeCalendarDay(world).slots.at(-1).id===world.position.slotId){
        syncNumeric(world,numericSession);history(world,command,'aftercare-week-summary',null,null,[],weekSummary(world,task));
        if(!op.deferBoundary&&world.position.date!==aftercareAdoption(world).data.endDate&&!pendingSemesterReview(world))numericSession=execute(world,command,{type:'advance-time',planId:r.plan.id,steps:1},numericSession,receipt);
        break;
      }
      if(pendingSemesterReview(world)||pendingSchoolEvent(world))break;
      numericSession=execute(world,command,{type:'advance-time',planId:r.plan.id,steps:1},numericSession,receipt);
      ensure(count<159,'AFTERCARE','Week exceeded bounded original slots');
    }
  } else if(op.type==='plan-vacation') {
    const panel=sessionPanel(world,numericSession);planVacation(world,op,Object.fromEntries(STATE_NAMES.map(k=>[k,panel[k]])));history(world,command,'vacation-plan',null,null,[],{id:op.id,direction:op.direction,weeks:op.weeks});
  } else if(op.type==='finish-slot') {
    const activeSlot=formalSlot(world).slot;
    const consumed=pCareerConsumesSlot(world)&&!activeSlot.protected&&!['exam','assembly','class-meeting'].includes(activeSlot.kind)&&!['lunch','noon','dinner'].includes(world.position.slotId);
    if(schoolEnabled(world)&&activeSlot.kind!=='period'&&!consumed&&!aftercareActive(world)&&!schoolEventOccupied(world)&&!firstJournalRow(world,r.plan.cursor,h=>h.type==='campus','cursor')){
      const activity=r.plan.vacation?.direction??(schoolActions(world).includes('automatic')?'automatic':null);
      ensure(activity,'SCHOOL_ACTION','Choose the legal routine activity before completing this slot');
      numericSession=execute(world,command,{type:'campus',activity},numericSession,receipt);
    }
    if(schoolEnabled(world)){
      const term=teachingTerm(world.position.date);
      if(term){const savedTerm=academicTermStatus(world,term.id);if(!savedTerm)numericSession=execute(world,command,{type:'academic',action:'open',termId:term.id},numericSession,receipt,false,false,true);else if(assessmentCalendar(term.id,savedTerm.grade,r.plan.calendarVersion).assessmentPolicy&&!savedTerm.assessmentPolicy)numericSession=execute(world,command,{type:'academic',action:'adopt-senior-policy',termId:term.id},numericSession,receipt,false,false,true);}
      if(term&&!term.camp){const policy=assessmentCalendar(term.id,formalSlot(world).day.grade,r.plan.calendarVersion),rounds=[...policy.exams,...(policy.ordinaryAssessmentDates?[{round:0,dates:policy.ordinaryAssessmentDates}]:[])];
        for(const {round,dates} of rounds)if(['p8','dinner','study1','study2','study3','private'].includes(world.position.slotId)&&world.position.date===dates.at(-1)&&!firstJournalRow(world,'academic',h=>h.data.input.termId===term.id&&h.data.input.action==='assess'&&h.data.input.round===round))numericSession=execute(world,command,{type:'academic',action:'assess',termId:term.id,round},numericSession,receipt,false,false,true);
      }
    }
    if(schoolEnabled(world)){const term=teachingTerm(world.position.date),day=formalSlot(world).day;if(term&&!term.camp&&world.position.date===(assessmentCalendar(term.id,day.grade,r.plan.calendarVersion).marksCloseDate??semester(term.id).end)&&day.slots.at(-1).id===world.position.slotId&&!academicTermStatus(world,term.id)?.closed)numericSession=execute(world,command,{type:'academic',action:'close',termId:term.id},numericSession,receipt,false,false,true);}
    if(schoolEnabled(world)){const term=teachingTerm(world.position.date),saved=term&&academicTermStatus(world,term.id);if(saved?.assessmentPolicy&&saved.closed&&!saved.publishedAt&&world.position.date>=saved.assessmentWindow.publicationDate)numericSession=execute(world,command,{type:'academic',action:'release',termId:term.id},numericSession,receipt,false,false,true);}
    if(schoolEnabled(world)&&formalSlot(world).day.slots.at(-1).id===world.position.slotId&&academicSupportDueForWorld(world))numericSession=execute(world,command,{type:'academic',action:'support'},numericSession,receipt,false,false,true);
    numericSession=execute(world,command,{type:'institution-tick'},numericSession,receipt);
    numericSession=execute(world,command,{type:'npc-update'},numericSession,receipt);
    finishCalendarSlot(world,op);naturalAt(world,numericSession,world.position);history(world,command,'slot-complete',null,null,[],{activityIds:op.completedActivityIds});
    if(!hasBalance21D(world)&&finalHolidaySlot(world))applyTeacherPolicy(world,command,numericSession,receipt,'holiday');
    syncNumeric(world,numericSession);
    if(schoolEnabled(world)){const term=teachingTerm(world.position.date),saved=term&&academicTermStatus(world,term.id);if(saved?.assessmentPolicy&&saved.closed&&world.position.date===saved.assessmentWindow.studyCompletionDate&&formalSlot(world).day.slots.at(-1).id===world.position.slotId&&!saved.review){
      if(!saved.studyCompletedAt)numericSession=execute(world,command,{type:'academic',action:'complete-study',termId:term.id},numericSession,receipt,false,false,true);
      numericSession=execute(world,command,{type:'academic',action:'review',termId:term.id},numericSession,receipt,false,false,true);
    }}
    if(schoolEnabled(world)&&entranceCalendarEnabled(world)&&formalSlot(world).day.slots.at(-1).id===world.position.slotId)for(const entrance of nextEntranceOperations(world,academicState(world)))numericSession=execute(world,command,entrance,numericSession,receipt,false,false,true);
    const review=semesterReviewData(world);if(review)history(world,command,'semester-review',null,null,[],review);
  } else if(op.type==='advance-time') {
    // Routine composite actions usually finish + advance together. Preserve the
    // optional window until a subsequent, independent player decision to advance.
    if(command.operations[0].type!=='advance-time'&&
      lastJournalRow(world,r.plan.cursor,h=>h.type==='slot-complete','cursor')?.operationId===command.id&&
      (rescueCardSupplyOpportunity(world)||rescueCardOptions(world).length))return numericSession;
    if(directStateCareer(world)&&world.extensions[HOMEROOM_KEY]&&STATE_NAMES.some(k=>numericSession.teacherStates()?.[k]===0))return numericSession;
    ensure(!rescueCardSupplyOpportunity(world),'RESCUE_SUPPLY_PENDING','請先完成今日的小確幸補給');
    applyDepartureHoliday(world,command,numericSession,receipt);
    const previousDate=world.position.date;
    ensure(!pendingSemesterReview(world),'REVIEW_PENDING','Read the saved semester review before advancing');
    if(world.extensions[ANNUAL_KEY]&&calendarMilestones(world).annualSettlementReady)ensure(annualResult(world),'ANNUAL_PENDING','Settle the academic year before continuing');
    assertShape(op,['type','planId','steps']);ensure(op.planId===r.plan.id&&Number.isInteger(op.steps)&&op.steps>0,'TIME','Invalid time progression');
    if(isFormal(r.plan)){
      const next=nextPosition(world.position,r.plan.startYear,planMode(r.plan),r.plan.calendarVersion);if(planMode(r.plan)===THREE_YEAR&&next.date===yearData(Number(next.date.slice(0,4))).summerCamp&&next.date!==world.position.date){const single=command.operations.length===1&&['advance-time','school-action'].includes(command.operations[0].type),vacationEnd=command.operations.length===2&&command.operations[0].type==='finish-slot'&&command.operations[1].type==='advance-time';ensure(single||vacationEnd,'SNAPSHOT','Summer entry must end its atomic command before further work');}if(world.extensions[ANNUAL_KEY]&&next.serviceYear>world.position.serviceYear){ensure(annualResult(world)&&numericSession.world().registry.academicYear===r.plan.startYear+next.serviceYear-1,'ANNUAL_PENDING','Complete annual affiliations before autumn opening');const single=command.operations.length===1&&['advance-time','school-action'].includes(command.operations[0].type),vacationEnd=command.operations.length===2&&command.operations[0].type==='finish-slot'&&command.operations[1].type==='advance-time';ensure(single||vacationEnd,'SNAPSHOT','Autumn entry must finish its atomic command before further work');}
      naturalAt(world,numericSession,world.position);
      if(r.plan.vacation&&world.position.date===r.plan.vacation.endDate){const task=r.plan.vacation,panel=sessionPanel(world,numericSession),after=Object.fromEntries(STATE_NAMES.map(k=>[k,panel[k]]));history(world,command,'vacation-summary',null,null,[],{...task,after,delta:Object.fromEntries(STATE_NAMES.map(k=>[k,after[k]-task.before[k]]))});r.plan.vacation=null;}
      advanceFormalSlot(world,op);naturalAt(world,numericSession,world.position);
    }else{
      ensure(r.plan.cursor+op.steps<r.plan.positions.length,'TIME','Supplied schedule exhausted');
      naturalAt(world,numericSession,world.position);
      for(let i=0;i<op.steps;i++){r.plan.cursor++;world.position=clone(r.plan.positions[r.plan.cursor]);naturalAt(world,numericSession,world.position);}
    }
    for(;;){
      // hasDueTransfer is only a necessary-condition check; existing eligibility
      // still executes whenever the date and status can match.
      if(!numericSession.hasDueTransfer(world.position.date))break;
      const pending=dueTransfers(numericSession.world(),world.position.date)[0];if(!pending)break;
      const completed=executeSchool(world,pending,numericSession);
      history(world,command,'school',null,null,[pending.basisFactId],completed.data);numericSession=createSettlementSession(completed.snapshot);world.numeric=clone(completed.snapshot);
    }
    if(schoolEnabled(world)){const term=teachingTerm(world.position.date),saved=term?academicTermStatus(world,term.id):null;if(saved&&!saved.closed&&numericSession.classroomStudentIds().some(id=>!saved.rows.some(row=>row.id===id)))numericSession=execute(world,command,{type:'academic',action:'sync',termId:term.id},numericSession,receipt,false,false,true);}
    const transferAcademicPolicy=world.position.date!==previousDate&&isIntegratedDirectCareer(world)&&
      world.extensions[COMPLETE_RECORDS_KEY]===COMPLETE_RECORDS&&transferPolicyBoundary(world.position.date)?TRANSFER_ACADEMIC_POLICY:undefined;
    history(world,command,'time',null,null,[],{planId:r.plan.id,steps:op.steps,...(transferAcademicPolicy?{transferAcademicPolicy}:{})});
    const annualAward=world.position.date!==previousDate&&annualRescueDay(world);
    if(annualAward){
      const inventory=rescueCardInventory(world),beforeCount=inventory.count;
      ensure(!firstJournalRow(world,world.position.date,h=>h.type==='rescue-annual-award','date'),'RESCUE_CARD','年度獎勵已結算');
      const award=annualRescueAward(beforeCount);
      inventory.count=award.afterCount;
      history(world,command,'rescue-annual-award',null,null,[],award);
    }
    if(world.position.date!==previousDate)numericSession=applyAcademicMovement(world,command,numericSession,receipt,'enter');
    if(directStateCareer(world)&&world.position.date!==previousDate&&stateOpening('summer',world.position.date,r.plan.calendarVersion))
      applyTeacherPolicy(world,command,numericSession,receipt,'semester');
    numericSession=execute(world,command,{type:'institution-tick'},numericSession,receipt);
    if(world.extensions[ANNUAL_KEY]&&world.position.serviceYear>world.extensions[ANNUAL_KEY].start.year){
      syncNumeric(world,numericSession);const data=openAnnualObservations(world),previousHomeroom=world.extensions[HOMEROOM_KEY]??null;
      if(previousHomeroom){const n=numericSession.world(),a=n.registry.assignments.find(a=>a.personId===world.identity.playerId&&a.roleId===9&&a.classId===n.registry.homeClassId&&a.until===null);ensure(a,'HOMEROOM','Autumn opening requires a legal assigned homeroom');world.extensions[HOMEROOM_KEY]={...previousHomeroom,classId:a.classId,assignmentId:a.id,schoolYearId:world.position.schoolYearId,openingId:world.position.openingId};}
      history(world,command,'academic-opening',null,null,[],{...data,previousHomeroom:clone(previousHomeroom),homeroom:clone(world.extensions[HOMEROOM_KEY]??null)});
    }
  } else if(op.type==='sample') {
    assertShape(op,['type','stream','id','weights']);identifier(op.id);
    ensure(Object.hasOwn(world.random,op.stream),'RANDOM','Unknown managed stream');ensure(!receipt.draws.some(d=>d.id===op.id),'DUPLICATE','Draw ID already used within operation');
    const rng=restoreRandom(world.random[op.stream]),index=rng.weightedIndex(op.weights);world.random[op.stream]=rng.snapshot();
    receipt.draws.push({id:op.id,stream:op.stream,index,weights:clone(op.weights)});
  } else if(op.type==='enrollment-reference') {
    ensure(!numericSession.world().registry,'ENROLLMENT','Registry-managed affiliations cannot use reference-only enrollment writes');
    assertShape(op,['type','record','basisFactId']);ensure(findFact(world,op.basisFactId).subjectIds.includes(op.record.personId),'REFERENCE','Enrollment lacks a fact about this person');ensure(!world.enrollments.some(e=>e.id===op.record.id),'DUPLICATE','Enrollment ID already exists');
    world.enrollments.push(clone(op.record));history(world,command,'enrollment',null,null,[op.basisFactId],{enrollmentId:op.record.id});
  } else if(op.type==='role') {
    assertShape(op,['type','personId','roleIds','basisFactId']);ensure(findFact(world,op.basisFactId).subjectIds.includes(op.personId),'REFERENCE','Role lacks a fact about this person');validateRoles(op.roleIds);knownActor(world,op.personId);
    const person=world.numeric.evolution.world.people[op.personId];ensure(person,'ACTOR','Player roles are not mutable through the NPC role adapter');
    const numericWorld=numericSession.world(),before=clone(numericWorld.people[op.personId].roleIds);
    numericWorld.people[op.personId].roleIds=clone(op.roleIds);
    // Numeric-session replacement is handled below, preserving N6 receipts/PRNG.
    const next=numericSession.snapshot();next.evolution.world=numericWorld;
    history(world,command,'role',null,null,[op.basisFactId],{personId:op.personId,before,after:op.roleIds});return createSettlementSession(next);
  } else throw new WorldError('OPERATION',`Unknown operation type ${op.type}`);
  return numericSession;
}

/** Adopt an empty v1 carrier explicitly; historical carriers need supplied domain migration,
 * never infer truth or effects from phase-01 reference-only synthetic data. */
export function startWorld(foundation,plan) {
  const world=restoreFoundationEnvelope(foundation);
  ensure(!Object.hasOwn(world.extensions,WORLD_KEY),'VERSION','Runtime already exists; use restoreWorldState');
  ensure(world.events.length===0,'MIGRATION','Reference-only events require explicit domain import, not invented facts');
  const supplied=isFormal(plan)?clone(plan):{...clone(plan),cursor:0};validatePlan(supplied);ensure(same(planPosition(supplied),world.position),'TIME','Plan must begin at the existing position');
  world.extensions[WORLD_KEY]={version:1,revision:0,plan:supplied,facts:[],claims:[],knowledge:[],disclosures:[],history:[],commits:[],stages:[],effects:[],numericArchives:[]};
  if(directStateCareer(world))world.numeric.evolution.world.teacherStates=hasBalance21D(world)?openingStates21D(supplied.career.difficulty):{...INITIAL_STATES};
  return restoreWorldState(world);
}

/** Pure preparation. All changes occur on a detached draft; callers publish the returned
 * world only after success. No callbacks, platform I/O, global state or implicit draws. */
function prepareDraft(world,request,ownedNumeric=null,tgSource=null,initializingDirect=false,isolatedDirectTg=false,trustedNumeric=null,storedAcademic=false) {
  try {
    ensure(!isDirectCareer(world)||isIntegratedDirectCareer(world)||isolatedDirectTg||initializingDirect&&runtimeOf(world).revision===0,'PHASE20_NOT_ACTIVE','Direct profiles are prepared only; formal opening and settlement are not yet connected');
    canonicalData(request);
    assertShape(request,['id','attemptId','expectedRevision','actorId','preconditions','operations',...(Object.hasOwn(request,'calendarContext')?['calendarContext']:[])]);
    validateId(request.id,'operation');identifier(request.attemptId);knownActor(world,request.actorId);
    ensure(request.attemptId===world.identity.attemptId,'ATTEMPT','Wrong attempt');
    const r=runtimeOf(world),encoded=canonicalData(request),prior=findIndexedCommit(world,request.id,request.attemptId);
    if(prior){ensure(prior.request===encoded,'CONFLICT','Operation ID reused with different content');return {world,receipt:clone(prior),duplicate:true};}
    ensure(request.expectedRevision===r.revision,'STALE','World revision changed');ensure(!failureResult(world)||request.operations.length===1&&(['panel-settlement-read'].includes(request.operations[0].type)||isPhase20AvgOperation(request.operations[0])),'YEAR_FAILED','Retry the failed year before further world actions');ensure(!careerResult(world),'CAREER_COMPLETE','The completed career is frozen');preconditions(world,request.preconditions);
    ensure(Array.isArray(request.operations)&&request.operations.length>0,'SCHEMA','Nonempty operations required');
    const appearance=request.operations.some(isStudentAppearanceOperation);
    ensure(!studentAppearancePending(world)||appearance,'STUDENT_APPEARANCE_PENDING','請先完成已保存的學生亮相');
    ensure(!privateTimePending(world)||!appearance,'PRIVATE_TIME_PENDING','請先完成已保存的私人時間演出');
    if(appearance){
      ensure(request.operations.length===1&&isStudentAppearanceOperation(request.operations[0]),'STUDENT_APPEARANCE','Appearance must be standalone');
      const op=request.operations[0];
      ensure(op.type==='p29-reserve'?!studentAppearancePending(world)&&studentAppearanceOpportunity(world):studentAppearancePending(world),'STUDENT_APPEARANCE','No legal appearance operation');
      const record=proposeStudentAppearance(world,request);
      r.studentAppearance={version:STUDENT_APPEARANCE_VERSION};
      const h=history(world,request,STUDENT_APPEARANCE_HISTORY,null,null,[],record);
      const receipt={id:request.id,attemptId:request.attemptId,revision:++r.revision,request:encoded,historyIds:[h.id],numericReceiptIds:[],draws:[]};
      r.commits.push(receipt);
      return {world,receipt:clone(receipt),duplicate:false,numerical:ownedNumeric};
    }
    const privateTime=request.operations.some(isPrivateTimeOperation);
    ensure(!privateTimePending(world)||privateTime,'PRIVATE_TIME_PENDING','請先完成已保存的私人時間演出');
    if(privateTime){
      ensure(request.operations.length===1&&isPrivateTimeOperation(request.operations[0]),
        'PRIVATE_TIME','Private time requires a standalone operation');
      const op=request.operations[0];
      ensure(op.type==='p23-roll'?canRollPrivateTime(world):privateTimePending(world),
        'PRIVATE_TIME','Private time is not available for this operation');
      const record=proposePrivateTime(world,request);
      r.privateTime={version:PRIVATE_TIME_VERSION};
      const h=history(world,request,PRIVATE_TIME_HISTORY,null,null,[],record);
      const receipt={id:request.id,attemptId:request.attemptId,revision:++r.revision,
        request:encoded,historyIds:[h.id],numericReceiptIds:[],draws:[]};
      r.commits.push(receipt);
      return {world,receipt:clone(receipt),duplicate:false,numerical:ownedNumeric};
    }
    const inventory=rescueCardInventory(world);
    const pendingRescue=inventory?.pendingUse?'rescue-card-ack':inventory?.supply.pending?'rescue-supply-ack':null;
    ensure(!pendingRescue||request.operations.length===1&&request.operations[0].type===pendingRescue,
      'RESCUE_CARD_PENDING','請先確認已保存的救命卡旁白');
    if(request.operations[0].type==='transition-school-year')ensure(!rescueCardSupplyOpportunity(world),'RESCUE_SUPPLY_PENDING','請先完成今日的小確幸補給');
    const show=pendingPhase20Avg(world);
    ensure(!show||request.operations.length===1&&isPhase20AvgOperation(request.operations[0]),'PHASE20_AVG_PENDING','請先完成已保存的制度演出');
    if(request.operations.some(op=>op.type==='read-semester-review'))ensure(request.operations.length===1,'REVIEW_READ','Acknowledge a report in its own timeless transaction');
    if(request.operations.some(op=>op.type==='transition-school-year'))ensure(request.operations.length===1,'ANNUAL','Transition a year in its own transaction');
    ensure(!request.operations.some(op=>op.type==='settle-career'),'CAREER','Retired 30-year settlement is not supported');
    if(request.operations.some(op=>op.type==='settle-school-year'))ensure(request.operations.length===1,'ANNUAL','Settle a year in its own timeless transaction');
    const storyIds=request.operations.filter(o=>o.type==='story'||o.type==='admit-event').map(o=>o.eventId);
    ensure(new Set(storyIds).size===storyIds.length,'STORY','One story action per event per transaction');
    const command=clone(request),offset=r.history.length;
    if(tgSource)verifiedTgCommands.set(command,tgSource);
    const receipt={id:command.id,attemptId:command.attemptId,revision:r.revision+1,request:encoded,historyIds:[],numericReceiptIds:[],draws:[]};
    let numerical=ownedNumeric??(trustedNumeric?createCompilerSettlementSession(trustedNumeric):createSettlementSession(world.numeric));
    // cloneCheckedTransactionSource has already claimed the exact prior
    // world. Only this transaction's detached compiler draft can reuse it.
    if(trustedNumeric){trustedDrafts.add(world);if(r.knowledge.length===0)knownEmptyCarrierKnowledge.add(world);syncedNumbers.set(world,
      {session:numerical,generation:numerical.projectionGeneration(),numeric:world.numeric});}
    if(directStateCareer(world)&&!numerical.teacherStates()&&command.operations[0].type!=='panel-settlement-read'){
      // Adopt a legacy save once, on a committed draft. Do not rewrite its
      // historical receipts, consume numerical RNG, or shift its cursor.
      applyTeacherPolicy(world,command,numerical,receipt,'adopt');
    }
    const panelBefore=r.plan.validation==='fixed-calendar-v2'&&world.extensions[HOMEROOM_KEY]&&capturesSchoolPanel(command)?sessionPanel(world,numerical):null;
    const perform=()=>{for(const operation of command.operations)numerical=execute(world,command,operation,numerical,receipt);};
    // Each detached player transaction may replay its academic journal once,
    // then consume only appended rows. Ordered headless sequences already own
    // an isolated projection. The strict input/output validators stay separate.
    const tExecute=performance.now();if(ownedNumeric||storedAcademic)perform();else withDraftAcademicProjection(world,perform);
    globalThis.phase26gPerf?.('v4-execute-end',tExecute,{kind:command.operations[0].type});
    const tFinish=performance.now();
    const readingOnly=initializingDirect||isPhase20AvgOperation(command.operations[0])||['tg-career-start','tg-career-confirm','tg-career-finish','panel-settlement-read','read-semester-review','settle-school-year','transition-school-year','tg-career-draw','p-adopt','p-draw','p-page','p-complete','rescue-card-use','rescue-card-ack','rescue-reminder-defer','phase21d-narration-page','rescue-supply-draw','rescue-supply-ack'].includes(command.operations[0].type);
    if(!readingOnly)numerical=execute(world,command,{type:'institution-tick'},numerical,receipt);
    const arrangement=readingOnly||isDirectCareer(world)?null:arrangeReplenishment(world,command,numerical);
    if(arrangement){history(world,command,'school',null,null,[arrangement.data.basisFactId],arrangement.data);numerical=createSettlementSession(arrangement.snapshot);}
    if(ownedNumeric)syncNumeric(world,numerical);else world.numeric=trustedNumeric?compilerSettlementSnapshot(numerical):numerical.snapshot();
    const school=world.numeric.evolution.world;
    if(school.registry&&(!isolatedHeadless.has(world)||syncedEnrollments.get(world)!==numerical)){
      world.enrollments=schoolEnrollmentReferences(school);
      if(isolatedHeadless.has(world))syncedEnrollments.set(world,numerical);
    }
    if(school.registry&&command.operations.some(op=>op.type==='school'&&['school-enroll','school-leave','school-graduate'].includes(op.change.type))){
      const count=school.classroom.studentIds.length;
      const allGraduated=count===0&&command.operations.some(op=>op.type==='school'&&op.change.type==='school-graduate')&&school.registry.enrollments.filter(e=>e.classId===school.classroom.id).every(e=>e.until!==null);
      ensure(count>=38||allGraduated,'ENROLLMENT','Sub-38 exceptional rule is undecided');
    }
    const pPresentation=isPhase20AvgOperation(command.operations[0])||['tg-career-start','tg-career-confirm','panel-settlement-read','tg-career-draw','p-adopt','p-draw','p-page'].includes(command.operations[0].type)||(command.operations[0].type==='p-complete'&&!receipt.numericReceiptIds.length);
    if(!pPresentation&&!isDirectCareer(world)&&world.extensions[HOMEROOM_KEY]&&!firstJournalRow(world,world.position.date,h=>h.type==='crisis-observation','date')&&!annualResult(world))history(world,command,'crisis-observation',null,null,[],crisisObservation(world));
    let panelAfter=null;
    if(panelBefore&&command.actorId===world.identity.playerId){
      panelAfter=checkedPanel(world,school);
      const visible=schoolPanelRecord(world,command,panelBefore,panelAfter);
      if(visible)history(world,command,'panel-settlement-record',null,null,[],visible);
    }
    const failure=pPresentation?null:compileFailure(world,{directHeadless:isolatedHeadless.has(world)||trustedDrafts.has(world),panel:panelAfter});if(failure)history(world,command,'annual-failure',null,null,failure.factIds,failure);
    syncReferences(world);r.revision++;
    receipt.historyIds=r.history.slice(offset).map(h=>h.id);r.commits.push(receipt);
    globalThis.phase26gPerf?.('v4-prepare-tail',tFinish);
    if(initializingDirect)world.extensions[PHASE20_RATING_KEY]=capturePhase20RatingOpening(world);
    return {world,receipt:clone(receipt),duplicate:false,numerical};
  } catch(error) {
    if(error instanceof WorldError)throw error;
    const wrapped=new WorldError(error.code??'INVALID',error.message);wrapped.cause=error;throw wrapped;
  }
}
export function prepareWorldOperation(saved,request,{tgSource=null}={}){
 try{const result=prepareDraft(restoreWorldState(saved),request,null,tgSource);return {world:restoreWorldState(result.world),receipt:result.receipt,duplicate:result.duplicate};}
 catch(error){if(error instanceof WorldError)throw error;const wrapped=new WorldError(error.code??'INVALID',error.message);wrapped.cause=error;throw wrapped;}
}

/** Storage-only preparation from a one-use proof of the immutable input.
 * The returned draft has NOT been validated and must never be published directly.
 * The session sends it only through prepareVerifiedCommit (full v3 validation).
 * All unrestricted transaction entry points still validate both sides.
 */
import {runCompilerWithDraftClones} from "./tracked-cow.r-3167398ef2bdbf6b.js";
import {findIndexedCommit,bindDraftIndex} from "./commit-index.r-3167398ef2bdbf6b.js";
import {emitCompilerDelta,beginValidation} from "./recorded-delta.r-3167398ef2bdbf6b.js";
const formalSuccessors=new WeakMap(),certifiedForTransport=new WeakMap();
export function wasCertifiedSuccessor(world,prior){
 const witness=certifiedForTransport.get(world);certifiedForTransport.delete(world);
 return witness?.deref()===prior;
}
export function consumeExperimentalSuccessor(world,prior) {
  const issued=formalSuccessors.get(world);formalSuccessors.delete(world);
  if(issued!==prior||!beginValidation(world,prior)||!certifyExperimentalTransition(world,prior))return false;
  certifiedForTransport.set(world,new WeakRef(prior));return true;
}
const ledgerAppendOperations=new Set([...STUDENT_APPEARANCE_OPS,'school-action','advance-time','academic','tg-career-draw','tg-career-start',
  'tg-career-confirm','tg-career-finish','p-adopt','p-draw','p-page','p-complete','phase21d-narration-page',
  'phase20-avg-page','phase20-avg-finish','panel-settlement-read','read-semester-review','finish-slot','plan-vacation']);
export function prepareWorldDraftForStoredCommit(saved,request,{tgSource=null,shareLedger=false}={}){
  const ops=request.operations;
  const append=shareLedger&&Array.isArray(ops)&&(
    ops.length===1&&ledgerAppendOperations.has(ops[0]?.type)||
    ops.length===2&&ops[0]?.type==='finish-slot'&&ops[1]?.type==='advance-time');
  const run=()=>{const draft=cloneCheckedTransactionSource(saved,{shareLedger:append});
   if(append)bindDraftIndex(draft,saved);
   const prepare=stored=>prepareDraft(draft,request,null,tgSource,false,false,append?saved.numeric:null,stored);
   return append?withCompilerHistory(draft,saved,()=>withStoredDraftAcademicProjection(draft,saved,prepare)):{result:prepare(false)};};
  const {result,stage,stageHistory}=append?runCompilerWithDraftClones(run):run();
  const {receipt,duplicate}=result;
  const strictReview=ops[0]?.type==='read-semester-review';
  const world=append&&!duplicate?commitCompilerCow(result.world,{retainLedgerProof:!strictReview}):result.world;
  // The capability never comes from the request or the Worker message. Freeze
  // while the compiler still owns every mutable part of the proposal.
  if(append&&!duplicate){
   sealStoredTransactionDraft(world);
   // Review capture uses COW only for preparing an isolated proposal.
   // It must take the original full validator and all-row physical fence,
   // including review variants where the opening itself does not change.
   if(!strictReview){
    stage?.(world);stageHistory?.(world);emitCompilerDelta(world,saved);formalSuccessors.set(world,saved);
   }
  }
  return {world,receipt,duplicate};
}

/** Isolated story verification, never exposed by the storage session, worker
 * or browser. Only the formal T/G and P commands plus their read marker are eligible.
 * Delete this extra entry when later phases activate the direct career. */
export function prepareDirectStoryVerification(saved,request,{tgSource=null}={}){
 const world=restoreWorldState(saved);
 ensure(isDirectCareer(world)&&request.operations?.length===1&&
   ['tg-career-draw','tg-career-start','tg-career-confirm','tg-career-finish','p-adopt','p-draw','p-page','p-complete','panel-settlement-read'].includes(request.operations[0].type),
   'PHASE20_NOT_ACTIVE','Only direct story verification is enabled');
 const result=prepareDraft(world,request,null,tgSource,false,true);
 return {world:restoreWorldState(result.world),receipt:result.receipt,duplicate:result.duplicate};
}

// Keep the existing 20-C test entry as a narrow source-compatible alias.
export function prepareDirectTgVerification(saved,request,options){
 ensure(request.operations?.length===1&&['tg-career-draw','tg-career-start','tg-career-confirm','tg-career-finish','panel-settlement-read'].includes(request.operations[0].type),
  'PHASE20_NOT_ACTIVE','Only direct T/G verification is enabled');
 return prepareDirectStoryVerification(saved,request,options);
}

/** Atomic ordered-command preparation. Each command uses the exact normal guards,
 * numeric transactions and receipts. The entire input/output is fully validated;
 * provisional contexts never expose or publish the transaction-owned draft.
 * Useful for bounded replay and callers batching automatic routine operations.
 * No trusted flag, skipped date, synthetic result, or alternate time engine. */
export function prepareWorldSequence(saved,nextRequest,{limit=10000,progressionOptions={},tgSource=null}={}){
 ensure(typeof nextRequest==='function'&&Number.isInteger(limit)&&limit>0&&limit<=10000,'SEQUENCE','A bounded command producer is required');
 let world=restoreWorldState(saved),numerical=createSettlementSession(world.numeric);const receipts=[];
 return withAcademicProjection(world,()=>{
 for(let i=0;i<=limit;i++){
  const context=progressionContext(world,progressionOptions);
  const request=nextRequest(clone(context));if(request===null){world.numeric=numerical.snapshot();return {world:restoreWorldState(world),receipts};}
  ensure(i<limit,'SEQUENCE_LIMIT','Command sequence did not terminate');const source=request.operations?.[0]?.storyId===tgSource?.storyId?tgSource:null;
  const prepared=prepareDraft(world,request,numerical,source);world=prepared.world;numerical=prepared.numerical??numerical;receipts.push(prepared.receipt);
 }
 });
}
// Async form for loaders that must verify story bytes between ordered commands.
 // Only the detached progression view, current reservation and RNG state leave
 // the closed draft; every command owns normal journal/CAS-ready evidence.
export async function prepareWorldSequenceWithStories(saved,next,{limit=1000,progressionOptions={enableTGCareer:true},headless=false,retryOpening=null,returnAt=null}={}){
 ensure(typeof next==='function'&&Number.isInteger(limit)&&limit>0&&limit<=10000,'SEQUENCE','A bounded command producer is required');
 ensure(returnAt===null||Number.isInteger(returnAt)&&returnAt>=1&&returnAt<=limit,'SEQUENCE','Invalid controlled return boundary');
 let world=restoreWorldState(saved),numerical=createSettlementSession(world.numeric);const receipts=[];
 if(headless){isolatedHeadless.add(world);enableTgCareerHistoryIndex(world);indexProgressionDraft(world);}
 const run=()=>withAcademicProjection(world,async()=>{
  for(let i=0;i<=limit;i++){
   if(returnAt!==null&&i===returnAt){world.numeric=numerical.snapshot();return {world:restoreWorldState(world),receipts};}
   const context=progressionContext(world,progressionOptions);
   const reservation=context.tg?.blocked?tgCurrentCareerReservation(world):null;
   const rescue=headless?rescueCardInventory(world):null;
   const appearanceOpportunity=headless&&progressionOptions.enableP29?studentAppearanceOpportunity(world):null;
   const appearance=appearanceOpportunity?{opportunity:appearanceOpportunity,current:studentAppearanceState(world).current,
    request:studentAppearanceRequest(world,studentAppearancePending(world)?
      appearanceOpportunity.phase==='reserved'?'p29-displayed':'p29-complete':'p29-reserve')}:null;
   const projected=headless?{
    ...(progressionOptions.enableP29?{appearance}:{}),
    tgStatus:reservation?tgCareerStatus(world,reservation):null, pendingSchool:context.pStory?.category==='P6'&&pendingSchoolEvent(world),
    panelReceiptId:pendingPanelSettlement(world)?.receiptId??null, rescue,
    states:world.numeric.evolution.world.teacherStates, abilities:world.numeric.evolution.world.player.abilities,
    qualifiedFive:context.slotComplete&&!!completedRescueSupplyDay(world),
    supplyDue:!!rescueCardSupplyOpportunity(world), useOptions:rescueCardOptions(world),
   }:{};
   const step=await next(clone({...context,reservation,randomEvents:world.random.events,...projected}));
   if(step===null){world.numeric=numerical.snapshot();return {world:restoreWorldState(world),receipts};}
   ensure(i<limit,'SEQUENCE_LIMIT','Command sequence did not terminate');
   const prepared=prepareDraft(world,step.request,numerical,step.source??null);
   world=prepared.world;numerical=prepared.numerical??numerical;receipts.push(prepared.receipt);
   // A headless caller still must stop at the same legal boundary as the v3
   // worker, before any later command can invalidate the opening snapshot.
   const last=step.request.operations[0].type;
   const newDate=world.position.date;
   if(headless&&retryOpening&&(stateOpening('summer',newDate,runtimeOf(world).plan.calendarVersion)||stateOpening('winter',newDate,runtimeOf(world).plan.calendarVersion))&&['read-semester-review','phase20-avg-finish','advance-time','transition-school-year','school-action'].includes(last)&&
    captureRetryCheckpoint(retryOpening,world,retryOpening)){
    world.numeric=numerical.snapshot();return {world:restoreWorldState(world),receipts,checkpoint:true};
   }
  }
 });
 return headless?withDraftReferenceIndexes(world,()=>withDraftPanelSettlementIndex(world,run)):run();
}
function freeze(value) { if(value&&typeof value==='object'&&!Object.isFrozen(value)){Object.values(value).forEach(freeze);Object.freeze(value);}return value; }
/** Exclusive owner. Prepare does not publish. Batch 03 persists ticket.world and receipt
 * in one DB transaction before commit(ticket). A discarded ticket consumes no RNG. */
export function createWorldSession(saved) {
  let state=restoreWorldState(saved);const tickets=new WeakMap();
  return Object.freeze({
    snapshot:()=>clone(state),
    prepare(request){const result=prepareWorldOperation(state,request),ticket=freeze({baseRevision:runtimeOf(state).revision,...clone(result)});tickets.set(ticket,result);return ticket;},
    commit(ticket){
      const result=tickets.get(ticket);ensure(result,'TICKET','Unknown or already committed draft');
      ensure(ticket.baseRevision===runtimeOf(state).revision,'STALE','Another draft was committed');
      state=result.world;tickets.delete(ticket);return clone(result.receipt);
    },
    discard(ticket){ensure(tickets.delete(ticket),'TICKET','Unknown draft');},
  });
}

/** Explicit retry initialization from an opening snapshot, not from the failed world.
 * Formal annual retries require the verified current terminal; seeds name opening streams.
 * Retain only the snapshot's legitimate history and archive its original N6 ledger.
 * Stored callers must pass the abandoned world as argument three to retain IDs
 * retired since the opening. The two-argument form only knows the supplied snapshot.
 */
export function forkWorldAttempt(openingSnapshot,options,abandonedSnapshot=openingSnapshot) {
  const {attemptId,seeds}=options;const world=restoreWorldState(openingSnapshot),r=runtimeOf(world);validateId(attemptId,'attempt');
  ensure(!isDirectCareer(world)||isIntegratedDirectCareer(world),'PHASE20_NOT_ACTIVE','Direct profile retry is not active before formal opening and settlement');
  // The abandoned branch is read-only. Validate every source without retaining
  // an unnecessary detached copy of its complete accumulated history.
  const abandoned=typeof abandonedSnapshot==='string'?JSON.parse(abandonedSnapshot):abandonedSnapshot;
  validateWorldState(abandoned);
  const previous=runtimeOf(abandoned);
  ensure(r.plan.validation===previous.plan.validation&&r.plan.id===previous.plan.id&&same(r.plan.career??null,previous.plan.career??null),'SNAPSHOT','Retry career mode or difficulty differs');
  const authorization=world.extensions[ANNUAL_KEY]||abandoned.extensions[ANNUAL_KEY]?authorizeRetry(abandoned,options):null;
  ensure(['careerId','playerId','schoolId'].every(k=>world.identity[k]===abandoned.identity[k]),'SNAPSHOT','Abandoned attempt belongs to another career or opening');
  validateRetryPair(world,abandoned);
  ensure(['commits','history'].every(field=>r[field].every((entry,index)=>same(entry,previous[field][index]))),'SNAPSHOT','Opening must precede the abandoned attempt');
  const used=[...new Set([...worldAttemptIds(world),...worldAttemptIds(abandoned)])];
  ensure(!used.includes(attemptId),'ATTEMPT','Attempt ID must never have been used in this career');
  canonicalData(seeds);assertShape(seeds,['settlement','streams']);assertShape(seeds.streams,Object.keys(world.random));
  const direct=isIntegratedDirectCareer(world);const old=world.numeric;r.numericArchives.push({attemptId:old.attemptId,random:old.random,receipts:old.receipts});
  world.numeric=startSettlement(old.evolution,{seed:seeds.settlement,attemptId});world.identity.attemptId=attemptId;
  if(direct)world.numeric.random=structuredClone(old.random);
  else for(const name of Object.keys(world.random))world.random[name]=createRandom(seeds.streams[name]).snapshot();
  const id=createId('operation',[attemptId,'initialize-retry']);
  const attemptIds=[...used,attemptId];
  const academicPolicy=academicVersion(abandoned);
  const request={id,attemptId,seeds:clone(seeds),openingRevision:r.revision,attemptIds,academicPolicy,...(authorization?{authorization}: {})};
  world.extensions[ATTEMPT_LINEAGE_KEY]={version:1,attemptIds};
  const h=history(world,request,'retry',null,null,[],{previousAttemptId:old.attemptId,abandonedAttemptId:abandoned.identity.attemptId,openingRevision:r.revision,attemptIds,academicPolicy});
  r.revision++;r.commits.push({id,attemptId,revision:r.revision,request:canonicalData(request),historyIds:[h.id],numericReceiptIds:[],draws:[]});
  validateWorldState(world);return world;
}

export function startCalendarWorld(foundation,options){const adopted=createCalendarBaseline(foundation,options);return startWorld(adopted.foundation,adopted.plan);}

/** Bootstrap the real school catalogue through the same checked initial transaction.
 * Preview generation is a detached proposal only; the committed operation owns RNG/history.
 */
export function startSchoolCareer(foundation,{startYear,subject,seed,career=null}){
 ensure(foundation.enrollments.length===0,'MIGRATION','Reference-only affiliations need explicit migration');
 ensure(career!==null,'MODE','A three-year career identity is required');
 const baseline=startCalendarWorld(foundation,{startYear,subject,seed,career});
 const request={id:createId('operation',[baseline.identity.careerId,'initialize-three-year-school',String(startYear),career.difficulty,...(career.version===2?['background-v1',String(career.backgroundSeed)]:[]),...(hasBalance21D(baseline)?[BALANCE_21D]:[])]),attemptId:baseline.identity.attemptId,expectedRevision:0,actorId:baseline.identity.playerId,preconditions:[],calendarContext:{kind:'procedure'},operations:[{type:'school',basisFactId:null,change:{type:'school-initialize',academicYear:startYear}}]};
 return isDirectCareer(baseline)?restoreWorldState(prepareDraft(baseline,request,null,null,true).world):prepareWorldOperation(baseline,request).world;
}

/** New formal semester-report lifecycle; no date baselines or synthesized reports. */
export function startReviewedSchoolCareer(foundation,options){
 return restoreWorldState(initializeSemesterReviews(startSchoolCareer(foundation,options)));
}
export function startAnnualSchoolCareer(foundation,options){return restoreWorldState(initializeAnnualObservations(startReviewedSchoolCareer(foundation,options)));}

/** Opt-in v1 continuity extension, initialized only at the legal opening; old saves remain unchanged. */
export function startFailureSchoolCareer(foundation,options){return restoreWorldState(initializeHomeroom(startAnnualSchoolCareer(foundation,options)));}

/** Formal entry: explicit Taiwan civil date and an opt-in T2 background identity.
 * The existing school initialization transaction completes all sources before the first slot. */
export function startThreeYearSchoolCareer(foundation,{taipeiDate,difficulty,subject,seed,integrated=false,legacyBalance=false}){
 const {startYear}=newThreeYearStart(taipeiDate);
 const options={startYear,subject,seed,career:{version:2,mode:THREE_YEAR,difficulty,backgroundSeed:(seed^0x54325032)>>>0}};
 if(isDirectCareer(foundation)&&integrated&&!legacyBalance)foundation={...foundation,extensions:{...foundation.extensions,[BALANCE_21D_KEY]:BALANCE_21D}};
 const world=isDirectCareer(foundation)&&!integrated?startReviewedSchoolCareer(foundation,options):startFailureSchoolCareer(foundation,options);
 if(!isIntegratedDirectCareer(world))return world;
 if(!legacyBalance){world.extensions[INITIAL_ACADEMIC_KEY]=INITIAL_ACADEMIC_LEVEL;world.extensions[COMPLETE_RECORDS_KEY]=COMPLETE_RECORDS;}
 world.extensions[RESCUE_CARD_KEY]=openingRescueCards();
 return restoreWorldState(world);
}
