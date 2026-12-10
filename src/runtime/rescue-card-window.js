/** Read-only player eligibility; the world transaction checks it again. */
import {rescueCardInventory,rescueCardEligibleStates,rescueCardFinalSlot} from './rescue-card-state.js';
import {pendingPanelSettlement} from './panel-settlement.js';
import {pendingSchoolEvent} from './campus.js';
import {pCareerDaySettled} from './p-career-state.js';
import {tgCareerProgress,tgCareerStatus} from './tg-career-state.js';
import {nextProgression} from './progression.js';

export function retainRescueDayEnd(world,states=world.numeric.evolution.world.teacherStates){
 return (rescueCardInventory(world)?.count??0)>0&&rescueCardEligibleStates(states).length>0&&rescueCardFinalSlot(world);
}
export function rescueCardOptions(world){
 if(!retainRescueDayEnd(world))return [];
 const {plan,history}=world.extensions['teacher-hell/world'];
 if(plan.vacation||!history.some(h=>h.type==='slot-complete'&&h.cursor===plan.cursor&&h.at.date===world.position.date&&h.at.slotId===world.position.slotId)||
  pendingPanelSettlement(world)||pendingSchoolEvent(world))return [];
 // A finished last slot alone must not conceal an unplayed reservation
 // from earlier today or a missing draw in a manually prepared command.
 const tg=tgCareerProgress(world,true),date=world.position.date;
 const draw=history.findLast(h=>h.type==='tg-career-draw'&&h.at.date===date);
 if(tg.action||tg.blocked||draw?.data.selected.some(row=>!tgCareerStatus(world,{...row,date}).finished))return [];
 if(!pCareerDaySettled(world))return [];
 const next=nextProgression(world,{enableTGCareer:true,enablePCareer:true,enableP6:true});
 // These are the existing operations that leave the completed day. The
 // normal controller still owns reviews, presentations, school-year work etc.
 return next.status==='action'&&['advance-time','transition-school-year'].includes(next.request.operations[0].type)?
  rescueCardEligibleStates(world.numeric.evolution.world.teacherStates):[];
}
