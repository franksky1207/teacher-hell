/** record-v1: read-only, fail-closed qualifications over existing journal projections.
 * No grades, admissions results, publications, RNG or saved state are changed here.
 */
import {assertShape} from '../player/panel.js';
import {creditIdentity} from '../academics/rules.js';
import {isSeniorTerm} from '../academics/policy.js';
import {calendarDay,gradeAt,seniorCalendar,SENIOR_CALENDAR_VERSION,assessmentCalendar,teachingTerm} from "../calendar/calendar.r-8865a87d3cef0033.js";
import {admissionCalendar} from "../calendar/admissions.r-aeb9187944b9c4de.js";
import {addDays} from '../calendar/civil.js';
export const ACADEMIC_RECORD_QUERIES=Object.freeze(['required-credit-deficit','credit-deficit','makeup-failed','makeup-one-point-short','makeup-due-today','makeup-due-tomorrow','remedial-credit-yesterday','published-own-autumn-grade-3']);
export const GSAT_REGISTRATION_QUERIES=Object.freeze(['gsat-registered','gsat-not-registered']);
export const GSAT_RELEASE_QUERIES=Object.freeze(['gsat-own-published','gsat-nonparticipant-after-release']);
export const APPLICATION_FIRST_STAGE_QUERIES=Object.freeze(['application-first-stage-published','application-first-stage-none','application-first-stage-one','application-first-stage-one-with-rejection','application-first-stage-multiple','application-first-stage-three','application-first-stage-pass']);
export const ENTRANCE_PEER_QUERIES=Object.freeze([...GSAT_REGISTRATION_QUERIES,'gsat-own-published',...APPLICATION_FIRST_STAGE_QUERIES]);
const FINAL_PLACEMENT_QUERIES=['unconfirmed-final-placement','unconfirmed-final-placement-before-application-release'];
export const ENTRANCE_RECORD_QUERIES=Object.freeze([...FINAL_PLACEMENT_QUERIES,'stars-admitted','application-screened','application-mixed-offers','application-all-rejected','application-interview-rejected','latest-gsat-mock-improved',...GSAT_REGISTRATION_QUERIES,...GSAT_RELEASE_QUERIES,...APPLICATION_FIRST_STAGE_QUERIES]);
export function validateRecordCondition(c,queries){
 assertShape(c,['kind','query','subject']);
 if(c.kind!=='record-v1'||!queries.includes(c.query)||!['participant','caregiver-student'].includes(c.subject))throw new RangeError('RECORD_QUALIFICATION: unknown version/query/subject');
}
/** Never pick an arbitrary child or match a caregiver's ID to an entrance profile. */
export function qualificationStudent(w,personId,subject){
 const n=w?.numeric?.evolution?.world;
 if(!n)return null;
 if(subject==='participant')return n.people[personId]?.kind==='student'?personId:null;
 if(subject!=='caregiver-student'||n.people[personId]?.kind!=='caregiver')return null;
 const ids=[...new Set(n.careLinks.filter(l=>l.caregiverId===personId&&n.people[l.studentId]?.kind==='student'&&n.registry.enrollments.some(e=>e.personId===l.studentId&&e.classId===n.registry.homeClassId&&e.until===null&&e.from<=w.position.date)).map(l=>l.studentId))];
 return ids.length===1?ids[0]:null;
}
const occurred=(date,today)=>typeof date==='string'&&date<=today;
/** Preserve course identity and use the best earned record, including recognized credits. */
function coursesFor(s,id,date){
 const records=Object.values(s.terms).filter(t=>t.closed&&occurred(t.closedAt,date)&&(!isSeniorTerm(t)||occurred(t.publishedAt,date))).flatMap(t=>(t.results?.find(r=>r.id===id)?.courses??[]).map(c=>({c,level:t.grade,half:t.termId.endsWith('spring')?'spring':'autumn',term:t})));
 for(const c of [...(s.recognized??[]),...(s.supplements??[])])if(c.personId===id&&c.completed&&occurred(c.date,date))records.push({c,level:c.level,half:c.half,term:null});
 const unique=new Map();
 for(const r of records){const key=creditIdentity({...r.c,level:r.level,half:r.half}),old=unique.get(key);if(!old||r.c.earned>old.c.earned)unique.set(key,r);}
 return [...unique.values()];
}
export function academicRecordEligible(w,personId,condition,s){
 validateRecordCondition(condition,ACADEMIC_RECORD_QUERIES);
 const id=qualificationStudent(w,personId,condition.subject),date=w.position.date;
 if(s.version!==2||!id||!s.students[id])return false;
 if(condition.query==='published-own-autumn-grade-3'){
  const version=w.extensions['teacher-hell/world']?.plan?.calendarVersion;
  if(version!==SENIOR_CALENDAR_VERSION)return false;
  const current=teachingTerm(date,version);
  if(!current?.id.endsWith(':autumn'))return false;
  const term=s.terms[current.id];
  if(term?.grade!==3||!term.closed||!occurred(term.closedAt,date))return false;
  const {publicationDate}=assessmentCalendar(current.id,3,version);
  if(!occurred(publicationDate,date))return false;
  const reg=w.numeric.evolution.world.registry;
  return term.results?.some(r=>r.id===id)===true&&term.rows?.some(row=>row.id===id&&
    reg.enrollments.some(e=>e.id===row.enrollmentId&&e.personId===id&&e.classId===reg.homeClassId&&
      e.status==='enrolled'&&e.from<=date&&(e.until===null||date<e.until)))===true;
 }
 const records=coursesFor(s,id,date),deficit=records.filter(({c})=>c.completed!==false&&c.earned===0);
 if(condition.query==='required-credit-deficit')return deficit.some(({c})=>c.required===true);
 if(condition.query==='credit-deficit')return deficit.length>0;
 if(condition.query==='remedial-credit-yesterday')return records.some(({c})=>c.completed!==false&&c.earned>0&&['makeup','retake'].includes(c.method)&&c[c.method]?.date===addDays(date,-1));
 if(['makeup-failed','makeup-one-point-short'].includes(condition.query))return deficit.some(({c})=>occurred(c.makeup?.date,date)&&Number.isFinite(c.thresholds?.pass)&&c.makeup.mark<c.thresholds.pass&&(condition.query==='makeup-failed'||c.thresholds.pass-c.makeup.mark===1));
 const target=addDays(date,condition.query==='makeup-due-tomorrow'?1:0);
 return records.some(({c,term,level})=>{
  if(!term||c.earned!==0||!c.makeupEligible||c.makeup||c.makeupExpired||c.makeupDue!==target||target>addDays(term.closedAt,30))return false;
  const day=calendarDay(target,level,w.extensions['teacher-hell/world'].plan.calendarVersion);
  if(day.kind!=='school'||day.holiday.length||day.activities.length||day.exam)return false;
  if(isSeniorTerm(term)&&target>term.assessmentWindow.makeupUntil)return false;
  return true;
 });
}
// First-stage stories use the actual published breakdown of the general
// application route. Later interview/results and the technical route cannot
// supply this condition. An empty or incomplete list is not a failed application.
function applicationFirstStageRecord(s,personId,subject,w){
 const id=qualificationStudent(w,personId,subject),e=s.entrance,p=e?.students[id],today=w?.position.date;
 if(!id||!p||!today)return null;
 const nodes=admissionCalendar(e.cohort,SENIOR_CALENDAR_VERSION);
 const exact=(kind)=>{
  const spec=nodes.find(n=>n.kind===kind);
  return spec&&spec.date<=today&&e.completed?.some(n=>n.id===spec.id&&n.kind===kind&&n.date===spec.date)?spec:null;
 };
 const register=exact('application-register'),screen=exact('application-screen');
 if(!register||!screen||typeof p.joinedAt!=='string'||p.joinedAt>register.date)return null;
 const apps=(p.applications??[]).filter(a=>a.route==='application');
 if(!apps.length||new Set(apps.map(a=>a.programmeId)).size!==apps.length||
   apps.some(a=>typeof a.programmeId!=='string'||!a.programmeId||a.screenedAt!==screen.date||
     !['screened','rejected'].includes(a.status)||a.reviewedAt||a.publishedAt))return null;
 return {passed:apps.filter(a=>a.status==='screened').map(a=>a.programmeId),rejected:apps.filter(a=>a.status==='rejected').length};
}
export function applicationFirstStage(s,personId,subject,w){
 return applicationFirstStageRecord(s,personId,subject,w)?.passed??null;
}
export function entranceRecordEligible(s,personId,condition,w){
 validateRecordCondition(condition,ENTRANCE_RECORD_QUERIES);
 const id=qualificationStudent(w,personId,condition.subject),p=s.entrance?.students[id],date=w?.position.date;
 if(!id||!p)return false;
 if(FINAL_PLACEMENT_QUERIES.includes(condition.query)){
  const entrance=s.entrance,plan=w?.extensions?.['teacher-hell/world']?.plan;
  if(plan?.calendarVersion!==SENIOR_CALENDAR_VERSION||entrance.cohort!==plan.startYear||
    !occurred(entrance.adoptedAt,date)||gradeAt(date,plan.startYear)!==3||p.personId!==id||!occurred(p.joinedAt,date))return false;
  // The validated projection is authoritative about finalized commitments.
  // Preliminary results, a non-final offer, or an empty application history
  // do not establish the student's final choice or anyone's knowledge of it.
  if(p.confirmed!=null||(p.offers??[]).some(o=>o.status==='confirmed'))return false;
  if(condition.query===FINAL_PLACEMENT_QUERIES[0])return true;
  const release=admissionCalendar(entrance.cohort,SENIOR_CALENDAR_VERSION).find(n=>n.kind==='application-result');
  if(!release||release.date<date||!Array.isArray(entrance.completed))return false;
  return !entrance.completed.some(n=>n.id===release.id||n.kind===release.kind);
 }
 if(APPLICATION_FIRST_STAGE_QUERIES.includes(condition.query)){
  const result=applicationFirstStageRecord(s,personId,condition.subject,w);
  if(!result)return false;
  const {passed,rejected}=result;
  return ({published:true,none:passed.length===0,one:passed.length===1,'one-with-rejection':passed.length===1&&rejected>0,multiple:passed.length>=2,
    three:passed.length===3,pass:passed.length>0})[condition.query.slice('application-first-stage-'.length)];
 }
 if([...GSAT_REGISTRATION_QUERIES,...GSAT_RELEASE_QUERIES].includes(condition.query)){
  const nodes=admissionCalendar(s.entrance.cohort,SENIOR_CALENDAR_VERSION);
  const matches=(kind,notAfter)=>{
   const node=nodes.find(n=>n.kind===kind);
   return node&&notAfter(node.date,date)&&
     s.entrance.completed?.some(c=>c.id===node.id&&c.kind===node.kind&&c.date===node.date)?node:null;
  };
  const registration=matches('gsat-register',(day,today)=>day<today);
  if(!registration||typeof p.joinedAt!=='string'||p.joinedAt>registration.date)return false;
  const notRegistered=p.gsat==null||p.gsat.registered===false;
  if(condition.query==='gsat-registered')return p.gsat?.registered===true;
  if(condition.query==='gsat-not-registered')return notRegistered;
  // On results day, dates alone don't prove completion within the current
  // slot. Require the committed admissions node, not a predicted release.
  const release=matches('gsat-release',(day,today)=>day<=today);
  if(!release)return false;
  if(condition.query==='gsat-nonparticipant-after-release')
   return notRegistered&&p.gsat?.published!==true&&!p.gsat?.examDate;
  const exam=matches('gsat-exam',(day,today)=>day<today);
  return !!exam&&p.gsat?.registered===true&&p.gsat.examDate===exam.date&&
    p.gsat.published===true&&p.gsat.publishedAt===release.date;
 }
 const completed=node=>s.entrance.completed.some(n=>n.id===node&&occurred(n.date,date));
 if(condition.query==='latest-gsat-mock-improved'){
  const completion=s.entrance.completed;
  const valid=seniorCalendar.nodes.filter(n=>n.kind==='mock-gsat'&&n.academicYear===s.entrance.cohort+2&&
    (n.dates?.at(-1)??n.date)<date).sort((a,b)=>b.sequence-a.sequence).slice(0,2);
  if(valid.length!==2||valid[0].sequence!==valid[1].sequence+1)return false;
  const scores=valid.map(n=>{
   const rows=(p.mocks??[]).filter(m=>m.nodeId===n.id&&m.family==='gsat'&&m.countsTowardSemester===false&&
      typeof m.date==='string'&&m.date<date&&(n.dates??[n.date]).includes(m.date)&&
      completion.some(c=>c.id===n.id&&c.date===m.date)&&Number.isFinite(m.score)&&m.score>=0&&m.score<=100);
   return rows.length===1?rows[0].score:null;
  });
  return scores.every(score=>score!==null)&&scores[0]>scores[1];
 }
 const offers=(p.offers??[]).filter(o=>occurred(o.publishedAt,date));
 if(condition.query==='stars-admitted')return p.stars?.status==='admitted'&&offers.some(o=>['stars','stars8'].includes(o.route)&&o.programmeId===p.stars.programmeId&&o.publishedStatus==='regular'&&['regular','confirmed'].includes(o.status));
 if(condition.query==='application-screened')return completed('application-screen')&&(p.applications??[]).some(a=>a.status==='screened'&&occurred(a.screenedAt,date));
 if(!completed('application-result'))return false;
 const apps=(p.applications??[]).filter(a=>['application','technical'].includes(a.route));
 const published=a=>occurred(a.publishedAt,date)&&occurred(a.reviewedAt,date);
 if(condition.query==='application-mixed-offers'){
  const results=apps.filter(published).map(a=>offers.find(o=>o.programmeId===a.programmeId&&o.route===a.route&&o.publishedStatus===a.status&&o.status===a.status));
  return results.some(o=>o?.status==='regular')&&results.some(o=>o?.status==='waitlist')&&new Set(results.filter(Boolean).map(o=>o.programmeId)).size>=2;
 }
 const rejected=a=>a.status==='rejected'&&(published(a)||occurred(a.screenedAt,date)&&!a.reviewedAt);
 // Both stories say the student's application failed, not merely one preference.
 return apps.length>0&&apps.every(rejected)&&(condition.query!=='application-interview-rejected'||apps.some(a=>published(a)&&a.status==='rejected'));
}
