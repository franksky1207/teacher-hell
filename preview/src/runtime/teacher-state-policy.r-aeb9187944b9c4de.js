import {BALANCE_21D,hasBalance21D,openingStates21D} from "../player/phase21d-balance.r-5dc4b494a07ab653.js";
import {RESCUE_CARD_LIMIT,annualRescueAward,annualRescueDay,rescueCardEligibleStates,rescueCardReceiptId,rescueCardFinalSlot,rescueCardInventory,rescueSupplyRoll} from "./rescue-card-state.r-8865a87d3cef0033.js";
import {isIntegratedDirectCareer} from './phase20-rules.js';
import {STATE_NAMES,assertShape} from '../player/panel.js';
import {INITIAL_STATES} from '../player/creation.js';
import {planMode,THREE_YEAR,yearData} from "../calendar/calendar.r-8865a87d3cef0033.js";
import {createId} from "../contracts/foundation.r-3167398ef2bdbf6b.js";
import {tgCareerEventIdentity} from "./tg-career-state.r-aeb9187944b9c4de.js";
import {canonicalData} from "../changes/settlement.r-3167398ef2bdbf6b.js";
import {runtimeCalendarDay} from "./aftercare-calendar.r-8865a87d3cef0033.js";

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
 const balanced=hasBalance21D(world),opening=balanced?openingStates21D(state.plan.career.difficulty):INITIAL_STATES;
 let head=null,legacy=false,balance=RESCUE_CARD_LIMIT,version=1,pendingUse=null,pendingSupply=null,random=null,attempts=0,sawRescue=false;
 const finished=new Map(),dayLocks=new Map(),completedTG=new Map(),supplyDays=new Set(),useDays=new Set(),deferredDays=new Set();
 const same=(a,b)=>canonicalData(a)===canonicalData(b);
 const legalSlot=h=>finished.get(h.cursor)?.date===h.at.date&&finished.get(h.cursor)?.slotId===h.at.slotId&&rescueCardFinalSlot(world,h.at,h.cursor,h.order);
 const ownerOp=(h,owner)=>{
  const req=owner&&JSON.parse(owner.request);
  need(h.eventId===null&&h.stageId===null&&!h.factIds.length&&req?.actorId===world.identity.playerId&&
   req.calendarContext?.kind==='routine'&&req.operations?.length===1&&req.operations[0].type===h.type&&
   owner.historyIds.length===1&&owner.historyIds[0]===h.id&&!owner.draws.length,'unowned rescue card event');
  return req.operations[0];
 };
 const five=h=>{
  const draw=dayLocks.get(h.at.date);
  if(draw?.data.target!==5||draw.data.selected.length!==5)return null;
  const identity={...world.identity,attemptId:draw.attemptId};
  const ids=draw.data.selected.map(row=>completedTG.get(tgCareerEventIdentity({identity},{...row,date:draw.at.date}).eventId));
  return ids.every(Boolean)?{drawId:draw.id,finishIds:ids}:null;
 };
 const contexts=new Map(),annualDays=new Set(),rowsById=balanced?new Map(state.history.map(h=>[h.id,h])):null;let awardDue=null;
 const settle=(transition,{adopting=false}={})=>{
  if(!transition)return;
  if(transition.version===1){need(!head,'legacy state write after direct adoption');legacy=true;return;}
  if(adopting)need(!head,'duplicate state adoption');
  else need(!legacy||head,'legacy states require a committed adoption');
  if(!adopting)need(eq(transition.before,head??opening),'teacher state chain mismatch');
  head=transition.after;
 };
 for(const h of state.history){
  const operationKey=key(h.attemptId,h.operationId);
  if(awardDue)need(h.type==='rescue-annual-award'&&h.at.date===awardDue.at.date&&h.cursor===awardDue.cursor,'Missing annual card award on opening');
  if(h.type==='time'&&annualRescueDay(world,h.at,h.cursor,h.order)&&!annualDays.has(h.at.date))awardDue=h;
  if(h.type==='slot-complete')finished.set(h.cursor,h.at);
  if(h.type==='tg-career-draw')dayLocks.set(h.at.date,h);
  if(h.type==='tg-career-finish')completedTG.set(h.eventId,h.id);
  if(pendingUse||pendingSupply)need(h.type===(pendingUse?'rescue-card-ack':'rescue-supply-ack'),'pending card presentation was bypassed');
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
   need(JSON.parse(receipt.request).operation.difficulty===(balanced&&kind==='semester'?state.plan.career.difficulty:undefined),'Wrong semester balance policy');
   const context=contexts.get(operationKey);
   if(kind==='adopt')need(owner.historyIds[0]===h.id,'adoption must be before the first new operation');
   else if(kind==='holiday'){
    const day=runtimeCalendarDay(world,h.at.date,h.cursor,h.order);
    const request=JSON.parse(owner.request);
    const departure=balanced&&legalSlot(h)&&request.operations.some(op=>['advance-time','transition-school-year','school-action','campus','aftercare-week'].includes(op.type))&&
      owner.historyIds.slice(owner.historyIds.indexOf(h.id)+1).some(id=>{
       const later=rowsById.get(id);return later?.type==='time'||later?.type==='year-transition';
      });
    need((balanced?departure:context?.['slot-complete']?.cursor===h.cursor)&&generalRecoveryDay(day)&&day.slots.at(-1)?.id===h.at.slotId,'holiday outside end of legal ordinary holiday');
   }else need(stateOpening('winter',h.at.date,state.plan.calendarVersion)&&context?.['semester-review-read']?.cursor===h.cursor||
    stateOpening('summer',h.at.date,state.plan.calendarVersion)&&context?.time?.cursor===h.cursor&&
    runtimeCalendarDay(world,h.at.date,h.cursor,h.order).slots[0]?.id===h.at.slotId,'semester floor outside opening');
   need(kind==='adopt'||STATE_NAMES.every(k=>receipt.teacherStatePolicy.before[k]>0),'cannot recover after a zero state');
   settle(receipt.teacherStatePolicy,{adopting:kind==='adopt'});used.add(identity);owned.add(receiptKey);
  }else if(h.type==='rescue-annual-award'){
   const award=annualRescueAward(balance);
   need(awardDue&&awardDue.operationId===h.operationId&&awardDue.attemptId===h.attemptId&&h.eventId===null&&h.stageId===null&&!h.factIds.length&&
    same(h.data,award),'Invalid annual rescue card award');
   annualDays.add(h.at.date);awardDue=null;balance=award.afterCount;sawRescue=true;
  }else if(h.type==='rescue-supply-draw'){
   const owner=commits.get(operationKey),op=ownerOp(h,owner),evidence=five(h);
   const roll=rescueSupplyRoll(world.identity.careerId,random,attempts);
   const resultId=createId('effect',[h.attemptId,h.operationId,h.type]);
   need(Object.keys(op).length===1&&!owner.numericReceiptIds.length&&
    legalSlot(h)&&evidence&&balance<RESCUE_CARD_LIMIT&&!useDays.has(h.at.date)&&!supplyDays.has(h.at.date)&&
    STATE_NAMES.every(k=>(head??opening)[k]>0)&&
    same(h.data,{resultId,...evidence,...roll,beforeCount:balance,afterCount:balance+Number(roll.success)}),
    'invalid rescue card supply');
   balance=h.data.afterCount;version=2;attempts++;random=roll.randomAfter;pendingSupply=h.data;
   supplyDays.add(h.at.date);sawRescue=true;
  }else if(['rescue-card-ack','rescue-supply-ack'].includes(h.type)){
   const owner=commits.get(operationKey),op=ownerOp(h,owner),pending=h.type==='rescue-card-ack'?pendingUse:pendingSupply;
   need(pending&&legalSlot(h)&&!owner.numericReceiptIds.length&&Object.keys(op).length===2&&
    op.resultId===pending.resultId&&same(h.data,{resultId:pending.resultId}),'invalid rescue card presentation acknowledgment');
   if(h.type==='rescue-card-ack')pendingUse=null;else pendingSupply=null;
  }else if(h.type==='rescue-reminder-defer'){
   const owner=commits.get(operationKey),op=ownerOp(h,owner);
   need(balanced&&legalSlot(h)&&balance>0&&!deferredDays.has(h.at.date)&&Object.keys(op).length===1&&
    !owner.numericReceiptIds.length&&same(h.data,{})&&rescueCardEligibleStates(head??opening).length>0&&
    (balance===RESCUE_CARD_LIMIT||supplyDays.has(h.at.date)||useDays.has(h.at.date)||!five(h)),
    'invalid rescue reminder dismissal');
   deferredDays.add(h.at.date);
  }else if(h.type==='rescue-card-use'){
   const {state,beforeCount,afterCount,receiptId,presentation}=h.data,owner=commits.get(operationKey),op=ownerOp(h,owner),
    receiptKey=key(h.attemptId,receiptId),receipt=receipts.get(receiptKey);
   need((presentation===2?Object.keys(h.data).length===5:version===1&&Object.keys(h.data).length===4)&&
    Object.keys(op).length===2&&op.state===state&&owner.numericReceiptIds.length===1&&
    owner.numericReceiptIds[0]===receiptId&&receiptId===rescueCardReceiptId(h.attemptId,h.operationId)&&
    receipt?.date===h.at.date&&receipt.rescueCardState?.state===state&&!owned.has(receiptKey)&&legalSlot(h)&&
    beforeCount===balance&&beforeCount>0&&afterCount===beforeCount-1&&
    (presentation!==2||balance===RESCUE_CARD_LIMIT||supplyDays.has(h.at.date)||useDays.has(h.at.date)||!five(h)),
    'unowned or invalid rescue card use');
   need(JSON.parse(receipt.request).operation.balance===(balanced?BALANCE_21D:undefined),'Wrong rescue card recovery policy');
   if(presentation===2){
    version=2;pendingUse={resultId:receiptId,state,before:receipt.rescueCardState.before[state],after:receipt.rescueCardState.after[state]};
   }
   balance=afterCount;useDays.add(h.at.date);sawRescue=true;
   settle(receipt.rescueCardState);owned.add(receiptKey);
  }else if(h.type==='effect'||h.type==='p-career-complete'){
   const id=h.type==='effect'?h.data.numericReceiptId:h.data.receiptId;
   if(id){
    const receipt=receipts.get(key(h.attemptId,id)),transition=receipt?.pTeacherState??receipt?.tgTeacherState;
    if(transition&&transition.version>=2)need(JSON.parse(receipt.request).operation.balance===(balanced?BALANCE_21D:undefined),'Wrong story balance policy');
    settle(transition);
   }
  }
 }
 need(!awardDue,'Missing annual card award');
 const inventory=rescueCardInventory(world);
 if(Object.hasOwn(world.extensions,'teacher-hell/rescue-cards')){
  assertShape(inventory,['version','count','supply','pendingUse']);
  need(isIntegratedDirectCareer(world)&&same(inventory,{version,count:balance,supply:{attempts,random,pending:pendingSupply},pendingUse}),
    'Invalid rescue card inventory or history balance');
 }else need(!sawRescue,'Rescue card history requires an inventory');
 for(const [id,receipt] of receipts)if(receipt.teacherStatePolicy||receipt.rescueCardState)need(owned.has(id),'unlinked teacher state receipt');
 if(current)need(eq(current,head??opening),'teacher states differ from transaction history');
 else need(!head,'direct teacher states missing from world');
 return owned;
}
