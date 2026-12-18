/** Live authoritative eligibility; UI ownership/visibility and ordinary presentation
 * are verified separately by the existing host controller. */
import {isIntegratedDirectCareer} from './phase20-rules.js';
import {nextProgression} from "./progression-core.r-aeb9187944b9c4de.js";
import {pendingSchoolEvent} from "./campus.r-aeb9187944b9c4de.js";
import {pendingPanelSettlement} from "./panel-settlement.r-3167398ef2bdbf6b.js";
import {pendingPhase21dNarration} from "./phase21d-narration.r-5dc4b494a07ab653.js";
import {rescueCardInventory} from "./rescue-card-state.r-8865a87d3cef0033.js";
import {rescueCardOptions,rescueCardSupplyOpportunity,rescueReminderDeferred} from "./rescue-card-window.r-aeb9187944b9c4de.js";
import {privateTimePending} from "./private-time.r-aeb9187944b9c4de.js";
import {journalRows} from "./history-query.r-3167398ef2bdbf6b.js";
import {appearanceWindow,studentAppearanceRoster,studentAppearanceCurrent,studentAppearanceState,studentAppearancePending,studentAppearanceUnit,studentAppearanceOperationId} from "./student-appearance-journal.r-46636d3fc51078bd.js";
export {studentAppearanceCurrent,studentAppearanceState,studentAppearancePending,studentAppearanceUnit} from "./student-appearance-journal.r-46636d3fc51078bd.js";
const K='teacher-hell/world';
const options=Object.freeze({enablePCareer:true,enableTGCareer:true,enableP6:true,confirmAftercareBoundary:true});
export function studentAppearanceOpportunity(w){
 if(!isIntegratedDirectCareer(w))return null;
 const current=studentAppearanceCurrent(w);
 if(current?.phase==='reserved'||current?.phase==='displayed')return current;
 const r=w.extensions[K],unit=studentAppearanceUnit(r.plan,w.position.date);
 if(!unit||privateTimePending(w))return null;
 if(current?.unitKey===unit.unitKey&&!(current.phase==='cancelled'&&current.reason==='departed'&&!current.wasDisplayed))return null;
 const state=studentAppearanceState(w),at=appearanceWindow(w,state,w.position,w.identity.attemptId,journalRows(w,w.position.date,'date'),studentAppearanceRoster(w));
 if(!at)return null;
 const rescue=rescueCardInventory(w);
 if(rescue?.pendingUse||rescue?.supply.pending||rescueCardSupplyOpportunity(w)||
    !rescueReminderDeferred(w)&&rescueCardOptions(w).length||
    pendingPanelSettlement(w)||pendingPhase21dNarration(w)||pendingSchoolEvent(w))return null;
 const next=nextProgression(w,options),op=next.request?.operations?.[0];
 if(next.status!=='action'||next.request?.calendarContext.kind!=='routine'||next.automaticP||next.automaticTG||next.weekly||next.settlement)return null;
 if(at.mode==='daytime'){
  if(next.request.operations.length!==1||op?.type!=='school-action'||!['automatic','rest','routine','supervise'].includes(op.activity))return null;
 }else {
  const ops=next.request.operations;
  const advance=ops.length===1&&op?.type==='advance-time'&&op.planId===r.plan.id&&op.steps===1;
  // An unconfigured week lets the player choose fast-forward before the
  // underlying slot is closed. Show at that legal departure edge without
  // forcing a new confirmation or consuming the configuration choice.
  const weekDeparture=at.mode==='week-end'&&!r.plan.vacation&&(
   ops.length===1&&(op?.type==='school-action'&&['rest','automatic','routine','supervise'].includes(op.activity)||op?.type==='finish-slot'&&op.completedActivityIds.length===0)||
   ops.length===2&&op?.type==='campus'&&op.activity==='rest'&&ops[1].type==='finish-slot'&&ops[1].completedActivityIds.length===0);
  const schoolYearEdge=at.mode==='week-end'&&ops.length===1&&op?.type==='transition-school-year';
  if(!advance&&!weekDeparture&&!schoolYearEdge)return null;
 }
 return at;
}
export function studentAppearanceRequest(w,type,{reason}={}){
 const {identity,position}=w,{revision,plan}=w.extensions[K];
 const unitKey=studentAppearanceUnit(plan,position.date)?.unitKey;
 if(!unitKey)throw new RangeError('Not an appearance unit');
 return {id:studentAppearanceOperationId(identity.attemptId,type,unitKey,revision),
  attemptId:identity.attemptId,expectedRevision:revision,actorId:identity.playerId,
  preconditions:[],calendarContext:{kind:'routine'},operations:[{type,unitKey,...(type==='p29-cancel'?{reason}:{})}]};
}
