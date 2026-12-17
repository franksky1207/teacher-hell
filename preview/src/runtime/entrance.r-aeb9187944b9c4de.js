import {SECOND_LISTENING_POLICY} from "../academics/listening.r-aeb9187944b9c4de.js";
import {COMPLETE_RECORDS_KEY} from "../academics/complete-records.r-5dc4b494a07ab653.js";
import {EIGHT_CAMPUS_POLICY} from "../academics/campus-competition.r-5dc4b494a07ab653.js";
import {ORDINARY_FINAL_POLICY} from "../academics/ordinary-campus-entry.r-3167398ef2bdbf6b.js";
import {CAMPUS_PREFERENCE_POLICY,CAMPUS_TIER_FIT_POLICY} from "../academics/campus-preferences.r-5dc4b494a07ab653.js";
import {CAMPUS_ADMISSION_POLICY} from "../academics/campus-admissions.r-5dc4b494a07ab653.js";
import {FICTIONAL_PROGRAMME_POLICY} from "../academics/fictional-programmes.r-5dc4b494a07ab653.js";
import {SUMMER_STUDENT_CHOICE} from "../academics/summer-student-choice.r-5dc4b494a07ab653.js";
import {GSAT_JOURNAL_POLICY,GSAT_ROSTER_POLICY,formalGsatRegistrationIds} from "../academics/gsat-journal.r-3167398ef2bdbf6b.js";
import {gsatExamDays} from "../calendar/gsat.r-5dc4b494a07ab653.js";
import {isIntegratedDirectCareer} from './phase20-rules.js';
import {GENERAL_ENTRANCE_POLICY,STUDENT_FLOW_POLICY} from "../academics/admissions.r-aeb9187944b9c4de.js";
import {GENERAL_HIGH_SCHOOL_PATHS} from "../academics/learning.r-aeb9187944b9c4de.js";
import {entranceRecordEligible} from "./record-qualifications.r-aeb9187944b9c4de.js";
import { canonicalData } from "../changes/settlement.r-3167398ef2bdbf6b.js";
import { seniorRosterAt } from './academic-roster.js';
import { aftercareActive } from "./aftercare-calendar.r-8865a87d3cef0033.js";
/** Authoritative bridge from existing calendar, identity and academic journal. */
import { admissionCalendar,ADMISSIONS_POLICY } from "../calendar/admissions.r-aeb9187944b9c4de.js";
import { calendarDay,semester,planMode,THREE_YEAR,SENIOR_CALENDAR_VERSION } from "../calendar/calendar.r-8865a87d3cef0033.js";
import { need } from '../academics/rules.js';
import { assertShape } from '../player/panel.js';
const finalSlot=(date,version)=>calendarDay(date,3,version).slots.at(-1).id;
function gsatEvidence(world,state,node,people,pinnedRegistration){
 const r=runtime(world),version=r.plan.calendarVersion;
 const days=gsatExamDays(node).map(({date,subjects})=>{
  const end=r.history.findLast(h=>h.type==='slot-complete'&&h.at.date===date&&h.at.slotId===finalSlot(date,version));
  need(end,'GSAT requires all three actual exam day receipts');
  return {date,subjects,sourceOrder:end.order};
 });
 const registered=people.filter(id=>state.entrance.students[id]?.gsat?.registered);
 const attendance=Object.fromEntries(registered.map(id=>[id,[]]));
 for(const {date,subjects,sourceOrder} of days){
  const prior={...world,extensions:{...world.extensions,'teacher-hell/world':{...r,history:r.history.slice(0,sourceOrder)}}};
  // The scheduled group is fixed by registration, not the homeroom
  // membership on the final day. The calendar still owns all three sittings.
  const roster=new Set(pinnedRegistration?registered:seniorRosterAt(prior,date).people
   .filter(p=>p.cohort===state.entrance.cohort).map(p=>p.id));
  // In the existing school simulation the registered, scheduled group attends
  // the official external exam day. No daily-absence model or attendance RNG.
  for(const id of registered)if(roster.has(id))
   for(const subject of subjects)attendance[id].push({subject,date,sourceOrder,status:'present'});
 }
 return {days,attendance};
}
function mockEvidence(r,id,date){return ['morning','afternoon'].every(phase=>r.facts.some(f=>f.order<=r.history.length&&f.occurredAt.date===date&&f.data.mockSummary?.nodeId===id&&f.data.mockSummary.phase===phase)&&r.history.some(h=>h.type==='slot-complete'&&h.at.date===date&&h.at.slotId===phase));}
const runtime=w=>w.extensions['teacher-hell/world'];
/** Preserve the graduated cohort for already-scheduled aftercare admissions phases.
 * Transferred-out, suspended and students of other cohorts are never inferred as graduates.
 */
export function graduatedEntrantsForAftercarePhase(registry,entrance,node,isAftercare){
 if(!isAftercare||['init','guidance','withdraw','decision','eligibility'].includes(node)||!entrance?.students)return [];
 return [...new Set(registry.enrollments.filter(e=>e.status==='graduated'&&registry.classes[e.classId]?.cohortStart===entrance.cohort&&Object.hasOwn(entrance.students,e.personId)).map(e=>e.personId))].sort();
}

export function entranceCalendarEnabled(w){const p=runtime(w).plan,registry=w.numeric.evolution.world.registry;return p.calendarVersion===SENIOR_CALENDAR_VERSION&&planMode(p)===THREE_YEAR&&registry.academicYear-registry.cohortStart===2;}
export function entranceCompatible(w,s){const registry=w.numeric.evolution.world.registry;return entranceCalendarEnabled(w)&&s.version===2&&!s.admissions.some(a=>a.year===registry.cohortStart+2);}
export function entranceInput(w,op,s,{historicalInit=false,useFictionalCatalogue=true,useNamedCampus=true,useIndividualCampusPreferences=true,useOrdinaryFinal=true,useCampusTierFit=true,useEightCampus=true,useFormalGsatRoster=true,useSecondListening=true}={}){
 assertShape(op,['type','action','node',...['nodeId','personId','delta','decision','groups','basisFactId'].filter(k=>Object.hasOwn(op,k))]);
 need(op.action==='entrance'&&entranceCompatible(w,s),'incompatible admissions/calendar/academic policy');
 const r=runtime(w),registry=w.numeric.evolution.world.registry,date=w.position.date,cohort=registry.cohortStart;
 const policy=s.entrance?.policy??(s.paths===GENERAL_HIGH_SCHOOL_PATHS?GENERAL_ENTRANCE_POLICY:ADMISSIONS_POLICY);
 const input={action:'entrance',node:op.node,date,policy};
 const roster=seniorRosterAt(w,date),knownEnrollments=new Set(roster.knownEnrollmentIds);
 const graduates=graduatedEntrantsForAftercarePhase(registry,s.entrance,
  op.node==='decision'&&op.decision?.kind==='employment-choice'?'employment-record':op.node,aftercareActive(w));
 const people=[...new Set([...roster.people.map(p=>p.id).filter(id=>s.students[id]),...graduates])].sort();
 const continuousIds=people.filter(id=>{if(graduates.includes(id))return s.entrance.students[id]?.continuous===true;const entries=registry.enrollments.filter(e=>e.personId===id&&knownEnrollments.has(e.id)).sort((a,b)=>a.from.localeCompare(b.from));return entries[0]?.from<=semester(`${cohort}:autumn`).start&&entries.every(e=>registry.classes[e.classId].cohortStart===cohort)&&entries.every((e,n)=>!e.until||e.until>=date||e.status==='change-class'&&entries[n+1]?.from<=e.until);});
 if(op.node==='init'){
  return {...input,cohort,people,continuousIds,...(policy===GENERAL_ENTRANCE_POLICY&&isIntegratedDirectCareer(w)?{gsatPolicy:GSAT_JOURNAL_POLICY,...(w.extensions[COMPLETE_RECORDS_KEY]?{completeRecords:w.extensions[COMPLETE_RECORDS_KEY]}:{}),...(historicalInit?{}:{studentFlowPolicy:STUDENT_FLOW_POLICY}),...(useFictionalCatalogue?{fictionalProgrammePolicy:FICTIONAL_PROGRAMME_POLICY,...(useNamedCampus?{campusAdmissionPolicy:CAMPUS_ADMISSION_POLICY,...(useIndividualCampusPreferences?{campusPreferencePolicy:CAMPUS_PREFERENCE_POLICY,...(useOrdinaryFinal?{ordinaryFinalPolicy:ORDINARY_FINAL_POLICY}:{}),...(useCampusTierFit?{campusTierFitPolicy:CAMPUS_TIER_FIT_POLICY,...(useEightCampus?{campusCompetitionPolicy:EIGHT_CAMPUS_POLICY}:{})}:{})}:{})}:{})}:{})}:{}),seed:`${w.identity.careerId}:${cohort}:${ADMISSIONS_POLICY}`};
 }
 need(s.entrance,'admissions not initialized');
 if(['guidance','withdraw','decision','eligibility'].includes(op.node)){
  need(people.includes(op.personId),'currently enrolled student required');
  const f=r.facts.find(f=>f.id===op.basisFactId&&f.order<=r.history.length);need(f&&f.subjectIds.includes(op.personId)&&f.data.type===`entrance-${op.node}`,'verified student guidance/decision required');
  need(canonicalData(f.data.change)===canonicalData({personId:op.personId,...(op.node==='guidance'?{delta:op.delta}:op.node==='decision'?{decision:op.decision}:op.node==='eligibility'?{groups:op.groups}:{})}),'entrance source mismatch');
  if(op.node==='decision'&&op.decision?.kind==='subject-choice')
   need(f.data.reviewed===true&&f.data.scope==='admissions-office'&&f.data.submittedBy===op.personId&&f.occurredAt.date===date,
    'subject choices require the student and same-day admissions office evidence');
  if(op.node==='decision'&&op.decision?.kind==='employment-choice')
   need(s.entrance.studentFlowPolicy===STUDENT_FLOW_POLICY&&f.data.reviewed===true&&f.data.scope==='admissions-office'&&
    f.data.submittedBy===op.personId&&f.occurredAt.date===date,
   'employment choice requires the student and same-day admissions office evidence');
  if(op.node==='eligibility')need(f.data.reviewed===true&&f.data.scope==='school','school eligibility review required');
  if(op.node==='withdraw')need(s.entrance.students[op.personId]?.confirmed&&f.occurredAt.date>=s.entrance.students[op.personId].confirmed.date,'withdrawal fact must concern an existing confirmation');
  const route=s.entrance.students[op.personId]?.confirmed?.route;const deadlines={special:`${cohort+3}-03-03`,stars:`${cohort+3}-03-22`,stars8:`${cohort+3}-06-14`,application:`${cohort+3}-06-18`,technical:`${cohort+3}-06-18`};const deadline=deadlines[route]??date;
  return {...input,personId:op.personId,...(op.node==='guidance'?{delta:op.delta}:op.node==='decision'?{decision:op.decision}:op.node==='eligibility'?{groups:op.groups}:{}),basisFactId:op.basisFactId,sourceOrder:f.order,deadline,windows:admissionCalendar(cohort,r.plan.calendarVersion).filter(n=>['application-register','application-result','application-allocation'].includes(n.kind)||op.decision?.kind==='subject-choice'&&n.kind==='subject-register').map(n=>({kind:n.kind,date:n.date,...(n.kind==='subject-register'?{window:n.window}: {})}))};
 }
 const node=admissionCalendar(cohort,r.plan.calendarVersion,{secondListening:useSecondListening}).find(n=>n.id===op.nodeId);
 need(node&&node.kind===op.node&&date===node.date,'admissions calendar mismatch');
 const day=calendarDay(date,3,r.plan.calendarVersion),complete=r.history.findLast(h=>h.type==='slot-complete'&&h.at.date===date&&h.at.slotId===day.slots.at(-1).id);
 if(node.kind.startsWith('mock-'))need(mockEvidence(r,node.id,date),'both actual mock stages required');
 need(complete,'admissions phase requires actual completed day (mock morning and afternoon included)');
 const portfolio=node.kind==='application-review'?Object.fromEntries(Object.keys(s.entrance.students).map(id=>[id,{courseTermIds:Object.values(s.terms).filter(t=>t.closed&&t.rows.some(row=>row.id===id)).map(t=>t.termId),activityOrders:r.facts.filter(f=>f.order<=r.history.length&&f.occurredAt.date<=date&&f.subjectIds.includes(id)&&f.data.type==='campus-outcome'&&f.data.activityIds.length).map(f=>f.order),personalHistoryOrders:r.history.filter(h=>h.at.date<=date&&h.type==='event-exposure'&&h.data.participantIds?.includes(id)).map(h=>h.order)}])):null;
 const pinnedRegistration=node.kind==='gsat-exam'&&useFormalGsatRoster&&
  s.entrance.gsatPolicy===GSAT_JOURNAL_POLICY&&Boolean(s.entrance.completeRecords);
 const examPeople=pinnedRegistration?formalGsatRegistrationIds(s.entrance):people;
 const examContinuous=pinnedRegistration?examPeople.filter(id=>people.includes(id)?continuousIds.includes(id):s.entrance.students[id]?.continuous===true):continuousIds;
 const gsat=node.kind==='gsat-exam'&&s.entrance.gsatPolicy===GSAT_JOURNAL_POLICY?gsatEvidence(w,s,node,examPeople,pinnedRegistration):null;
 const secondListening=useSecondListening&&s.entrance.gsatPolicy===GSAT_JOURNAL_POLICY&&
  ['listening-exam-second','listening-release-second'].includes(node.kind);
 if(node.kind==='listening-release-second')need(secondListening&&
  s.entrance.completed.some(n=>n.id==='listening-exam-second'&&n.listeningPolicy===SECOND_LISTENING_POLICY),'second listening lacks a verified sitting');
 return {...input,nodeId:node.id,sourceOrder:complete.order,...(secondListening?{listeningPolicy:SECOND_LISTENING_POLICY}:{}),...(node.kind==='subject-register'&&s.entrance.gsatPolicy===GSAT_JOURNAL_POLICY?{studentChoicePolicy:SUMMER_STUDENT_CHOICE}:{}),...(gsat?{gsat}:{}),...(pinnedRegistration?{gsatRosterPolicy:GSAT_ROSTER_POLICY}:{}),...(node.dates?{examDates:[...node.dates]}:{}),...(portfolio?{portfolio}:{}),people:examPeople,continuousIds:examContinuous};
}
export function nextEntranceOperations(w,s){
 if(!entranceCompatible(w,s))return [];
 const r=runtime(w),date=w.position.date,day=calendarDay(date,3,r.plan.calendarVersion);
 if(w.position.slotId!==day.slots.at(-1).id)return [];
 const operations=[];
 if(!s.entrance)operations.push({type:'academic',action:'entrance',node:'init'});
 const done=new Set(s.entrance?.completed.map(n=>n.id)??[]),cohort=w.numeric.evolution.world.registry.cohortStart;
 const secondListening=s.entrance?.completed.some(n=>n.id==='listening-exam-second'&&n.listeningPolicy===SECOND_LISTENING_POLICY)??false;
 for(const node of admissionCalendar(cohort,r.plan.calendarVersion,{secondListening}).filter(n=>n.date===date&&!done.has(n.id)&&(!n.kind.startsWith('mock-')||mockEvidence(r,n.id,date))))operations.push({type:'academic',action:'entrance',node:node.kind,nodeId:node.id});
 return operations;
}
export function entranceCondition(s,id,condition,w=null){if(condition.kind==='record-v1')return entranceRecordEligible(s,id,condition,w);const p=s.entrance?.students[id];if(!p)return false;return condition.kind==='active'?!p.confirmed&&p.intent!=='work':condition.kind==='route'?p.route===condition.value:condition.kind==='gsat-published'?p.gsat?.published===true:condition.kind==='confirmed'?!!p.confirmed:condition.kind==='subject-preparing'?p.route==='subject-preparing':condition.kind==='milestone-completed'?s.entrance.completed?.some(n=>n.id===condition.value)===true:condition.kind==='stars-nominated'?!!p.stars:condition.kind==='application-screened'?p.applications?.some(a=>a.status==='screened'||a.reviewedAt):condition.kind==='application-reviewed'?p.applications?.some(a=>!!a.reviewedAt):condition.kind==='application-accepted'?p.offers?.some(o=>['regular','allocated','confirmed'].includes(o.status)&&['application','technical'].includes(o.route)):false;}
export function entranceAbsent(w,s,id){const e=s.entrance,p=e?.students[id];if(!p)return false;const node=admissionCalendar(e.cohort,runtime(w).plan.calendarVersion).find(n=>(n.dates??[n.date]).includes(w.position.date)&&['gsat-exam','listening-exam','listening-exam-second','skills-exam','application-review','stars8-interview'].includes(n.kind));return node?.kind==='skills-exam'?!!p.skills:['listening-exam','listening-exam-second'].includes(node?.kind)?p.intent!=='work':node?.kind==='gsat-exam'?!!p.gsat?.registered:node?.kind==='application-review'?p.applications.some(a=>a.status==='screened'):node?.kind==='stars8-interview'?p.stars?.status==='interview-eligible':false;}

/** Continuations share the same personal-exam exclusion as new candidates. */
export function entranceAbsentFromHistory(w,id){const r=runtime(w),last=r.history.findLast(h=>h.type==='academic'&&h.data.input.action==='entrance'&&h.data.result.participation);if(!last)return false;const cohort=w.numeric.evolution.world.registry.cohortStart,node=admissionCalendar(cohort,r.plan.calendarVersion).find(n=>(n.dates??[n.date]).includes(w.position.date)&&['gsat-exam','listening-exam','listening-exam-second','skills-exam','application-review','stars8-interview'].includes(n.kind)),key={'gsat-exam':'gsat','listening-exam':'listening','listening-exam-second':'listening','skills-exam':'skills','application-review':'application','stars8-interview':'stars8'}[node?.kind];return key?last.data.result.participation[key].includes(id):false;}
