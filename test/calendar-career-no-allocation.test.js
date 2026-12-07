import test from 'node:test';
import assert from 'node:assert/strict';
import { foundationScenario } from './support/scenarios.js';
import { academicWorld,applySchool } from './support/academic-scenario.js';
import { startThreeYearSchoolCareer } from '../src/runtime/transactions.js';
import { runtimeOf } from '../src/runtime/model.js';
import { createSave,restoreSave } from '../src/storage/format.js';
import { SCHOOL_SUBJECTS } from '../src/world/school-subjects.js';
import { curriculumTeachingInput } from '../src/academics/rules.js';
import { acceptsMissingHandling } from '../src/runtime/annual.js';
import { ANNUAL_LIMITS,CAREER_LIMITS } from '../src/assessment/grading.js';

test('nine subjects and all three difficulties open the same legal calendar without a personal allocation; v3 round trips and rejects v2',()=>{
 for (const [i,subject] of SCHOOL_SUBJECTS.entries()){
  const f=foundationScenario(74);f.events=[];f.enrollments=[];
  const w=startThreeYearSchoolCareer(f,{taipeiDate:'2026-12-08',difficulty:['hard','normal','easy'][i%3],subject,seed:75+i});
  const {plan}=runtimeOf(w);
  assert.equal(plan.subject,subject);
  assert.equal(w.position.date,'2026-07-20');assert.equal(w.position.slotId,'early');
  assert.equal(w.numeric.evolution.world.classroom.studentIds.length,40);
  assert.ok(!Object.hasOwn(plan,'tables'));assert.ok(!Object.hasOwn(w.random,'schedule'));
  const save=createSave(w,w);assert.equal(save.version,3);assert.deepEqual(restoreSave(JSON.stringify(save)),save);
  assert.throws(()=>restoreSave({...save,version:2}),{code:'VERSION'});
 }
 assert.deepEqual(SCHOOL_SUBJECTS.map(s=>curriculumTeachingInput(s).periods),[6,6,6,3,3,3,3,2,2]);
});

test('ordinary period advances without personal campus or learning effects and refuses rest',()=>{
 const w=academicWorld(74,'2026-07-20','p1');
 assert.throws(()=>applySchool(w,[{type:'school-action',activity:'rest'}]),/SCHOOL_ACTION/);
 const next=applySchool(w,[{type:'school-action',activity:'automatic'}]);
 assert.equal(next.position.slotId,'p2');
 assert.equal(runtimeOf(next).history.filter(h=>h.type==='campus').length,runtimeOf(w).history.filter(h=>h.type==='campus').length);
 assert.deepEqual(next.random.campus,w.random.campus);
});

test('missing handling evidence is explicitly ungraded, not replaced or redistributed',()=>{
 assert.equal(acceptsMissingHandling({status:'insufficient',missing:[{reason:'missing-handling-outcomes'}]}),true);
 assert.equal(acceptsMissingHandling({status:'insufficient',missing:[{reason:'missing-student-outcomes'}]}),false);
 assert.equal(ANNUAL_LIMITS.handling,35);assert.equal(CAREER_LIMITS.handling,30);
});
