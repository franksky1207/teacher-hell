/** Atomic recognition sourced by the formal transfer, not a player input or transcript. */
import { admissionCalendar } from "../calendar/admissions.r-8865a87d3cef0033.js";
import { semester,yearData } from "../calendar/calendar.r-8865a87d3cef0033.js";
import { gsatExamDays } from "../calendar/gsat.r-5dc4b494a07ab653.js";
import { creditIdentity,curriculum,need } from '../academics/rules.js';
import { ORIGINAL_SCHOOL_GSAT_POLICY,originalSchoolGsatEvidence } from "../academics/gsat-journal.r-3167398ef2bdbf6b.js";
import { TRANSFER_ACADEMIC_POLICY } from "./academic-movement.r-8865a87d3cef0033.js";

export function transferRecognitionInput(w,op){
 const r=w.extensions['teacher-hell/world'],registry=w.numeric.evolution.world.registry,date=w.position.date;
 const version=r.plan.calendarVersion;
 const school=r.history.find(h=>h.id===op.transferReceiptId&&h.type==='school');
 const movement=school&&r.history.find(h=>h.type==='school-movement-check'&&h.operationId===school.operationId&&h.order<school.order&&
  h.data.direction==='in'&&h.at.date===date);
 const time=movement&&r.history.find(h=>h.type==='time'&&h.operationId===movement.operationId&&h.order<movement.order&&h.at.date===date);
 const e=registry.enrollments.find(e=>e.reason===school?.data.basisFactId&&e.from===date&&e.classId===registry.homeClassId&&e.personId===op.personId);
 const source=school&&r.facts.find(f=>f.id===school.data.basisFactId&&f.order>movement?.order&&f.order<school.order&&f.occurredAt.date===date&&f.data.type==='phase20-movement'&&f.data.direction==='in');
 need(e&&source&&school.at.date===date&&school.data.change.type==='school-enroll'&&school.data.change.action==='transfer-in'&&
  school.data.change.source===source.id&&movement?.data.gender&&time?.data.transferAcademicPolicy===TRANSFER_ACADEMIC_POLICY,
 'transfer recognition requires legal school and movement receipts');
 const cohort=registry.classes[e.classId].cohortStart,previousTerms=[];
 for(let level=1;level<=3;level++){
  const year=cohort+level-1;
  for(const half of ['autumn','spring']){
   const meta=semester(half==='autumn'?`${year}:autumn`:`${year+1}:spring`,version);
   if(meta.end<date)previousTerms.push({level,half,year});
  }
 }
 const transfer={enrollmentId:e.id,schoolReceiptId:school.id,movementReceiptId:movement.id,factId:source.id,sourceOrder:school.order,acceptedAt:date};
 const seniorSpring=yearData(cohort+3,version).springStart;
 let originalSchool=null;
 if(date===seniorSpring){
  const calendar=admissionCalendar(cohort,version),register=calendar.find(n=>n.kind==='gsat-register'),exam=calendar.find(n=>n.kind==='gsat-exam'),release=calendar.find(n=>n.kind==='gsat-release');
  need(register?.date<exam?.date&&exam.date<date&&date<release?.date,'original-school GSAT outside the formal transfer window');
  originalSchool=originalSchoolGsatEvidence({personId:op.personId,transfer,registrationDate:register.date,days:gsatExamDays(exam),publicationDate:release.date});
 }
 return {action:'recognize',personId:op.personId,transferReceiptId:school.id,transferPolicy:TRANSFER_ACADEMIC_POLICY,
  date,transfer,previousTerms,...(originalSchool?{originalSchoolPolicy:ORIGINAL_SCHOOL_GSAT_POLICY,originalSchool}:{})};
}

export function applyTransferRecognition(s,input,learner){
 need(input.transferPolicy===TRANSFER_ACADEMIC_POLICY&&s.version===2,'invalid transfer recognition policy');
 s.recognized??=[];s.transferRecognitions??={};
 need(!Object.hasOwn(s.transferRecognitions,input.transferReceiptId),'transfer already recognized');
 const existing=new Set([
  ...(s.recognized??[]).filter(r=>r.personId===input.personId),
  ...(s.supplements??[]).filter(r=>r.personId===input.personId&&r.completed),
  ...Object.values(s.terms).flatMap(t=>(t.results?.find(r=>r.id===input.personId)?.courses??[]).filter(c=>c.completed!==false)
   .map(c=>({...c,level:t.grade,half:t.termId.endsWith(':spring')?'spring':'autumn'}))),
 ].map(creditIdentity));
 const records=[];
 for(const {level,half,year} of input.previousTerms)
  for(const c of curriculum(level,learner.track,null,null,2,half)){
   const key=creditIdentity({...c,level,half});if(existing.has(key))continue;
   existing.add(key);
   records.push({...c,level,half,year,earned:c.credits,date:input.date,completed:true,makeupEligible:false,
    personId:input.personId,basisFactId:input.transfer.factId,method:'recognized-prior-study'});
  }
 s.recognized.push(...records);
 s.transferRecognitions[input.transferReceiptId]=structuredClone(input.transfer);
 return records;
}
