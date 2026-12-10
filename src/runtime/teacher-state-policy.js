import {RESCUE_CARD_LIMIT,rescueCardReceiptId,rescueCardFinalSlot,validateRescueCardInventory} from './rescue-card-state.js';
import {STATE_NAMES} from '../player/panel.js';
import {INITIAL_STATES} from '../player/creation.js';
import {planMode,THREE_YEAR,yearData} from '../calendar/calendar.js';
import {createId} from '../contracts/foundation.js';
import {runtimeCalendarDay} from './aftercare-calendar.js';

const need=(ok,msg)=>{if(!ok)throw new RangeError(msg);};

export function directStateCareer(world){
 const plan=world.extensions['teacher-hell/world'].plan;
 return plan.validation==='fixed-calendar-v2'&&planMode(plan)===THREE_YEAR;
}
export function generalRecoveryDay(day){
 return ['weekend','holiday'].includes(day.kind)&&!day.exam&&!day.finalReview&&!day.slots.some(slot=>slot.protected);
}
export const finalHolidaySlot=world=>{
 if(!directStateCareer(world))return false;
 const day=runtimeCalendarDay(world);
 return generalRecoveryDay(day)&&world.position.slotId===day.slots.at(-1)?.id;
};
export function stateOpening(kind,date,version){
 const y=yearData(Number(date.slice(0,4)),version);
 return kind==='summer'?date===y.summerCamp:date===y.winterFinal;
}
export const teacherStatePolicyId=(attempt,command,kind,date)=>createId('effect',[attempt,command,'teacher-state-policy',kind,date]);

/** The ordered, successful world commits own the complete state transition chain.
 * Retry retains exactly the opening checkpoint's effective ledger prefix. */
export function validateTeacherStateHistory(world,commits,receipts){
 const state=world.extensions['teacher-hell/world'],school=world.numeric.evolution.world;
 const key=(attempt,id)=>JSON.stringify([attempt,id]),owned=new Set(),used=new Set(),current=school.teacherStates;
 const eq=(a,b)=>!!a&&!!b&&STATE_NAMES.every(k=>a[k]===b[k]);
 let head=null,legacy=false,uses=0;const finished=new Map();
 const contexts=new Map();
 const settle=(transition,{adopting=false}={})=>{
  if(!transition)return;
  if(transition.version===1){need(!head,'legacy state write after direct adoption');legacy=true;return;}
  if(adopting)need(!head,'duplicate state adoption');
  else need(!legacy||head,'legacy states require a committed adoption');
  if(!adopting)need(eq(transition.before,head??INITIAL_STATES),'teacher state chain mismatch');
  head=transition.after;
 };
 for(const h of state.history){
  const operationKey=key(h.attemptId,h.operationId);
  if(h.type==='slot-complete')finished.set(h.cursor,h.at);
  if(h.type==='slot-complete'||h.type==='time'||h.type==='semester-review-read'){
   const context=contexts.get(operationKey)??{};
   context[h.type]=h;contexts.set(operationKey,context);
  }
  if(h.type==='teacher-state-policy'){
   const {kind,receiptId}=h.data,owner=commits.get(operationKey),receiptKey=key(h.attemptId,receiptId),receipt=receipts.get(receiptKey);
   const identity=kind==='adopt'?'adopt':kind+':'+h.at.date;
   need(directStateCareer(world)&&Object.keys(h.data).length===2&&h.eventId===null&&h.stageId===null&&!h.factIds.length&&
    !used.has(identity)&&owner?.numericReceiptIds.includes(receiptId)&&receiptId===teacherStatePolicyId(h.attemptId,h.operationId,kind,h.at.date)&&
    receipt?.date===h.at.date&&JSON.parse(receipt.request).operation.kind===kind&&receipt.teacherStatePolicy,'unowned teacher state policy');
   const context=contexts.get(operationKey);
   if(kind==='adopt')need(owner.historyIds[0]===h.id,'adoption must be before the first new operation');
   else if(kind==='holiday'){
    const day=runtimeCalendarDay(world,h.at.date,h.cursor,h.order);
    need(context?.['slot-complete']?.cursor===h.cursor&&generalRecoveryDay(day)&&day.slots.at(-1)?.id===h.at.slotId,'holiday outside end of legal ordinary holiday');
   }else need(stateOpening('winter',h.at.date,state.plan.calendarVersion)&&context?.['semester-review-read']?.cursor===h.cursor||
    stateOpening('summer',h.at.date,state.plan.calendarVersion)&&context?.time?.cursor===h.cursor&&
    runtimeCalendarDay(world,h.at.date,h.cursor,h.order).slots[0]?.id===h.at.slotId,'semester floor outside opening');
   need(kind==='adopt'||STATE_NAMES.every(k=>receipt.teacherStatePolicy.before[k]>0),'cannot recover after a zero state');
   settle(receipt.teacherStatePolicy,{adopting:kind==='adopt'});used.add(identity);owned.add(receiptKey);
  }else if(h.type==='rescue-card-use'){
   const {state,beforeCount,afterCount,receiptId}=h.data,owner=commits.get(operationKey),
    req=owner&&JSON.parse(owner.request),receiptKey=key(h.attemptId,receiptId),receipt=receipts.get(receiptKey);
   need(Object.keys(h.data).length===4&&h.eventId===null&&h.stageId===null&&!h.factIds.length&&
    req?.actorId===world.identity.playerId&&req.calendarContext?.kind==='routine'&&
    req.operations?.length===1&&req.operations[0].type==='rescue-card-use'&&
    Object.keys(req.operations[0]).length===2&&req.operations[0].state===state&&
    owner.historyIds.length===1&&owner.numericReceiptIds.length===1&&!owner.draws.length&&
    owner.numericReceiptIds[0]===receiptId&&receiptId===rescueCardReceiptId(h.attemptId,h.operationId)&&
    receipt?.date===h.at.date&&receipt.rescueCardState?.state===state&&!owned.has(receiptKey)&&
    finished.get(h.cursor)?.date===h.at.date&&finished.get(h.cursor)?.slotId===h.at.slotId&&rescueCardFinalSlot(world,h.at,h.cursor,h.order)&&
    beforeCount===RESCUE_CARD_LIMIT-uses&&beforeCount>0&&afterCount===beforeCount-1,'unowned or invalid rescue card use');
   settle(receipt.rescueCardState);owned.add(receiptKey);uses++;
  }else if(h.type==='effect'||h.type==='p-career-complete'){
   const id=h.type==='effect'?h.data.numericReceiptId:h.data.receiptId;
   if(id){const receipt=receipts.get(key(h.attemptId,id));settle(receipt?.pTeacherState??receipt?.tgTeacherState);}
  }
 }
 validateRescueCardInventory(world,uses);
 for(const [id,receipt] of receipts)if(receipt.teacherStatePolicy||receipt.rescueCardState)need(owned.has(id),'unlinked teacher state receipt');
 if(current)need(eq(current,head??INITIAL_STATES),'teacher states differ from transaction history');
 else need(!head,'direct teacher states missing from world');
 return owned;
}
