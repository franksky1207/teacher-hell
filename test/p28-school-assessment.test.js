import test from 'node:test';
import assert from 'node:assert/strict';
import {MAIN_SUBJECT_EXAMS,NON_PAPER_COURSEWORK,mainExamCourses,mainExamAggregate} from '../src/academics/exam-subjects.js';
import {assess,closeTerm,emptyAcademics,MASTERY_PAPER,openTerm,publishedExamRows,ranking,STABLE_ANONYMOUS_COHORT} from '../src/academics/learning.js';
import {applyAcademic} from '../src/runtime/academics.js';
import {COMPLETE_RECORDS} from '../src/academics/complete-records.js';
import {SENIOR_ASSESSMENT_POLICY} from '../src/academics/policy.js';
import {curriculum,semesterScore} from '../src/academics/rules.js';

const neutralRandom=()=>({next:()=>.5,uniform:(a,b)=>(a+b)/2,integer:a=>a});
const real=['A','B'],nested={completeRecords:COMPLETE_RECORDS,anonymousPolicy:STABLE_ANONYMOUS_COHORT,roster:real.map(id=>({personId:id,id,classId:'home'})),classes:[{id:'home',size:2},{id:'peer',size:3}]};
function term(grade=1,half='autumn'){
 const state=emptyAcademics(),rng=neutralRandom(),termId=(2025+grade+(half==='spring'?1:0))+':'+half;
 const policy=grade===3&&half==='spring'?{assessmentPolicy:SENIOR_ASSESSMENT_POLICY,assessmentWindow:{assessmentPolicy:SENIOR_ASSESSMENT_POLICY}}:{};
 openTerm(state,{...nested,...policy,termId,year:2025+grade,grade},rng);
 if(grade>1){
  for(const [id,track] of [['A','science'],['B','humanities']]){
   state.students[id].track=track;
   state.terms[termId].rows.find(row=>row.id===id).courses=curriculum(grade,track,null,null,2,half);
  }
 }
 return {state,rng,termId,t:state.terms[termId],policy};
}
const paper=(termId,round,scope=true)=>({termId,round,activeIds:real,paperPolicy:MASTERY_PAPER,...(scope?{examScope:MAIN_SUBJECT_EXAMS}:{})});
const close=termId=>({termId,activeIds:real,courseworkPolicy:NON_PAPER_COURSEWORK,date:'2029-05-30'});

test('P-28 historical result projects main subject and real credit means, including anonymous peers after semester compaction',()=>{
 const {state,rng,termId,t}=term();
 for(const round of [0,1,2,3])assess(state,round===0?{termId,round,activeIds:real}:paper(termId,round,false),rng);
 const original=JSON.stringify(t.assessments),before=publishedExamRows(t,1);
 assert.equal(before.length,5);
 assert.deepEqual(Object.keys(before[0].marks),['國文','英文','數學','地理','歷史','公民','物理','生物']);
 closeTerm(state,{termId,activeIds:real,date:'2027-01-21'});
 assert.ok(t.light.every(row=>!row.courses));
 assert.deepEqual(publishedExamRows(t,1),before);
 assert.equal(JSON.stringify(t.assessments),original);
});

test('P-28 an old paper retains its own membership and credits after a transfer and direction change',()=>{
 const {state,rng,termId,t}=term(2);
 assess(state,paper(termId,1,false),rng);
 const original=publishedExamRows(t,1);
 const beforeCourses=structuredClone(t.rows[0].courses);
 applyAcademic(state,{action:'direction',termId,personId:'A',track:'humanities',aspiration:'university'},
  {...rng,weightedIndex:()=>0});
 applyAcademic(state,{action:'sync',termId,roster:[{personId:'A',id:'moved',classId:'other'},{personId:'new',id:'joined',classId:'home'}],
  lightWithdrawals:[{personId:'new',classId:'peer'}]},rng);
 assert.deepEqual(t.rows[0].courses,beforeCourses);
 assert.equal(t.rows[0].classId,'other');
 assert.equal(t.light.length,2);
 assert.deepEqual(publishedExamRows(t,1),original);
 assert.equal(original.find(row=>row.id==='A').classId,'home');
 assert.ok(!original.some(row=>row.id==='new'));
});
test('P-28 sorts whole grade across papers with exact ties, zeros and no invented exam',()=>{
 const t={rows:[
  {id:'A',courses:[{subject:'英文',credits:4},{subject:'數學A',credits:4}]},
  {id:'B',courses:[{subject:'數學B',credits:4},{subject:'國文',credits:2}]},
  {id:'pending',courses:[{subject:'體育',credits:1}]},
 ],peerExamCourses:[{subject:'地理',credits:3}],assessments:[{round:1,marks:[
  {id:'A',classId:'home',average:50,marks:{英文:100,數學A:0}},
  {id:'B',classId:'home',average:50,marks:{數學B:40,國文:70.1}},
  {id:'C',classId:'other',average:50,marks:{地理:50}},
  {id:'D',classId:'other',average:50,marks:{地理:50}},
  {id:'pending',classId:'home',average:0,marks:{體育:0}},
 ]}]};
 const ranks=ranking(t,1,null,{published:true});
 assert.deepEqual(ranks.map(row=>[row.id,row.gradeRank,row.classRank,row.gradePopulation]),[['A',2,2,4],['B',1,1,4],['C',2,1,4],['D',2,1,4]]);
 assert.equal(ranks[0].marks.數學A,0);
 assert.equal(ranks[1].average,50+1/30);
 assert.equal(publishedExamRows(t,1).at(-1).average,null);
 delete t.assessments[0].marks[1].marks.國文;
 assert.throws(()=>publishedExamRows(t,1),/missing an official mark/);
});

for(const grade of [1,2,3])for(const half of ['autumn','spring']){
 test(`P-28 ${grade} ${half}: paper vs all semester courses, weight and mixed receipt continuity`,()=>{
  const {state,rng,termId,t,policy}=term(grade,half),count=policy.assessmentPolicy?2:3;
  assess(state,{termId,round:0,activeIds:real},rng);
  const old=assess(state,paper(termId,1,false),rng),original=JSON.stringify(old);
  for(let r=2;r<=count;r++){
   const saved=assess(state,paper(termId,r),rng);
   for(const m of saved.marks){
    const courses=mainExamCourses(t.rows.find(row=>row.id===m.id)?.courses??t.peerExamCourses);
    assert.deepEqual(Object.keys(m.marks),courses.map(c=>c.subject));
    assert.equal(m.average,mainExamAggregate(m.marks,courses).average);
   }
  }
  const a=state.students.A.subjects.體育;
  Object.assign(a,{mastery:70,participation:80,attendance:90,state:65});
  assert.throws(()=>closeTerm(structuredClone(state),{...close(termId),courseworkPolicy:undefined}),/policy must match/);
  const closed=closeTerm(state,close(termId));
  assert.equal(JSON.stringify(old),original);
  const student=closed.find(r=>r.id==='A');
  assert.equal(student.courses.length,t.rows[0].courses.length);
  assert.equal(student.courses.find(c=>c.subject==='體育').mark,77.5);
  const get=(round)=>t.assessments.find(a=>a.round===round).marks.find(m=>m.id==='A').marks.國文;
  assert.equal(student.courses.find(c=>c.subject==='國文').mark,semesterScore(get(0),Array.from({length:count},(_,i)=>get(i+1)),2,t.assessmentPolicy));
  assert.ok(ranking(t,count,null,{published:true}).every(row=>row.gradePopulation===5));
 });
}
