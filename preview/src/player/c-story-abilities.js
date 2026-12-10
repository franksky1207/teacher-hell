import {ABILITY_NAMES,assertShape} from './panel.js';
import {validateAbilities} from './direct-abilities.js';
import {applyDelta} from '../numeric/math.js';

// Signed percentages from the approved C table in docs/20. Tests check every row.
export const C_STORY_ABILITY_WEIGHTS=Object.freeze({
 教學能力:Object.freeze({'3-1':19,'3-2':14,'3-3':14,'3-4':18,'1-3':12,'4-1':11,'1-4':5,'8-3':-3,'4-4':-4}),
 班級經營:Object.freeze({'3-1':15,'3-2':12,'3-3':10,'6-1':20,'1-1':10,'1-4':9,'9-3':7,'9-4':7,'6-3':5,'6-2':-5}),
 溝通協調:Object.freeze({'3-1':21,'3-2':9,'1-3':19,'6-1':14,'6-3':10,'8-4':11,'1-2':-8,'6-4':-5,'4-3':3}),
 行政應對:Object.freeze({'3-3':20,'3-2':14,'3-1':10,'3-4':10,'1-1':10,'1-4':9,'8-3':-5,'8-4':6,'11-1':-4,'11-2':4,'7-3':4,'7-4':4}),
 危機處理:Object.freeze({'3-2':21,'3-3':17,'3-4':12,'3-1':10,'1-3':8,'4-2':4,'9-4':10,'1-2':-6,'6-4':-5,'2-2':-5,'2-3':-2}),
 情緒調適:Object.freeze({'3-4':21,'3-2':12,'1-3':11,'1-2':-10,'1-4':6,'4-4':-7,'4-3':4,'2-1':-6,'2-2':-6,'2-3':-4,'2-4':3,'7-1':3,'7-2':-2,'7-4':5}),
});
const teacherCodes=new Set(Object.values(C_STORY_ABILITY_WEIGHTS).flatMap(Object.keys));

export function cStoryAbilityTransition(before,raw){
 validateAbilities(before);
 if(!Array.isArray(raw))throw new TypeError('Teacher story delta list required');
 const deltas=new Map();
 for(const effect of raw){
  assertShape(effect,['code','delta']);
  const {code,delta}=effect;
  if(!teacherCodes.has(code)||deltas.has(code)||!Number.isSafeInteger(delta)||Math.abs(delta)>8)
   throw new RangeError('Invalid or duplicate teacher story delta');
  deltas.set(code,delta);
 }
 const sum=key=>Object.entries(C_STORY_ABILITY_WEIGHTS[key])
  .reduce((n,[code,pct])=>n+pct*(deltas.get(code)??0),0)/100;
 // Integer hundredths until the entire result has been added; then clamp once.
 const requested=Object.fromEntries(ABILITY_NAMES.map(key=>[key,sum(key)]));
 const after=Object.fromEntries(ABILITY_NAMES.map(key=>[key,applyDelta(before[key],requested[key])]));
 return {before:structuredClone(before),requested,after};
}
