import {BALANCE_21D,FLOOR_21D} from "./phase21d-balance.r-5dc4b494a07ab653.js";
import {validateAbilities} from './direct-abilities.js';
/** V1 offset transitions below exist only to validate historical receipts, not
 * to compute new formal outcomes. V2 direct transitions are defined separately
 * at the end of this module. */
import {assertShape,ABILITY_NAMES,STATE_NAMES} from './panel.js';
import {applyDelta,inRange} from '../numeric/math.js';
export const P_STATE_VERSION=1;
export const zeroPOffset=()=>Object.fromEntries(STATE_NAMES.map(k=>[k,0]));
export function validatePTeacherDelta(category,raw){
 assertShape(raw,STATE_NAMES);
 if(!['P3','P4','P5'].includes(category))throw new RangeError('Category has no P story settlement');
 const values=STATE_NAMES.map(k=>raw[k]),max=category==='P4'?2:4;
 if(!values.every(value=>Number.isInteger(value)&&value>=-1&&value<=max)||values.reduce((a,b)=>a+b,0)!==(category==='P4'?0:8)||(category!=='P5'&&values.filter(value=>value===0).length>1))throw new RangeError('Invalid raw P teacher state values');
 return raw;
}
export function validatePTeacherOffset(offset){
 assertShape(offset,STATE_NAMES);
 for(const name of STATE_NAMES)inRange(offset[name],-100,100);
 return offset;
}
export function validatePTeacherState(state){
 assertShape(state,['version','offset']);
 if(state.version!==P_STATE_VERSION)throw new RangeError('Unknown P teacher state version');
 return validatePTeacherOffset(state.offset);
}
export function pTeacherTransition(category,raw,base,previousOffset){
 validatePTeacherDelta(category,raw);
 return teacherStateTransition(raw,base,previousOffset);
}
export function validateTgTeacherDelta(storyType,raw){
 assertShape(raw,STATE_NAMES);
 const values=STATE_NAMES.map(name=>raw[name]);
 if(!['T','G'].includes(storyType)||values.some(v=>!Number.isInteger(v)||Math.abs(v)>(storyType==='T'?6:2)))
  throw new RangeError('Invalid T/G teacher state values');
 if(storyType==='G'&&![-3,-2,-1].includes(values.reduce((a,b)=>a+b,0)))
  throw new RangeError('Invalid G direct-state total');
 return raw;
}
export function tgTeacherTransition(storyType,raw,base,previousOffset){
 validateTgTeacherDelta(storyType,raw);
 return teacherStateTransition(raw,base,previousOffset);
}
function teacherStateTransition(raw,base,previousOffset){
 validatePTeacherOffset(previousOffset);
 assertShape(base,STATE_NAMES);for(const name of STATE_NAMES)inRange(base[name],0,100);
 const before={},after={},offset={};
 for(const name of STATE_NAMES){
  before[name]=Math.min(100,Math.max(0,base[name]+previousOffset[name]));
  after[name]=applyDelta(before[name],raw[name]);
  offset[name]=after[name]-base[name];
 }
 return {version:P_STATE_VERSION,base,previousOffset,before,after,offset};
}

// Independent authoritative points in the numerical world's persisted envelope.
export function validateTeacherStates(values){
 assertShape(values,STATE_NAMES);
 for(const name of STATE_NAMES)inRange(values[name],0,100);
 return values;
}
export function directTeacherTransition(raw,before){
 validateTeacherStates(before);assertShape(raw,STATE_NAMES);
 return {version:2,before:structuredClone(before),after:Object.fromEntries(STATE_NAMES.map(k=>[k,applyDelta(before[k],raw[k])]))};
}
export function storyAbilityAverage(abilities){
 validateAbilities(abilities);
 return ABILITY_NAMES.reduce((sum,k)=>sum+abilities[k],0)/6;
}
/** V3 records the formula inputs and the pre-clamp delta. Existing receipts
 * keep their original V1 offset or V2 direct (unscaled) interpretation. */
export function scaledStoryStateTransition(raw,before,abilityAverage,balance){
 inRange(abilityAverage,0,100);validateTeacherStates(before);assertShape(raw,STATE_NAMES);
 const negative=1+((balance===BALANCE_21D?98:60)-abilityAverage)/200,positive=1+(abilityAverage-60)/400;
 const scaled=Object.fromEntries(STATE_NAMES.map(k=>[k,raw[k]===0?0:raw[k]*(raw[k]<0?negative:positive)]));
 return {...directTeacherTransition(scaled,before),version:3,abilityAverage,negative,positive,scaled};
}
export function teacherPolicyTransition(kind,before,difficulty){
 validateTeacherStates(before);
 if(!['adopt','holiday','semester'].includes(kind))throw new RangeError('Unknown teacher state policy');
 return {version:2,before:structuredClone(before),after:Object.fromEntries(STATE_NAMES.map(k=>[k,
  kind==='adopt'||STATE_NAMES.some(n=>before[n]===0)?before[k]:kind==='holiday'?applyDelta(before[k],1):Math.max(FLOOR_21D[difficulty]??40,before[k])]))};
}

/** Independent direct effect, never passed through the story multiplier. */
export function rescueCardTransition(state,before,balance){
 validateTeacherStates(before);
 if(!STATE_NAMES.includes(state)||STATE_NAMES.some(k=>before[k]===0)||before[state]>=10)
  throw new RangeError('Rescue cards require all states above zero and the target below 10');
 return {...directTeacherTransition(Object.fromEntries(STATE_NAMES.map(k=>[k,k===state?(balance===BALANCE_21D?6:5):0])),before),state};
}
