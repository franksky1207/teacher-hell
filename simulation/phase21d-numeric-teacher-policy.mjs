/** Four-number direct-state policy with no world, journal or settlement.
 * Exact formulas from src/player/p-state.js; eligibility dates are supplied
 * by the numeric calendar compiler rather than invented here.
 */
export function numericTeacherPolicy(states,kind){
 if(!(states instanceof Float64Array)||states.length!==4||!['holiday','semester'].includes(kind))
  throw new RangeError('Invalid numeric teacher state policy');
 if(states.some(x=>x===0))return false;
 let changed=false;
 for(let i=0;i<4;i++){
  const after=kind==='holiday'?Math.min(100,states[i]+1):Math.max(40,states[i]);
  if(after!==states[i])changed=true;
  states[i]=after;
 }
 return changed;
}
export function numericRescueCard(states,target,cards){
 if(!(states instanceof Float64Array)||states.length!==4||!Number.isInteger(target)||target<0||target>=4||
    !Number.isInteger(cards)||cards<=0||cards>20||
    states.some(x=>x<=0)||states[target]>=10)throw new RangeError('Illegal numeric rescue-card use');
 states[target]=Math.min(100,states[target]+5);
 return cards-1;
}
