import test from 'node:test';
import assert from 'node:assert/strict';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {OPENING_21D} from '../src/player/phase21d-balance.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
for(const [difficulty,total] of [['easy',450],['normal',360],['hard',270]]){
 test(`H04: one real ${difficulty} opening honors the formal initialization contract`,()=>{
  const seed=75;
  const w=createIntegratedDirectOpening({abilityDraft:createDirectAbilityDraft(seed,difficulty),seed,difficulty,subject:'數學',
   taipeiDate:'2026-12-09',careerKey:'20H-opening-'+difficulty});
  const n=w.numeric.evolution.world, values=ABILITY_NAMES.map(x=>n.player.abilities[x]);
  assert.equal(w.position.date,'2026-07-20');
  assert.equal(values.reduce((a,b)=>a+b,0),total);
  assert.ok(values.every(x=>Number.isInteger(x)&&x>=30&&x<=90));
  assert.deepEqual(STATE_NAMES.map(x=>n.teacherStates[x]),Array(4).fill(OPENING_21D[difficulty]));
  assert.equal(n.classroom.studentIds.length,40);
 });
}
