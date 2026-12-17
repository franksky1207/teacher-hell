/** Formal entry shared by Worker and game; controls overlay-only barriers at
 * the host, while all durable play/slot/settlement barriers are rechecked here. */
import {isIntegratedDirectCareer} from './phase20-rules.js';
import {nextProgression} from "./progression-core.r-8865a87d3cef0033.js";
import {tgCareerProgress} from "./tg-career-state.r-8865a87d3cef0033.js";
import {pendingSchoolEvent} from "./campus.r-8865a87d3cef0033.js";
import {pendingPanelSettlement} from "./panel-settlement.r-3167398ef2bdbf6b.js";
import {pendingPhase21dNarration} from "./phase21d-narration.r-5dc4b494a07ab653.js";
import {rescueCardInventory} from "./rescue-card-state.r-8865a87d3cef0033.js";
import {rescueCardOptions,rescueCardSupplyOpportunity,rescueReminderDeferred} from "./rescue-card-window.r-8865a87d3cef0033.js";
import {lastJournalRow} from "./history-query.r-3167398ef2bdbf6b.js";
import {PRIVATE_TIME_HISTORY,privateTimeClosed,privateTimeNightId,privateTimeOperationId,privateTimeWindow} from "./private-time-journal.r-8865a87d3cef0033.js";

const K='teacher-hell/world';
const progressionOptions=Object.freeze({enablePCareer:true,enableTGCareer:true,enableP6:true,confirmAftercareBoundary:true});
export function privateTimePending(world){
 const h=world.extensions[K].privateTime&&lastJournalRow(world,PRIVATE_TIME_HISTORY);
 return !!h&&!privateTimeClosed(h.data.phase);
}

export function canRollPrivateTime(world){
 const r=world.extensions[K];
 if(!isIntegratedDirectCareer(world)||!privateTimeWindow(r.plan,world.position))return false;
 const last=r.privateTime&&lastJournalRow(world,PRIVATE_TIME_HISTORY);
 if(last&&(last.at.date===world.position.date||!privateTimeClosed(last.data.phase)))return false;
 const rescue=rescueCardInventory(world);
 if(rescue?.pendingUse||rescue?.supply.pending||rescueCardSupplyOpportunity(world)||
    !rescueReminderDeferred(world)&&rescueCardOptions(world).length||
    pendingPanelSettlement(world)||pendingPhase21dNarration(world)||pendingSchoolEvent(world))return false;
 const tg=tgCareerProgress(world,true);
 if(tg?.action||tg?.blocked)return false;
 const next=nextProgression(world,progressionOptions);
 const ops=next.request?.operations;
 return next.status==='action'&&next.request.calendarContext.kind==='routine'&&
  !next.automaticP&&!next.automaticTG&&!next.weekly&&!next.settlement&&ops?.length===1&&
  ops[0].type==='advance-time'&&ops[0].steps===1&&ops[0].planId===r.plan.id;
}
export function privateTimeRequest(world,type){
 const {identity,position}=world,{revision}=world.extensions[K];
 const nightId=privateTimeNightId(identity.attemptId,position.date,position.slotId);
 return {id:privateTimeOperationId(identity.attemptId,type,nightId,revision),
  attemptId:identity.attemptId,expectedRevision:revision,actorId:identity.playerId,
  preconditions:[],calendarContext:{kind:'routine'},operations:[{type,nightId}]};
}
