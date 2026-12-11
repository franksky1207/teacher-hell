import {hasBalance21D} from '../player/phase21d-balance.js';
/** Read-only player eligibility; the world transaction checks it again. */
import {RESCUE_CARD_LIMIT,rescueCardInventory,rescueCardEligibleStates,rescueCardFinalSlot,lowestRescueState} from './rescue-card-state.js';
import {pendingPanelSettlement} from './panel-settlement.js';
import {pendingSchoolEvent} from './campus.js';
import {pCareerDaySettled} from './p-career-state.js';
import {tgCareerProgress,tgCareerStatus} from './tg-career-state.js';
import {nextProgression} from './progression-core.js';

export function retainRescueDayEnd(world,states=world.numeric.evolution.world.teacherStates){
 return (rescueCardInventory(world)?.count??0)>0&&rescueCardEligibleStates(states).length>0&&rescueCardFinalSlot(world);
}
export function legalRescueDayEnd(world){
 if(!rescueCardFinalSlot(world)||!Object.values(world.numeric.evolution.world.teacherStates??{}).every(x=>x>0))return false;
 const {plan,history}=world.extensions['teacher-hell/world'];
 if(plan.vacation||!history.some(h=>h.type==='slot-complete'&&h.cursor===plan.cursor&&h.at.date===world.position.date&&h.at.slotId===world.position.slotId)||
  pendingPanelSettlement(world)||pendingSchoolEvent(world))return false;
 // A finished last slot alone must not conceal an unplayed reservation
 // from earlier today or a missing draw in a manually prepared command.
 const tg=tgCareerProgress(world,true),date=world.position.date;
 const draw=history.findLast(h=>h.type==='tg-career-draw'&&h.at.date===date);
 if(tg.action||tg.blocked||draw?.data.selected.some(row=>!tgCareerStatus(world,{...row,date}).finished))return false;
 if(!pCareerDaySettled(world))return false;
 const next=nextProgression(world,{enableTGCareer:true,enablePCareer:true,enableP6:true});
 // These are the existing operations that leave the completed day. The
 // normal controller still owns reviews, presentations, school-year work etc.
 return next.status==='action'&&['advance-time','transition-school-year'].includes(next.request.operations[0].type);
}

// Use the original day lock, not the number of stories played or its truncated
// candidate count. A full inventory is deliberately not a supply decision.
export function completedRescueSupplyDay(world){
 const history=world.extensions['teacher-hell/world'].history,date=world.position.date;
 const draw=history.findLast(h=>h.type==='tg-career-draw'&&h.at.date===date);
 if(draw?.data.target!==5||draw.data.selected.length!==5||!legalRescueDayEnd(world))return null;
 const finishes=draw.data.selected.map(row=>{
  const status=tgCareerStatus(world,{...row,date});
  return status.confirmed&&status.finished?history.find(h=>h.type==='tg-career-finish'&&h.eventId===status.eventId)?.id:null;
 });
 return finishes.every(Boolean)?{drawId:draw.id,finishIds:finishes}:null;
}

export function rescueCardSupplyOpportunity(world){
 const inv=rescueCardInventory(world);
 if(!inv||inv.count>=RESCUE_CARD_LIMIT||inv.supply.pending||inv.pendingUse)return null;
 const history=world.extensions['teacher-hell/world'].history,date=world.position.date;
 if(history.some(h=>h.at.date===date&&['rescue-supply-draw','rescue-card-use'].includes(h.type)))return null;
 return completedRescueSupplyDay(world);
}

export function rescueCardOptions(world){
 const inv=rescueCardInventory(world);
 if(!retainRescueDayEnd(world)||inv.supply.pending||inv.pendingUse||!legalRescueDayEnd(world)||rescueCardSupplyOpportunity(world))return [];
 const states=world.numeric.evolution.world.teacherStates;
 if(!hasBalance21D(world))return rescueCardEligibleStates(states);
 if(world.extensions['teacher-hell/world'].history.some(h=>h.at.date===world.position.date&&h.type==='rescue-card-use'))return [];
 return [lowestRescueState(states)];
}
export function automaticRescueTarget(world){
 return hasBalance21D(world)?rescueCardOptions(world)[0]??null:null;
}
