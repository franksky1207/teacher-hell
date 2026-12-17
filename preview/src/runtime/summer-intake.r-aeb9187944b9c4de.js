import {listeningForAdmissions} from "../academics/listening.r-aeb9187944b9c4de.js";
import {ORDINARY_FINAL_POLICY} from "../academics/ordinary-campus-entry.r-3167398ef2bdbf6b.js";
import {CAMPUS_PREFERENCE_POLICY} from "../academics/campus-preferences.r-5dc4b494a07ab653.js";
import {CAMPUS_ADMISSION_POLICY} from "../academics/campus-admissions.r-5dc4b494a07ab653.js";
import {STUDENT_FLOW_POLICY} from "../academics/admissions.r-aeb9187944b9c4de.js";
/** Read only the completed class's accepted institutional sources. Do not
 * generate any registration here; the formal June journal owns that step. */
import {readFrozenTeacherArchive,frozenTeacherArchiveOfValidatedWorld} from "./post-graduation.r-aeb9187944b9c4de.js";
import {careerResult} from "./career.r-aeb9187944b9c4de.js";
import {academicState} from "./academics.r-aeb9187944b9c4de.js";
import {runtimeOf} from "./model.r-aeb9187944b9c4de.js";
import {fictionalProgrammeBindings} from "../academics/fictional-programmes.r-5dc4b494a07ab653.js";
import {completeGsatResults,GSAT_JOURNAL_POLICY,originalSchoolGsatEvidence} from "../academics/gsat-journal.r-3167398ef2bdbf6b.js";
import {admissionCalendar} from "../calendar/admissions.r-aeb9187944b9c4de.js";
import {semester,SENIOR_CALENDAR_VERSION} from "../calendar/calendar.r-8865a87d3cef0033.js";
import {gsatExamDays} from "../calendar/gsat.r-5dc4b494a07ab653.js";
import {canonicalData} from "../changes/settlement.r-3167398ef2bdbf6b.js";

const need=(ok,msg)=>{if(!ok)throw new RangeError('SUMMER_INTAKE: '+msg);};
const copy=structuredClone;
function ordinaryGsatEvidence(p,entrance){
 const {gsat}=p;
 const common={publicationOrder:gsat.publicationOrder??null,registeredOn:gsat.registration?.date??null,
  examOn:gsat.examDate??null,publishedOn:gsat.publishedAt??null};
 if(!Object.hasOwn(gsat,'originalSchool'))return {registrationOrder:gsat.registration?.sourceOrder??null,...common};
 // This source is the validated world journal's detached projection. Audit its
 // canonical dates and receipt binding before offering evidence to the pure
 // admissions allocator, which never reads the calendar or the world journal.
 const source=gsat.originalSchool,transfer=source?.transfer;
 const schedule=admissionCalendar(entrance.cohort,SENIOR_CALENDAR_VERSION);
 const node=kind=>schedule.find(n=>n.kind===kind);
 const register=node('gsat-register'),exam=node('gsat-exam'),release=node('gsat-release');
 const published=entrance.completed.find(n=>n.kind==='gsat-release');
 if(!transfer||!register||!exam||!release||!completeGsatResults(gsat.results)||
  transfer.acceptedAt!==p.joinedAt||transfer.acceptedAt!==semester(release.date.slice(0,4)+':spring',SENIOR_CALENDAR_VERSION).start||
  common.registeredOn!==register.date||common.examOn!==exam.date||common.publishedOn!==release.date||
  published?.id!==release.id||published.date!==release.date||published.sourceOrder!==common.publicationOrder)return null;
 const expected=originalSchoolGsatEvidence({personId:p.personId,transfer,registrationDate:register.date,days:gsatExamDays(exam),publicationDate:release.date});
 if(canonicalData(source)!==canonicalData(expected))return null;
 return {...common,transferredOn:p.joinedAt,originalSchool:source};
}
export function projectSummerIntake({anchor,completion,academic,eligibilityReceiptId}){
 const e=academic.entrance;
 need(e?.gsatPolicy===GSAT_JOURNAL_POLICY&&e.completed.some(n=>n.kind==='subject-register'&&n.date==='2029-06-19'),'a completed formal June registration window is required');
 need(anchor.completionId===completion.id&&completion.at?.date===anchor.at&&completion.data.careerId===anchor.careerId&&
  Array.isArray(completion.data.postCareerEligibility)&&typeof eligibilityReceiptId==='string'&&eligibilityReceiptId,'verified June qualification archive required');
 const candidates=[],unresolved=[],excluded=[],used=new Set(),campus=e.campusAdmissionPolicy===CAMPUS_ADMISSION_POLICY,finalApplicants=[];
 for(const q of completion.data.postCareerEligibility){
  const {personId:id,educationEligibility:credential,admission}=q;
  need(typeof id==='string'&&id&&!used.has(id),'duplicate or missing student in qualification archive');used.add(id);
  const p=e.students[id];
  if(!p){unresolved.push({personId:id,reason:'no-entrance-profile'});continue;}
  if(e.studentFlowPolicy===STUDENT_FLOW_POLICY){
   if(admission.routeEligibility==='confirmed'){excluded.push({personId:id,reason:'earlier-confirmation'});continue;}
   if(p.employmentChoice&&!p.confirmed){
    need(p.employmentChoice.submittedBy===id&&typeof p.employmentChoice.receiptId==='string'&&p.employmentChoice.receiptId,'verified student employment choice required');
    excluded.push({personId:id,reason:'employment',basis:'voluntary',receiptId:p.employmentChoice.receiptId});continue;
   }
  }else{
   if(p.graduationFlow==='employment'){excluded.push({personId:id,reason:'employment'});continue;}
   if(admission.routeEligibility==='confirmed'){excluded.push({personId:id,reason:'earlier-confirmation'});continue;}
  }
  if(!['high-school-diploma','equivalent-full-study-transcript'].includes(credential)){
   unresolved.push({personId:id,reason:'credential-not-established'});continue;
  }
  if(campus&&!p.confirmed&&p.graduationFlow==='education'&&p.gsat?.registered&&p.gsat.published&&p.gsat.results&&['university','technical'].includes(p.intent)){
   const preferences=p.preferences??p.applications.map(a=>a.programmeId);
   finalApplicants.push({personId:id,credential,credentialReceiptId:eligibilityReceiptId,intent:p.intent,
    technicalBackup:p.technicalBackup===true,group:p.group??null,secondaryGroup:p.secondaryGroup??null,
    gsat:{published:true,subjects:Object.fromEntries(Object.entries(p.gsat.results).map(([name,mark])=>[name,mark.grade15]))},
    ...(e.ordinaryFinalPolicy===ORDINARY_FINAL_POLICY?{gsatEvidence:ordinaryGsatEvidence(p,e)}:{}),preferences,offers:p.offers.filter(o=>['application','technical'].includes(o.route)&&['regular','waitlist'].includes(o.status)&&o.publishedAt),
    applications:p.applications.filter(a=>preferences.includes(a.programmeId)&&a.review!==undefined),
    confirmed:false});
  }
  const r=p.subject?.registration;
  if(!r){unresolved.push({personId:id,reason:p.astSubmissionAttempt?.status??'june-subject-choice-unverified',
   ...(p.astSubmissionAttempt?{receiptId:p.astSubmissionAttempt.receiptId}:{})});continue;}
  if(p.subject.registered===false&&r.subjects.length===0){unresolved.push({personId:id,reason:'no-valid-registration',receiptId:r.receiptId});continue;}
  need(p.graduationFlow==='education'&&p.subject.registered===true&&r.subjects.length&&p.gsat?.published&&p.gsat.results&&academic.students[id],
   'registered candidate lacks required academic records');
  if(p.confirmed){unresolved.push({personId:id,reason:'prior-confirmation-not-cleared'});continue;}
  candidates.push({personId:id,credential,credentialReceiptId:eligibilityReceiptId,graduationFlow:'education',confirmed:false,
   registration:{receiptId:r.receiptId,date:r.date,subjects:r.subjects,...(e.fictionalProgrammePolicy?{programmeBindings:r.programmeBindings??{}}:{})},gsat:{published:true,subjects:p.gsat.results},listening:listeningForAdmissions(p),
   ...(Number.isInteger(p.group)?{group:p.group}:{}),...(Number.isInteger(p.secondaryGroup)?{secondaryGroup:p.secondaryGroup}:{}),
   ...(e.fictionalProgrammePolicy&&!campus?{schoolCatalogue:fictionalProgrammeBindings(e.flowSeed)}:{}),academic:academic.students[id],preparation:p.preparation});
 }
 return copy({candidates,unresolved,excluded,...(e.completeRecords?{completeRecords:e.completeRecords}:{}),...(campus?{campusPolicy:CAMPUS_ADMISSION_POLICY,finalApplicants,...(e.campusCompetitionPolicy?{campusCompetitionPolicy:e.campusCompetitionPolicy}:{}),...(e.campusTierFitPolicy?{campusTierFitPolicy:e.campusTierFitPolicy}:{}),...(e.ordinaryFinalPolicy?{ordinaryFinalPolicy:e.ordinaryFinalPolicy}:{}),...(e.campusPreferencePolicy===CAMPUS_PREFERENCE_POLICY?{campusPreferenceSeed:e.flowSeed}:{} )}:{})});
}
export function readVerifiedSummerIntake(world){return summerIntakeOfValidatedWorld(world,readFrozenTeacherArchive(world));}
export function summerIntakeOfValidatedWorld(world,anchor=frozenTeacherArchiveOfValidatedWorld(world),academic=academicState(world)){
 const completion=careerResult(world),rt=runtimeOf(world);
 const archives=rt.history.filter(h=>h.type==='cohort-completion'&&h.operationId===completion.operationId&&h.attemptId===completion.attemptId&&h.order<completion.order);
 need(archives.length===1,'unique verified original cohort archive required');
 return {anchor,...projectSummerIntake({anchor,completion,academic,eligibilityReceiptId:archives[0].id})};
}
