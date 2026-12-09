import test from 'node:test';
import assert from 'node:assert/strict';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {formalNpcValue,TOWARD_TEACHER_CODES} from '../src/world/story-value-contract.js';
import {projectPhase20People,renderPhase20People} from '../web/phase20-people.js';
const seed=812,difficulty='normal';
const opening=()=>createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'phase20-g-roster',
  taipeiDate:'2026-12-09',abilityDraft:createDirectAbilityDraft(seed,difficulty),teacherName:{surname:'林',givenName:'明哲'}});
test('20-G roster present, directional, exact initial scores and family links',()=>{
 const w=opening(),n=w.numeric.evolution.world,old=JSON.stringify(w),p=projectPhase20People(w);
 assert.equal(p.people.filter(x=>x.kind==='student').length,40);
 assert.equal(p.people.filter(x=>x.kind==='caregiver').length,76);
 assert.deepEqual(p.vacancies,[]);
 const student=p.people.find(x=>x.kind==='student');
 assert.equal(student.status,'在籍');
 for(const row of p.people)for(const code of TOWARD_TEACHER_CODES){
  assert.equal(row.values[code].current,formalNpcValue(n,row.id,code,'toward-teacher'));
  assert.equal(row.values[code].initial,row.values[code].current);
 }
 assert.ok(p.people.some(x=>x.values['10-2'].initial!==50));
 assert.equal(student.family.every(id=>p.people.find(p=>p.id===id).family.includes(student.id)),true);
 assert.doesNotMatch(JSON.stringify(p),/"(?:1-1|9-3|9-4|11-1|11-2)":/);
 assert.equal(JSON.stringify(w),old);
 const html=renderPhase20People(p,{selectedId:student.id,mode:'cards',portrait:{artId:student.art}});
 assert.match(html,/班級關係熱力圖/);
 assert.match(html,/放大人物立繪/);
 assert.match(html,new RegExp('class="roster-card-seat">9號</span><span class="roster-card-name">'+p.people.find(x=>x.seat===9).name+'</span>'));
 assert.doesNotMatch(html,/>0[1-9]號/);
 assert.match(html,/roster-heat__cell[^>]*><button[^>]+class="roster-card-person"/);
 const list=renderPhase20People(p,{mode:'list'}).split('<details class="roster-heat"')[0];
 assert.doesNotMatch(list,/roster-card-name|>0[1-9]號/);
 for(const seat of [1,10])assert.match(list,new RegExp(
  '<span class="seat-number-inline">'+seat+'號</span> <span class="seat-name-inline">'));
 assert.doesNotMatch(html,/共同已知事件|已知人物關係圖/);
});
