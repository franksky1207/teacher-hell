import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay,careerRange,gradeAt,examSchedule} from '../src/calendar/calendar.js';
import {datesBetween} from '../src/calendar/civil.js';
import {pDay} from '../src/runtime/p-career.js';
import {calendarMomentName,scheduledPhase} from '../web/presentation.js';
import {slotDisplayName} from '../web/system-calendar-view.js';
import {ordinaryCalendarAdmission,ordinaryCommand} from '../web/ordinary-progression.js';

const plan={validation:'fixed-calendar-v2',id:'fixture-plan'};
const attemptId='fixture';
const makeRequest=op=>({calendarContext:{kind:'routine'},operations:[op]});
const exact={status:'action',activities:['automatic'],request:makeRequest({type:'school-action',activity:'automatic'})};
const completion=(date,slotId,activityIds)=>({type:'slot-complete',at:{date,slotId},attemptId,data:{activityIds}});
const termLabels=['第一','第二','第三'].map(x=>x+'次段考');

test('P-27: complete three-year calendar uses canonical, display-only exam labels',()=>{
 const {start,end}=careerRange(2026);
 let examSlots=0,graduate=0,mockSlots=0,formalSlots=0,trip=0;
 for(const date of datesBetween(start,end)){
  const grade=gradeAt(date,2026),day=calendarDay(date,grade);
  for(const slot of day.slots){
   const before=JSON.stringify(slot);
   const label=scheduledPhase(day,slot.id);
   if(slot.kind==='exam'){
    const round=examSchedule(day.courseSemesterId,grade).find(r=>r.dates.includes(date));
    assert.equal(label,round.kind==='graduation-exam'?'畢業考':termLabels[round.round-1]);
    if(grade<=2)assert.equal(Object.hasOwn(slot,'examRound'),false);
    if(label==='畢業考')graduate++;
    examSlots++;
   }
   if(label?.includes('模考'))mockSlots++;
   if(label?.startsWith('正式學測'))formalSlots++;
   if(slot.id==='travel-day'){assert.equal(slotDisplayName(slot.id,day),'畢業旅行');trip++;}
   assert.doesNotMatch(String(slotDisplayName(slot.id,day)),/undefined|null|NaN|travel-day/);
   assert.equal(JSON.stringify(slot),before);
  }
 }
 assert.deepEqual({examSlots,graduate,mockSlots,formalSlots,trip},{examSlots:304,graduate:16,mockSlots:20,formalSlots:6,trip:3});
 assert.equal(calendarMomentName('2026-10-05','p1'),'第一次段考');
 assert.equal(calendarMomentName('2028-05-10','travel-day'),'畢業旅行');
 assert.equal(calendarMomentName('2026-09-31','p1'),'第 1 節');
 assert.equal(slotDisplayName(undefined),'尚無時段資訊');
});

test('P-27: a formal exam or ceremony-free activity only runs the unique, exact legal planner command',()=>{
 const date='2026-10-05',day=calendarDay(date,1),position={date,slotId:'p1'};
 const input={day,position,plan,boundary:null,sameDay:true,slotComplete:false,consumed:false};
 const admission={day,slotId:'p1',category:pDay(date).category,attemptId};
 assert.equal(ordinaryCalendarAdmission(admission),'formal-slot');
 assert.deepEqual(ordinaryCommand({...input,next:exact}),{kind:'formal',request:exact.request});
 assert.equal(ordinaryCalendarAdmission({...admission,formalCommand:true}),null);
 for(const omission of [
  {activities:['automatic','call-parent']},{automaticP:true},{automaticTG:true},{settlement:true},{weekly:true},
  {request:makeRequest({type:'school-action',activity:'prepare'})},
  {request:{...exact.request,operations:[...exact.request.operations,{type:'advance-time',steps:1}]}}
 ]) assert.equal(ordinaryCommand({...input,next:{...exact,...omission}}),null);
 const advance={status:'action',request:makeRequest({type:'advance-time',steps:1,planId:plan.id})};
 assert.equal(ordinaryCommand({...input,next:advance}),null);
 assert.equal(ordinaryCommand({...input,next:advance,slotComplete:true})?.kind,'formal');
 assert.equal(ordinaryCommand({...input,next:advance,slotComplete:true,sameDay:false,boundary:'day'}),null);
});

test('P-27: protected activity owner and previous completed receipts must match the actual calendar',()=>{
 const date='2028-09-06',day=calendarDay(date,3),position={date,slotId:'afternoon'};
 const args={day,slotId:'afternoon',category:'P4',formalCommand:true,attemptId};
 const morning=day.slots.find(s=>s.id==='morning');
 assert.equal(ordinaryCommand({next:exact,position,day,plan,sameDay:true,consumed:true})?.kind,'formal');
 assert.equal(ordinaryCalendarAdmission(args),'activity-receipt');
 assert.equal(ordinaryCalendarAdmission({...args,dayRows:[completion(date,'morning',['wrong'])]}),'activity-receipt');
 assert.equal(ordinaryCalendarAdmission({...args,dayRows:[completion(date,'morning',morning.activityIds)]}),null);
 assert.equal(ordinaryCalendarAdmission({...args,category:'H4'}),'owned-week');
 const original=day.activities[0];
 const modified={...day,activities:[{...original,kind:'unknown-protected-activity'}]};
 assert.equal(ordinaryCommand({next:exact,position,day:modified,plan,sameDay:true}),null);
 const tripDate='2028-05-10',trip=calendarDay(tripDate,2);
 assert.equal(ordinaryCommand({next:exact,position:{date:tripDate,slotId:'travel-day'},day:trip,plan,sameDay:false,boundary:'day'})?.kind,'formal');
});
