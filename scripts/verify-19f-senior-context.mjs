/** Late qualification fixture: complete scheduled exam/publication days using
 * production school transactions. No injected marks, dates, or admissions facts.
 * Dates without required preparation are not replayed for this isolated check. */
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {calendarDay,examSchedule,yearData} from '../src/calendar/calendar.js';
import {admissionCalendar} from '../src/calendar/admissions.js';
import {runtimeOf} from '../src/runtime/model.js';
import {planProgression} from '../src/runtime/progression.js';
import {prepareWorldSequence} from '../src/runtime/transactions.js';
import {readAdmissions} from '../src/runtime/academics.js';
import {eventWorld} from '../test/support/event-fixtures.js';
import {academicAt} from '../test/support/senior-academic.js';

export function qualificationDates(world,until){
 const plan=runtimeOf(world).plan,cohort=plan.startYear;
 const year=cohort+2,fall=yearData(year+1).winterFinal;
 const days=new Map();
 const add=(date,wholeDay=false)=>{if(date<until&&date>=yearData(year).summerCamp)days.set(date,wholeDay||days.get(date)||false);};
 for(const node of admissionCalendar(cohort,plan.calendarVersion))add(node.date,node.kind.startsWith('mock-'));
 for(const term of [`${year}:autumn`,`${year+1}:spring`])for(const exam of examSchedule(term,3))add(exam.dates.at(-1));
 add(fall);
 return [...days].sort(([a],[b])=>a.localeCompare(b));
}

export function seniorQualificationWorld(start,until,{onDay=()=>{}}={}){
 let w=start;
 for(const [date,wholeDay] of qualificationDates(start,until)){
  const day=calendarDay(date,3,runtimeOf(w).plan.calendarVersion);
  const at=wholeDay?day.slots[0]:day.slots.at(-1);
  w=academicAt(w,date,at.id);
  // The existing sequence owner executes and records every same-day command
  // with normal guards, but only validates the full immutable world at the ends.
  w=prepareWorldSequence(w,c=>{
   if(c.position.date!==date||c.position.slotId===day.slots.at(-1).id&&c.slotComplete)return null;
   const next=planProgression(c);
   assert.equal(next.status,'action',JSON.stringify({date,slot:c.position.slotId,status:next.status}));
   return next.request;
  },{limit:2*day.slots.length+7}).world;
  assert.ok(runtimeOf(w).history.some(h=>h.type==='slot-complete'&&h.at.date===date&&h.at.slotId===day.slots.at(-1).id),'Did not finish needed school date '+date);
  onDay(w,date);
 }
 return w;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const until=process.argv[2]??'2029-03-01';
 const start=eventWorld(74,null,null,{version:1,mode:'three-year',difficulty:'hard'});
 const w=seniorQualificationWorld(start,until,{onDay:(w,date)=>console.log(JSON.stringify({date,completed:readAdmissions(w)?.completed?.map(n=>n.kind)??[]}))});
 const records=readAdmissions(w);
 const pupils=Object.values(records?.students??{});
 console.log(JSON.stringify({until,pupils:pupils.length,registered:pupils.filter(p=>p.gsat?.registered).length,
  published:pupils.filter(p=>p.gsat?.published).length,records:records?.completed??[]}));
}
