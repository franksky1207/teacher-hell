import test from 'node:test';
import assert from 'node:assert/strict';
import {calendarDay,gradeAt,CALENDAR_VERSION,THREE_YEAR} from '../src/calendar/calendar.js';
import {boundaryKind,finishBeforeBoundary,calendarRevealDetails,sameDayStoryAdvance} from '../web/calendar-boundary-view.js';

const plan={startYear:2026,calendarVersion:CALENDAR_VERSION,validation:'fixed-calendar-v2',
 career:{version:2,mode:THREE_YEAR,difficulty:'normal',backgroundSeed:0}};
const day=date=>calendarDay(date,gradeAt(date,2026),CALENDAR_VERSION);
const advance={operations:[{type:'advance-time',steps:1}]};
const kind=(d,request=advance,slotId=d.slots.at(-1).id)=>boundaryKind({date:d.date,slotId},plan,d,request);

test('formal daily boundary covers camp, term, ordinary holiday, six festival days and protected dates without labelling internal slots',()=>{
 for(const date of ['2026-07-20','2026-09-25','2026-12-11','2027-02-05','2027-02-06','2027-02-07',
  '2027-02-08','2027-02-09','2027-02-10','2027-03-29','2029-06-01']){
  const d=day(date);
  assert.equal(kind(d),'day',date);
  if(d.slots.length>1)assert.equal(kind(d,advance,d.slots[0].id),null,date);
  assert.equal(kind(d,{operations:[{type:'settle-school-year'}]}),null,date);
  assert.equal(kind(d,{operations:[{type:'read-semester-review'}]}),null,date);
 }
 assert.equal(kind(day('2029-06-29')),null);
});
test('weekly vacation uses the canonical segment and does not label same-week steps',()=>{
 const d=day('2026-08-17');
 assert.equal(d.kind,'long-vacation');assert.equal(kind(d),'day');
 assert.equal(boundaryKind({date:d.date,slotId:d.slots[0].id},{...plan,vacation:{id:'accepted'}},d,advance),null);
 const end=day(d.segment.end);assert.equal(kind(end),'week');
 assert.equal(kind(d,{operations:[{type:'p-draw'}]}),null);
});
test('split preserves the exact authorized activity, slot activity IDs, and request metadata',()=>{
 const request={id:'opaque',expectedRevision:4,operations:[{type:'school-action',activity:'rest'}]};
 assert.deepEqual(finishBeforeBoundary(request,{kind:'private',activityIds:[]}),{...request,operations:[{type:'campus',activity:'rest'},{type:'finish-slot',completedActivityIds:[]}]});
 const fixed={...request,operations:[{type:'school-action',activity:'automatic'}]};
 assert.deepEqual(finishBeforeBoundary(fixed,{kind:'activity',activityIds:['protected']}),{...fixed,operations:[{type:'campus',activity:'automatic'},{type:'finish-slot',completedActivityIds:['protected']}]});
 assert.deepEqual(finishBeforeBoundary(fixed,{kind:'period',activityIds:[]}).operations,[{type:'finish-slot',completedActivityIds:[]}]);
 assert.equal(finishBeforeBoundary(advance,{kind:'private',activityIds:[]}),advance);
});
test('date reveal reads formal school, camp, spring festival and vacation anchors',()=>{
 assert.deepEqual(calendarRevealDetails(day('2026-07-20'),CALENDAR_VERSION),{period:'高一暑輔・第 1 週',date:'7 月 20 日',weekday:'星期一'});
 assert.deepEqual(calendarRevealDetails(day('2026-09-08'),CALENDAR_VERSION),{period:'高一上學期・第 3 週',date:'9 月 8 日',weekday:'星期二'});
 assert.equal(calendarRevealDetails(day('2027-02-06'),CALENDAR_VERSION).period,'春節');
 assert.equal(calendarRevealDetails(day('2026-08-17'),CALENDAR_VERSION).period,'暑假・第 1 週');
 assert.equal(calendarRevealDetails(calendarDay('2027-01-25',1),CALENDAR_VERSION).period,'高一寒輔・第 1 週');
});

test('a completed story can only resume through a fresh standalone same-day plan',()=>{
 const d=day('2026-07-21'),fixed={...plan,id:'plan'},p={date:d.date,slotId:'noon'};
 const request={...advance,operations:[{...advance.operations[0],planId:'plan'}]};
 const next={status:'action',request};
 assert.equal(sameDayStoryAdvance(p,fixed,d,next),request);
 for(const extra of [{status:'attention-required'},{status:'review-required'},{automaticP:true},
  {automaticTG:true},{weekly:true},{settlement:true},{request:{operations:[{type:'finish-slot'}]}},
  {request:{operations:[{...request.operations[0],steps:2}]}},{request:null}])
  assert.equal(sameDayStoryAdvance(p,fixed,d,{...next,...extra}),null);
 for(const date of ['2026-07-20','2026-08-17','2026-08-23','2027-02-06','2029-06-01','2029-06-29']){
  const end=day(date);
  assert.equal(sameDayStoryAdvance({date,slotId:end.slots.at(-1).id},fixed,end,next),null,date);
 }
 assert.equal(sameDayStoryAdvance(p,{...fixed,vacation:{id:'weekly'}},d,next),null);
});
