/** Display-only projections; never alter or round persisted world values. */
import {yearData,calendarDay,gradeAt,careerRange,examSchedule,CALENDAR_VERSION} from "../src/calendar/calendar.r-8865a87d3cef0033.js";
import {studySlotLabel} from "./ui-label.r-2e067b9b1711157f.js";
import {CalendarError,dayNumber} from '../src/calendar/civil.js';
export {comparePanelValues,displayPanelValue,visiblePanelChanges} from '../src/player/panel-display.js';
export function periodLabel(date,day){
 if(day.term?.camp==='summer')return `暑輔第 ${Math.floor((dayNumber(date)-dayNumber(yearData(Number(date.slice(0,4))).summerCamp))/7)+1} 週`;
 if(day.term?.camp==='winter')return '寒輔第 1 週';
 if(day.week!==null&&day.term)return `${day.term.id.endsWith('autumn')?'上學期':'下學期'}・第 ${day.week} 週`;
 return day.kind==='spring-festival'?'春節':day.kind==='long-vacation'?'長假':day.holiday.length?day.holiday.map(h=>h.name).join('、'):'假期';
}
const slotNames={early:'早自習',lunch:'午餐',noon:'午休',private:'私人時間',morning:'上午',
 afternoon:'下午',evening:'晚間',dinner:'晚餐','vacation-day':'假期','festival-day':'春節','travel-day':'畢業旅行',all:'全天'};
export function calendarSlotName(id){
 if(typeof id!=='string'||['undefined','null','NaN'].includes(id))return null;
 return Object.hasOwn(slotNames,id)?slotNames[id]:studySlotLabel(id)??(/^p[1-8]$/.test(id)?'第 '+id.slice(1)+' 節':null);
}
export const examRoundTitle=(exam,{numeric=false}={})=>exam?.kind==='graduation-exam'?'畢業考':
 [1,2,3].includes(exam?.round)?numeric?'第 '+exam.round+' 次段考':'第'+['一','二','三'][exam.round-1]+'次段考':'段考';

/** Current saved-calendar phase only; contains no marks or route guesses. */
export function scheduledPhase(day,slotId){
 const slot=day.slots.find(s=>s.id===slotId);if(!slot)return null;
 if(slot.kind==='exam'){
  const termId=day.courseSemesterId??day.term?.id;
  return examRoundTitle(termId?examSchedule(termId,day.grade).find(r=>r.dates.includes(day.date)):null);
 }
 const assessment=day.activities.find(a=>['formal-gsat','mock-gsat','mock-subject'].includes(a.kind)&&slot.activityIds.includes(a.id));
 if(!assessment)return null;
 const phase=calendarSlotName(slotId);
 if(assessment.kind==='formal-gsat')return phase?'正式學測・'+phase:'正式學測';
 const title=assessment.kind==='mock-gsat'?'學測模考':'分科模考';
 return (phase?title+'・'+phase:title)+'（不計入學期成績）';
}
export function calendarMomentName(date,slotId,{startYear=2026,version=CALENDAR_VERSION}={}){
 const fallback=calendarSlotName(slotId);
 const {start,end}=careerRange(startYear);
 if(typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<start||date>end)return fallback;
 try{return scheduledPhase(calendarDay(date,gradeAt(date,startYear),version),slotId)??fallback;}
 catch(error){if(!(error instanceof CalendarError)||!['DATE','RANGE','CALENDAR_VERSION'].includes(error.code))throw error;return fallback;}
}
