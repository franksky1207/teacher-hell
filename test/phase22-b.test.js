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
