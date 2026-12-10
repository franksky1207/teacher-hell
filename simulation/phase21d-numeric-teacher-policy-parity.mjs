import assert from 'node:assert/strict';
import {createRandom} from '../src/numeric/random.js';
import {STATE_NAMES} from '../src/player/panel.js';
import {teacherPolicyTransition,rescueCardTransition} from '../src/player/p-state.js';
import {numericTeacherPolicy,numericRescueCard} from './phase21d-numeric-teacher-policy.mjs';
const rng=createRandom(20261210);
let cases=0,rescueCases=0;
for(let i=0;i<5000;i++){
 const input=Float64Array.from(Array.from({length:4},()=>rng.integer(0,100)));
 const before=Object.fromEntries(STATE_NAMES.map((k,j)=>[k,input[j]]));
 const kind=i%2===0?'holiday':'semester';
 const expected=teacherPolicyTransition(kind,before).after,actual=Float64Array.from(input);
 numericTeacherPolicy(actual,kind);
 for(let k=0;k<4;k++)assert.equal(actual[k],expected[STATE_NAMES[k]]);
 cases++;
 if(input.every(x=>x>0)){
  const possible=[0,1,2,3].filter(j=>input[j]<10);
  if(possible.length){
   const target=possible[i%possible.length],copy=Float64Array.from(input);
   const official=rescueCardTransition(STATE_NAMES[target],before).after;
   assert.equal(numericRescueCard(copy,target,20),19);
   for(let k=0;k<4;k++)assert.equal(copy[k],official[STATE_NAMES[k]]);
   rescueCases++;
  }
 }
}
console.log('NUMERIC_TEACHER_POLICY_PARITY '+JSON.stringify({status:'PASS',policyCases:cases,rescueCases,
 limitations:['Day eligibility, inventory supply, card-choice strategy and retry checkpoint are separate from arithmetic']}));
