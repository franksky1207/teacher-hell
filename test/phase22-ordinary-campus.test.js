import test from 'node:test';
import assert from 'node:assert/strict';
import {ORDINARY_FINAL_POLICY,ordinaryChoiceRows,ordinaryFinalStudents} from '../src/academics/ordinary-campus-entry.js';
import {CAMPUS_ADMISSION_POLICY,campusSeats,namedCampusProgramme} from '../src/academics/campus-admissions.js';
import {subjectAdmissionGrades,subjectAdmissionRules} from '../src/academics/subject-admission-rules.js';
import {officialSummerAuthority} from '../src/runtime/official-summer.js';
import {summerAdmissionsPolicy,verifiedSummerSeasonComplete,publicSummerAdmissionView} from '../src/runtime/summer-admissions.js';
import {createPostGraduationSection,applyPostGraduationSection,replayPostGraduationSection} from '../src/runtime/post-graduation.js';
import {readStudentSummerDestination} from '../web/summer-admissions-view.js';
const anchor={careerId:'ordinary-40-fixture',completionId:'june',at:'2029-06-29',teacherAbilities:{},teacherStates:{},rating:{status:'rated',score:87.95}};
const seed=119,campusPreferenceSeed='ordinary-fixed-40',campusPolicy=CAMPUS_ADMISSION_POLICY,ordinaryFinalPolicy=ORDINARY_FINAL_POLICY;
const exams={registrationOrder:11,publicationOrder:35,registeredOn:'2028-11-01',examOn:'2029-01-22',publishedOn:'2029-02-26'};
const applicants=Array.from({length:40},(_,i)=>{
 const group=1+i%8;
 return {personId:'s'+i,group,secondaryGroup:group,intent:i<32?'university':'technical',
  credential:'high-school-diploma',credentialReceiptId:'frozen-roster',gsatEvidence:exams,
  gsat:{published:true,subjects:Object.fromEntries(['國文','英文','數學A','數學B','社會','自然'].map(k=>[k,0]))},
  preferences:[],offers:[],applications:[]};
});
const seats=campusSeats('distribution');
const state={confirmation:[],vacancy:{confirmation:[]},finalScore:{dispositions:applicants.map(p=>({personId:p.personId,status:'requires-resolution'}))}};

test('the independent minimum uses real evidence; all eight directions and tech have ordinary usable named programmes',()=>{
 for(const p of applicants){
  const rows=ordinaryChoiceRows(p,campusPreferenceSeed);
  assert.ok(rows.length>0,p.personId);
  for(const x of rows.slice(0,12)){
   const programme=namedCampusProgramme(x.programmeId);
   assert.ok(programme.tier<2&&programme.group<4&&programme.capacityByRoute.final);
   assert.equal(programme.kind,p.intent==='technical'?'technical':'university');
   assert.deepEqual(x.subjects,subjectAdmissionRules(programme).subjects);
   assert.equal(x.score,0);
   assert.equal(subjectAdmissionGrades(programme,p.gsat,programme.kind==='technical'?'technical':'application').passed,false);
  }
 }
 const first=applicants[0];
 assert.equal(ordinaryChoiceRows({...first,intent:'retake'},campusPreferenceSeed).length,0);
 assert.equal(ordinaryChoiceRows({...first,credential:'not-established'},campusPreferenceSeed).length,0);
 assert.equal(ordinaryChoiceRows({...first,gsatEvidence:null},campusPreferenceSeed).length,0);
 assert.equal(ordinaryChoiceRows({...first,gsat:{published:true,subjects:{國文:1}}},campusPreferenceSeed).length,0);
 assert.equal(ordinaryFinalStudents([first],{...state,finalScore:{dispositions:[{personId:first.personId,status:'confirmed'}]}}).length,0);
});

test('forty eligible previously unplaced students reach forty formal confirmations without protected routes or displacement',()=>{
 const unresolved=applicants.map(p=>({personId:p.personId,reason:'no-eligible-subject-route',receiptId:'june:'+p.personId}));
 const actual=officialSummerAuthority(anchor,[],seats,{unresolved,campusPolicy,finalApplicants:applicants,seed,campusPreferenceSeed,ordinaryFinalPolicy});
 let tamper=null;
 const authority=(id,s)=>{
  const proof=actual(id,s);
  if(tamper?.node===id)tamper.change(proof);
  return proof;
 };
 const policy=summerAdmissionsPolicy({frozenAcademic:{...anchor,seed,candidates:[]},authority,vacancyRound:true,
  finalRound:{unresolved,campusPolicy,applicants,campusPreferenceSeed,ordinaryFinalPolicy},seasonComplete:s=>verifiedSummerSeasonComplete(s,[],unresolved)});
 let row=replayPostGraduationSection(createPostGraduationSection(anchor,policy),anchor,policy);
 const go=()=>{
  const n=policy.next(row.state);
  const req={id:n.id,nodeId:n.id,kind:n.kind,date:n.date,data:n.kind==='seal'?null:{evidenceId:authority(n.id,row.state).id}};
  row=applyPostGraduationSection(row.section,anchor,req,policy);
  assert.equal(applyPostGraduationSection(row.section,anchor,req,policy).duplicate,true);
 };
 while(policy.next(row.state).id!=='ordinary-final-preferences')go();
 assert.equal(row.state.finalScore.dispositions.length,40);
 assert.ok(row.state.finalScore.dispositions.every(r=>r.status==='requires-resolution'));
 const prior=structuredClone(row.state.finalScore);
 tamper={node:'ordinary-final-preferences',change:p=>{p.rows[0].submittedBy='someone-else';}};
 assert.throws(go,/come from the student/);
 tamper=null;go();
 tamper={node:'ordinary-final-release',change:p=>{p.rows[0].score=100;}};
 assert.throws(go,/replay the named programme capacity and merit/);
 tamper=null;go();
 assert.equal(row.state.ordinary.offers.length,40);
 assert.equal(new Set(row.state.ordinary.offers.map(x=>x.personId)).size,40);
 assert.ok(new Set(row.state.ordinary.offers.map(x=>x.programmeId)).size>1);
 assert.equal(readStudentSummerDestination(publicSummerAdmissionView(row.state),applicants[0].personId).status,'published');
 assert.equal(policy.canSeal(row.state),false);
 go();
 assert.equal(row.state.ordinary.confirmation.length,40);
 assert.equal(readStudentSummerDestination(publicSummerAdmissionView(row.state),applicants[0].personId).route,'ordinary-final');
 assert.deepEqual(row.state.finalScore,prior);
 assert.ok(row.section.policy.endsWith(ORDINARY_FINAL_POLICY));
 assert.deepEqual(replayPostGraduationSection(JSON.parse(JSON.stringify(row.section)),anchor,policy).state,row.state);
 assert.equal(policy.next(row.state).id,'seal');
 go();
 assert.equal(row.status,'sealed');
 assert.deepEqual(row.section.anchor,anchor);
});
