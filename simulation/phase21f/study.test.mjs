import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createDirectAbilityDraft} from '../../src/player/direct-ability-draft.js';
import {createIntegratedDirectOpening} from '../../src/runtime/opening.js';
import {createSave,encodeSave} from '../../src/storage/format.js';
import {PHASE20_RATING_POLICY,scorePhase20RatingCandidate} from '../../src/runtime/phase20-rating.js';
import {recommended,synthetic,sensitivity,qualifySavedTerminal} from './study.mjs';
const rate=(x={})=>scorePhase20RatingCandidate(synthetic(x),recommended);
const near=(x,y)=>assert.ok(Math.abs(x-y)<1e-9,`${x} ≠ ${y}`);
test('neutral, class-only improvement and decline affect only S3',()=>{
 assert.deepEqual(rate().components,{s1:50,s2:50,s3:50,s4:50});
 assert.equal(rate({d3:5}).components.s3,70);assert.equal(rate({d3:-5}).components.s3,30);
 assert.equal(rate({d3:5}).components.s4,50);
 near(rate({d3:5}).score,56);near(rate({d3:-5}).score,44);
});
test('learner/caregiver six-code means are separate at 80/20, including opposite signs',()=>{
 assert.equal(rate({student:10}).components.s4,82);
 assert.equal(rate({caregiver:10}).components.s4,58);
 near(rate({student:10,caregiver:-10}).components.s4,74);
 assert.equal(rate({student:10}).components.s3,50);
 const d=synthetic({student:10,caregiver:-10});
 for(let i=0;i<30;i++)d.terminal.relationshipCaregivers['fixture:extra:'+i]={...d.terminal.relationshipCaregivers['fixture:caregiver']};
 near(scorePhase20RatingCandidate(d,recommended).components.s4,74);
});
test('both inverse codes reverse direction: 100/0 are real values, not missing',()=>{
 for(const code of ['5-4','8-2']){
  const d=synthetic(),x=d.terminal.relationshipStudents['fixture:student'];
  x[code]=100;assert.ok(scorePhase20RatingCandidate(d,recommended).components.s4<50);
  x[code]=0;assert.ok(scorePhase20RatingCandidate(d,recommended).components.s4>50);
 }
});
test('component clipping and weighted endpoints are bounded',()=>{
 const hi=rate({s1:100,s2:100,d3:50,student:50,caregiver:50}),lo=rate({s1:0,s2:0,d3:-50,student:-50,caregiver:-50});
 assert.deepEqual(hi.components,{s1:100,s2:100,s3:100,s4:100});near(hi.score,100);
 assert.deepEqual(lo.components,{s1:0,s2:0,s3:0,s4:0});near(lo.score,0);
 assert.equal(rate({d3:12.5}).components.s3,100);assert.equal(rate({student:-12.5,caregiver:-12.5}).components.s4,0);
});
test('grade minima inclusive with monotonically stronger labels and coverage at 0 and 100',()=>{
 const at=x=>rate({s1:x,s2:x,d3:(x-50)/4,student:(x-50)/4,caregiver:(x-50)/4}).grade;
 assert.deepEqual([0,49.99,50,59.99,60,69.99,70,79.99,80,100].map(at),['E','E','D','D','C','C','B','B','A','A']);
});
test('opening stays 40/76; valid changed terminal groups can be scored',()=>{
 const d=synthetic(),t=d.terminal;
 t.classStudents['fixture:transfer-in']={...t.classStudents['fixture:student']};
 t.relationshipStudents['fixture:transfer-in']={...t.relationshipStudents['fixture:student']};
 const r=scorePhase20RatingCandidate(d,recommended);assert.equal(r.classManagement.openingCount,40);
 assert.equal(r.relationships.caregivers.openingCount,76);assert.equal(r.classManagement.terminalCount,2);
 assert.equal(r.relationships.caregivers.terminalCount,1);
});
test('incomplete, mixed identity, missing roster and invalid inputs are refused',()=>{
 assert.throws(()=>scorePhase20RatingCandidate({...synthetic(),terminal:null},recommended),/terminal/);
 const a=synthetic();a.terminal.careerId='fixture:foreign';
 assert.throws(()=>scorePhase20RatingCandidate(a,recommended),/Foreign/);
 const b=synthetic({extra:{classStudents:{}}});
 assert.throws(()=>scorePhase20RatingCandidate(b,recommended),/roster/);
 const c=synthetic();delete c.terminal.relationshipStudents['fixture:student']['8-1'];
 assert.throws(()=>scorePhase20RatingCandidate(c,recommended));
 assert.throws(()=>scorePhase20RatingCandidate(synthetic({caregiver:51}),recommended));
 for(const k of [-1,0,Infinity,NaN])assert.throws(()=>scorePhase20RatingCandidate(synthetic(),{...recommended,k3:k}));
});
test('a genuine 79-15-52 opening save does not become a completion for research',()=>{
 const w=createIntegratedDirectOpening({abilityDraft:createDirectAbilityDraft(6,'normal'),seed:6,difficulty:'normal',
  subject:'數學',taipeiDate:'2026-12-11',careerKey:'21f-not-terminal'});
 assert.throws(()=>qualifySavedTerminal(encodeSave(createSave(w,w))),/completion receipt/);
});
test('committed sensitivity output stays reproducible, with no empirical distribution',()=>{
 assert.deepEqual(sensitivity(),JSON.parse(readFileSync(new URL('./sensitivity-results.json',import.meta.url))));
 assert.deepEqual(PHASE20_RATING_POLICY,{k3:null,k4:null,gradeThresholds:null});
});
