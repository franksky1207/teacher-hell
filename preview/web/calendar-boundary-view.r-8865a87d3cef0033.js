import {pDay} from "../src/runtime/p-career.r-8865a87d3cef0033.js";
import {calendarDay,gradeAt,nextPosition,planMode,yearData} from "../src/calendar/calendar.r-8865a87d3cef0033.js";
import {dayNumber} from '../src/calendar/civil.js';

/** Classify only a time operation that the existing planner has offered. */
export function boundaryKind(position,plan,day,request){
 if(plan.validation!=='fixed-calendar-v2'||!request)return null;
 const op=request.operations.at(-1);
 if(!op||!(op.type==='school-action'||op.type==='advance-time'&&op.steps===1)||
    position.slotId!==day.slots.at(-1)?.id)return null;
 if(day.kind==='aftercare')return op.type==='advance-time'?'week':null;
 if(position.date==='2029-06-29')return null; // existing end-of-career settlement, not a time button
 const at=nextPosition(position,plan.startYear,planMode(plan),plan.calendarVersion);
 if(at.date===position.date)return null;
 if(day.kind!=='long-vacation'||pDay(position.date).category==='P4')return 'day';
 const following=calendarDay(at.date,gradeAt(at.date,plan.startYear),plan.calendarVersion);
 return following.segment?.id===day.segment?.id?(plan.vacation?null:'day'):'week';
}

/** The player already confirmed the source slot; never confirm a date for them. */
export function sameDayStoryAdvance(position,plan,day,next){
 const request=next.request,op=request?.operations[0];
 if(plan.validation!=='fixed-calendar-v2'||plan.vacation||['aftercare','long-vacation'].includes(day.kind)||
    next.status!=='action'||next.automaticP||next.automaticTG||next.weekly||next.settlement||
    request?.operations.length!==1||op?.type!=='advance-time'||op.steps!==1||op.planId!==plan.id||
    position.slotId===day.slots.at(-1)?.id||boundaryKind(position,plan,day,request))return null;
 return nextPosition(position,plan.startYear,planMode(plan),plan.calendarVersion).date===position.date?request:null;
}

export function finishBeforeBoundary(request,slot){
 if(request.operations.length!==1||request.operations[0].type!=='school-action')return request;
 const finish={type:'finish-slot',completedActivityIds:slot.activityIds};
 return {...request,operations:slot.kind==='period'?[finish]:[
  {type:'campus',activity:request.operations[0].activity},finish]};
}

const ordinal=(date,start)=>Math.floor((dayNumber(date)-dayNumber(start))/7)+1;
export function calendarRevealDetails(day,version,aftercareStart=null){
 const {date,weekday,grade,term,segment}=day;
 const gradeName='高'+'一二三'[grade-1];
 const y=yearData(Number(date.slice(0,4)),version);
 let phase,week;
 if(day.kind==='aftercare'||date===aftercareStart){
  phase='六月教師善後';week=ordinal(date,day.kind==='aftercare'?segment.id.split(':')[1]:aftercareStart);
 }else if(day.kind==='spring-festival'){
  phase='春節';
 }else if(term?.camp){
  phase=term.camp==='summer'?gradeName+'暑輔':gradeName+'寒輔';
  week=ordinal(date,term.camp==='summer'?y.summerCamp:y.winterCamp);
 }else if(term){
  phase=gradeName+(term.id.endsWith(':autumn')?'上學期':'下學期');week=day.week;
 }else if(day.kind==='long-vacation'){
  phase=date>=y.springFinal?'暑假':'寒假';week=ordinal(date,segment.continuousStart);
 }
 const [,month,dayOfMonth]=date.split('-');
 return {period:phase+(week?'・第 '+week+' 週':''),date:Number(month)+' 月 '+Number(dayOfMonth)+' 日',weekday:'星期'+'一二三四五六日'[weekday-1]};
}
