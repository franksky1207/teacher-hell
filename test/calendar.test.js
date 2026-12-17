import test from 'node:test';
import assert from 'node:assert/strict';
import {CALENDAR,CALENDAR_VERSION,SENIOR_CALENDAR_VERSION,THREE_YEAR,calendarDay,yearData,semester,examSchedule,careerRange,newCareerStart,newThreeYearStart,gradeAt,positionFor,positionAt,cursorFor,nextPosition} from '../src/calendar/calendar.js';
import {addDays,weekday} from '../src/calendar/civil.js';

test('calendar: only the fixed 2026–2029 cohort and six semesters exist',()=>{
 assert.deepEqual(CALENDAR.range,['2026-07-20','2029-06-29']);
 assert.deepEqual(CALENDAR.years.map(y=>y.year),[2026,2027,2028,2029]);
 assert.equal(CALENDAR_VERSION,SENIOR_CALENDAR_VERSION);
 assert.deepEqual(CALENDAR.years.flatMap(y=>y.terms).map(t=>t.id),['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring']);
 assert.deepEqual(CALENDAR.conflicts,[]);
 for(const date of ['2026-07-19','2029-06-30','2065-12-31'])assert.throws(()=>calendarDay(date,1));
 assert.throws(()=>careerRange(2026,'career-30'));
 assert.throws(()=>careerRange(2027,THREE_YEAR));
 assert.throws(()=>calendarDay('2028-09-01',3,'tw-school-2026-2065-senior-h1-v1'));
});
test('calendar: legal dates, protected activities and grade-specific exams',()=>{
 for(const date of ['2026-07-20','2026-12-04','2027-05-07','2027-12-03','2028-05-10','2028-07-27','2028-12-13','2029-01-19','2029-01-22','2029-05-09','2029-06-01','2029-06-29']){
  for(const grade of [1,2,3]){
   const d=calendarDay(date,grade),slots=d.slots.map(x=>x.id);
   assert.equal(d.date,date);assert.ok(slots.length>0&&slots.length<32);
   assert.equal(slots.length,new Set(slots).size);
   assert.ok(d.slots.every(s=>s.protected===Boolean(s.activityIds.length)));
   assert.equal(d.backgroundProceduresContinue,true);
  }
 }
 assert.deepEqual(examSchedule('2029:spring',3).map(x=>x.dates),[['2029-04-05','2029-04-06'],['2029-05-09','2029-05-10']]);
 assert.deepEqual(examSchedule('2029:spring',2)[1].dates,['2029-05-07','2029-05-08']);
 assert.equal(calendarDay('2029-01-19',3).kind,'holiday');
 assert.equal(calendarDay('2029-01-19',1).kind,'school');
 assert.equal(calendarDay('2029-01-22',3).kind,'long-vacation');
 assert.equal(calendarDay('2029-01-22',1).kind,'winter-camp');
 assert.equal(calendarDay('2029-06-02',3).kind,'long-vacation');
 assert.ok(calendarDay('2028-07-27',3).activities.some(a=>a.kind==='mock-gsat'));
 assert.ok(calendarDay('2029-01-20',3).activities.some(a=>a.kind==='formal-gsat'));
});
test('2029-01-19: senior GSAT study leave, review day, adjacent school days and national exam',()=>{
 const before=calendarDay('2029-01-18',3),leave=calendarDay('2029-01-19',3),junior=calendarDay('2029-01-19',1),middle=calendarDay('2029-01-19',2);
 assert.equal(before.kind,'school');
 assert.equal(before.finalReview,false);
 assert.ok(before.slots.some(slot=>slot.period!==null),'senior students still attend Jan 18');
 assert.equal(leave.kind,'holiday');
 assert.deepEqual(leave.holiday.map(h=>h.name),['高三學測考前放假']);
 assert.equal(leave.courseSemesterId,'2028:autumn');
 assert.equal(leave.finalReview,true);
 assert.equal(leave.annualBoundary,false);
 assert.equal(leave.quota.kind,'holiday');
 assert.deepEqual(leave.slots.map(slot=>slot.id),['morning','afternoon','evening']);
 assert.ok(leave.slots.every(slot=>slot.period===null));
 for(const other of [junior,middle]){
  assert.equal(other.kind,'school');
  assert.equal(other.holiday.length,0);
  assert.ok(other.slots.some(slot=>slot.period!==null));
 }
 const last=leave.slots.at(-1).id,pos=positionFor('2029-01-19',last,2026);
 assert.equal(pos.statisticsPeriodId,'2028:autumn');
 const next=nextPosition(pos,2026);
 assert.deepEqual([next.date,next.slotId],['2029-01-20','morning']);
 for(const date of ['2029-01-20','2029-01-21','2029-01-22']){
  const exam=calendarDay(date,3);
  assert.ok(exam.activities.some(a=>a.kind==='formal-gsat'));
  assert.ok(exam.slots.filter(s=>s.id!=='private').every(s=>s.protected));
  assert.equal(exam.quota.max,0,'GSAT day must not draw regular events');
 }
 assert.equal(calendarDay('2029-01-22',3).kind,'long-vacation','seniors do not attend winter camp');
 assert.equal(calendarDay('2029-01-22',1).kind,'winter-camp');
 assert.equal(calendarDay('2029-01-22',2).kind,'winter-camp');
});

test('calendar: daily slots and vacations do not create phantom school periods',()=>{
 const y=yearData(2026),school=calendarDay(y.autumnStart,1);
 assert.equal(school.quota.max,5);
 assert.ok(school.slots.some(s=>s.id==='private'));
 const tue=calendarDay(addDays(y.autumnStart,1),1);
 assert.equal(tue.slots.filter(s=>s.id.startsWith('study')).length,3);
 assert.equal(tue.quota.nightStudyMax,1);
 assert.equal(calendarDay('2028-09-16',3).kind,'grade3-saturday');
 assert.deepEqual(calendarDay('2028-09-16',3).slots.map(s=>s.id),['morning','afternoon','private']);
 assert.equal(calendarDay('2029-03-17',3).kind,'weekend');
 assert.equal(calendarDay('2029-03-17',3).quota.max,1);
 const vacation=calendarDay('2027-07-05',1);assert.equal(vacation.kind,'long-vacation');assert.equal(vacation.segment.quota,1);
 const festival=calendarDay('2029-02-12',1);assert.equal(festival.kind,'spring-festival');assert.equal(festival.segment.quota,1);
});
test('calendar: exams and activities retain their legal slot types',()=>{
 const exam=calendarDay('2026-10-05',1);
 assert.ok(exam.exam&&exam.slots.some(s=>s.kind==='exam'));
 const trip=calendarDay('2026-12-04',1);
 assert.ok(trip.activities.some(a=>a.kind==='field-trip')&&trip.slots.some(s=>s.protected));
});
test('calendar: fixed three-year cursor roundtrip and post-completion boundary',()=>{
 const range=careerRange(2026,THREE_YEAR);
 assert.deepEqual(range,{start:'2026-07-20',end:'2029-06-29',startYear:2026});
 for(const date of ['2026-07-20','2027-06-25','2027-07-19','2028-06-30','2028-07-24','2029-06-29']){
  const grade=gradeAt(date,2026),d=calendarDay(date,grade),slot=d.slots.at(-1).id,p=positionFor(date,slot,2026);
  const cursor=cursorFor(date,slot,2026);
  assert.deepEqual(positionAt(cursor,2026),p);
  assert.ok([1,2,3].includes(p.serviceYear));
 }
 const end=calendarDay(range.end,gradeAt(range.end,2026)),last=positionFor(range.end,end.slots.at(-1).id,2026);
 assert.equal(last.serviceYear,3);assert.throws(()=>nextPosition(last,2026),/RANGE/);
 for(const date of ['2026-01-01','2027-06-30','2028-11-01','2029-06-29']){
  assert.deepEqual(newThreeYearStart(date),range);assert.deepEqual(newCareerStart(date),range);
 }
 for(const date of ['2027-02-29','2028-02-30','2027-06-30T00:00:00+08:00'])assert.throws(()=>newThreeYearStart(date));
});

test('all 70 instructional camp dates keep daytime courses without late study',()=>{
 const {start,end}=careerRange(2026),counts={};
 const evening=['dinner','study1','study2','study3'];
 for(let date=start;date<=end;date=addDays(date,1)){
  const grade=gradeAt(date,2026),day=calendarDay(date,grade),ids=day.slots.map(s=>s.id);
  if(['summer-camp','winter-camp'].includes(day.kind)){
   const key=grade+':'+day.kind;counts[key]=(counts[key]??0)+1;
   assert.ok(evening.every(id=>!ids.includes(id)),date);
   // Days with a formal all-day activity keep that activity's established layout.
   if(!day.activities.some(a=>a.slots.includes('all')))
    assert.deepEqual(ids,['early','p1','p2','p3','p4','lunch','noon','p5','p6','p7','p8','private'],date);
  }else if(day.kind==='school'&&!day.activities.some(a=>a.slots.includes('all'))){
   const weekdays=grade===3&&day.term.id.endsWith(':spring')?[1,4]:({1:[2,4],2:[1,4,5],3:[1,2,4,5]})[grade];
   assert.deepEqual(ids.filter(id=>evening.includes(id)),weekdays.includes(day.weekday)?evening:[],date);
  }
 }
 assert.deepEqual(counts,{'1:summer-camp':20,'1:winter-camp':5,'2:summer-camp':20,'2:winter-camp':5,'3:summer-camp':20});
 for(const date of ['2026-07-21','2027-07-19','2028-07-24']){
  const position=positionFor(date,'p8',2026);
  assert.equal(nextPosition(position,2026).slotId,'private',date);
  assert.equal(positionAt(cursorFor(date,'private',2026),2026).slotId,'private',date);
 }
 assert.throws(()=>positionAt(cursorFor('2026-07-21','private',2026),2026,THREE_YEAR,'tw-school-2026-2029-senior-h1-v3'),{code:'CALENDAR_VERSION'});
});

test('P-26: all three Teachers’ Day celebrations precede the holiday and retain only p6/p7 protection',()=>{
 const dates=['2026-09-24','2027-09-27','2028-09-27'];
 const schedule=CALENDAR.years.flatMap(y=>y.activities).filter(a=>a.kind==='teachers-day');
 assert.deepEqual(schedule.map(a=>a.date),dates);
 for(const [index,date] of dates.entries()){
  const grade=index+1, year=2026+index, id=year+':autumn:teachers-day:123';
  const day=calendarDay(date,grade),holiday=year+'-09-28';
  assert.equal(gradeAt(date,2026),grade);
  assert.ok(date<holiday);
  assert.equal(calendarDay(holiday,grade).kind,'holiday');
  assert.equal(day.kind,'school');assert.equal(day.exam,false);
  assert.deepEqual(day.activities.map(a=>a.id),[id]);
  assert.deepEqual(schedule[index].slots,['p6','p7']);
  assert.deepEqual(day.slots.filter(s=>s.protected).map(s=>[s.id,s.kind,s.activityIds]),[['p6','activity',[id]],['p7','activity',[id]]]);
  const first=positionFor(date,'p5',2026),p6=nextPosition(first,2026),p7=nextPosition(p6,2026),p8=nextPosition(p7,2026);
  assert.deepEqual([p6,p7,p8].map(p=>[p.date,p.slotId]),[[date,'p6'],[date,'p7'],[date,'p8']]);
  const previous=addDays(date,-1),prevLast=calendarDay(previous,grade).slots.at(-1);
  assert.deepEqual(nextPosition(positionFor(previous,prevLast.id,2026),2026),positionFor(date,'early',2026));
  assert.deepEqual(nextPosition(positionFor(date,day.slots.at(-1).id,2026),2026),positionFor(addDays(date,1),calendarDay(addDays(date,1),grade).slots[0].id,2026));
 }
 assert.equal(calendarDay('2026-09-25',1).holiday[0].name,'中秋節');
 for(const [date,grade] of [['2026-10-01',1],['2027-09-30',2]]){
  const day=calendarDay(date,grade);
  assert.equal(day.kind,'school');
  assert.ok(!day.activities.some(a=>a.kind==='teachers-day'));
  assert.deepEqual(day.slots.filter(s=>['p6','p7'].includes(s.id)).map(s=>[s.id,s.kind,s.protected,s.activityIds]),[['p6','period',false,[]],['p7','period',false,[]]]);
 }
});
