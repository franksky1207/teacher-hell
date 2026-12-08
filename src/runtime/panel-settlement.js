/** P visibility is derived from its actual, already-persisted settlement.
 * A read marker never re-applies a numerical operation or controls the clock. */
import {visiblePanelChanges} from '../player/panel-display.js';
import {assertShape} from '../player/panel.js';
import {canonicalData} from '../changes/settlement.js';

const rt=w=>w.extensions['teacher-hell/world'];
const need=(ok,msg)=>{if(!ok)throw Object.assign(new RangeError(msg),{code:'PANEL_SETTLEMENT'});};
const readType='panel-settlement-read';
const receiptKey=(attempt,id)=>JSON.stringify([attempt,id]);
function changesFrom(receipt){
 const actual=receipt?.pTeacherState;
 return actual?visiblePanelChanges(actual.before,actual.after):[];
}

export function pendingPanelSettlement(w){
 const runtime=rt(w);
 const read=new Set(runtime.history.filter(h=>h.type===readType).map(h=>h.data.receiptId));
 const done=runtime.history.find(h=>h.type==='p-career-complete'&&h.data.receiptId!==null&&!read.has(h.data.receiptId)&&h.attemptId===w.identity.attemptId&&
  changesFrom(w.numeric.receipts.find(r=>r.id===h.data.receiptId)).length);
 if(!done)return null;
 return {receiptId:done.data.receiptId,changes:changesFrom(w.numeric.receipts.find(r=>r.id===done.data.receiptId))};
}

export function panelSettlementReadRecord(w,op){
 assertShape(op,['type','receiptId']);
 const pending=pendingPanelSettlement(w);
 need(pending?.receiptId===op.receiptId,'結算尚未完成、沒有可見變化，或已閱讀');
 return {receiptId:pending.receiptId};
}

export function validatePanelSettlementReads(w,commits,receipts){
 const pending=[],byId=new Map();
 for(const h of rt(w).history){
  if(h.type==='p-career-complete'&&changesFrom(receipts.get(receiptKey(h.attemptId,h.data.receiptId))).length){
   if(!byId.has(h.attemptId))byId.set(h.attemptId,[]);
   byId.get(h.attemptId).push(h.data.receiptId);
  }
  if(h.type!==readType)continue;
  assertShape(h.data,['receiptId']);
  const owner=commits.get(receiptKey(h.attemptId,h.operationId)),request=owner&&JSON.parse(owner.request);
  need(h.eventId===null&&h.stageId===null&&h.factIds.length===0&&owner?.historyIds.length===1&&owner.numericReceiptIds.length===0&&owner.draws.length===0&&
   request.actorId===w.identity.playerId&&request.calendarContext?.kind==='routine'&&
   canonicalData(request.operations)===canonicalData([{type:readType,receiptId:h.data.receiptId}]),'結算已讀缺少獨立的合法交易');
  const queue=byId.get(h.attemptId)??pending;
  need(queue.shift()===h.data.receiptId,'結算已讀重複或沒有已保存的可見數值變化');
 }
}
