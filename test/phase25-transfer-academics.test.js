import test from 'node:test';
import assert from 'node:assert/strict';
import { curriculum,creditIdentity,graduation,rulesFor } from '../src/academics/rules.js';
import { COMPLETE_RECORDS,COMPLETE_RECORDS_KEY } from '../src/academics/complete-records.js';
import { acceptOriginalSchoolGsat,completeGsatResults,formalGsatRegistrationIds,GSAT_JOURNAL_POLICY,GSAT_ROSTER_POLICY,ORIGINAL_SCHOOL_GSAT_POLICY,publishGsatRecord } from '../src/academics/gsat-journal.js';
import { GSAT_CALIBRATED_V1,GSAT_SUBJECTS } from '../src/academics/gsat-score.js';
import { applyEntrance,GENERAL_ENTRANCE_POLICY,postCareerContinuation,publicEntrance,STUDENT_FLOW_POLICY } from '../src/academics/admissions.js';
import { createLearner,emptyAcademics,GENERAL_HIGH_SCHOOL_PATHS,INITIAL_ACADEMIC_LEVEL } from '../src/academics/learning.js';
import { admissionCalendar } from '../src/calendar/admissions.js';
import { gsatExamDays } from '../src/calendar/gsat.js';
import { SENIOR_CALENDAR_VERSION } from '../src/calendar/calendar.js';
import { createRandom } from '../src/numeric/random.js';
import { canonicalData } from '../src/changes/settlement.js';
import { academicInput,applyAcademic,academicState,compileAcademic,validateAcademicHistory } from '../src/runtime/academics.js';
import { movementAt,planAcademicMovement,TRANSFER_ACADEMIC_POLICY,validateAcademicMovements } from '../src/runtime/academic-movement.js';

const dateList=['2027-01-25','2027-07-19','2028-02-07','2028-07-24','2029-02-19'];
const version=SENIOR_CALENDAR_VERSION,personId='person:school:25-transfer',cohort=2026;
const termList=[1,2,3].flatMap(level=>['autumn','spring'].map(half=>({level,half,year:2025+level})));
const op={type:'academic',action:'recognize',personId,transferReceiptId:'school'};
function evidence(date,{policy=TRANSFER_ACADEMIC_POLICY}={}){
 // Deliberately isolated journal prefix, not a completed career or save.
 const history=[
  {type:'time',id:'time',operationId:'transaction',order:1,at:{date},data:{transferAcademicPolicy:policy}},
  {type:'school-movement-check',id:'movement',order:2,operationId:'transaction',at:{date},data:{direction:'in',gender:'female'}},
  {type:'school',id:'school',order:4,operationId:'transaction',at:{date},data:{basisFactId:'fact',change:{type:'school-enroll',action:'transfer-in',source:'fact'}}},
 ];
 return {position:{date},extensions:{'teacher-hell/world':{plan:{calendarVersion:version},history,facts:[{id:'fact',order:3,occurredAt:{date},data:{type:'phase20-movement',direction:'in'}}]}},
  numeric:{evolution:{world:{registry:{enrollments:[{id:'enrollment',reason:'fact',from:date,personId,classId:'home'}],homeClassId:'home',classes:{home:{cohortStart:cohort}}}}}}};
}
const learner=()=>createLearner(createRandom(25025),2,GENERAL_HIGH_SCHOOL_PATHS,INITIAL_ACADEMIC_LEVEL);
function previousCourses(terms,track='undecided'){
 return terms.flatMap(({level,half,year})=>curriculum(level,track,null,null,2,half).map(c=>({...c,level,half,year,earned:c.credits,completed:true})));
}
const officialDate=kind=>admissionCalendar(cohort,version).find(v=>v.kind===kind);
function setupEntrance(count=41){
 const s=emptyAcademics(),ids=Array.from({length:count},(_,i)=>'home-'+i).sort();
 s.paths=GENERAL_HIGH_SCHOOL_PATHS;s.initialLevel=INITIAL_ACADEMIC_LEVEL;
 for(const id of ids)s.students[id]=learner();
 applyEntrance(s,{node:'init',date:'2028-07-24',cohort,people:ids,continuousIds:ids,seed:'25025',
  policy:GENERAL_ENTRANCE_POLICY,gsatPolicy:GSAT_JOURNAL_POLICY,completeRecords:COMPLETE_RECORDS,studentFlowPolicy:STUDENT_FLOW_POLICY});
 function phase(kind,sourceOrder,people=ids){
  const n=officialDate(kind);
  return {node:kind,nodeId:n.id,date:n.date,sourceOrder,people,continuousIds:ids};
 }
 applyEntrance(s,phase('gsat-register',5));
 const days=gsatExamDays(officialDate('gsat-exam')).map((d,index)=>({...d,sourceOrder:7+index}));
 const rows=days.flatMap(({date,subjects,sourceOrder})=>subjects.map(subject=>({subject,date,sourceOrder,status:'present'})));
 applyEntrance(s,{...phase('gsat-exam',9),gsatRosterPolicy:GSAT_ROSTER_POLICY,
  gsat:{days,attendance:Object.fromEntries(ids.map(id=>[id,rows]))}});
 return {s,ids,phase};
}
for(const [i,date] of dateList.entries())test(`transfer ${date} recognizes exactly ${i+1} completed terms; no invented marks`,()=>{
 const input=academicInput(evidence(date),op),rng=createRandom(5),state=i===4?setupEntrance(1).s:emptyAcademics();
 state.students[personId]=learner();
 assert.equal(movementAt(date,'enter'),'in');
 assert.deepEqual(input.previousTerms,termList.slice(0,i+1));
 const {records}=applyAcademic(state,input,rng);
 assert.deepEqual(records.map(({date,personId,basisFactId,makeupEligible,method,...r})=>r),previousCourses(termList.slice(0,i+1)));
 assert.ok(records.every(c=>!Object.hasOwn(c,'mark')&&!Object.hasOwn(c,'originalMark')&&!Object.hasOwn(c,'registered')));
 assert.equal(new Set(records.map(creditIdentity)).size,records.length);
 assert.equal(Object.keys(state.terms).length,0);
 const before=structuredClone(state);
 assert.throws(()=>applyAcademic(state,input,rng),/already recognized/);
 assert.deepEqual(state,before);
 const combined=[...records,...previousCourses(termList.slice(i+1))];
 const qualified=graduation(combined,rulesFor(cohort),{studyPeriodComplete:true});
 const normal=graduation(previousCourses(termList),rulesFor(cohort),{studyPeriodComplete:true});
 assert.deepEqual(qualified,normal);
 assert.equal(qualified.eligible,true);
 assert.equal(graduation(combined,rulesFor(cohort),{studyPeriodComplete:false}).eligible,false);
});
test('requires actual transfer, correct identifier and immutable school receipt; no duplicate course ownership',()=>{
 const date=dateList[0],s=emptyAcademics();
 s.students[personId]=learner();
 assert.throws(()=>academicInput(evidence(date,{policy:'wrong'}),op),/legal school and movement receipts/);
 assert.throws(()=>academicInput(evidence(date),{...op,personId:'missing'}),/legal school and movement receipts/);
 const old=previousCourses(termList.slice(0,1))[0];
 s.recognized=[{...old,personId}];
 const {records}=applyAcademic(s,academicInput(evidence(date),op),createRandom(5));
 assert.ok(!records.some(r=>creditIdentity(r)===creditIdentity(old)));
});
test('senior date switch keeps the same seeded roll; historical January decision is not repeated',()=>{
 assert.equal(movementAt('2029-01-22','enter'),null);
 assert.equal(movementAt('2029-02-19','enter'),'in');
 assert.equal(movementAt('2029-02-19','enter',{seniorWinterAlreadyChecked:true}),null);
 assert.equal(movementAt('2029-01-22','enter',{historical:true}),'in');
 const numeric={classroom:{studentIds:['a','b']},registry:{cohorts:[{initialStudentIds:[]}],enrollments:[]}};
 const choices=['2029-01-22','2029-02-19'].map(date=>planAcademicMovement({identity:{attemptId:'test'},position:{date},
  extensions:{'teacher-hell/world':{history:[]}}},numeric,'in'));
 assert.deepEqual(choices[0],choices[1]);
});

test('41 original GSAT students unchanged; separate prior-school registration, three sittings, sealed six scores and single publication',()=>{
 const {s,ids,phase}=setupEntrance(),rng=createRandom(5),before=structuredClone(s.entrance);
 const input=academicInput(evidence(dateList[4]),op);
 const one=applyAcademic(s,input,rng),entrant=s.entrance.students[personId],gsat=entrant.gsat,origin=gsat.originalSchool;
 assert.deepEqual(one.entrance.originalSchool,origin);
 assert.equal(origin.policy,ORIGINAL_SCHOOL_GSAT_POLICY);
 assert.equal(entrant.continuous,false);
 assert.deepEqual(origin.registration.subjects,GSAT_SUBJECTS);
 assert.equal(origin.transfer.sourceOrder,4);
 assert.equal(origin.registration.date,'2028-11-09');
 assert.deepEqual(origin.sittings.map(d=>d.date),['2029-01-20','2029-01-21','2029-01-22']);
 assert.equal(new Set([origin.registration.id,...origin.sittings.map(d=>d.id),origin.resultReceiptId]).size,5);
 assert.equal(gsat.scale,GSAT_CALIBRATED_V1);
 assert.ok(completeGsatResults(gsat.sealedResults));
 assert.deepEqual(formalGsatRegistrationIds(s.entrance),ids);
 assert.deepEqual(s.entrance.gsatSittingIds,before.gsatSittingIds);
 assert.deepEqual(s.entrance.completed,before.completed);
 assert.deepEqual(ids.map(id=>s.entrance.students[id]),ids.map(id=>before.students[id]));
 assert.deepEqual(s.entrance.random,before.random);
 const safe=publicEntrance(s.entrance).students[personId].gsat;
 assert.equal(safe.published,false);assert.equal(safe.results,undefined);assert.equal(safe.sealedResults,undefined);
 assert.throws(()=>publishGsatRecord(gsat,'2029-02-25',12),/only be released/);
 const replay={...setupEntrance().s},again=applyAcademic(replay,JSON.parse(canonicalData(input)),createRandom(5));
 assert.deepEqual(again,one);
 assert.deepEqual(replay.entrance.students[personId].gsat,gsat);
 const bad=structuredClone(origin);bad.sittings.pop();
 assert.throws(()=>acceptOriginalSchoolGsat(s.students[personId],entrant.preparation,s.entrance.flowSeed,bad),/custody dates/);
 const broken=structuredClone(s);delete broken.entrance.students[personId].gsat.sealedResults.英文;
 assert.throws(()=>applyEntrance(broken,phase('gsat-release',12,[...ids,personId])),/partial class GSAT/);
 const release=phase('gsat-release',12,[...ids,personId]);
 applyEntrance(s,release);
 assert.deepEqual(s.entrance.students[personId].gsat.results,gsat.sealedResults);
 assert.equal(s.entrance.students[personId].gsat.publishedAt,'2029-02-26');
 assert.deepEqual(ids.map(id=>s.entrance.students[id].gsat.results),ids.map(id=>before.students[id].gsat.sealedResults));
 assert.throws(()=>applyEntrance(s,release),/duplicate/);
});

test('production academic compile and journal replay require the unique recognition in the enrollment transaction',()=>{
 // Add only the frozen ledger prefix that owns this operation. It is not a
 // complete career and never enters a player slot or the normal v3 exporter.
 const world=evidence(dateList[0]),rt=world.extensions['teacher-hell/world'],registry=world.numeric.evolution.world.registry;
 const ids=Array.from({length:40},(_,i)=>'original-'+i);
 world.versions={rules:'phase20-direct-v1'};
 world.extensions[COMPLETE_RECORDS_KEY]=COMPLETE_RECORDS;
 world.extensions['teacher-hell/annual-observations']={};
 world.extensions['teacher-hell/homeroom-continuity']={};
 world.random={academics:createRandom(24125).snapshot()};
 registry.cohorts=[{classId:'home',initialStudentIds:ids}];
 registry.enrollments.push(...ids.map(id=>({personId:id,classId:'home',from:'2026-07-20',until:null})));
 let planned;
 for(let i=0;i<100;i++){
  world.identity={attemptId:'transfer-test-'+i,playerId:'teacher'};
  planned=planAcademicMovement({...world,extensions:{'teacher-hell/world':{history:[]}}},
   {registry:{...registry,enrollments:registry.enrollments.slice(1)},classroom:{studentIds:ids}},'in');
  if(planned.gender)break;
 }
 assert.ok(planned.gender);
 registry.profiles={[personId]:{gender:planned.gender,appearance:{portraitIndex:41}}};
 rt.history[1].data=planned;
 rt.history[2].data.change.gender=planned.gender;

 const compiled=compileAcademic(world,op);
 rt.history.push({type:'academic',id:'recognized',operationId:'transaction',attemptId:world.identity.attemptId,order:5,at:world.position,data:compiled});
 rt.history.forEach(h=>h.attemptId=world.identity.attemptId);
 rt.commits=[{id:'transaction',attemptId:world.identity.attemptId,request:JSON.stringify({operations:[{type:'advance-time'}]})}];
 world.random.academics=compiled.randomAfter;
 assert.doesNotThrow(()=>validateAcademicMovements(world));
 assert.doesNotThrow(()=>validateAcademicHistory(world));
 const reloaded=JSON.parse(canonicalData(world));
 // canonicalData sorts keys like a persisted envelope; the replay must not
 // rely on JS insertion order or generate another learner/credit row.
 assert.doesNotThrow(()=>validateAcademicMovements(reloaded));
 assert.doesNotThrow(()=>validateAcademicHistory(reloaded));
 assert.deepEqual(academicState(reloaded).recognized,compiled.result.records);
 const bad=structuredClone(world);bad.extensions['teacher-hell/world'].history.pop();
 assert.throws(()=>validateAcademicMovements(bad),/unique academic receipt/);
 const wrong=structuredClone(world);wrong.extensions['teacher-hell/world'].history.at(-1).data.input.previousTerms.push(termList[1]);
 assert.throws(()=>validateAcademicHistory(wrong),/authoritative evidence/);
});

test('directed time entry commits formal enrollment and past credits as one transaction, and replay does not add credits',async()=>{
 const {createIntegratedDirectOpening}=await import('../src/runtime/opening.js');
 const {createDirectAbilityDraft}=await import('../src/player/direct-ability-draft.js');
 const {prepareWorldOperation}=await import('../src/runtime/transactions.js');
 const {planProgression,progressionContext}=await import('../src/runtime/progression.js');
 const {restoreWorldState,runtimeOf}=await import('../src/runtime/model.js');
 const {academicBaseline}=await import('./support/academic-scenario.js');
 const seed=75,difficulty='normal';
 const opening=createIntegratedDirectOpening({abilityDraft:createDirectAbilityDraft(seed,difficulty),seed,difficulty,subject:'數學',
  careerKey:'25-transfer-hook-8',taipeiDate:'2026-12-09'});
 // Engineering fixture only, one holiday slot into winter camp. It is not
 // a played semester or a valid candidate for a natural retry checkpoint.
 let before=academicBaseline(opening,'2027-01-24','vacation-day');
 const next=w=>planProgression(progressionContext(w)).request;
 before=prepareWorldOperation(before,next(before)).world; // opens the academic term
 const request=next(before),result=prepareWorldOperation(before,request);
 const reloaded=restoreWorldState(result.world),journal=runtimeOf(reloaded).history;
 assert.equal(reloaded.position.date,'2027-01-25');
 const enrollment=journal.findLast(h=>h.type==='school'&&h.data.change.action==='transfer-in');
 const award=journal.findLast(h=>h.type==='academic'&&h.data.input.action==='recognize');
 assert.ok(enrollment&&award&&enrollment.order<award.order);
 assert.equal(enrollment.operationId,award.operationId);
 assert.equal(award.data.input.transferReceiptId,enrollment.id);
 const recognized=academicState(reloaded).recognized;
 assert.equal(recognized.length,15);
 assert.equal(recognized.reduce((sum,course)=>sum+course.earned,0),31);
 const duplicate=prepareWorldOperation(reloaded,request);
 assert.equal(duplicate.duplicate,true);
 assert.deepEqual(academicState(duplicate.world).recognized,recognized);
});

test('cohort credentials recognize a transfer diploma while never treating ungraded credits as a full transcript',()=>{
 for(const i of [2,4]) {
  const {s,ids,phase}=setupEntrance(1);
  if(i===2)s.students[personId]=learner();
  const input=academicInput(evidence(dateList[i]),op);
  const {records}=applyAcademic(s,input,createRandom(5));
  if(i===2)s.entrance.students[personId]={personId,confirmed:null,offers:[]};
  applyEntrance(s,phase('gsat-release',12,i===4?[...ids,personId]:ids));
  s.entrance.completed.push({kind:'subject-register'});
  const after=termList.slice(i+1);
  const finalCourses=previousCourses(after);
  for(const {level,half,year} of after){
   const id=(half==='spring'?year+1:year)+':'+half;
   s.terms[id]={closed:true,studyCompletedAt:'2029-05-31',
    results:[{id:personId,courses:finalCourses.filter(r=>r.level===level&&r.half===half)}]};
  }
  const rule=rulesFor(cohort),qualification=graduation([...records,...finalCourses],rule);
  const eligible=postCareerContinuation(s,[{personId,qualification}]).eligibility[0];
  assert.equal(eligible.educationEligibility,'high-school-diploma');
  assert.equal(eligible.secondarySchool.transcriptTermIds.length,after.length);
  // A pupil who remains ineligible for the diploma still needs each actual
  // transcript for the existing independent equivalence route.
  const lower=graduation([...records,...finalCourses.map(r=>({...r,earned:0}))],rule);
  assert.equal(lower.complete,true);
  assert.equal(lower.eligible,false);
  const review=postCareerContinuation(s,[{personId,qualification:lower}]).eligibility[0];
  assert.equal(review.educationEligibility,'not-established');
 }
});
