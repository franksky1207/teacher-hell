// Read-only calendar/P12 comparison. Run from repository: node research/p29-timing-boundary-probe.mjs
import assert from 'node:assert/strict';
import {careerRange,calendarDay,gradeAt,CALENDAR_VERSION,positionFor} from '../src/calendar/calendar.js';
import {pDay,pCareerWindows} from '../src/runtime/p-career.js';
import {addDays} from '../src/calendar/civil.js';
import {boundaryKind} from '../web/calendar-boundary-view.js';
import {privateTimeWindow} from '../src/runtime/private-time-journal.js';
const range=careerRange(2026);
const plan={validation:'fixed-calendar-v2',startYear:2026,calendarVersion:CALENDAR_VERSION,career:{version:2,mode:'three-year',difficulty:'normal',backgroundSeed:0}};
const rawKinds={},categories={},staticP23ByCategory={},rawSegments=new Set(),p12WeekEnds=[],p4InsideVacation=[];
let dates=0,slots=0,daily=0;
for(let date=range.start;date<=range.end;date=addDays(date,1)){
  const day=calendarDay(date,gradeAt(date,2026)),p=pDay(date),slotId=day.slots.at(-1).id;
  dates++;slots+=day.slots.length;
  rawKinds[day.kind]=(rawKinds[day.kind]||0)+1; categories[p.category]=(categories[p.category]||0)+1;
  if(day.kind==='long-vacation')rawSegments.add(day.segment.id);
  if(p.category==='H4')continue;
  if(p.category!=='P2')daily++;
  // The probe's operation contains only the documented display shape, not a valid transaction or proof that its planner offers it.
  const type=boundaryKind(positionFor(date,slotId,2026),plan,day,{operations:[{type:'advance-time',steps:1,planId:'static-probe'}]});
  if(type==='week')p12WeekEnds.push({date,segment:day.segment.id,p2Occurrence:p.occurrenceKey,p2End:p.window?.last??null});
  if(p.category==='P4'&&day.kind==='long-vacation')p4InsideVacation.push({date,pool:p.poolRef,slotIds:day.slots.map(s=>s.id),boundary:type,rawSegment:day.segment.id});
  if(privateTimeWindow(plan,{date,slotId}))staticP23ByCategory[p.category]=(staticP23ByCategory[p.category]||0)+1;
}
const result={scope:'static official calendar and boundary classifier, not planner authorization or natural play',calendarVersion:CALENDAR_VERSION,range,dates,slots,rawKinds,categories,originalRawGrouping:{daily:dates-rawKinds['long-vacation'],weeks:rawSegments.size-4,total:dates-rawKinds['long-vacation']+rawSegments.size-4},p2OccurrenceGrouping:{daily,weeks:pCareerWindows().length,total:daily+pCareerWindows().length},p12WeekGrouping:{daily,weeks:p12WeekEnds.length,total:daily+p12WeekEnds.length},p4InsideVacation,p12WeekEnds,p2Windows:pCareerWindows(),staticP23ByCategory,staticP23Potential:Object.values(staticP23ByCategory).reduce((a,b)=>a+b,0)};
assert.equal(dates,1076);assert.equal(slots,9527);assert.equal(result.originalRawGrouping.total,955);assert.equal(result.p2OccurrenceGrouping.total,957);assert.equal(result.p12WeekGrouping.total,958);assert.equal(p4InsideVacation.length,3);assert.equal(result.staticP23Potential,884);
console.log(JSON.stringify(result,null,2));
