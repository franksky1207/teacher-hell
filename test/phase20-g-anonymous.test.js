import test from 'node:test';
import assert from 'node:assert/strict';
import {FIXED_ANONYMOUS_TERM,STABLE_ANONYMOUS_COHORT,emptyAcademics,openTerm,assess,closeTerm} from '../src/academics/learning.js';
import {createRandom} from '../src/numeric/random.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {nextProgression} from '../src/runtime/progression.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {academicState} from '../src/runtime/academics.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';

const form=(termId='2026:autumn')=>({termId,year:2026,grade:1,roster:[{id:'in',personId:'home-pupil',classId:'home'}],
 classes:[{id:'home',size:1},{id:'anonymous',size:3}]});
const snapshots=t=>structuredClone(t.light.map(r=>r.learner.subjects));
test('20-G anonymous term fixes all subject bases without changing the home class or PRNG consumption',()=>{
 const modern=emptyAcademics(),legacy=emptyAcademics(),a=createRandom(91),b=createRandom(91),input=form();
 openTerm(modern,{...input,anonymousPolicy:FIXED_ANONYMOUS_TERM},a);openTerm(legacy,input,b);
 const fresh=snapshots(modern.terms[input.termId]);assert.deepEqual(fresh,snapshots(legacy.terms[input.termId]));
 for(const round of [0,1,2,3]){
  const request={termId:input.termId,round,activeIds:['home-pupil']};
  const x=assess(modern,request,a),y=assess(legacy,request,b);
  assert.deepEqual(a.snapshot(),b.snapshot());
  assert.deepEqual(x.difficulty,y.difficulty);
  assert.deepEqual(x.marks[0],y.marks[0]);
  assert.deepEqual(snapshots(modern.terms[input.termId]),fresh);
  assert.throws(()=>assess(modern,request,a),/already recorded/);
 }
 assert.notDeepEqual(snapshots(legacy.terms[input.termId]),fresh);
 const results=closeTerm(modern,{termId:input.termId,date:'2027-01-22'});
 assert.equal(results.length,4);
 assert.ok(modern.terms[input.termId].light.every(row=>!row.learner));
 const spring={...form('2027:spring'),anonymousPolicy:FIXED_ANONYMOUS_TERM};
 openTerm(modern,spring,a);
 assert.notDeepEqual(snapshots(modern.terms[spring.termId]),fresh);
 assert.equal(Object.keys(modern.students).length,1);
});
test('21-E new direct career records stable anonymous cohort and survives v3 reload',()=>{
 const seed=202,difficulty='hard';
 const opening=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'academic-fixed-test',
  taipeiDate:'2026-12-09',abilityDraft:createDirectAbilityDraft(seed,difficulty),teacherName:{surname:'林',givenName:'明哲'}});
 const result=prepareWorldOperation(opening,nextProgression(opening).request).world;
 const open=result.extensions['teacher-hell/world'].history.find(h=>h.type==='academic'&&h.data.input.action==='open');
 assert.equal(open.data.input.anonymousPolicy,STABLE_ANONYMOUS_COHORT);
 const saved=restoreSave(encodeSave(createSave(result,opening)));
 assert.deepEqual(saved.world,result);
 const projected=academicState(saved.world),peers=Object.keys(projected.anonymousStudents);
 assert.equal(projected.terms[open.data.input.termId].anonymousPolicy,STABLE_ANONYMOUS_COHORT);
 assert.equal(peers.length,360);
 assert.deepEqual(projected.anonymousStudents,academicState(result).anonymousStudents);
 assert.ok(peers.every(id=>!saved.world.numeric.evolution.world.people[id]));
 assert.equal(Object.keys(projected.students).length,40);
});
