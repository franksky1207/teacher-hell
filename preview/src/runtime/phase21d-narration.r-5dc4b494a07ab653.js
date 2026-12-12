import {hasBalance21D} from "../player/phase21d-balance.r-5dc4b494a07ab653.js";
import {STATE_NAMES,assertShape} from '../player/panel.js';
import {PHASE21D_NARRATION_COPY} from "./phase21d-narration-copy.r-5dc4b494a07ab653.js";

// These presentations own only a cursor. All values already belong to the
// regular progression transaction and the original rescue inventory ledger.
export function pendingPhase21dNarration(world){
 if(!hasBalance21D(world))return null;
 const {history}=world.extensions['teacher-hell/world'];
 const date=world.position.date,cursors=new Map(),sources=[];
 const opening=history[0]?.type==='school'?history[0]:null;
 if(opening?.at.date===date&&world.position.slotId==='early')sources.push({sourceId:opening.id,kind:'opening'});
 for(let i=history.length-1;i>=0&&history[i].at.date>=date;i--){
  const h=history[i];if(h.at.date!==date)continue;
  if(h.type==='phase21d-narration-page'&&!cursors.has(h.data.sourceId))cursors.set(h.data.sourceId,h.data.page);
  if(h.type==='teacher-state-policy'&&h.data.kind==='semester'){
   const t=world.numeric.receipts.find(r=>r.id===h.data.receiptId)?.teacherStatePolicy;
   if(t)sources.push({sourceId:h.id,kind:STATE_NAMES.some(k=>t.after[k]>t.before[k])?'semesterA':'semesterB'});
  }
  if(h.type==='rescue-annual-award'){
   const year=date==='2027-07-19'?'year2':date==='2028-07-24'?'year3':null;
   if(year&&(h.data.granted===0||h.data.granted===1))
    sources.push({sourceId:h.id,kind:year+(h.data.granted===1?'A':'B')});
  }
 }
 // Start-of-term before the annual award's reading, although both are already
 // committed before either scene. First-day text precedes both if co-located.
 sources.sort((a,b)=>a.kind.localeCompare(b.kind,'en'));
 for(const s of sources){
  const pages=PHASE21D_NARRATION_COPY[s.kind],page=cursors.get(s.sourceId)??0;
  if(page<pages.length)return {...s,page,pages};
 }
 return null;
}

export function phase21dNarrationStep(world,op){
 assertShape(op,['type','sourceId','page']);
 const pending=pendingPhase21dNarration(world);
 if(!pending||pending.sourceId!==op.sourceId||!Number.isInteger(op.page)||op.page<0||
    op.page>pending.pages.length||Math.abs(op.page-pending.page)!==1)
  throw new RangeError('旁白頁面與已保存進度不符');
 return {sourceId:op.sourceId,page:op.page};
}
