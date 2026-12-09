import test from 'node:test';
import assert from 'node:assert/strict';
import { CALENDAR_VERSION } from '../src/calendar/calendar.js';
import { weekday } from '../src/calendar/civil.js';
import { calendarFacts,createCalendarView,monthCells,renderCalendarView,updateCalendarView,upcomingCalendarItems } from '../web/calendar-view.js';
const initial=(today='2026-07-20')=>Object.freeze(createCalendarView({today,startYear:2026,calendarVersion:CALENDAR_VERSION}));
const step=(s,value)=>updateCalendarView(s,{type:'step',value});
test('calendar is Monday-first, July and June outside cells cannot be selected',()=>{
 const a=initial(),b=initial('2029-06-29'),cells=monthCells(a);
 assert.equal(weekday(cells[0].date),1);assert.equal(cells.length%7,0);
 assert.equal(a.selected,'2026-07-20');assert.equal(b.selected,'2029-06-29');
 assert.ok(cells.find(x=>x.date==='2026-07-19')?.facts==null);
 assert.ok(monthCells(b).find(x=>x.date==='2029-06-30').facts==null);
 assert.equal(updateCalendarView(a,{type:'date',value:'2026-07-19'}),a);
 assert.equal(step(a,-1).month,'2026-07');assert.equal(step(b,1).month,'2029-06');
 assert.match(renderCalendarView(b),/教師三年生涯結算日/);
});
test('December crosses into January; leap-day selection and today leave saved inputs untouched',()=>{
 const dec=initial('2026-12-15'),jan=step(dec,1);assert.equal(jan.month,'2027-01');assert.equal(step(jan,-1).month,'2026-12');
 const leap=initial('2028-02-28'),picked=updateCalendarView(leap,{type:'date',value:'2028-02-29'});
 assert.equal(picked.selected,'2028-02-29');assert.equal(leap.selected,'2028-02-28');assert.equal(weekday(picked.selected),2);
 assert.equal(updateCalendarView(step(leap,1),{type:'today'}).selected,leap.today);
 assert.equal(updateCalendarView(dec,{type:'year',value:2029}).month,'2029-06');
 assert.equal(updateCalendarView(jan,{type:'month',value:3}).month,'2027-03');
});
test('fixed dates keep grade, activity, exams, holidays, admissions and aftercare separate',()=>{
 const s=initial(),day=d=>calendarFacts(s,d),names=d=>day(d).items.map(x=>x.name);
 assert.equal(day('2026-07-20').kind,'summer-camp');assert.equal(day('2027-01-25').kind,'winter-camp');assert.equal(day('2027-02-06').kind,'spring-festival');assert.equal(day('2027-07-05').kind,'long-vacation');
 assert.equal(day('2026-09-05').kind,'weekend');assert.ok(names('2026-09-05').includes('家長日'));
 assert.deepEqual(names('2026-09-04').slice(0,2),['週會','班會']);
 assert.equal(day('2026-12-04').grade,1);assert.ok(names('2026-12-04').includes('校外教學'));
 assert.equal(day('2027-12-03').grade,2);assert.ok(names('2027-12-03').includes('校外教學'));
 assert.equal(day('2029-01-20').grade,3);assert.ok(names('2029-01-20').includes('正式學測'));
 assert.ok(names('2026-10-05').includes('第 1 次段考'));
 assert.ok(names('2029-03-21').includes('繁星結果'));
 assert.equal(day('2029-06-02').kind,'aftercare');assert.ok(names('2029-06-01').includes('畢業典禮'));
 assert.equal(day('2029-06-29').kind,'aftercare');
});


test('G08 only renders admitted details from witnessed slots and never from future dates',()=>{
 const newer=createCalendarView({today:'2026-09-05',startYear:2026,calendarVersion:CALENDAR_VERSION,
  journalDates:['2026-09-05','2026-09-06','2026-07-19'],
  seenSlotsByDate:{'2026-09-05':['afternoon'],'2026-09-18':['p6','p7']}});
 assert.deepEqual(calendarFacts(newer,'2026-09-05').items.find(x=>x.name==='家長日'),{kind:'activity',name:'家長日'});
 assert.deepEqual(calendarFacts(newer,'2026-09-18').items.find(x=>x.name==='週會'),{kind:'activity',name:'週會'});
 assert.match(renderCalendarView(newer),/data-action="calendar-journal:2026-09-05"/);
 const future=updateCalendarView(newer,{type:'date',value:'2026-09-18'});
 assert.match(renderCalendarView(future),/僅列固定事項名稱/);
 assert.doesNotMatch(renderCalendarView(future),/data-action="calendar-journal:|第 6 節|第 7 節/);
 const observed=createCalendarView({today:'2026-09-05',startYear:2026,calendarVersion:CALENDAR_VERSION,
  seenSlotsByDate:{'2026-09-05':['morning'],'2026-09-04':['p6']}});
 assert.equal(calendarFacts(observed,'2026-09-05').items[0].detail,'上午');
 assert.equal(calendarFacts(observed,'2026-09-04').items[0].detail,'第 6 節');
 assert.equal(calendarFacts(observed,'2026-09-04').items[1].detail,undefined);
 assert.equal(calendarFacts(initial('2026-09-06'),'2026-09-05').items[0].detail,undefined,'past alone is not disclosure');
});

test('G08 calendar uses legal semester jumps and vacation bands without changing game today',()=>{
 const a=initial('2028-05-08'),years=['2026','2027','2027','2028','2028','2029'];
 const jumps=years.map((y,index)=>{
  const b=updateCalendarView(a,{type:'semester',value:index});
  assert.equal(b.today,a.today);
  assert.equal(b.selected.slice(0,4),y);
  assert.ok(monthCells(b).some(({date,facts})=>date===b.selected&&facts));
  return b.selected;
 });
 assert.equal(jumps[0],a.start);
 assert.equal(jumps[5],'2029-02-19','high-three winter has no tutoring session to jump to');
 assert.equal(new Set(jumps).size,6);
 assert.equal(updateCalendarView(a,{type:'semester',value:6}),a);
 assert.equal(updateCalendarView(step(a,1),{type:'today'}).selected,a.today);
 assert.equal(createCalendarView(a).selected,a.today);
 assert.equal(calendarFacts(a,'2026-08-02').band,'summer-camp','summer tutoring includes weekend band');
 assert.equal(calendarFacts(a,'2027-01-25').band,'winter-camp');
 assert.equal(calendarFacts(a,'2027-02-06').band,'winter-break','Spring Festival preserves the encompassing winter band');
 assert.equal(calendarFacts(a,'2027-07-05').band,'summer-break');
 assert.equal(calendarFacts(a,'2029-06-15').band,'');
 assert.equal(updateCalendarView(initial('2028-02-28'),{type:'date',value:'2028-02-31'}).selected,'2028-02-28');
});

test('G08 important fixed agenda deduplicates consecutive exam days and never includes private data',()=>{
 const a=initial('2026-10-04'),upcoming=upcomingCalendarItems(a);
 const exam=upcoming.filter(x=>x.name==='第 1 次段考');
 assert.deepEqual(exam,[{name:'第 1 次段考',date:'2026-10-05',days:1}]);
 assert.equal(upcoming.length,3);
 assert.ok(upcoming.every(x=>x.date>a.today&&Object.keys(x).length===3));
 assert.ok(upcomingCalendarItems(initial('2026-10-05')).every(x=>x.name!=='第 1 次段考'));
 assert.deepEqual(upcomingCalendarItems(initial('2029-06-29')),[]);
});
