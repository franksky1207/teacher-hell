/** Project an already persisted P or school transaction. Read markers are
 * appended to the same journal and cannot change numbers or advance time. */
import {visiblePanelChanges} from '../player/panel-display.js';
import {ABILITY_NAMES,STATE_NAMES,assertShape} from '../player/panel.js';
import {canonicalData} from '../changes/settlement.js';
import {createId} from '../contracts/foundation.js';

const rt=w=>w.extensions['teacher-hell/world'];
const need=(ok,msg)=>{if(!ok)throw Object.assign(new RangeError(msg),{code:'PANEL_SETTLEMENT'});};
const readType='panel-settlement-read',recordType='panel-settlement-record';
const panelNames=[...ABILITY_NAMES,...STATE_NAMES];
const receiptKey=(attempt,id)=>JSON.stringify([attempt,id]);
const schoolOperations=new Set(['campus','school-action','advance-time','school','academic','institution-tick','aftercare-week','transition-school-year','settle-school-year','read-semester-review']);
export function capturesSchoolPanel(command){
 return command.operations.some(op=>schoolOperations.has(op.type))&&!command.operations.some(op=>['story','p-complete'].includes(op.type));
}
export const formalPanelSnapshot=panel=>Object.fromEntries(panelNames.map(key=>[key,panel[key]]));
const schoolId=(attempt,command)=>createId('settlement',[attempt,command,'visible-panel']);
export function schoolPanelRecord(w,command,before,after){
 const start=formalPanelSnapshot(before),end=formalPanelSnapshot(after);
 if(!visiblePanelChanges(start,end).length)return null;
 return {receiptId:schoolId(w.identity.attemptId,command.id),before:start,after:end};
}
function changesFromP(receipt){
 const actual=receipt?.pTeacherState;
 return actual?visiblePanelChanges(actual.before,actual.after):[];
}
function visibleRecord(entry,findReceipt){
 if(entry.type===recordType||entry.type==='tg-career-finish')return {receiptId:entry.data.receiptId,changes:visiblePanelChanges(entry.data.before,entry.data.after)};
 if(entry.type==='p-career-complete'&&entry.data.receiptId!==null)
  return {receiptId:entry.data.receiptId,changes:changesFromP(findReceipt(entry.attemptId,entry.data.receiptId))};
 return null;
}

export function pendingPanelSettlement(w){
 const runtime=rt(w);
 const read=new Set(runtime.history.filter(h=>h.type===readType).map(h=>h.data.receiptId));
 const receipts=new Map(w.numeric.receipts.map(r=>[r.id,r]));
 for(const h of runtime.history){
  if(h.attemptId!==w.identity.attemptId||!h.data?.receiptId||read.has(h.data.receiptId))continue;
  const record=visibleRecord(h,(_,id)=>receipts.get(id));
  if(record?.changes.length)return record;
 }
 return null;
}

export function panelSettlementReadRecord(w,op){
 assertShape(op,['type','receiptId']);
 const pending=pendingPanelSettlement(w);
 need(pending?.receiptId===op.receiptId,'結算尚未完成、沒有可見變化，或已閱讀');
 return {receiptId:pending.receiptId};
}

export function validatePanelSettlementReads(w,commits,receipts){
 const byId=new Map(),registered=new Set();
 for(const h of rt(w).history){
  if(h.type===recordType){
   assertShape(h.data,['receiptId','before','after']);
   const key=receiptKey(h.attemptId,h.operationId),owner=commits.get(key),request=owner&&JSON.parse(owner.request);
   need(w.extensions['teacher-hell/world'].plan.validation==='fixed-calendar-v2'&&h.data.receiptId===schoolId(h.attemptId,h.operationId)&&
    owner?.historyIds.at(-1)===h.id&&request.actorId===w.identity.playerId&&capturesSchoolPanel(request)&&
    h.eventId===null&&h.stageId===null&&h.factIds.length===0&&!registered.has(key),'校務面板結算不屬於成功保存的校務交易');
   for(const panel of [h.data.before,h.data.after]){
    assertShape(panel,panelNames);
    need(Object.values(panel).every(n=>Number.isFinite(n)&&n>=0&&n<=100),'校務面板數值超出界限');
   }
   need(visiblePanelChanges(h.data.before,h.data.after).length,'沒有可見變化不得產生結算提示');
   registered.add(key);
  }
  const shown=visibleRecord(h,(attempt,id)=>receipts.get(receiptKey(attempt,id)));
  if(shown?.changes.length){
   if(!byId.has(h.attemptId))byId.set(h.attemptId,[]);
   byId.get(h.attemptId).push(shown.receiptId);
  }
  if(h.type!==readType)continue;
  assertShape(h.data,['receiptId']);
  const owner=commits.get(receiptKey(h.attemptId,h.operationId)),request=owner&&JSON.parse(owner.request);
  need(h.eventId===null&&h.stageId===null&&h.factIds.length===0&&owner?.historyIds.length===1&&owner.numericReceiptIds.length===0&&owner.draws.length===0&&
   request.actorId===w.identity.playerId&&request.calendarContext?.kind==='routine'&&
   canonicalData(request.operations)===canonicalData([{type:readType,receiptId:h.data.receiptId}]),'結算已讀缺少獨立的合法交易');
  need(byId.get(h.attemptId)?.shift()===h.data.receiptId,'結算已讀重複或沒有已保存的可見數值變化');
 }
}
