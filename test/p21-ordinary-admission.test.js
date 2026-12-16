import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay,gradeAt,nextPosition,CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {pDay} from '../src/runtime/p-career.js';
import {boundaryKind,finishBeforeBoundary} from '../web/calendar-boundary-view.js';
import {ordinaryCalendarAdmission,ordinarySpecialPool,ordinaryCommand} from '../web/ordinary-progression.js';

const context=(date,slotId,dayRows=[])=>({day:calendarDay(date,gradeAt(date,2026)),slotId,...pDay(date),dayRows,attemptId:'present'});
const plan={id:'plan',validation:'fixed-calendar-v2',calendarVersion:CALENDAR_VERSION,startYear:2026,
 career:{mode:'three-year',difficulty:'easy',version:2,backgroundSeed:1}};
const build=operations=>({status:'action',request:{id:'request',attemptId:'present',expectedRevision:42,calendarContext:{kind:'routine'},operations}});
const rest=build([{type:'school-action',activity:'rest'}]);
const advance=build([{type:'advance-time',steps:1,planId:'plan'}]);
const finish=build([{type:'finish-slot',completedActivityIds:[]}]);
test('P4 preserves parent morning and requires committed activity IDs before later availability',()=>{
 const date='2026-09-05',d=context(date,'morning');
 assert.equal(ordinaryCalendarAdmission(d),'formal-slot');
 const h={type:'slot-complete',at:{date,slotId:'morning'},data:{activityIds:d.day.slots[0].activityIds},attemptId:'present'};
 assert.equal(ordinaryCalendarAdmission(context(date,'afternoon')),'activity-receipt');
 assert.equal(ordinaryCalendarAdmission(context(date,'evening',[{...h,attemptId:'old'}])),'activity-receipt');
 for(const slot of ['afternoon','evening']){
  const input=context(date,slot,[h]);
  assert.equal(ordinaryCalendarAdmission(input),null);
  assert.equal(ordinarySpecialPool(input),'holiday-'+slot);
  assert.equal(ordinarySpecialPool({...input,zeroLine:'正式保留旁白'}),null);
 }
});
test('real calendar preserves travel, activities, H4/weekly ownership and no inappropriate P3/P5 pool',()=>{
 const spring=context('2027-02-05','festival-day');
 assert.equal(ordinaryCalendarAdmission(spring),null);
 assert.equal(ordinarySpecialPool(spring),null);
 const teacher=context('2026-10-01','p6');
 assert.equal(ordinaryCalendarAdmission(teacher),'formal-slot');
 assert.equal(ordinarySpecialPool(context('2026-10-01','p8')),null);
 const aftercare=context('2029-06-02','vacation-day');
 assert.equal(ordinaryCalendarAdmission(aftercare),'owned-week');
});
test('neutral planner requests only, with independent, uncrossable finish and advance',()=>{
 const c=context('2026-09-05','evening'),position={date:c.date,slotId:c.slotId};
 const boundary=boundaryKind(position,plan,c.day,rest.request);
 assert.equal(boundary,'day');
 assert.equal(nextPosition(position,2026).date,'2026-09-06');
 const args={next:rest,position,plan,day:c.day,boundary,slotComplete:false,sameDay:false};
 assert.equal(ordinaryCommand(args)?.kind,'routine');
 assert.deepEqual(finishBeforeBoundary(ordinaryCommand(args).request,c.day.slots.at(-1)).operations,
  [{type:'campus',activity:'rest'},{type:'finish-slot',completedActivityIds:[]}]);
 assert.equal(ordinaryCommand({...args,next:advance,slotComplete:true}),null);
 assert.equal(ordinaryCommand({...args,boundary:null}),null);
 const same={...args,position:{...position,slotId:'afternoon'},sameDay:true,boundary:null};
 assert.equal(ordinaryCommand({...same,next:advance,slotComplete:true})?.kind,'advance');
 assert.equal(ordinaryCommand({...same,next:advance}),null);
 assert.equal(ordinaryCommand({...same,next:finish}),null);
 assert.equal(ordinaryCommand({...same,next:finish,consumed:true})?.kind,'finish');
 for(const next of [{...rest,automaticP:true},{...rest,weekly:true},
  build([{type:'school-action',activity:'private-life'}]),build([{type:'aftercare-week'}]),
  build([{type:'campus',activity:'rest'},{type:'advance-time',steps:1}])])
  assert.equal(ordinaryCommand({...same,next}),null);
});
