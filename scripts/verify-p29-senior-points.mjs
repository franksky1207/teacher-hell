/** Formal pure opportunity-window tests using a verified current V3 plan/roster
 * and extracted real historical rows from the earlier (different calendar)
 * natural archive. These explicit inputs are not a fabricated high3 save,
 * and do not claim that the archive itself can be loaded by the current runtime.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {restoreSave} from '../src/storage/format.js';
import {calendarDay,gradeAt} from '../src/calendar/calendar.js';
import {appearanceWindow,studentAppearanceRoster,studentAppearanceState,studentAppearanceUnit} from '../src/runtime/student-appearance-journal.js';
const [fixture,archivePointEvidence]=process.argv.slice(2);
const w=restoreSave(readFileSync(fixture,'utf8')).world,old=JSON.parse(readFileSync(archivePointEvidence,'utf8')),K='teacher-hell/world';
const plan=w.extensions[K].plan,state=studentAppearanceState(w),roster=studentAppearanceRoster(w),attempt=w.identity.attemptId,checked=[];
for(const date of ['2029-01-20','2029-01-21','2029-01-22']){
 const day=calendarDay(date,gradeAt(date,plan.startYear),plan.calendarVersion),last=day.slots.at(-1);
 assert.ok(studentAppearanceUnit(plan,date)&&!studentAppearanceUnit(plan,date).weekly);
 const rows=old.dates[date].filter(h=>day.slots.some(s=>s.id===h.at.slotId));
 for(const slot of day.slots.slice(0,-1)){
  if(slot.protected||slot.activityIds.length){assert.equal(appearanceWindow(w,state,{date,slotId:slot.id},attempt,rows,roster),null);checked.push({date,slot:slot.id,expected:'protected-no-appearance'});}
 }
 const incomplete=rows.filter(h=>!(h.type==='slot-complete'&&h.at.slotId===last.id));
 assert.equal(appearanceWindow(w,state,{date,slotId:last.id},attempt,incomplete,roster),null);
 assert.ok(rows.some(h=>h.type==='slot-complete'&&h.at.slotId===last.id),'Archive lacks actual completion row for this calendar-matching date');
 const selected=appearanceWindow(w,state,{date,slotId:last.id},attempt,rows,roster);
 assert.equal(selected?.unitKey,'day:'+date);assert.equal(selected.mode,'day-end');assert.equal(selected.background,'neutral');
 checked.push({date,slot:last.id,expected:'one independent GSAT day-end after real archived slot-complete',unit:selected.unitKey,selected: selected.mode});
}
for(const date of ['2027-07-18','2028-07-23','2029-01-26','2029-02-02','2029-02-09','2029-02-11']){
 const day=calendarDay(date,gradeAt(date,plan.startYear),plan.calendarVersion),unit=studentAppearanceUnit(plan,date);
 assert.equal(unit?.weekly,true);assert.equal(day.segment.end,date);const slot=day.slots.at(-1);
 const selected=appearanceWindow(w,state,{date,slotId:slot.id},attempt,old.dates[date],roster);
 assert.equal(selected?.unitKey,unit.unitKey);assert.equal(selected.mode,'week-end');assert.equal(selected.background,'neutral');
 checked.push({date,slot:slot.id,expected:'formal week-end projection',unit:unit.unitKey});
}
for(const date of ['2029-06-04','2029-06-11','2029-06-18','2029-06-25','2029-06-29']){
 assert.equal(studentAppearanceUnit(plan,date),null);const day=calendarDay(date,gradeAt(date,plan.startYear),plan.calendarVersion);
 for(const slot of day.slots)assert.equal(appearanceWindow(w,state,{date,slotId:slot.id},attempt,[],roster),null);
 checked.push({date,expected:'aftercare excluded'});
}
console.log(JSON.stringify({scope:'formal pure point function; current V3 plan/roster + real earlier archive rows; not a high3 current V3 transaction',currentCalendar:plan.calendarVersion,archiveCalendar:old.calendarVersion,archivePosition:old.position,checked},null,2));
