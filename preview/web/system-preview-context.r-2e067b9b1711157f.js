/** Read-only context catalogue. Enumerates a fixed calendar, not a career:
 * no player identity, save, draw, settlement, or time-advance operation. */
import {calendarDay,gradeAt,careerRange,assessmentCalendar,yearData,SENIOR_CALENDAR_VERSION,THREE_YEAR} from "../src/calendar/calendar.r-2e067b9b1711157f.js";
import {addDays} from '../src/calendar/civil.js';
import {pDay} from "../src/runtime/p-career.r-2e067b9b1711157f.js";
import {tgCareerDay} from "../src/runtime/tg-eligibility.r-2e067b9b1711157f.js";
import {selectScene} from './scene-context.js';
import {systemSceneContext} from "./system-calendar-view.r-2e067b9b1711157f.js";

const START_YEAR=2026;
const {start,end}=careerRange(START_YEAR,THREE_YEAR);
export const previewCalendarDay=date=>calendarDay(date,gradeAt(date,START_YEAR),SENIOR_CALENDAR_VERSION);
const calendarPlan={validation:'fixed-calendar-v2',startYear:START_YEAR,calendarVersion:SENIOR_CALENDAR_VERSION,
 career:{mode:THREE_YEAR,version:2,backgroundSeed:0,difficulty:'normal'}};

export function previewMoment(date,slotId,flags={}){
 const day=previewCalendarDay(date);
 if(!day.slots.some(s=>s.id===slotId))throw new RangeError('工作室情境必須是合法校曆時段');
 const context=systemSceneContext(day,slotId,{...flags,grade:gradeAt(date,START_YEAR)});
 const entry=selectScene(context);
 if(!entry)throw new RangeError('找不到正式校曆背景');
 return {date,day,slotId,context,entry};
}
const momentOptions=(date,slots,flags)=>slots.map(slot=>previewMoment(date,slot.id,flags));

let sampleIndex;
function buildPreviewContexts(){
 const pools=new Map(),routine=new Map(),holiday=new Map(),festival=new Map(),senior=new Map();
 function add(map,key,signature,when,slotId,flags){
  if(!map.has(key))map.set(key,new Map());
  if(!map.get(key).has(signature))map.get(key).set(signature,{date:when,slotId,flags});
 }
 for(let date=start;date<=end;date=addDays(date,1)){
  const planDay=pDay(date),day=previewCalendarDay(date);
  const tg=planDay.category==='TG'?tgCareerDay({position:{date},extensions:{'teacher-hell/world':{plan:calendarPlan,history:[]}}}):null;
  const key=tg?.eligible?'TG:general-school-day':(planDay.category==='P1'||planDay.category==='P4')?planDay.category+':'+planDay.zeroPool:null;
  const poolSlots=tg?.eligible?[tg.slots.at(-1).id]:day.slots.map(slot=>slot.id);
  for(const s of day.slots){
   const context=systemSceneContext(day,s.id,{grade:planDay.grade});
   const scene=selectScene(context);
   const signature=JSON.stringify([planDay.grade,day.kind,s.id,s.kind,context.activityKinds,scene?.filename??null]);
   if(key&&poolSlots.includes(s.id))add(pools,key,signature,date,s.id);
   // One legal example per day/slot/activity family; not a report of what a
   // specific player taught or which stories, exam results or offers occurred.
   if(planDay.category==='TG'||planDay.category==='P4'||planDay.category==='P5')
    add(routine,'daily-context',signature,date,s.id);
   if(planDay.category==='P1'||planDay.category==='P2'&&day.kind==='long-vacation')
    add(holiday,'vacation-progress',JSON.stringify([day.kind,s.id,day.term?.camp,Number(date.slice(5,7))<=3]),date,s.id);
   if(planDay.festivalDay===5)add(festival,'festival-recap',date,date,s.id);
   if(planDay.grade===3&&(day.activities.some(a=>['formal-gsat','mock-gsat','mock-subject'].includes(a.kind))||day.admissions?.length))
    add(senior,'senior-results',JSON.stringify([s.id,context.activityKinds,day.admissions?.map(a=>a.id)]),date,s.id);
  }
 }
 return {pools,routine,holiday,festival,senior};
}
const from=(map,key)=>[...(map.get(key)?.values()??[])].map(x=>previewMoment(x.date,x.slotId,x.flags));

export function zeroPreviewContexts(category,pool){
 const index=sampleIndex??=buildPreviewContexts();
 const rows=from(index.pools,category+':'+pool);
 if(!rows.length)throw new RangeError('零事件旁白沒有合法的校曆情境');
 return rows;
}
export function narrationPreviewContexts(kind){
 if(kind==='opening')return [previewMoment(start,'early',{opening:true})];
 if(kind.startsWith('year2')||kind.startsWith('year3')){
  const date=yearData(kind.startsWith('year2')?2027:2028,SENIOR_CALENDAR_VERSION).summerCamp;
  return momentOptions(date,previewCalendarDay(date).slots.slice(0,1));
 }
 // Winter recovery happens on reading the actual term result; the theatre
 // shows the dated final-slot example, not an invented grade or receipt.
 return [2027,2028,2029].flatMap(year=>{
  const {winterFinal,summerCamp}=yearData(year,SENIOR_CALENDAR_VERSION);
  return [previewMoment(winterFinal,previewCalendarDay(winterFinal).slots.at(-1).id),...(summerCamp<=end?[previewMoment(summerCamp,previewCalendarDay(summerCamp).slots[0].id)]:[])];
 });
}
const ceremony=assessmentCalendar('2029:spring',3,SENIOR_CALENDAR_VERSION).ceremonyDate;
export function systemEntryContexts(id){
 const index=sampleIndex??=buildPreviewContexts();
 switch(id){
  case 'daily-context':return from(index.routine,id);
  case 'vacation-progress':return from(index.holiday,id);
  case 'festival-recap':return from(index.festival,id);
  case 'graduation-live':return momentOptions(ceremony,previewCalendarDay(ceremony).slots);
  case 'aftercare':return [addDays(ceremony,1),addDays(ceremony,8),addDays(ceremony,15),addDays(ceremony,22),end].map(date=>previewMoment(date,previewCalendarDay(date).slots[0].id,{aftercare:true}));
  case 'senior-results':return [...from(index.senior,id),previewMoment(end,previewCalendarDay(end).slots[0].id,{completed:true})];
  case 'completion':return [previewMoment(end,previewCalendarDay(end).slots[0].id,{completed:true})];
  case 'student-procedures':return [];
  default:throw new RangeError('未知的系統演出情境');
 }
}
