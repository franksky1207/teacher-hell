/** World-free, four-state rescue inventory.
 * Eligibility comes from rescue-card-window.js and rescue-card-state.js:
 * one supply opportunity at day end only after target=5 and all five T/G
 * reservations finished. A numerical strategy is an explicit simulated
 * player choice, NOT an official automated game decision.
 */
import {RESCUE_CARD_LIMIT,rescueSupplyRoll} from '../src/runtime/rescue-card-state.js';
import {numericRescueCard} from './phase21d-numeric-teacher-policy.mjs';

export function newNumericRescueInventory(careerId){
 if(typeof careerId!=='string'||!careerId)throw new RangeError('Numeric rescue requires career identity');
 return {careerId,count:RESCUE_CARD_LIMIT,attempts:0,random:null,supplyAttempts:0,supplySuccesses:0,used:0};
}
/** Exact per-opportunity 20% roll and legal inventory ceiling. No world object. */
export function numericSupplyRescue(inv,{target,finished,dayLegal=true,states,random}){
 if(!inv||!Number.isSafeInteger(target)||!Number.isSafeInteger(finished)||target<0||finished<0||
    !(states instanceof Float64Array)||states.length!==4)throw new RangeError('Invalid numeric supply inputs');
 if(!dayLegal||target!==5||finished!==5||inv.count>=RESCUE_CARD_LIMIT||states.some(x=>x<=0))
  return {eligible:false,success:false};
 const result=rescueSupplyRoll(inv.careerId,random??inv.random,inv.attempts);
 inv.random=result.randomAfter;
 inv.attempts++;
 inv.supplyAttempts++;
 if(result.success){inv.count++;inv.supplySuccesses++;}
 return {eligible:true,success:result.success};
}
/** Strategy is a scenario variable; official game leaves the decision to player.
 * "never" is zero-intervention baseline, "lowest" uses one card on the
 * lowest eligible state at a legal day end.
 */
export function numericChooseRescue(inv,states,{dayLegal=true,strategy='never'}={}){
 if(!['never','lowest'].includes(strategy))throw new RangeError('Unknown explicit numeric rescue strategy');
 if(!dayLegal||strategy==='never'||inv.count===0||states.some(x=>x<=0))return null;
 let target=-1;
 for(let i=0;i<4;i++)if(states[i]<10&&(target<0||states[i]<states[target]))target=i;
 if(target<0)return null;
 inv.count=numericRescueCard(states,target,inv.count);
 inv.used++;
 return target;
}
