import {automaticRescueTarget} from './rescue-card-window.js';
import {progressionContext as baseContext,planProgression as basePlan} from './progression-core.js';

/** Add the 21-D day-end action after the base calendar has found a legal departure.
 * Rescue eligibility itself consults only the base plan, not this wrapper. */
export function progressionContext(world,options){
 const context=baseContext(world,options);
 return {...context,automaticRescueState:automaticRescueTarget(world)};
}
export function planProgression(context,options){
 const next=basePlan(context,options);
 if(context.automaticRescueState&&next.status==='action'&&
    ['advance-time','transition-school-year'].includes(next.request.operations[0].type))
  return {...next,automaticRescue:true,label:'結算救命卡',request:{...next.request,operations:[{type:'rescue-card-use',state:context.automaticRescueState}]}};
 return next;
}
export const nextProgression=(world,options)=>planProgression(progressionContext(world,options),options);
