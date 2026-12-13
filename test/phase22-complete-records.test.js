import test from 'node:test';
import assert from 'node:assert/strict';
import {COMPLETE_RECORDS,COMPLETE_RECORDS_KEY} from '../src/academics/complete-records.js';
import {createRandom} from '../src/numeric/random.js';
import {emptyAcademics,openTerm,assess,closeTerm,GENERAL_HIGH_SCHOOL_PATHS,INITIAL_ACADEMIC_LEVEL} from '../src/academics/learning.js';
import {applyEntrance,GENERAL_ENTRANCE_POLICY,publicEntrance} from '../src/academics/admissions.js';
import {GSAT_JOURNAL_POLICY,GSAT_ROSTER_POLICY,formalGsatRegistrationIds,completeGsatResults} from '../src/academics/gsat-journal.js';
import {GSAT_SUBJECTS,gsatSubjectResult} from '../src/academics/gsat-score.js';
import {SENIOR_CALENDAR_VERSION,assessmentCalendar} from '../src/calendar/calendar.js';
import {admissionCalendar} from '../src/calendar/admissions.js';
import {gsatExamDays} from '../src/calendar/gsat.js';
import {addDays} from '../src/calendar/civil.js';
import {projectClassSummary} from '../src/runtime/notebook-class-summary.js';
import {renderClassSummary} from '../web/phase20-academics.js';
import {projectNotebookAcademics} from '../web/notebook-academics.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {nextProgression} from '../src/runtime/progression.js';
import {createSave,restoreSave,encodeSave} from '../src/storage/format.js';
import {academicState} from '../src/runtime/academics.js';
import {officialSummerAuthority} from '../src/runtime/official-summer.js';
import {summerAdmissionsPolicy,publicSummerAdmissionView} from '../src/runtime/summer-admissions.js';
import {createPostGraduationSection,applyPostGraduationSection,replayPostGraduationSection} from '../src/runtime/post-graduation.js';

const seed=40226,version=SENIOR_CALENDAR_VERSION,grade=3,termId='2028:autumn';
const people=Array.from({length:40},(_,i)=>'p'+(i+1));
const students=people.map((id,i)=>({id,name:'學生'+(i+1),seatNo:i+1}));
const world=date=>({position:{date},extensions:{'teacher-hell/world':{plan:{calendarVersion:version}}},numeric:{evolution:{world:{registry:{homeClassId:'our',cohortStart:2026}}}}});
const gradeCalendar=assessmentCalendar(termId,grade,version);
const day=kind=>admissionCalendar(2026,version).find(node=>node.kind===kind);
function classroom(){
 const academic=emptyAcademics(),rng=createRandom(seed);
 openTerm(academic,{termId,year:2028,grade,initialLevel:INITIAL_ACADEMIC_LEVEL,paths:GENERAL_HIGH_SCHOOL_PATHS,completeRecords:COMPLETE_RECORDS,
  roster:people.map(personId=>({id:'enrollment:'+personId,personId,classId:'our'})),classes:[{id:'our',size:40}]},rng);
 return {academic,rng};
}
test('four school assessments and semester: each of 40 students receives all scheduled subjects, or closure is rejected',()=>{
 const {academic,rng}=classroom();
 for(const round of [1,2,3,0]){
  const exam=assess(academic,{termId,round,activeIds:people},rng);
  assert.equal(exam.marks.length,40);
  for(const row of exam.marks)assert.deepEqual(Object.keys(row.marks).sort(),academic.terms[termId].rows.find(r=>r.id===row.id).courses.map(c=>c.subject).sort());
  assert.ok(exam.marks.every(row=>Object.values(row.marks).every(n=>Number.isFinite(n)&&n>=0&&n<=100)));
 }
 // Deliberately model a broken source, not a score to be published.
 const broken=structuredClone(academic);
 broken.terms[termId].assessments[0].marks.pop();
 assert.throws(()=>closeTerm(broken,{termId,activeIds:people}),/incomplete official semester/);
 assert.equal(broken.terms[termId].closed,false);
 const date=gradeCalendar.publicationDate;
 const results=closeTerm(academic,{termId,date:gradeCalendar.marksCloseDate,activeIds:people});
 assert.ok(results.length===40&&results.every(row=>row.courses.every(c=>Number.isFinite(c.mark))));
 for(const item of [...gradeCalendar.examPublications,{round:'semester',date}]){
  const key=termId+':'+item.round;
  const read=now=>projectClassSummary({world:world(now),academic,students}).find(e=>e.key===key);
  assert.deepEqual(read(addDays(item.date,-1)).rows,[]);
  assert.equal(read(addDays(item.date,-1)).published,false);
  assert.equal(read(item.date).rows.length,40);
  assert.equal(read(item.date).published,true);
 }
 const mark=academic.terms[termId].assessments[0].marks[0].marks;
 mark[Object.keys(mark)[0]]=0;
 const html=renderClassSummary({exams:projectClassSummary({world:world(date),academic,students}),students},{examKey:termId+':1',termId});
 assert.match(html,/<td>0<\/td>/);
 assert.equal((html.match(/<th scope="row"(?: rowspan="1")?>/g)??[]).length,40);
});
test('formal opening enables the versioned policy, shows the class register and round-trips a v3 opening',()=>{
 const difficulty='normal';
 const opening=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'complete-record-opening',taipeiDate:'2026-12-12',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 const {world}=prepareWorldOperation(opening,nextProgression(opening).request);
 assert.equal(world.extensions[COMPLETE_RECORDS_KEY],COMPLETE_RECORDS);
 assert.equal(academicState(world).terms['2026:autumn'].completeRecords,COMPLETE_RECORDS);
 const view=projectNotebookAcademics(world,null,null,{summary:true});
 assert.equal(view.students.length,40);
 const publicView=renderClassSummary(view,{kind:'admissions'});
 assert.match(publicView,/尚無已公布模考紀錄/);
 assert.doesNotMatch(publicView,/正式畢業資格|符合畢業條件/);
 assert.ok(view.exams.length&&view.exams.every(row=>!row.published));
 assert.match(renderClassSummary(view),/尚未公布/);
 assert.deepEqual(academicState(restoreSave(encodeSave(createSave(world,opening))).world),academicState(world));
});
test('GSAT: 40 × six genuine marks, no absent or partial result, one calendar publication',()=>{
 const {academic}=classroom(),reg=day('gsat-register'),schedule=day('gsat-exam'),release=day('gsat-release');
 const boundary=(node,sourceOrder)=>({node:node.kind,nodeId:node.id,date:node.date,sourceOrder,people,continuousIds:people});
 for(const [i,id] of people.entries())academic.students[id].aspiration=['university','technical','work','retake'][i%4];
 applyEntrance(academic,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,gsatPolicy:GSAT_JOURNAL_POLICY,
  completeRecords:COMPLETE_RECORDS,people,continuousIds:people,seed:String(seed)});
 applyEntrance(academic,boundary(reg,5));
 for(const p of Object.values(academic.entrance.students))assert.deepEqual(p.gsat.registration.subjects,GSAT_SUBJECTS);
 const days=gsatExamDays(schedule).map((d,j)=>({...d,sourceOrder:10+j}));
 const attendance=Object.fromEntries(people.map(id=>[id,days.flatMap(({date,sourceOrder,subjects})=>subjects.map(subject=>({subject,date,sourceOrder,status:'present'})))]));
 const exam={...boundary(schedule,12),gsat:{days,attendance}};
 const missing=structuredClone(exam);missing.gsat.attendance.p40.pop();
 assert.throws(()=>applyEntrance(structuredClone(academic),missing),/incomplete scheduled GSAT/);
 missing.gsat.attendance.p40=structuredClone(attendance.p40);missing.gsat.attendance.p40[0].status='absent';
 assert.throws(()=>applyEntrance(structuredClone(academic),missing),/incomplete scheduled GSAT/);
 applyEntrance(academic,exam);
 assert.ok(Object.values(publicEntrance(academic.entrance).students).every(p=>!p.gsat.results&&!p.gsat.sealedResults));
 const damaged=structuredClone(academic);delete damaged.entrance.students.p40.gsat.sealedResults.國文;
 assert.throws(()=>applyEntrance(damaged,boundary(release,18)),/partial class GSAT/);
 assert.ok(Object.values(damaged.entrance.students).every(p=>!p.gsat.published));
 // A legitimate participant remains in the release even if not currently enrolled.
 applyEntrance(academic,{...boundary(release,18),people:people.slice(0,-1)});
 const records=Object.values(academic.entrance.students).map(p=>p.gsat.results);
 assert.equal(records.length,40);assert.ok(records.every(completeGsatResults));
 assert.equal(records.flatMap(Object.values).length,240);
 const projected=date=>projectClassSummary({world:world(date),academic,students}).find(x=>x.key==='gsat');
 assert.equal(projected(addDays(release.date,-1)).published,false);
 assert.equal(projected(release.date).rows.length,40);
 assert.equal(gsatSubjectResult('數學A',0,-5).raw,0);
 assert.equal(gsatSubjectResult('數學A',0,-5).grade15,0);
});
test('GSAT: formal registered cohort still gets six results when a pupil transfers in on the last day',()=>{
 const {academic}=classroom(),reg=day('gsat-register'),schedule=day('gsat-exam'),release=day('gsat-release');
 applyEntrance(academic,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,gsatPolicy:GSAT_JOURNAL_POLICY,
  completeRecords:COMPLETE_RECORDS,people,continuousIds:people,seed:String(seed)});
 applyEntrance(academic,{node:reg.kind,nodeId:reg.id,date:reg.date,sourceOrder:5,people,continuousIds:people});
 const ids=formalGsatRegistrationIds(academic.entrance),late='late-arrival';
 academic.students[late]=structuredClone(academic.students.p40);
 const days=gsatExamDays(schedule).map((d,j)=>({...d,sourceOrder:10+j}));
 const attending=days.flatMap(({date,sourceOrder,subjects})=>subjects.map(subject=>({subject,date,sourceOrder,status:'present'})));
 const exam={node:schedule.kind,nodeId:schedule.id,date:schedule.date,sourceOrder:12,people:ids,continuousIds:ids,
  gsatRosterPolicy:GSAT_ROSTER_POLICY,gsat:{days,attendance:Object.fromEntries(ids.map(id=>[id,attending]))}};
 const added={...exam,people:[...ids,late].sort()};
 assert.throws(()=>applyEntrance(structuredClone(academic),added),/exactly match/);
 assert.throws(()=>applyEntrance(structuredClone(academic),{...exam,people:ids.slice(1)}),/exactly match/);
 assert.throws(()=>applyEntrance(structuredClone(academic),{...exam,gsat:{...exam.gsat,attendance:{...exam.gsat.attendance,[late]:attending}}}),/exactly match/);
 const old=structuredClone(exam);delete old.gsatRosterPolicy;old.people=[...ids,late].sort();
 assert.throws(()=>applyEntrance(structuredClone(academic),old),/all scheduled GSAT students must be registered/);
 applyEntrance(academic,exam);
 assert.deepEqual(academic.entrance.gsatSittingIds,ids);
 assert.equal(academic.entrance.students[late]?.gsat,undefined);
 const classAtRelease=[...ids.slice(1),late].sort();
 applyEntrance(academic,{node:release.kind,nodeId:release.id,date:release.date,sourceOrder:18,people:classAtRelease,continuousIds:ids.slice(1)});
 assert.equal(academic.entrance.students[late]?.gsat,undefined);
 assert.ok(ids.every(id=>completeGsatResults(academic.entrance.students[id].gsat.results)));
});
test('AST: publish actual selected subjects only, including a legitimate zero; reject missing or absent evidence',()=>{
 const {academic}=classroom();
 const anchor={careerId:'exam-career',completionId:'exam-completion',at:'2029-06-29',teacherStates:{精神:71},teacherAbilities:{說明:68},rating:{status:'rated',grade:'S',score:86.18}};
 const candidates=people.filter((_,i)=>i%5!==0).map((personId,i)=>({personId,credential:'high-school-diploma',credentialReceiptId:'school',
  graduationFlow:'education',confirmed:false,preparation:i===0?0:80,registration:{receiptId:'reg-'+personId,date:'2029-06-19',
   subjects:[i%2?'數學甲':'歷史',...(i%3?[]:['化學'])]},gsat:{published:true},
  academic:i?academic.students[personId]:{subjects:Object.fromEntries(Object.keys(academic.students[personId].subjects).map(s=>[s,{mastery:0,state:0,participation:0,attendance:0}]))}}));
 const authority=officialSummerAuthority(anchor,candidates,{});
 function make(provider=authority){return summerAdmissionsPolicy({frozenAcademic:{...anchor,seed,candidates},authority:provider,completeRecords:COMPLETE_RECORDS});}
 function advance(section,policy){
  const state=replayPostGraduationSection(section,anchor,policy).state;
  const node=policy.next(state),proof=authority(node.id,state);
  return applyPostGraduationSection(section,anchor,{id:node.id,nodeId:node.id,date:node.date,kind:node.kind,data:{evidenceId:proof.id}},policy).section;
 }
 for(const edit of [rows=>rows.pop(),rows=>{rows[0].status='absent';}]){
  const policy=make((id,state)=>{const proof=authority(id,state);edit(proof.rows);return proof;});
  assert.throws(()=>advance(createPostGraduationSection(anchor,policy),policy),/sitting roster|conflicting sitting evidence/);
 }
 const policy=make();let section=createPostGraduationSection(anchor,policy);
 for(let i=0;i<2;i++)section=advance(section,policy);
 assert.equal(publicSummerAdmissionView(replayPostGraduationSection(section,anchor,policy).state).publication,null);
 section=advance(section,policy);
 const projection=replayPostGraduationSection(JSON.parse(JSON.stringify(section)),anchor,policy);
 assert.equal(projection.date,'2029-07-30');
 const summer={...publicSummerAdmissionView(projection.state),date:projection.date};
 assert.equal(Object.keys(summer.publication).length,32);
 for(const p of candidates){
  assert.deepEqual(Object.keys(summer.publication[p.personId].subjects).sort(),[...p.registration.subjects].sort());
  assert.ok(Object.values(summer.publication[p.personId].subjects).every(mark=>mark.status==='present'&&Number.isFinite(mark.raw)&&Number.isInteger(mark.grade)));
 }
 assert.deepEqual(summer.publication[candidates[0].personId].subjects.歷史,{raw:0,grade:0,status:'present'});
 const exams=projectClassSummary({world:world(anchor.at),academic,students,summer});
 assert.equal(exams.find(x=>x.key==='ast').rows.length,32);
 assert.match(renderClassSummary({exams,students},{kind:'ast'}),/0 分／0 級分/);
});
