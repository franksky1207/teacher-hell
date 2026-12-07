import test from 'node:test';
import assert from 'node:assert/strict';
import { CALENDAR_VERSION } from '../src/calendar/calendar.js';
import { weekday } from '../src/calendar/civil.js';
import { calendarFacts,createCalendarView,monthCells,renderCalendarView,updateCalendarView } from '../web/calendar-view.js';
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
