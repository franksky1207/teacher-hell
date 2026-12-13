// Directed admissions fixtures. These are isolated academic-reducer inputs,
// not restored careers, frozen player saves or results of a three-year run.
import assert from 'node:assert/strict';
import test from 'node:test';
import {admissionCalendar} from '../src/calendar/admissions.js';
import {SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {gsatExamDays} from '../src/calendar/gsat.js';
import {GENERAL_ENTRANCE_POLICY,STUDENT_FLOW_POLICY,applyEntrance,publicEntrance} from '../src/academics/admissions.js';
import {EIGHT_CAMPUS_POLICY} from '../src/academics/campus-competition.js';
import {CAMPUS_ADMISSION_POLICY,campusSeats,namedCampusProgramme} from '../src/academics/campus-admissions.js';
import {CAMPUS_PREFERENCE_POLICY,CAMPUS_TIER_FIT_POLICY} from '../src/academics/campus-preferences.js';
import {COMPLETE_RECORDS} from '../src/academics/complete-records.js';
import {FICTIONAL_PROGRAMME_POLICY} from '../src/academics/fictional-programmes.js';
import {GSAT_JOURNAL_POLICY,acceptOriginalSchoolGsat,completeGsatResults,gsatRegistration,originalSchoolGsatEvidence,publishGsatRecord} from '../src/academics/gsat-journal.js';
import {GSAT_SUBJECTS,GSAT_CALIBRATED_V1,scoreGsatSitting} from '../src/academics/gsat-score.js';
import {GENERAL_HIGH_SCHOOL_PATHS,emptyAcademics,createLearner} from '../src/academics/learning.js';
import {ORDINARY_FINAL_POLICY,ordinaryChoiceRows} from '../src/academics/ordinary-campus-entry.js';
import {SUMMER_STUDENT_CHOICE} from '../src/academics/summer-student-choice.js';
import {createRandom} from '../src/numeric/random.js';
import {projectClassSummary} from '../src/runtime/notebook-class-summary.js';
import {officialSummerAuthority} from '../src/runtime/official-summer.js';
import {applyPostGraduationSection,createPostGraduationSection,replayPostGraduationSection} from '../src/runtime/post-graduation.js';
import {summerAdmissionsPolicy,publicSummerAdmissionView,verifiedSummerSeasonComplete} from '../src/runtime/summer-admissions.js';
import {projectSummerIntake} from '../src/runtime/summer-intake.js';
import {renderNotebookAcademics} from '../web/notebook-academics.js';
import {readStudentSummerDestination} from '../web/summer-admissions-view.js';

const calendar=admissionCalendar(2026,SENIOR_CALENDAR_VERSION);
const nodeFor=kind=>calendar.find(n=>n.kind===kind);
const gradeDate=nodeFor('gsat-release').date;
const registrationDate=nodeFor('gsat-register').date;
const exam=nodeFor('gsat-exam');
const gsatDays=gsatExamDays(exam);
const people=['continuous','spring-y2','spring-y3','external-ast'];
const source=personId=>originalSchoolGsatEvidence({personId,registrationDate,days:gsatDays,publicationDate:gradeDate,
 transfer:{enrollmentId:personId+'/enrollment',schoolReceiptId:personId+'/school',movementReceiptId:personId+'/movement',sourceOrder:16,acceptedAt:'2029-02-19'},
});
function setup(ids=people,{ranked=false}={}){
 const a=emptyAcademics(2);a.paths=GENERAL_HIGH_SCHOOL_PATHS;
 for(const [i,id] of ids.entries()){
  const l=a.students[id]=createLearner(createRandom(91570+i),2,a.paths);
  l.track='humanities';
  l.aspiration=id==='spring-y3'?'technical':'university';
  // Strong, distinct controlled level inputs. No direct marks or offer forgery.
  for(const v of Object.values(l.subjects))Object.assign(v,{state:97-i,mastery:97-i,attendance:97-i,participation:97-i});
 }
 if(ranked){
  const termIds=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn'];
  for(const [j,termId] of termIds.entries())a.terms[termId]={termId,year:2026+Math.floor(j/2),grade:Math.floor(j/2)+1,closed:true,
   results:[...ids.map((id,i)=>({id,average:99-i})),...Array.from({length:400-ids.length},(_,i)=>({id:'anonymous-'+i,average:75}))]};
 }
 const continuousIds=ids.includes('continuous')?['continuous']:[];
 applyEntrance(a,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,completeRecords:COMPLETE_RECORDS,
  gsatPolicy:GSAT_JOURNAL_POLICY,studentFlowPolicy:STUDENT_FLOW_POLICY,fictionalProgrammePolicy:FICTIONAL_PROGRAMME_POLICY,
  campusAdmissionPolicy:CAMPUS_ADMISSION_POLICY,campusPreferencePolicy:CAMPUS_PREFERENCE_POLICY,
  campusTierFitPolicy:CAMPUS_TIER_FIT_POLICY,campusCompetitionPolicy:EIGHT_CAMPUS_POLICY,ordinaryFinalPolicy:ORDINARY_FINAL_POLICY,people:ids,continuousIds,seed:'phase25-directed-transfer'});
 let order=20;
 const scheduled=(kind,more={})=>{const n=nodeFor(kind);return applyEntrance(a,{node:kind,nodeId:n.id,date:n.date,sourceOrder:order++,people:ids,continuousIds,...more});};
 for(const [i,id] of ids.entries()){
  const p=a.entrance.students[id];
  const marks=scoreGsatSitting(a.students[id],p.preparation,Object.fromEntries(GSAT_SUBJECTS.map(s=>[s,'present'])),createRandom(15728+i));
  assert.ok(completeGsatResults(marks));
  p.gsat={...gsatRegistration(registrationDate,19),examDate:exam.date,examDates:gsatDays.map(d=>d.date),sealedResults:marks,scale:GSAT_CALIBRATED_V1};
  if(id==='spring-y3'||id==='external-ast'){
   p.joinedAt='2029-02-19';p.gsat=acceptOriginalSchoolGsat(a.students[id],p.preparation,a.entrance.flowSeed,source(id));
  }
 }
 return {a,scheduled};
}
function publishForDownstream(a){
 // These route tests begin at a controlled, already-published GSAT boundary.
 // The official movement/journal tests own the external source and release.
 a.entrance.gsatSittingIds=Object.values(a.entrance.students).filter(p=>!p.gsat.originalSchool).map(p=>p.personId);
 const {id,kind,date}=nodeFor('gsat-release');
 a.entrance.completed.push({id,kind,date,sourceOrder:19});
 for(const p of Object.values(a.entrance.students))p.gsat=publishGsatRecord(p.gsat,date,19);
}
test('directed Stars: five excellent results do not replace uninterrupted enrollment',()=>{
 const ids=['continuous','y1spring','y2autumn','spring-y2','y3autumn','spring-y3'];
 const {a,scheduled}=setup(ids,{ranked:true});
 publishForDownstream(a);
 const outcome=scheduled('stars-nominate');
 assert.equal(outcome.schoolCompetition.ranking.length,400);
 for(const id of ids)assert.ok(outcome.schoolCompetition.ranking.some(r=>r.personId===id&&r.percentile<=50));
 assert.ok(a.entrance.students.continuous.stars?.programmeId);
 for(const id of ids.slice(1)){
  assert.equal(a.entrance.students[id].continuous,false);
  assert.equal(a.entrance.students[id].stars,undefined);
 }
});

test('directed transferred applicants reach published general and technical reviews and confirmation without earlier transcripts',()=>{
 const ids=['spring-y2','spring-y3'];
 const {a,scheduled}=setup(ids);
 publishForDownstream(a);
 assert.deepEqual(Object.keys(a.terms),[],'fixture has no past school grade or rank to fake');
 scheduled('application-register');
 for(const id of ids)assert.ok(a.entrance.students[id].applications.length>0);
 scheduled('application-screen');
 for(const id of ids)assert.ok(a.entrance.students[id].applications.some(p=>p.status==='screened'));
 scheduled('application-review',{portfolio:Object.fromEntries(ids.map(id=>[id,{courseTermIds:[],activityOrders:[],personalHistoryOrders:[]}]))});
 for(const [i,id] of ids.entries()){
  const reviewed=a.entrance.students[id].applications.filter(p=>p.status==='reviewed');
  assert.ok(reviewed.length);
  for(const p of reviewed){
   assert.deepEqual(p.portfolio.courseTermIds,[]);
   assert.ok(Number.isFinite(p.review)&&p.review>80);
   if(i===0)assert.ok(Number.isFinite(p.interview));
   else assert.equal(p.interview,undefined,'technical channel has no fabricated interview');
   assert.equal(publicEntrance(a.entrance).students[id].applications.find(x=>x.programmeId===p.programmeId).review,undefined);
  }
 }
 for(const phase of ['application-result','application-allocation','application-confirm'])scheduled(phase);
 for(const [i,id] of ids.entries()){
  const p=a.entrance.students[id],route=i===0?'application':'technical';
  assert.equal(p.confirmed.route,route);
  assert.ok(namedCampusProgramme(p.confirmed.programmeId));
  assert.ok(p.offers.some(o=>o.id===p.confirmed.offerId&&o.route===route&&o.status==='confirmed'));
 }
});

for(const expectedRoute of ['distribution','vacancy','final-score'])test('directed unconfirmed transfer enters June AST, July sitting/publication and August '+expectedRoute,()=>{
 const id='external-ast',seed=28108;
 const {a,scheduled}=setup([id]);
 publishForDownstream(a);
 scheduled('subject-register',{studentChoicePolicy:SUMMER_STUDENT_CHOICE});
 const p=a.entrance.students[id],registration=p.subject?.registration;
 assert.equal(p.continuous,false);
 assert.equal(p.confirmed,undefined);
 assert.ok(registration?.subjects.length);
 assert.equal(registration.submittedBy,id);
 const anchor={careerId:'isolated-test-no-save',completionId:'controlled-june-credential',at:'2029-06-29',teacherAbilities:{},teacherStates:{},rating:{status:'rated',score:86}};
 const intake=projectSummerIntake({anchor,academic:a,eligibilityReceiptId:'controlled-review',completion:{
  id:anchor.completionId,at:{date:anchor.at},data:{careerId:anchor.careerId,postCareerEligibility:[{personId:id,educationEligibility:'high-school-diploma',admission:{routeEligibility:'candidate'}}]},
 }});
 assert.equal(intake.candidates.length,1);
 assert.deepEqual(intake.candidates[0].registration.subjects,registration.subjects);
 assert.deepEqual(intake.candidates[0].gsat.subjects,p.gsat.results);
 const official=officialSummerAuthority(anchor,intake.candidates,campusSeats('distribution'),{
  seed,campusPolicy:intake.campusPolicy,campusPreferenceSeed:intake.campusPreferenceSeed,campusTierFitPolicy:intake.campusTierFitPolicy,campusCompetitionPolicy:intake.campusCompetitionPolicy,
 });
 const authority=(node,state)=>{
  const evidence=official(node,state);
  const declining=(node==='distribution-confirmation'&&expectedRoute!=='distribution')||(node==='vacancy-confirmation'&&expectedRoute==='final-score');
  // Different already-lawful choices by this isolated fixture's same candidate
  // exercise each fallback; scores, eligible programme IDs and seats are real.
  return declining&&evidence?{...evidence,rows:evidence.rows.map(r=>({...r,status:'declined'}))}:evidence;
 };
 const policy=summerAdmissionsPolicy({frozenAcademic:{...anchor,seed,candidates:intake.candidates},authority,completeRecords:COMPLETE_RECORDS,vacancyRound:true,
  finalRound:{campusPolicy:intake.campusPolicy,campusPreferenceSeed:intake.campusPreferenceSeed,campusTierFitPolicy:intake.campusTierFitPolicy,campusCompetitionPolicy:intake.campusCompetitionPolicy},
  seasonComplete:s=>verifiedSummerSeasonComplete(s,intake.candidates,intake.unresolved)});
 let lane=replayPostGraduationSection(createPostGraduationSection(anchor,policy),anchor,policy);
 const go=()=>{
  const n=policy.next(lane.state),proof=authority(n.id,lane.state);
  lane=applyPostGraduationSection(lane.section,anchor,{id:n.id,nodeId:n.id,kind:n.kind,date:n.date,data:{evidenceId:proof.id}},policy);
  return n.id;
 };
 assert.equal(go(),'ast-sitting-1');
 assert.equal(go(),'ast-sitting-2');
 assert.equal(publicSummerAdmissionView(lane.state).publication,null);
 assert.equal(go(),'ast-score-release');
 const publication=publicSummerAdmissionView(lane.state).publication[id];
 assert.equal(publication.date,'2029-07-30');
 assert.deepEqual(Object.keys(publication.subjects).sort(),registration.subjects.toSorted());
 assert.ok(Object.values(publication.subjects).every(m=>m.status==='present'&&Number.isFinite(m.raw)&&Number.isInteger(m.grade)));
 assert.equal(go(),'distribution-preferences-close');
 assert.equal(go(),'distribution-result-release');
 assert.equal(go(),'distribution-confirmation');
 if(expectedRoute!=='distribution'){
  assert.equal(lane.state.confirmation[0].status,'declined');
  assert.equal(go(),'vacancy-preferences-close');
  assert.equal(go(),'vacancy-result-release');
  assert.equal(go(),'vacancy-confirmation');
 }
 if(expectedRoute==='final-score'){
  assert.equal(lane.state.vacancy.confirmation[0].status,'declined');
  assert.equal(go(),'final-score-release');
  assert.equal(go(),'final-score-confirmation');
 }
 const outcome=readStudentSummerDestination(publicSummerAdmissionView(lane.state),id);
 assert.equal(outcome.status,'confirmed');
 assert.equal(outcome.route,expectedRoute);
 assert.ok(namedCampusProgramme(outcome.programmeId));
 assert.deepEqual(replayPostGraduationSection(JSON.parse(JSON.stringify(lane.section)),anchor,policy).state,lane.state);
});

test('notebook projections used by the Worker hide six external marks until committed publication and include them without changing home roster',()=>{
 const {a}=setup(['continuous','spring-y3']);
 const home='continuous',external='spring-y3';
 a.entrance.gsatSittingIds=[home];
 const students=[{id:home,name:'原班學生',seatNo:1},{id:external,name:'轉入學生',seatNo:41}];
 const project=date=>projectClassSummary({academic:a,students,summer:null,world:{
  position:{date},numeric:{evolution:{world:{registry:{cohortStart:2026,homeClassId:'fixture-class'}}}},
  extensions:{'teacher-hell/world':{plan:{calendarVersion:SENIOR_CALENDAR_VERSION,startYear:2026}}},
 }}).find(e=>e.key==='gsat');
 const render=()=>renderNotebookAcademics({students,selectedId:external,terms:[],entrance:publicEntrance(a.entrance).students[external]});
 const sealed=structuredClone(a.entrance.students[external].gsat.sealedResults);
 assert.ok(completeGsatResults(sealed));
 for(const date of ['2029-02-19','2029-02-25','2029-02-26']){
  assert.equal(project(date).published,false,'date alone cannot publish');
  assert.deepEqual(project(date).rows,[]);
 }
 const publicBefore=publicEntrance(a.entrance).students[external].gsat;
 assert.equal(publicBefore.sealedResults,undefined);
 assert.equal(publicBefore.results,undefined);
 assert.match(render(),/原校六科報名及應試已核驗。尚未公布/);
 assert.doesNotMatch(render(),/正式學測成績/);
 a.entrance.completed.push({kind:'gsat-release',id:nodeFor('gsat-release').id,date:gradeDate,sourceOrder:20});
 for(const p of Object.values(a.entrance.students))p.gsat=publishGsatRecord(p.gsat,gradeDate,20);
 assert.equal(project('2029-02-25').published,false);
 const released=project(gradeDate);
 assert.equal(released.published,true);
 assert.deepEqual(released.rows.map(r=>r.id),[home,external]);
 assert.deepEqual(released.rows[1].marks,sealed);
 assert.deepEqual(a.entrance.gsatSittingIds,[home]);
 assert.match(render(),/正式學測成績/);
 assert.match(render(),/原校六科報名及應試已核驗。成績已公布/);
 delete a.entrance.students[external].gsat.originalSchool;
 assert.deepEqual(project(gradeDate).rows.map(r=>r.id),[home],'arbitrary outside-sitting score is not admitted');
});

test('directed ordinary final relies on original-school record, not a fictitious home registration order',()=>{
 const id='spring-y3',seed=85032;
 const {a,scheduled}=setup([id]);
 publishForDownstream(a);
 scheduled('subject-register',{studentChoicePolicy:SUMMER_STUDENT_CHOICE});
 const p=a.entrance.students[id];
 assert.equal(p.continuous,false);
 assert.equal(p.confirmed,undefined);
 assert.equal(p.subject,undefined,'technical-intent fixture has no AST submission');
 assert.equal(p.gsat.registration.sourceOrder,undefined,'no home-school provenance on external ingress');
 const anchor={careerId:'isolated-ordinary-test',completionId:'controlled-june-credential',at:'2029-06-29',teacherAbilities:{},teacherStates:{},rating:{status:'rated',score:86}};
 const intakeFor=academic=>projectSummerIntake({anchor,academic,eligibilityReceiptId:'controlled-review',completion:{
  id:anchor.completionId,at:{date:anchor.at},data:{careerId:anchor.careerId,postCareerEligibility:[{personId:id,educationEligibility:'high-school-diploma',admission:{routeEligibility:'candidate'}}]},
 }});
 const intake=intakeFor(a);
 for(const tamper of [
  entry=>entry.gsat.originalSchool.registration.id='unlinked',
  entry=>entry.gsat.originalSchool.sittings[0]=null,
  entry=>entry.gsat.originalSchool.sittings[0].subjects.reverse(),
  entry=>entry.gsat.originalSchool.transfer.acceptedAt='2029-02-20',
  entry=>entry.gsat.publicationOrder++,
 ]){
  const mutated=structuredClone(a);tamper(mutated.entrance.students[id]);
  assert.equal(intakeFor(mutated).finalApplicants[0].gsatEvidence,null);
 }
 assert.equal(intake.candidates.length,0);
 assert.equal(intake.unresolved.length,1);
 assert.equal(intake.finalApplicants.length,1);
 const [candidate]=intake.finalApplicants;
 assert.equal(candidate.gsatEvidence.registrationOrder,undefined);
 assert.deepEqual(candidate.gsatEvidence.originalSchool,source(id));
 const {campusPolicy,campusPreferenceSeed,campusTierFitPolicy,campusCompetitionPolicy,ordinaryFinalPolicy}=intake;
 const choices=row=>ordinaryChoiceRows(row,campusPreferenceSeed,new Set(),campusTierFitPolicy,campusCompetitionPolicy);
 assert.ok(choices(candidate).length);
 for(const tamper of [
  row=>row.gsatEvidence.originalSchool.sittings.pop(),
  row=>row.gsatEvidence.originalSchool.sittings[0].subjects.splice(0,1),
  row=>row.gsatEvidence.originalSchool.transfer.acceptedAt='2029-02-20',
  row=>row.gsatEvidence.originalSchool.transfer.sourceOrder=row.gsatEvidence.publicationOrder,
  row=>row.gsatEvidence.originalSchool.transfer.acceptedAt='2029-01-22',
  row=>row.gsatEvidence.originalSchool.resultReceiptId='',
  row=>row.gsatEvidence.originalSchool.resultReceiptId='independent-unlinked-id',
  row=>row.gsatEvidence.originalSchool.personId='other-person',
  row=>row.gsatEvidence.originalSchool.schoolId='',
  row=>row.gsatEvidence.registrationOrder=1,
  row=>delete row.gsat.subjects['數學A'],
 ]){
  const mutated=structuredClone(candidate);tamper(mutated);assert.deepEqual(choices(mutated),[]);
 }
 const authority=officialSummerAuthority(anchor,intake.candidates,campusSeats('distribution'),{
  seed,campusPolicy,campusPreferenceSeed,campusTierFitPolicy,campusCompetitionPolicy,ordinaryFinalPolicy,
  unresolved:intake.unresolved,finalApplicants:intake.finalApplicants,
 });
 const policy=summerAdmissionsPolicy({frozenAcademic:{...anchor,seed,candidates:intake.candidates},authority,completeRecords:COMPLETE_RECORDS,vacancyRound:true,
  finalRound:{campusPolicy,campusPreferenceSeed,campusTierFitPolicy,campusCompetitionPolicy,ordinaryFinalPolicy,
   unresolved:intake.unresolved,applicants:intake.finalApplicants},seasonComplete:s=>verifiedSummerSeasonComplete(s,intake.candidates,intake.unresolved)});
 let lane=replayPostGraduationSection(createPostGraduationSection(anchor,policy),anchor,policy);
 const seen=[];
 while(policy.next(lane.state)?.kind!=='seal'){
  const n=policy.next(lane.state);
  assert.ok(n,'ordinary path must not stall without verified external evidence');
  const proof=authority(n.id,lane.state);seen.push(n.id);assert.ok(seen.length<20);
  lane=applyPostGraduationSection(lane.section,anchor,{id:n.id,nodeId:n.id,kind:n.kind,date:n.date,data:{evidenceId:proof.id}},policy);
 }
 assert.deepEqual(seen.slice(-3),['ordinary-final-preferences','ordinary-final-release','ordinary-final-confirmation']);
 assert.equal(lane.state.finalScore.dispositions[0].status,'requires-resolution');
 assert.deepEqual(lane.state.ordinary.offers[0].examEvidence,candidate.gsatEvidence);
 const outcome=readStudentSummerDestination(publicSummerAdmissionView(lane.state),id);
 assert.equal(outcome.route,'ordinary-final');
 assert.equal(outcome.status,'confirmed');
 assert.equal(namedCampusProgramme(outcome.programmeId).kind,'technical');
 assert.deepEqual(replayPostGraduationSection(JSON.parse(JSON.stringify(lane.section)),anchor,policy).state,lane.state);
});
