// Display-only admission for P5's approved 14 post-activity slots.
// This allowlist is a ceiling from the P5 audit, not evidence that an activity ran.
import {nextPosition} from "../src/calendar/calendar.r-2e067b9b1711157f.js";
import {pDay} from "../src/runtime/p-career.r-2e067b9b1711157f.js";

export const p5TransitionKinds=Object.freeze({
 'teachers-day':9,halloween:9,clubs:12,'university-fair':6,'class-song':3,'english-song':3,
});
export const p5TransitionCounts=Object.freeze(Object.fromEntries(
 Object.entries(p5TransitionKinds).map(([kind,count])=>['p5-'+kind,count])));
export const p5TransitionAnimationCodes=Object.freeze({
 'teachers-day':'B02',halloween:'B03',clubs:'B07','university-fair':'B09','class-song':'A03','english-song':'A03',
});

const windows=new Map([
 ['2026:autumn:teachers-day:123','2026-10-01'],
 ['2026:autumn:halloween:123','2026-10-27'],
 ['2026:autumn:clubs:123','2027-01-08'],
 ['2027:spring:university-fair:1','2027-03-15'],
 ['2027:spring:class-song:1','2027-04-09'],
 ['2027:spring:clubs:123','2027-06-04'],
 ['2027:autumn:teachers-day:123','2027-09-30'],
 ['2027:autumn:halloween:123','2027-10-26'],
 ['2027:autumn:english-song:2','2027-11-19'],
 ['2027:autumn:clubs:123','2028-01-07'],
 ['2028:spring:university-fair:2','2028-03-13'],
 ['2028:spring:clubs:123','2028-06-16'],
 ['2028:autumn:teachers-day:123','2028-09-27'],
 ['2028:autumn:halloween:123','2028-10-30'],
]);
const mark='p5-transition-v1';
const worldKey='teacher-hell/world';
const slotId='p8';
const office='school-teachers-office-day.webp';
const poolFor=activityId=>'p5-'+activityId.split(':')[2];

export function p5TransitionRequestId(attempt,revision,{pool,activityId}){
 return 'operation:'+JSON.stringify([attempt,mark,String(revision),pool,activityId]);
}
// Only inspected on committed operations in the current attempt. Old dates
// have no matching marker and are not added to any new cursor.
export function p5TransitionMarker(record,request){
 if(!record.id.startsWith('operation:[')||!record.id.includes(',"p5-transition-v1",'))return null;
 let parts;
 try{parts=JSON.parse(record.id.slice('operation:'.length));}catch{return null;}
 if(!Array.isArray(parts)||parts.length!==5)return null;
 const [attempt,kind,revision,pool,activityId]=parts;
 const date=windows.get(activityId);
 if(!date||kind!==mark||attempt!==record.attemptId||revision!==String(record.revision-1)||
    pool!==poolFor(activityId)||!Object.hasOwn(p5TransitionCounts,pool)||request.id!==record.id||
    request.attemptId!==attempt||request.expectedRevision!==record.revision-1||request.calendarContext?.kind!=='routine'||
    !isP5RoutineRequest(request))return null;
 return {activityId,date,pool,slotId};
}
function isP5RoutineRequest(request){
 const op=request.operations?.[0];
 return request.operations?.length===1&&op?.type==='school-action'&&op.activity==='automatic';
}

// The supplied day, occurrence and history are projections of the Worker-
// verified world. The caller separately arbitrates top-level visual stops.
export function p5TransitionStep({world,day,next,occurrence,dayRows,journal,scene,animationResolved}){
 const {position,identity:{attemptId}}=world,{plan,revision}=world.extensions[worldKey];
 if(position.slotId!==slotId||day.date!==position.date||day.kind!=='school'||day.exam||day.annualBoundary||
    day.holiday.length||plan.vacation||!animationResolved||scene?.filename!==office)return null;
 const p=pDay(position.date);
 if(p.category!=='P5'||windows.get(p.poolRef)!==position.date||journal.p5.used.has(p.poolRef))return null;
 const activity=day.activities.find(a=>a.id===p.poolRef);
 const slot=day.slots.find(s=>s.id===slotId);
 if(!activity||day.activities.length!==1||!Object.hasOwn(p5TransitionKinds,activity.kind)||
    poolFor(activity.id)!=='p5-'+activity.kind||slot?.kind!=='period'||slot.protected||slot.activityIds.length||
    !occurrence?.completed||occurrence.status!=='selected'||occurrence.category!=='P5'||
    occurrence.date!==position.date||occurrence.occurrenceKey!==p.occurrenceKey||occurrence.completedAt!==position.date||
    occurrence.coveredSlots.includes(slotId))return null;
 const completed=dayRows.filter(h=>h.type==='slot-complete'&&h.at.date===position.date&&h.attemptId===attemptId);
 const activitySlots=day.slots.filter(s=>s.activityIds.includes(activity.id));
 if(!activitySlots.length||activitySlots.some(s=>day.slots.indexOf(s)>=day.slots.indexOf(slot)||
    !completed.some(h=>h.at.slotId===s.id&&h.data?.activityIds?.includes(activity.id)))||
    occurrence.coveredSlots.some(id=>!completed.some(h=>h.at.slotId===id))||
    completed.some(h=>h.at.slotId===slotId)||
    !dayRows.some(h=>h.type==='p-career-complete'&&h.attemptId===attemptId&&
      h.data.occurrenceKey===p.occurrenceKey&&h.data.storyId===occurrence.storyId))return null;

 const request=next?.request;
 if(next?.status!=='action'||next.automaticP||next.automaticTG||next.settlement||next.weekly||
    request?.expectedRevision!==revision||request?.attemptId!==attemptId||request.calendarContext?.kind!=='routine'||
    !isP5RoutineRequest(request)||
    nextPosition(position,plan.startYear,plan.career.mode,plan.calendarVersion).date!==position.date)return null;
 const pool='p5-'+activity.kind;
 return {pool,activityId:activity.id,index:journal.p5.counts[pool],scene:office,afterFinish:false,
  request:{...request,id:p5TransitionRequestId(attemptId,revision,{pool,activityId:activity.id})}};
}
