import {firstJournalRow,journalRows} from "./history-query.r-3167398ef2bdbf6b.js";
import {COMPLETE_RECORDS_KEY} from "../academics/complete-records.r-5dc4b494a07ab653.js";
import {INITIAL_ACADEMIC_KEY} from "../academics/learning.r-aeb9187944b9c4de.js";
import {RESCUE_CARD_KEY} from "./rescue-card-state.r-8865a87d3cef0033.js";
import {pendingPhase20Avg} from "./phase20-avg-state.r-3167398ef2bdbf6b.js";
/** Semester retry authority is independent of autumn annual-observation identity.
 * The save retains one full checkpoint in its existing `opening` field. */
import { planMode,THREE_YEAR,yearData,calendarDay,gradeAt } from "../calendar/calendar.r-8865a87d3cef0033.js";
import { isFormal,validateOpeningSnapshot } from "./schedule.r-aeb9187944b9c4de.js";
import { canonicalData } from "../changes/settlement.r-3167398ef2bdbf6b.js";
const runtime=w=>w.extensions['teacher-hell/world'];
const need=(ok,message)=>{if(!ok)throw Object.assign(new RangeError(message),{code:'SNAPSHOT'});};
export const semesterRetry=w=>isFormal(runtime(w).plan)&&planMode(runtime(w).plan)===THREE_YEAR;
export function retrySemester(w){
 const r=runtime(w),date=w.position.date;let key=null;
 for(let i=0;i<3;i++){
  const year=r.plan.startYear+i,summer=yearData(year).summerCamp,winter=yearData(year+1).winterFinal;
  if(date>=summer&&!(date===summer&&pendingPhase20Avg(w)?.kind==='in'))key=`${year}:autumn`;
  if(date>winter||date===winter&&firstJournalRow(w,winter,h=>h.type==='semester-review-read','date')&&pendingPhase20Avg(w)?.kind!=='out')key=`${year+1}:spring`;
 }
 need(key,'Outside semester retry range');return key;
}
export function validateRetryCheckpoint(w){
 if(!semesterRetry(w)){validateOpeningSnapshot(w);return;}
 const r=runtime(w),p=w.position,date=p.date,y=yearData(Number(date.slice(0,4))),day=calendarDay(date,gradeAt(date,r.plan.startYear),r.plan.calendarVersion),last=r.commits.at(-1);
 if(date===yearData(r.plan.startYear).summerCamp){validateOpeningSnapshot(w);return;}
 const entries=journalRows(w,r.plan.cursor,'cursor');
 if(date===y.summerCamp){
  const entry=entries.find(h=>h.type==='time'),arrival=entries.find(h=>h.type==='school-movement-check'&&h.data.direction==='in'&&h.data.gender!==null);
  const finished=arrival&&entries.find(h=>h.type==='phase20-avg-finish'&&h.data.sourceId===arrival.id);
  need(p.slotId===day.slots[0].id&&entry&&(arrival?finished?.operationId:entry.operationId)===last?.id&&
   entries.every(h=>h.operationId===entry.operationId||h.data?.sourceId===arrival?.id&&h.type.startsWith('phase20-avg-')),
   'Capture summer at the entry and any introduction before its first ordinary action');
  need(w.numeric.evolution.world.registry.academicYear===Number(date.slice(0,4)),'Summer requires promoted affiliations');
  return;
 }
 need(date===y.winterFinal&&p.slotId===day.slots.at(-1).id&&entries.some(h=>h.type==='slot-complete'),'Winter checkpoint follows the completed final slot');
 const review=entries.find(h=>h.type==='semester-review'),read=entries.find(h=>h.type==='semester-review-read'&&h.data.reviewId===review?.id);
 const departure=entries.find(h=>h.type==='school-movement-check'&&h.data.direction==='out'&&h.data.gender!==null);
 const finished=departure&&entries.find(h=>h.type==='phase20-avg-finish'&&h.data.sourceId===departure.id);
 need(review&&read&&(departure?finished?.operationId:read.operationId)===last?.id&&JSON.parse(last.request).operations.length===1&&
   JSON.parse(last.request).operations[0].type===(departure?'phase20-avg-finish':'read-semester-review'),
   'Capture winter only after the final review and any locked departure');
}
// Canonical JSON equality for subtrees already covered by the complete
// Foundation data check. Never used for untrusted validation/draft callers.
// Keep the canonical rejection on missing prefix entries.
export function sameCheckedJson(a,b){
 if(a===undefined||b===undefined)return canonicalData(a)===canonicalData(b);
 if(a===b)return true;
 if(!a||!b||typeof a!=='object'||typeof b!=='object')return false;
 if(Array.isArray(a))return Array.isArray(b)&&a.length===b.length&&a.every((v,i)=>sameCheckedJson(v,b[i]));
 if(Array.isArray(b))return false;
 const keys=Object.keys(a);
 return keys.length===Object.keys(b).length&&keys.every(k=>Object.hasOwn(b,k)&&sameCheckedJson(a[k],b[k]));
}
export function validateRetryPair(checkpoint,world){return verifyRetryPair(checkpoint,world,(a,b)=>canonicalData(a)===canonicalData(b));}
// Both worlds must have independently passed the full validateWorldState().
export function validateCheckedRetryPair(checkpoint,world){return verifyRetryPair(checkpoint,world,sameCheckedJson);}
function verifyRetryPair(checkpoint,world,equalPrefix){
 validateRetryCheckpoint(checkpoint);
 need(checkpoint.extensions[COMPLETE_RECORDS_KEY]===world.extensions[COMPLETE_RECORDS_KEY],'Opening and current world disagree on exam completeness policy');
 need(checkpoint.extensions[INITIAL_ACADEMIC_KEY]===world.extensions[INITIAL_ACADEMIC_KEY],'Opening and current world disagree on initial academic level');
 if(!semesterRetry(world)){
  need(checkpoint.position.openingId===world.position.openingId&&checkpoint.position.schoolYearId===world.position.schoolYearId,'Opening belongs to another year');return;
 }
 need(semesterRetry(checkpoint)&&retrySemester(checkpoint)===retrySemester(world),'Checkpoint belongs to another semester');
 need(Object.hasOwn(checkpoint.extensions,RESCUE_CARD_KEY)===Object.hasOwn(world.extensions,RESCUE_CARD_KEY),
  'Opening and current world disagree on the rescue card contract');
 const opening=runtime(world).history.slice(runtime(checkpoint).history.length).find(h=>h.type==='academic-opening');
 for(const [key,previous] of [['teacher-hell/annual-observations','previousAnnual'],['teacher-hell/homeroom-continuity','previousHomeroom']]){
  const expected=opening?opening.data[previous]:world.extensions[key];
  need(canonicalData(checkpoint.extensions[key]??null)===canonicalData(expected??null),'Retry baseline differs from annual history');
 }
 // World validators own the autumn baseline chain; prefix equality proves that
 // retained annual evidence is the same actual history, even across autumn.
 for(const field of ['commits','history'])need(runtime(checkpoint)[field].every((h,i)=>equalPrefix(h,runtime(world)[field][i])),'Checkpoint history is not a prefix of this world');
}
export function captureRetryCheckpoint(previous,next,checkpoint){
 if(!semesterRetry(next))return next.position.openingId!==previous.position.openingId;
 if(retrySemester(next)===retrySemester(checkpoint??previous))return false;
 validateRetryCheckpoint(next);return true;
}
