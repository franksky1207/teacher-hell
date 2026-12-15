import {lastJournalRow} from "./history-query.r-3167398ef2bdbf6b.js";
import {isIntegratedDirectCareer} from './phase20-rules.js';
import {assertShape} from '../player/panel.js';

export const PHASE20_AVG_PAGES=10;
const runtime=w=>w.extensions['teacher-hell/world'];
const ensure=(x,message)=>{if(!x)throw Object.assign(new RangeError(message),{code:'PHASE20_AVG_PENDING'});};
const sourceKind=h=>h.type==='school-movement-check'&&h.data.gender!==null?h.data.direction:
 h.type==='annual-failure'&&h.data.kinds.includes('state-zero')?'failure':null;
export const isPhase20AvgOperation=o=>['phase20-avg-page','phase20-avg-finish'].includes(o.type);
export function pendingPhase20Avg(w){
 if(!isIntegratedDirectCareer(w))return null;
 const history=runtime(w).history;
 const transfer=lastJournalRow(w,'school-movement-check',h=>sourceKind(h));
 const failure=lastJournalRow(w,'annual-failure',h=>sourceKind(h));
 const source=(transfer?.order??-1)>(failure?.order??-1)?transfer:failure;
 if(!source)return null;
 const last=history.findLast(h=>h.data?.sourceId===source.id&&h.type.startsWith('phase20-avg-'));
 return last?.type==='phase20-avg-finish'?null:{id:source.id,kind:sourceKind(source),page:last?.data.page??0,source};
}
export function planPhase20Avg(w,op){
 assertShape(op,op.type==='phase20-avg-page'?['type','sourceId','direction']:['type','sourceId']);
 const active=pendingPhase20Avg(w);ensure(active?.id===op.sourceId,'沒有這筆待完成的制度演出');
 if(op.type==='phase20-avg-finish'){
  ensure(active.page===PHASE20_AVG_PAGES-1,'請完成全部十頁再結束');
  return active;
 }
 ensure(['previous','next'].includes(op.direction),'非法演出方向');
 const page=active.page+(op.direction==='next'?1:-1);
 ensure(page>=0&&page<PHASE20_AVG_PAGES,'制度演出頁碼超出界線');
 return {...active,page};
}
export function validatePhase20Avg(w,commits){
 if(!isIntegratedDirectCareer(w))return;
 let open=null;
 for(const h of runtime(w).history){
  if(h.type.startsWith('phase20-avg-')){
   assertShape(h.data,['sourceId','page']);
   const owner=commits.get(JSON.stringify([h.attemptId,h.operationId]));
   const q=owner&&JSON.parse(owner.request),op=q?.operations[0];
   ensure(open&&h.data.sourceId===open.h.id&&h.attemptId===open.h.attemptId&&h.at.date===open.h.at.date&&h.at.slotId===open.h.at.slotId&&
     op?.sourceId===open.h.id&&op.type===h.type&&q.operations.length===1&&q.actorId===w.identity.playerId&&q.calendarContext?.kind==='routine'&&
     !owner.numericReceiptIds.length&&!owner.draws.length,'制度演出收據來源不一致');
   if(h.type==='phase20-avg-finish'){
    ensure(open.page===PHASE20_AVG_PAGES-1&&h.data.page===open.page,'演出尚未完成');
    open=null;
   }else{
    ensure(h.type==='phase20-avg-page'&&['next','previous'].includes(op.direction)&&h.data.page===open.page+(op.direction==='next'?1:-1)&&
      h.data.page>=0&&h.data.page<PHASE20_AVG_PAGES,'演出翻頁不連續');
    open.page=h.data.page;
   }
  }else{
   // The source transaction itself may atomically create the incoming roster
   // and record academic sync. No later non-AVG command may pass its barrier.
   if(open)ensure(open.h.operationId===h.operationId,'未完成的制度演出錯誤越過正式交易');
   if(sourceKind(h)){
    ensure(!open,'制度演出來源重疊');
    open={h,page:0};
   }
  }
 }
}
