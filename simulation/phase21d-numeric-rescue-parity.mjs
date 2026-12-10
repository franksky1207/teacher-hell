import assert from 'node:assert/strict';
import {createRandom} from '../src/numeric/random.js';
import {rescueSupplyRoll,RESCUE_CARD_LIMIT} from '../src/runtime/rescue-card-state.js';
import {STATE_NAMES} from '../src/player/panel.js';
import {rescueCardTransition} from '../src/player/p-state.js';
import {newNumericRescueInventory,numericSupplyRescue,numericChooseRescue} from './phase21d-numeric-rescue.mjs';
const rng=createRandom(20261210);
let checked=0,attempts=0,use=0;
for(let caseNo=0;caseNo<1000;caseNo++){
 const id='numeric-career:parity:'+caseNo;
 const inv=newNumericRescueInventory(id);
 let sourceRandom=null,sourceAttempts=0,count=RESCUE_CARD_LIMIT;
 const states=new Float64Array(4).fill(70);
 for(let day=0;day<30;day++){
  if(day%7===0)count=inv.count=Math.min(count,19); // create legal replenishment headroom
  const target=day%3===0?5:2,finished=target===5?5:2;
  const expectedEligible=target===5&&finished===5&&count<RESCUE_CARD_LIMIT;
  const result=numericSupplyRescue(inv,{target,finished,states});
  assert.equal(result.eligible,expectedEligible);
  if(expectedEligible){
   const official=rescueSupplyRoll(id,sourceRandom,sourceAttempts);
   assert.equal(result.success,official.success);
   sourceRandom=official.randomAfter;sourceAttempts++;
   if(official.success)count++;
   attempts++;
  }
  assert.equal(inv.count,count);
  assert.deepEqual(inv.random,sourceRandom);
  assert.equal(inv.attempts,sourceAttempts);
 }
 const stateIndex=caseNo%4;
 states[stateIndex]=rng.integer(1,9);
 const before=Object.fromEntries(STATE_NAMES.map((k,i)=>[k,states[i]]));
 const actual=numericChooseRescue(inv,states,{strategy:'lowest'});
 const after=rescueCardTransition(STATE_NAMES[stateIndex],before).after;
 assert.equal(actual,stateIndex);
 for(let i=0;i<4;i++)assert.equal(states[i],after[STATE_NAMES[i]]);
 use++;
 checked++;
}
console.log('NUMERIC_RESCUE_PARITY '+JSON.stringify({status:'PASS',cases:checked,supplyAttempts:attempts,cardUses:use,
 limits:['Numeric day-end supply eligibility is a precompiled input; source-aware timing checks remain for full-career equivalence',
 'Card strategy lowest is an explicitly chosen scenario, not a formal automatic player action']}));
