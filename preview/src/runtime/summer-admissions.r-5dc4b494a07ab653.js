import {COMPLETE_RECORDS,validMark} from "../academics/complete-records.r-5dc4b494a07ab653.js";
import {EIGHT_CAMPUS_POLICY} from "../academics/campus-competition.r-5dc4b494a07ab653.js";
import {ORDINARY_FINAL_POLICY,ordinaryFinalStudents,ordinaryChoiceRows,ordinaryBlockedChoices,ordinaryFinalAllocation} from "../academics/ordinary-campus-entry.r-5dc4b494a07ab653.js";
import {CAMPUS_PREFERENCE_POLICY,CAMPUS_TIER_FIT_POLICY} from "../academics/campus-preferences.r-5dc4b494a07ab653.js";
import {CAMPUS_ADMISSION_POLICY,campusSeats,distributionTemplateFor,namedCampusProgramme} from "../academics/campus-admissions.r-5dc4b494a07ab653.js";
import {namedFinalProjection} from "./campus-final-round.r-5dc4b494a07ab653.js";
export {distributionCapacityAudit} from "../academics/distribution-diagnostics.r-5dc4b494a07ab653.js";
import {fictionalProgrammeCompatible} from "../academics/fictional-programmes.r-5dc4b494a07ab653.js";
/** 22-D replayable reducers for the approved game dates. The owner supplies
 * verified institutional records. A caller-supplied submission or mark is not
 * authority; the public game must not instantiate this with fabricated data. */
import {POST_GRADUATION_CALENDAR,POST_GRADUATION_MILESTONES,AUGUST_RESULT_DAY,inAugustPreferenceWindow,VACANCY_MILESTONES,inVacancyPreferenceWindow,FINAL_SCORE_MILESTONES,FINAL_SCORE_ONE_SEAT_MILESTONES,ORDINARY_FINAL_MILESTONES} from "../calendar/post-graduation.r-5dc4b494a07ab653.js";
import {AST_SUBJECTS,scoreAstSitting,astGrade60} from "../academics/ast-score.r-5dc4b494a07ab653.js";
import {DISTRIBUTION_PROGRAMMES} from "../academics/distribution-programmes.generated.r-5dc4b494a07ab653.js";
import {finalScoreProjection,canRecordNoAdmission,finalScoreOneSeat} from "./final-score-round.r-5dc4b494a07ab653.js";
import {distributionCandidateScore} from "../academics/distribution-score.r-5dc4b494a07ab653.js";
import {selectAugustDistribution} from "../academics/distribution-allocation.r-5dc4b494a07ab653.js";
import {createRandom} from '../numeric/random.js';
import {canonicalData} from "../changes/settlement.r-5dc4b494a07ab653.js";
const copy=structuredClone;
const need=(ok,msg)=>{if(!ok)throw new RangeError('SUMMER_ADMISSIONS: '+msg);};
const nonempty=v=>typeof v==='string'&&v.trim().length>0;
const same=(a,b)=>canonicalData(a)===canonicalData(b);
const validSeed=n=>Number.isInteger(n)&&n>=0&&n<=0xffffffff;
const distributionIds=Object.keys(DISTRIBUTION_PROGRAMMES).filter(id=>DISTRIBUTION_PROGRAMMES[id].route==='general-distribution');
const compare=(a,b)=>a<b?-1:a>b?1:0;
const key=rows=>JSON.stringify(rows);
function random(seed,...ids){
 const value=key([seed,...ids]);
 let h=2166136261;
 for(let i=0;i<value.length;i++)h=Math.imul(h^value.charCodeAt(i),16777619)>>>0;
 return createRandom(h);
}
function keyedRows(rows,k){
 need(Array.isArray(rows),'an official roster is required');
 const map=new Map();
 for(const row of rows){
  need(row&&nonempty(row[k])&&!map.has(row[k]),'invalid/duplicate roster row');
  map.set(row[k],row);
 }
 return map;
}
function uniqueReceipt(receipts,id){
 need(nonempty(id)&&!receipts.includes(id),'invalid/reused institutional evidence');
 receipts.push(id);
}
/** Provider inputs have to come from verified school/test-centre/distribution
 * records for this career. The provider is captured by code and not serialized.
 * The admission receipt stores its references and the resulting marks/results. */
export function summerAdmissionsPolicy({frozenAcademic,authority,seasonComplete=()=>false,vacancyRound=false,finalRound=null,completeRecords=null}){
 const snapshot=copy(frozenAcademic);
 need(nonempty(snapshot?.careerId)&&nonempty(snapshot.completionId)&&validSeed(snapshot.seed)&&typeof authority==='function','verified frozen academic inputs required');
 const candidates=keyedRows(snapshot.candidates,'personId'),unresolved=copy(finalRound?.unresolved??[]);
 const campus=finalRound?.campusPolicy===CAMPUS_ADMISSION_POLICY,namedApplicants=copy(finalRound?.applicants??[]);
 const campusCompetitionPolicy=campus&&finalRound.campusCompetitionPolicy===EIGHT_CAMPUS_POLICY?EIGHT_CAMPUS_POLICY:null;
 const ordinary=campus&&finalRound.ordinaryFinalPolicy===ORDINARY_FINAL_POLICY;
 const programmeIds=campus?Object.keys(campusSeats('distribution')):distributionIds;
 const ids=new Set(programmeIds);
 const isDistribution=id=>ids.has(id)&&distributionTemplateFor(id)?.route==='general-distribution';
 const namedOrLegacyFinal=(state,ref)=>campus?
  namedFinalProjection(snapshot.seed,[...candidates.values()],unresolved,namedApplicants,state,ref,campusCompetitionPolicy):
  finalScoreProjection([...candidates.values()],unresolved,state,ref);
 const used=new Set();
 for(const p of candidates.values()){
  const reg=p.registration;
  need(p.graduationFlow==='education'&&p.confirmed===false&&p.gsat?.published===true&&
    ['high-school-diploma','equivalent-full-study-transcript'].includes(p.credential)&&nonempty(p.credentialReceiptId),
  'candidate lacks eligibility or already has an outcome');
  need(nonempty(reg?.receiptId)&&!used.has(reg.receiptId)&&/^(2029-06-(0[5-9]|1[0-9]))$/.test(reg.date)&&
    Array.isArray(reg.subjects)&&reg.subjects.length>0&&new Set(reg.subjects).size===reg.subjects.length&&
    reg.subjects.every(s=>Object.hasOwn(AST_SUBJECTS,s)), 'verified June subject registration required');
  used.add(reg.receiptId);
 }
 function currentEvidence(node,submittedId,state){
  const proof=authority(node.id,state);
  need(nonempty(submittedId)&&proof?.id===submittedId&&proof.nodeId===node.id&&proof.date===node.date&&
   proof.careerId===snapshot.careerId&&proof.completionId===snapshot.completionId&&proof.final===true,
   'missing or conflicting official evidence');
  return copy(proof);
 }
 function doExam(state,node,proof){
  const expected=new Map();
  for(const p of candidates.values())for(const subject of p.registration.subjects)
   if(node.subjects.includes(subject))expected.set(key([p.personId,subject]),p);
  need(Array.isArray(proof.rows)&&proof.rows.length===expected.size,'incomplete official sitting roster');
  const marks=[];
  for(const row of [...proof.rows].sort((a,b)=>compare(key([a.personId,a.subject]),key([b.personId,b.subject])))){
   const k=key([row.personId,row.subject]),p=expected.get(k);
   need(p&&(completeRecords===COMPLETE_RECORDS?row.status==='present':['present','absent'].includes(row.status))&&row.registrationReceiptId===p.registration.receiptId,'unregistered subject or conflicting sitting evidence');
   uniqueReceipt(state.evidenceIds,row.id);
   expected.delete(k);
   const {subject,status}=row;
   const result=scoreAstSitting(p.academic,p.preparation,{[subject]:status},random(snapshot.seed,'july-subject-v1',p.personId,subject))[subject];
   marks.push({personId:p.personId,subject,evidenceId:row.id,result});
  }
  need(!expected.size,'missing scheduled sitting evidence');
  state.sealed.push(...marks);
  // Private receipt binds the exact marks and attendance for safe replay.
  // Only publicSummerAdmissionView is intended to reach the player.
  return {evidenceId:proof.id,subjects:[...node.subjects],recorded:marks.length,sealed:marks};
 }
 function publishExam(state,node,proof){
  const expected=[...candidates.values()].reduce((n,p)=>n+p.registration.subjects.length,0);
  need(state.sealed.length===expected,'cannot publish without both official exam days');
  if(completeRecords===COMPLETE_RECORDS){
   const marks=new Map(state.sealed.map(m=>[key([m.personId,m.subject]),m.result]));
   need(marks.size===expected&&[...candidates.values()].every(p=>p.registration.subjects.every(subject=>{
    const mark=marks.get(key([p.personId,subject]));
    return mark?.status==='present'&&validMark(mark.raw)&&Number.isInteger(mark.grade)&&validMark(mark.grade,60)&&mark.grade===astGrade60(subject,mark.raw);
   })),'cannot publish incomplete official AST marks');
  }
  const published=Object.fromEntries([...candidates.keys()].sort(compare).map(personId=>[personId,{
   date:node.date,receiptRef:proof.id,published:true,subjects:Object.fromEntries(state.sealed.filter(m=>m.personId===personId).map(m=>[m.subject,m.result])),
  }]));
  state.publication=published;state.sealed=[];
  return {evidenceId:proof.id,published};
 }
 function closePreferences(state,node,proof){
  need(state.publication,'formal AST marks must precede August choices');
  const rows=keyedRows(proof.rows,'personId');
  need(rows.size===candidates.size,'missing final disposition for a registered candidate');
  const submissions=[],dispositions=[];
  for(const [id,p] of candidates){
   const row=rows.get(id);
   need(row?.registrationReceiptId===p.registration.receiptId,'preference must match the student registration');
   uniqueReceipt(state.evidenceIds,row.id);
   dispositions.push({personId:id,evidenceId:row.id,reportedAt:row.date,status:row.status});
   if(row.status==='no-eligible-programme'){
    need(row.date===node.date&&row.choices?.length===0&&row.submittedBy===id,'student submission attempt must exist on the official close');
    continue;
   }
   if(row.status==='not-submitted'){
    need(row.date===node.date&&row.choices===null,'unsubmitted entry cannot contain a choice');
    continue;
   }
   need(row.status==='submitted'&&row.submittedBy===id&&inAugustPreferenceWindow(row.date)&&Array.isArray(row.choices)&&
    row.choices.length>0&&new Set(row.choices).size===row.choices.length&&row.choices.every(isDistribution),'late, ineligible or fabricated preference');
   submissions.push(submittedPreference(id,row));
  }
  state.dispositions=dispositions.sort((a,b)=>compare(a.personId,b.personId));
  state.preferences=submissions.sort((a,b)=>compare(a.personId,b.personId));
  return {evidenceId:proof.id,submissions:state.preferences,dispositions:state.dispositions};
 }
 function submittedPreference(id,row){
  const catalogue=campus?Object.fromEntries(row.choices.map(cid=>[cid,namedCampusProgramme(cid)?.binding])):candidates.get(id).schoolCatalogue;
  const programmeBindings=catalogue?Object.fromEntries(row.choices.map(modelId=>{
   const binding=catalogue[modelId];
   need(binding&&(campus?isDistribution(modelId):fictionalProgrammeCompatible(modelId,binding.universityId,binding.departmentId)),'incompatible school in issued preference catalogue');
   return [modelId,binding];
  })):null;
  return {personId:id,preferenceReceiptId:row.id,preferences:[...row.choices],...(programmeBindings?{programmeBindings}:{})};
 }
 function scoredSubmission(state,row){
  const p=candidates.get(row.personId);
  return {...row,eligible:true,registered:true,confirmed:false,graduationFlow:p.graduationFlow,gsat:p.gsat,
   ast:state.publication[row.personId],listening:p.listening,...(campusCompetitionPolicy?{campusCompetitionPolicy}:{})};
 }
 function releaseResults(state,node,proof){
  need(state.preferences&&state.publication,'verified preferences and published AST marks required');
  const rows=state.preferences.map(row=>scoredSubmission(state,row));
  need(proof.availableSeats&&Object.keys(proof.availableSeats).length===programmeIds.length&&programmeIds.every(id=>Object.hasOwn(proof.availableSeats,id)),'complete official seat inventory required');
  const placement=selectAugustDistribution({seed:snapshot.seed,availableSeats:proof.availableSeats,submissions:rows});
  const admitted=new Map(placement.map(x=>[x.personId,x]));
  state.outcomes=[...candidates.keys()].sort(compare).map(personId=>{
   const match=admitted.get(personId);
   const programmeBinding=match&&state.preferences.find(r=>r.personId===personId)?.programmeBindings?.[match.programmeId];
   return match?{...match,...(programmeBinding?{programmeBinding}:{}),status:'offered',publishedAt:node.date}:{personId,status:rows.some(r=>r.personId===personId)?'not-placed':state.dispositions.find(r=>r.personId===personId)?.status??'not-submitted',publishedAt:node.date};
  });
  state.allocationRef=proof.id;state.distributionSeats=proof.availableSeats;
  return {evidenceId:proof.id,seats:proof.availableSeats,outcomes:state.outcomes};
 }
 function confirmResults(state,node,proof){
  need(state.outcomes&&!state.confirmation,'published distribution offers are required');
  const offered=state.outcomes.filter(o=>o.status==='offered');
  const rows=keyedRows(proof.rows,'personId');
  need(rows.size===offered.length,'every offer needs its own verified disposition');
  const confirmed=[];
  for(const p of offered){
   const row=rows.get(p.personId);
   need(row&&row.submittedBy===p.personId&&['confirmed','declined'].includes(row.status)&&
    row.programmeId===p.programmeId&&row.preferenceReceiptId===p.preferenceReceiptId&&row.allocationReceiptId===state.allocationRef&&
    validAugustConfirmation(row.date)&&row.date<=node.date,'confirmation must come from the student and match a published offer');
   uniqueReceipt(state.evidenceIds,row.id);
   confirmed.push({personId:p.personId,programmeId:p.programmeId,...(p.programmeBinding?{programmeBinding:p.programmeBinding}:{}),status:row.status,date:row.date,evidenceId:row.id});
  }
  state.confirmation=confirmed;state.confirmationDate=node.date;state.confirmationRef=proof.id;
  return {evidenceId:proof.id,confirmation:confirmed};
 }
 function submitVacancies(state,node,proof){
  const seats=recordedVacancySeats(state);
  need(seats&&proof.distributionRef===state.allocationRef&&proof.confirmationRef===state.confirmationRef&&
   same(proof.availableSeats,seats),'vacancies must reconcile to the published inventory and confirmation record');
  const eligible=vacancyParticipants(state);
  const rows=keyedRows(proof.rows,'personId');
  need(rows.size===eligible.length,'missing student vacancy disposition');
  const submissions=[],dispositions=[];
  for(const id of eligible){
   const row=rows.get(id),p=candidates.get(id);
   need(row?.registrationReceiptId===p.registration.receiptId&&row.submittedBy===id&&
    inVacancyPreferenceWindow(row.date)&&Array.isArray(row.choices)&&new Set(row.choices).size===row.choices.length,
    'invalid student vacancy submission');
   const exams=scoredSubmission(state,{personId:id});
   need(row.choices.every(modelId=>Object.hasOwn(seats,modelId)&&seats[modelId]>0&&distributionCandidateScore(modelId,exams)),
    'vacancy choice has no recorded seat or the original eligibility is not met');
   need(row.status===(row.choices.length?'submitted':'no-eligible-vacancy'),'invalid student vacancy status');
   uniqueReceipt(state.evidenceIds,row.id);
   dispositions.push({personId:id,evidenceId:row.id,reportedAt:row.date,status:row.status});
   if(row.choices.length)submissions.push(submittedPreference(id,row));
  }
  state.vacancy={seats,submissions,dispositions};
  return {evidenceId:proof.id,distributionRef:proof.distributionRef,confirmationRef:proof.confirmationRef,seats,submissions,dispositions};
 }
 function releaseVacancies(state,node,proof){
  const round=state.vacancy;
  need(round&&!round.outcomes&&same(proof.availableSeats,round.seats),'vacancy inventory must match the recorded window');
  const rows=round.submissions.map(row=>scoredSubmission(state,row));
  const admitted=new Map(selectAugustDistribution({seed:snapshot.seed,availableSeats:round.seats,submissions:rows}).map(x=>[x.personId,x]));
  round.outcomes=round.dispositions.map(row=>{
   const match=admitted.get(row.personId),binding=match&&round.submissions.find(r=>r.personId===row.personId)?.programmeBindings?.[match.programmeId];
   return match?{...match,...(binding?{programmeBinding:binding}:{}),status:'offered',publishedAt:node.date}:
    {personId:row.personId,status:row.status==='submitted'?'not-placed':row.status,publishedAt:node.date};
  });
  round.allocationRef=proof.id;
  return {evidenceId:proof.id,seats:round.seats,outcomes:round.outcomes};
 }
 function confirmVacancies(state,node,proof){
  const round=state.vacancy;
  need(round?.outcomes&&!round.confirmation,'published vacancy offers are required');
  const offered=round.outcomes.filter(row=>row.status==='offered');
  const byId=keyedRows(proof.rows,'personId');
  need(byId.size===offered.length,'every vacancy offer needs its own disposition');
  const alreadyConfirmed=new Set(state.confirmation.filter(row=>row.status==='confirmed').map(row=>row.personId));
  round.confirmation=offered.map(p=>{
   const row=byId.get(p.personId);
   need(!alreadyConfirmed.has(p.personId)&&row?.submittedBy===p.personId&&['confirmed','declined'].includes(row.status)&&
    row.programmeId===p.programmeId&&row.preferenceReceiptId===p.preferenceReceiptId&&row.allocationReceiptId===round.allocationRef&&
    row.date===node.date,'vacancy confirmation must match the published offer and student');
   uniqueReceipt(state.evidenceIds,row.id);
   return {personId:p.personId,programmeId:p.programmeId,...(p.programmeBinding?{programmeBinding:p.programmeBinding}:{}),
    status:row.status,date:row.date,evidenceId:row.id};
  });
  round.confirmationDate=node.date;round.confirmationRef=proof.id;
  return {evidenceId:proof.id,confirmation:round.confirmation,closed:true};
 }
 function applyVacancy(state,node,proof){
  const handlers=[submitVacancies,releaseVacancies,confirmVacancies];
  return handlers[VACANCY_MILESTONES.findIndex(row=>row.id===node.id)](state,node,proof);
 }
 function releaseFinalScores(state,node,proof){
  need(finalRound&&state.vacancy?.confirmationRef&&proof.vacancyRef===state.vacancy.confirmationRef&&
   nonempty(proof.inventory?.capacityRef),'the closed vacancy round and independent capacity are required');
  const verified=namedOrLegacyFinal(state,proof.inventory.capacityRef);
  need(same(verified.inventory,proof.inventory)&&same(verified.rows,proof.rows),'final score capacity or outcome evidence does not match approved rules');
  uniqueReceipt(state.evidenceIds,proof.inventory.capacityRef);
  const outcomes=proof.rows.map(row=>({...row,status:row.status==='suggested'?'offered':row.status,publishedAt:node.date}));
  state.finalScore={allocationRef:proof.id,inventory:proof.inventory,outcomes};
  return {evidenceId:proof.id,vacancyRef:proof.vacancyRef,inventory:proof.inventory,outcomes};
 }
 function confirmFinalScores(state,node,proof){
  const round=state.finalScore;
  need(round?.outcomes&&!round.dispositions&&proof.allocationRef===round.allocationRef,'final confirmations must bind to the published final scores');
  const rows=keyedRows(proof.rows,'personId');
  need(rows.size===round.outcomes.length,'every final outcome needs one recorded disposition');
  const alreadyConfirmed=confirmedSummerStudents(state);
  const dispositions=round.outcomes.map(outcome=>{
   const row=rows.get(outcome.personId);
   need(row?.date===node.date&&!alreadyConfirmed.has(outcome.personId),'invalid student or date for final disposition');
   uniqueReceipt(state.evidenceIds,row.id);
   const common={personId:outcome.personId,date:node.date,evidenceId:row.id};
   if(outcome.status==='offered'){
    need(row.status==='confirmed'&&row.submittedBy===outcome.personId&&row.programmeId===outcome.programmeId&&
     same(row.programmeBinding,outcome.programmeBinding),'final confirmation must be the student and exact offered programme');
    return {...common,status:'confirmed',programmeId:row.programmeId,programmeBinding:row.programmeBinding};
   }
   need(row.reason===outcome.status&&row.status===(canRecordNoAdmission(outcome.status)?'not-enrolled':'requires-resolution'),
    'missing evidence or insufficient capacity cannot become a final non-enrolment');
   return {...common,status:row.status,reason:row.reason};
  });
  round.dispositions=dispositions;round.confirmationDate=node.date;round.confirmationRef=proof.id;
  return {evidenceId:proof.id,allocationRef:proof.allocationRef,dispositions};
 }
 function releaseOneSeat(state,node,proof){
  const seat=finalScoreOneSeat([...candidates.values()],state);
  need(finalRound?.oneSeat&&!state.oneSeat&&seat&&same(proof.seat,seat),'conditional seat requires one replay-verified shortage in a full low programme');
  uniqueReceipt(state.evidenceIds,proof.seatReceiptId);
  state.oneSeat={seat,seatReceiptId:proof.seatReceiptId,offerRef:proof.id,publishedAt:node.date};
  return {evidenceId:proof.id,seatReceiptId:proof.seatReceiptId,seat,publishedAt:node.date};
 }
 function confirmOneSeat(state,node,proof){
  const office=state.oneSeat;
  need(office&&!office.confirmation&&proof.offerRef===office.offerRef&&proof.seatReceiptId===office.seatReceiptId&&
   proof.personId===office.seat.personId&&proof.submittedBy===proof.personId&&proof.status==='confirmed'&&
   proof.programmeId===office.seat.programmeId&&same(proof.programmeBinding,office.seat.programmeBinding)&&
   !confirmedSummerStudents(state).has(proof.personId),'conditional seat confirmation must match the published student and programme');
  const confirmation={personId:proof.personId,programmeId:proof.programmeId,programmeBinding:proof.programmeBinding,
   status:'confirmed',date:node.date,evidenceId:proof.id};
  office.confirmation=confirmation;
  return {evidenceId:proof.id,offerRef:office.offerRef,seatReceiptId:office.seatReceiptId,confirmation};
 }
 function submitOrdinaryPreferences(state,node,proof){
  const participants=ordinaryFinalStudents(namedApplicants,state);
  need(ordinary&&participants.length&&participants.length<=44&&proof.priorRef===state.finalScore?.confirmationRef,
   'ordinary admission follows final score confirmation');
  const rows=keyedRows(proof.rows,'personId');
  need(rows.size===participants.length,'one ordinary student decision per participant is required');
  const submissions=participants.map(p=>{
   const row=rows.get(p.personId);
   need(row?.submittedBy===p.personId&&row.date===node.date,'ordinary application must come from the student on the recorded date');
   const eligible=ordinaryChoiceRows(p,finalRound.campusPreferenceSeed,ordinaryBlockedChoices(state,p.personId),finalRound.campusTierFitPolicy,campusCompetitionPolicy).slice(0,12).map(c=>c.programmeId);
   need(same(row.choices,eligible),'ordinary choices must use held courses and verified scores without protected programmes');
   uniqueReceipt(state.evidenceIds,row.id);
   return {personId:p.personId,evidenceId:row.id,choices:row.choices};
  });
  state.ordinary={preferenceRef:proof.id,submissions};
  return {evidenceId:proof.id,priorRef:proof.priorRef,policy:ORDINARY_FINAL_POLICY,submissions};
 }
 function releaseOrdinaryOffers(state,node,proof){
  const round=state.ordinary;
  need(round?.submissions&&proof.preferenceRef===round.preferenceRef,'ordinary offers must bind to the submitted preferences');
  const plan=ordinaryFinalAllocation(round.submissions,namedApplicants,state,finalRound.campusPreferenceSeed,finalRound.campusTierFitPolicy,campusCompetitionPolicy);
  need(same(proof.rows,plan.rows)&&same(proof.capacities,plan.capacities),'ordinary allocation must replay the named programme capacity and merit');
  uniqueReceipt(state.evidenceIds,proof.capacityRef);
  round.offers=plan.rows;round.offerRef=proof.id;round.capacityRef=proof.capacityRef;
  return {evidenceId:proof.id,preferenceRef:proof.preferenceRef,capacityRef:proof.capacityRef,capacity:plan.capacities,offers:plan.rows};
 }
 function confirmOrdinaryOffers(state,node,proof){
  const round=state.ordinary;
  need(round?.offers&&proof.offerRef===round.offerRef&&!round.confirmation,'ordinary confirmations must refer to the published offers');
  const rows=keyedRows(proof.rows,'personId'),alreadyConfirmed=confirmedSummerStudents(state);
  need(rows.size===round.offers.length,'each official ordinary offer needs an exact confirmation');
  const confirmation=round.offers.map(o=>{
   const row=rows.get(o.personId);
   need(!alreadyConfirmed.has(o.personId)&&row?.submittedBy===o.personId&&row.status==='confirmed'&&row.date===node.date&&
    row.programmeId===o.programmeId&&same(row.programmeBinding,o.programmeBinding),'ordinary confirmation must concern the same student and named programme');
   uniqueReceipt(state.evidenceIds,row.id);
   return {personId:o.personId,programmeId:o.programmeId,programmeBinding:o.programmeBinding,status:row.status,date:node.date,evidenceId:row.id};
  });
  round.confirmation=confirmation;round.confirmationDate=node.date;
  return {evidenceId:proof.id,offerRef:proof.offerRef,capacityRef:round.capacityRef,confirmation};
 }
 function validAugustConfirmation(date){return typeof date==='string'&&/^2029-08-(1[3-9]|2[0-9]|3[01])$/.test(date)&&date>=AUGUST_RESULT_DAY;}
 function sealReady(s){return !!s.confirmation&&seasonComplete(s)===true;}
 function next(s){
  const regularEnd=POST_GRADUATION_MILESTONES.length+1;
  if(s.index>=regularEnd){
   if(sealReady(s))return {id:'seal',kind:'seal',date:s.ordinary?.confirmationDate??s.finalScore?.confirmationDate??s.vacancy?.confirmationDate??s.confirmationDate};
   const afterRegular=s.index-regularEnd;
   if(vacancyRound&&s.confirmationDate<VACANCY_MILESTONES[0].window.start&&
    (vacancyParticipants(s).length||finalRound&&unresolved.length)&&afterRegular<VACANCY_MILESTONES.length)
    return VACANCY_MILESTONES[afterRegular];
   if(finalRound&&s.vacancy?.confirmationRef&&!s.finalScore?.dispositions)
    return FINAL_SCORE_MILESTONES[afterRegular-VACANCY_MILESTONES.length];
   if(ordinary&&s.finalScore?.confirmationRef){
    if(!s.ordinary&&ordinaryFinalStudents(namedApplicants,s).length)return ORDINARY_FINAL_MILESTONES[0];
    if(s.ordinary&&!s.ordinary.offers)return ORDINARY_FINAL_MILESTONES[1];
    if(s.ordinary&&!s.ordinary.confirmation)return ORDINARY_FINAL_MILESTONES[2];
   }
   if(finalRound?.oneSeat){
    if(s.oneSeat&&!s.oneSeat.confirmation)return FINAL_SCORE_ONE_SEAT_MILESTONES[1];
    if(!s.oneSeat&&finalScoreOneSeat([...candidates.values()],s))return FINAL_SCORE_ONE_SEAT_MILESTONES[0];
   }
   return undefined;
  }
  const fixed=POST_GRADUATION_MILESTONES[s.index];
  if(fixed)return fixed;
  if(s.index!==POST_GRADUATION_MILESTONES.length)return undefined;
  const row=authority('distribution-confirmation',s);
  // No synthetic acceptance, date or transition. Advance only when the
  // confirmed institutional record actually exists within this civil month.
  if(row?.final===true&&validAugustConfirmation(row.date))
   return {id:'distribution-confirmation',kind:'confirmation',date:row.date};
 }
 return {
  id:(campus?POST_GRADUATION_CALENDAR+':'+CAMPUS_ADMISSION_POLICY+(finalRound.campusPreferenceSeed?':'+CAMPUS_PREFERENCE_POLICY:'')+(ordinary?':'+ORDINARY_FINAL_POLICY:'')+(campusCompetitionPolicy?':'+EIGHT_CAMPUS_POLICY:(finalRound.campusTierFitPolicy===CAMPUS_TIER_FIT_POLICY?':'+CAMPUS_TIER_FIT_POLICY:'')):POST_GRADUATION_CALENDAR)+(completeRecords===COMPLETE_RECORDS?':'+COMPLETE_RECORDS:''),
  initial(anchor){
   need(anchor.careerId===snapshot.careerId&&anchor.completionId===snapshot.completionId,'frozen academic roster belongs to another career');
   return {index:0,evidenceIds:[...used],sealed:[],publication:null,preferences:null,outcomes:null,allocationRef:null,confirmation:null};
  },
  next,
  apply(state,node,data){
   need(data&&Object.keys(data).length===1&&nonempty(data.evidenceId)&&same(node,next(state)),'only the next official evidence reference may be submitted');
   const proof=currentEvidence(node,data.evidenceId,state);
   uniqueReceipt(state.evidenceIds,proof.id);
   if(campusCompetitionPolicy)state.campusCompetitionPolicy=campusCompetitionPolicy;
   const handlers={exam:doExam,publication:publishExam,preference:closePreferences,allocation:releaseResults,confirmation:confirmResults,backup:applyVacancy};
   const specific={
    'ordinary-final-preferences':submitOrdinaryPreferences,'ordinary-final-release':releaseOrdinaryOffers,'ordinary-final-confirmation':confirmOrdinaryOffers,
    'final-score-release':releaseFinalScores,'final-score-confirmation':confirmFinalScores,
    'final-score-one-seat-release':releaseOneSeat,'final-score-one-seat-confirmation':confirmOneSeat,
   };
   const handler=specific[node.id]??handlers[node.kind];
   const result=handler(state,node,proof);state.index++;
   return {state,result};
  },
  // This reducer does not decide legal alternate routes or the season-end
  // readiness of other pupils, so it cannot authorize slot sealing.
  canSeal:sealReady,
 };
}

// Do not infer a released seat from a missing disposition. This projection
// is available only after every original offer has a trusted confirmation.
export function recordedVacancySeats(state){
 if(!state.distributionSeats||!state.confirmation||!state.confirmationRef)return null;
 const seats={...state.distributionSeats};
 for(const row of state.confirmation)if(row.status==='confirmed')seats[row.programmeId]--;
 return seats;
}
export function vacancyParticipants(state){
 const confirmed=new Set(state.confirmation?.filter(row=>row.status==='confirmed').map(row=>row.personId));
 return (state.outcomes??[]).map(row=>row.personId).filter(id=>!confirmed.has(id));
}
export function confirmedSummerStudents(state){
 return new Set([...(state.confirmation??[]),...(state.vacancy?.confirmation??[]),...(state.finalScore?.dispositions??[]),...(state.ordinary?.confirmation??[]),...(state.oneSeat?.confirmation?[state.oneSeat.confirmation]:[])]
  .filter(row=>row.status==='confirmed').map(row=>row.personId));
}

export function verifiedSummerSeasonComplete(state,candidates,unresolved){
 const settled=confirmedSummerStudents(state);
 for(const row of state.finalScore?.dispositions??[])if(row.status==='not-enrolled')settled.add(row.personId);
 return [...candidates,...unresolved].every(row=>settled.has(row.personId));
}

/** Only announced school records, never sealed marks or private inputs. */
export const publicSummerAdmissionView=state=>copy({
 publication:state.publication??null,outcomes:state.outcomes??null,confirmation:state.confirmation??null,
 ...(state.campusCompetitionPolicy?{campusCompetitionPolicy:state.campusCompetitionPolicy}:{}),
 ...(state.oneSeat?{oneSeat:{personId:state.oneSeat.seat.personId,programmeId:state.oneSeat.seat.programmeId,
  programmeBinding:state.oneSeat.seat.programmeBinding,publishedAt:state.oneSeat.publishedAt,confirmation:state.oneSeat.confirmation??null}}:{}),
 ...(state.ordinary?{ordinary:{submissions:state.ordinary.submissions,offers:state.ordinary.offers??null,confirmation:state.ordinary.confirmation??null}}:{}),
 ...(state.finalScore?{finalScore:{outcomes:state.finalScore.outcomes,dispositions:state.finalScore.dispositions??null}}:{}),
 ...(state.vacancy?{vacancy:{preferences:state.vacancy.submissions.map(row=>({personId:row.personId,preferences:row.preferences,programmeBindings:row.programmeBindings})),
  outcomes:state.vacancy.outcomes??null,confirmation:state.vacancy.confirmation??null,closed:!!state.vacancy.confirmation}}:{}),
 ...(state.preferences?.some(row=>row.programmeBindings)?{preferences:state.preferences.map(row=>({personId:row.personId,preferences:row.preferences,programmeBindings:row.programmeBindings}))}:{}),
});
