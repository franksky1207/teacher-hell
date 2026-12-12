import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {academicState} from '../src/runtime/academics.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {nextProgression} from '../src/runtime/progression.js';
import {runtimeOf} from '../src/runtime/model.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {createLearner,INITIAL_ACADEMIC_KEY,INITIAL_ACADEMIC_LEVEL} from '../src/academics/learning.js';
import {createRandom} from '../src/numeric/random.js';
import {semester} from '../src/calendar/calendar.js';
import {GSAT_SUBJECTS,gsatSubjectResult,scoreGsatSitting} from '../src/academics/gsat-score.js';
import {gsatScale,gsatGrade,scoreGsat} from '../simulation/phase21e/final-approved-model.mjs';
import {academicApply,academicAt} from './support/senior-academic.js';

test('U(45,95) draws exactly three times, with unchanged other RNG use and old policy unchanged',()=>{
 const calls=[];
 const rng={uniform:(a,b)=>(calls.push([a,b]),[0.1,0.3,0.8][calls.length-1]*(b-a)+a),next:()=>0.5,integer:()=>0};
 const modern=createLearner(rng,2,null,INITIAL_ACADEMIC_LEVEL);
 assert.deepEqual(calls,[[45,95],[45,95],[45,95]]);
 assert.equal(modern.subjects.國文.mastery,65);
 calls.length=0;
 assert.equal(createLearner(rng).subjects.國文.mastery,55);
 assert.deepEqual(calls,[[35,85],[35,85],[35,85]]);
 const a=createRandom(6),b=createRandom(6);
 createLearner(a);createLearner(b,2,null,INITIAL_ACADEMIC_LEVEL);
 assert.deepEqual(a.snapshot(),b.snapshot());
});

test('new formal v3 starts preserve opening policy and 400-person academic journal after import; old v3 replays unchanged',()=>{
 const seed=221,difficulty='normal',termId='2026:autumn';
 const options={seed,difficulty,subject:'數學',careerKey:'22-b-initial',taipeiDate:'2026-12-11',abilityDraft:createDirectAbilityDraft(seed,difficulty)};
 const fresh=createIntegratedDirectOpening(options);
 const old=structuredClone(fresh);delete old.extensions[INITIAL_ACADEMIC_KEY];
 const open=w=>academicApply(academicAt(w,semester(termId).start),[{type:'academic',action:'open',termId}],'22-b-open');
 for(const [start,policy] of [[old,undefined],[fresh,INITIAL_ACADEMIC_LEVEL]]){
  const world=open(start),state=academicState(world),loaded=restoreSave(encodeSave(createSave(world,start))).world;
  const row=world.extensions['teacher-hell/world'].history.find(h=>h.type==='academic');
  assert.equal(row.data.input.initialLevel,policy);
  assert.equal(state.initialLevel,policy);
  assert.equal(Object.keys(state.students).length,40);
  assert.equal(Object.keys(state.anonymousStudents).length,360);
  assert.deepEqual(academicState(loaded),state);
 }
 assert.deepEqual(open(fresh).random.academics,open(old).random.academics);
});

test('GSAT raw scores and independent grade scales match all 960 approved snapshot subject rows',()=>{
 const f=JSON.parse(readFileSync(new URL('../simulation/phase21e/final-approved-gsat-input.json',import.meta.url)));
 assert.deepEqual(f.order,GSAT_SUBJECTS);
 let checked=0,notTimesFour=0;
 for(const {students} of f.cohorts)for(const student of students)student.forEach(([ability,eps],i)=>{
  const subject=f.order[i],p=scoreGsat(subject,ability,eps),r=gsatSubjectResult(subject,ability,eps);
  assert.equal(r.raw,Math.floor(p*gsatScale[subject].rawMax+.5+1e-9)/100);
  assert.equal(r.grade15,gsatGrade(p,subject));
  assert.equal(r.grade60,gsatGrade(p,subject,60));
  notTimesFour+=r.grade60!==r.grade15*4;checked++;
 });
 assert.equal(checked,960);assert.ok(notTimesFour>0);
});
test('GSAT distinguishes absent zero and not registered, with one noise draw per attended subject',()=>{
 const learner=createLearner(createRandom(7));
 const attendance=Object.fromEntries(GSAT_SUBJECTS.map(s=>[s,'present']));
 attendance.英文='absent';attendance.數學B='not-registered';
 let draws=0;
 const result=scoreGsatSitting(learner,65,attendance,{uniform(a,b){assert.deepEqual([a,b],[-5,5]);draws++;return 0;}});
 assert.equal(draws,4);
 assert.deepEqual(result.英文,{status:'absent',raw:0,rawMax:100,grade15:0,grade60:0});
 assert.deepEqual(result.數學B,{status:'not-registered',raw:null,rawMax:100,grade15:null,grade60:null});
 assert.equal(result.社會.rawMax,144);
 assert.equal(result.自然.rawMax,128);
 const H=Object.values(learner.subjects).reduce((sum,p)=>sum+(p.state+p.participation+p.attendance)/3,0)/Object.keys(learner.subjects).length;
 assert.deepEqual(result.國文,gsatSubjectResult('國文',.65*learner.subjects.國文.mastery+.20*65+.15*H,0));
});

test('first real calendar progression journals the new policy and deduplicates after v3 reload',()=>{
 const seed=221,difficulty='normal';
 const opening=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'22-b-calendar-real',taipeiDate:'2026-12-12',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 const {request}=nextProgression(opening);
 const {world,receipt}=prepareWorldOperation(opening,request);
 const journal=runtimeOf(world).history.find(row=>row.type==='academic'&&row.data.input.action==='open');
 assert.equal(journal.data.input.date,'2026-07-20');
 assert.equal(journal.data.input.initialLevel,INITIAL_ACADEMIC_LEVEL);
 const academic=academicState(world);
 assert.equal(Object.keys(academic.students).length,40);
 assert.equal(Object.keys(academic.anonymousStudents).length,360);
 const reloaded=restoreSave(encodeSave(createSave(world,opening))).world;
 const resent=prepareWorldOperation(reloaded,request);
 assert.equal(resent.duplicate,true);
 assert.deepEqual(resent.receipt,receipt);
 assert.deepEqual(academicState(resent.world),academic);
});

test('22-B journal records six subjects for every eligible route, seals marks and publishes without another draw',async()=>{
 const {applyEntrance,GENERAL_ENTRANCE_POLICY,publicEntrance}=await import('../src/academics/admissions.js');
 const {emptyAcademics,GENERAL_HIGH_SCHOOL_PATHS}=await import('../src/academics/learning.js');
 const {GSAT_JOURNAL_POLICY}=await import('../src/academics/gsat-journal.js');
 const {gsatExamDays}=await import('../src/calendar/gsat.js');
 const base=emptyAcademics(2),people=['university','technical','work','retake','missing','transferred'];
 base.paths=GENERAL_HIGH_SCHOOL_PATHS;
 for(const [i,p] of people.entries()){
  base.students[p]=createLearner(createRandom(i+100),2,base.paths,INITIAL_ACADEMIC_LEVEL);
  base.students[p].aspiration=['university','technical','work','retake','university','university'][i];
 }
 const s=base;
 applyEntrance(s,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,gsatPolicy:GSAT_JOURNAL_POLICY,people,continuousIds:people,seed:'six-registered-proof'});
 const active=people.slice(0,-1);
 applyEntrance(s,{node:'gsat-register',nodeId:'gsat-register',date:'2028-11-09',sourceOrder:12,people:active,continuousIds:active});
 assert.equal(s.entrance.students.transferred.gsat,undefined);
 for(const id of active)assert.deepEqual(s.entrance.students[id].gsat.registration,{date:'2028-11-09',sourceOrder:12,subjects:GSAT_SUBJECTS});
 const dates=['2029-01-20','2029-01-21','2029-01-22'];
 const days=gsatExamDays({kind:'gsat-exam',date:dates[2],dates}).map((d,j)=>({...d,sourceOrder:23+j*13}));
 const attendance=Object.fromEntries(active.map(id=>[id,days.flatMap(({date,sourceOrder,subjects})=>subjects.map(subject=>({
  subject,date,sourceOrder,status:id==='technical'&&subject==='英文'?'absent':'present',
 })))]));
 attendance.missing.pop();
 const exam={node:'gsat-exam',nodeId:'gsat-exam',date:dates[2],sourceOrder:49,examDates:dates,gsat:{days,attendance},people:active,continuousIds:active};
 const invalid=structuredClone(exam);invalid.gsat.days.shift();
 assert.throws(()=>applyEntrance(structuredClone(s),invalid),/all three actual exam day/);
 const tamper=structuredClone(exam);tamper.gsat.attendance.technical[0].sourceOrder+=1;
 assert.throws(()=>applyEntrance(structuredClone(s),tamper),/attendance differs/);
 const replay=structuredClone(s);applyEntrance(s,exam);applyEntrance(replay,structuredClone(exam));assert.deepEqual(replay,s);
 const sealed=structuredClone(s.entrance.students.technical.gsat.sealedResults);
 assert.deepEqual(sealed.英文,{status:'absent',raw:0,rawMax:100,grade15:0,grade60:0});
 assert.equal(s.entrance.students.missing.gsat.examEvidenceIncomplete,true);
 assert.equal(publicEntrance(s.entrance).students.technical.gsat.sealedResults,undefined);
 assert.equal(publicEntrance(s.entrance).students.technical.gsat.results,undefined);
 const rng=structuredClone(s.entrance.random);
 const release={node:'gsat-release',nodeId:'gsat-release',date:'2029-02-26',sourceOrder:68,people:active,continuousIds:active};
 applyEntrance(s,release);
 assert.deepEqual(s.entrance.random,rng);
 const observed=publicEntrance(s.entrance).students;
 assert.deepEqual(observed.technical.gsat.results,sealed);
 assert.equal(observed.technical.gsat.score,undefined);
 assert.equal(observed.technical.gsat.publishedAt,release.date);
 assert.equal(observed.missing.gsat.published,false);
 assert.equal(observed.missing.gsat.results,undefined);
 assert.throws(()=>applyEntrance(s,release),/duplicate/);
});

test('22-B formal entrance adapter requires all actual exam day sources, with no 0 imputed for lost roster evidence',async()=>{
 const {entranceInput}=await import('../src/runtime/entrance.js');
 const {GENERAL_ENTRANCE_POLICY}=await import('../src/academics/admissions.js');
 const {GSAT_JOURNAL_POLICY}=await import('../src/academics/gsat-journal.js');
 const {createIntegratedDirectOpening}=await import('../src/runtime/opening.js');
 const seed=19,difficulty='normal';
 const w=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'gsat-bridge',taipeiDate:'2026-12-12',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 // Date-isolated institution-boundary test, not a full career or an imported save.
 const registry=w.numeric.evolution.world.registry,dates=['2029-01-20','2029-01-21','2029-01-22'];
 registry.academicYear=2028;w.position.date=dates[2];
 const rt=runtimeOf(w),ids=registry.cohorts[0].initialStudentIds;
 const s={version:2,admissions:[],entrance:{cohort:2026,policy:GENERAL_ENTRANCE_POLICY,gsatPolicy:GSAT_JOURNAL_POLICY,
  students:Object.fromEntries(ids.map(id=>[id,{gsat:{registered:true}}]))},
  students:Object.fromEntries(ids.map(id=>[id,true]))};
 // One pupil was registered, but there is no record they were in this class on the first day.
 const enrollment=registry.enrollments.find(e=>e.personId===ids[0]&&e.classId===registry.homeClassId);
 enrollment.from=dates[1];
 const op={type:'academic',action:'entrance',node:'gsat-exam',nodeId:'gsat-exam'};
 rt.history.push(...dates.slice(1).map((date,i)=>({type:'slot-complete',at:{date,slotId:'private'},order:23+i})));
 assert.throws(()=>entranceInput(w,op,s),/all three actual exam day/);
 rt.history.splice(rt.history.length-2,0,{type:'slot-complete',at:{date:dates[0],slotId:'private'},order:22},
  {type:'school',at:{date:dates[1],slotId:'morning'},data:{change:{type:'school-enroll',personId:ids[0],classId:enrollment.classId,source:enrollment.reason}}});
 // Journal prefix length and order are synonymous in production. The earlier test
 // rows above are isolated here; normalize their contiguous receipt order.
 rt.history.forEach((h,i)=>h.order=i+1);
 const input=entranceInput(w,op,s);
 assert.equal(input.gsat.attendance[ids[0]].length,4);
 assert.equal(input.gsat.attendance[ids[1]].length,6);
 assert(input.gsat.attendance[ids[1]].every(a=>a.status==='present'));
 assert.deepEqual(input.gsat.days.map(d=>d.date),dates);
 assert.deepEqual(input.gsat.days.flatMap(d=>d.subjects),['數學A','自然','英文','國文','數學B','社會']);
 const {GENERAL_HIGH_SCHOOL_PATHS}=await import('../src/academics/learning.js');
 const fresh={...s,entrance:null,paths:GENERAL_HIGH_SCHOOL_PATHS};
 assert.equal(entranceInput(w,{type:'academic',action:'entrance',node:'init'},fresh).gsatPolicy,GSAT_JOURNAL_POLICY);
});
