import {firstJournalRow} from "./history-query.r-3167398ef2bdbf6b.js";
/** H4 is an opt-in runtime phase, not a new calendar version or cursor layout.
 * Historical slots remain addressable for coverage/replay; their classroom use ends. */
import { calendarDay,gradeAt,assessmentCalendar,teachingTerm,SENIOR_CALENDAR_VERSION,THREE_YEAR,planMode } from "../calendar/calendar.r-2e067b9b1711157f.js";
import { addDays,dayNumber } from '../calendar/civil.js';
const runtime=w=>w.extensions['teacher-hell/world'];
export function aftercareWindow(w,date=w.position.date){
 const p=runtime(w).plan;if(p.calendarVersion!==SENIOR_CALENDAR_VERSION||planMode(p)!==THREE_YEAR)return null;
 const t=teachingTerm(date);if(!t||t.camp||!t.id.endsWith(':spring')||gradeAt(date,p.startYear)!==3)return null;
 const policy=assessmentCalendar(t.id,3,p.calendarVersion);
 return {termId:t.id,ceremonyDate:policy.ceremonyDate,startDate:addDays(policy.ceremonyDate,1),endDate:policy.teacherTermEnd};
}
const adoptionCache=new WeakMap();
export function aftercareAdoption(w){
 const state=runtime(w);
 if(state.plan.calendarVersion!==SENIOR_CALENDAR_VERSION)return null;
 const history=state.history,cached=adoptionCache.get(history);
 if(cached){
  if(cached.row!==null&&history[cached.index]===cached.row&&cached.length<=history.length){
   cached.length=history.length;
   return cached.row;
  }
  if(cached.row===null&&cached.length===history.length)return null;
  if(cached.row===null&&cached.length<history.length){
   for(let i=cached.length;i<history.length;i++){
    if(history[i].type==='aftercare-adoption'){
     adoptionCache.set(history,{length:history.length,row:history[i],index:i});
     return history[i];
    }
   }
   cached.length=history.length;
   return null;
  }
 }
 let row=null,index=-1;
 for(let i=0;i<history.length;i++){
  if(history[i].type==='aftercare-adoption'){row=history[i];index=i;break;}
 }
 adoptionCache.set(history,{length:history.length,row,index});
 return row;
}
export function aftercareActive(w,date=w.position.date){const a=aftercareAdoption(w);return !!a&&date>=a.data.startDate&&date<=a.data.endDate;}
export function runtimeCalendarDay(w,date=w.position.date,cursor=null,order=null){
 const p=runtime(w).plan,day=calendarDay(date,gradeAt(date,p.startYear),p.calendarVersion);
 const adoption=aftercareAdoption(w);
 if(!adoption||date<adoption.data.startDate||date>adoption.data.endDate||order!==null&&order<adoption.order||cursor!==null&&cursor<adoption.data.startCursor)return day;
 const a=adoption.data,bucket=Math.floor((dayNumber(date)-dayNumber(a.startDate))/7),start=addDays(a.startDate,bucket*7),end=[addDays(start,6),a.endDate].sort()[0];
 return {...day,kind:'aftercare',activities:[],exam:false,quota:{kind:'aftercare',min:0,max:1},segment:{id:`aftercare:${a.startDate}:${bucket}`,start,end,quota:1},slots:day.slots.map(s=>({...s,period:null,kind:'aftercare',activityIds:[],protected:false}))};
}
/** A saved, finished H4 week may leave its original final cursor only once. */
export function aftercareWeekBoundary(w){
 const adoption=aftercareAdoption(w);
 if(!adoption||w.position.date>=adoption.data.endDate)return false;
 const {plan}=runtime(w),day=runtimeCalendarDay(w);
 return day.kind==='aftercare'&&w.position.date===day.segment.end&&
  w.position.slotId===day.slots.at(-1)?.id&&
  !!firstJournalRow(w,plan.cursor,h=>h.type==='aftercare-week-summary'&&h.data.weekId===day.segment.id,'cursor')&&
  !!firstJournalRow(w,plan.cursor,h=>h.type==='slot-complete','cursor');
}
/** Explicitly qualified remote/administrative interactions only. */
export function aftercareDefinition(d){return d.eligibility.dayKinds.includes('aftercare')||['crisis','support','social'].includes(d.eligibility.homeroom);}
/** Automatic children remain bound to the weekly command and actual slot evidence. */
export function aftercareOwnsSlot(w,h){
 if(runtime(w).plan.calendarVersion!==SENIOR_CALENDAR_VERSION)return false;
 const state=runtime(w),owner=state.commits.find(c=>c.id===h.operationId&&c.attemptId===h.attemptId),ops=owner?JSON.parse(owner.request).operations:[];
 return ops.length===1&&ops[0].type==='aftercare-week'&&aftercareAdoption(w)?.order<h.order&&state.history.some(s=>s.type==='slot-complete'&&s.operationId===h.operationId&&s.attemptId===h.attemptId&&s.cursor===h.cursor);
}

export function retiredAftercareReservation(w,eventId){return aftercareAdoption(w)?.data.retiredReservationIds?.includes(eventId)??false;}

/** When a week offers P6, the day still belongs to the H4 weekly driver.
 * A priority story may finish first without closing the shared cursor. */
export function aftercareDriverOwnsStorySlot(w){
 if(!aftercareActive(w))return false;
 const state=runtime(w),h=state.history.findLast(row=>row.type==='aftercare-week-start');
 if(!h||state.history.some(row=>row.type==='aftercare-week-summary'&&row.data.weekId===h.data.weekId))return false;
 const owner=state.commits.find(c=>c.id===h.operationId&&c.attemptId===h.attemptId);
 return Boolean(owner&&JSON.parse(owner.request).operations[0]?.includeP6===true);
}
