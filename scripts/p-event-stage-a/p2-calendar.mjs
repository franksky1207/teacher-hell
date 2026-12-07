/** P2 story QA only: read the existing cohort calendar; never drive game dates. */
import {calendarDay,gradeAt,SENIOR_CALENDAR_VERSION} from '../../src/calendar/calendar.js';
const start='2026-07-20',end='2029-06-01';
const dates=(first,last)=>{const out=[];for(let d=new Date(first+'T00:00:00Z');d.toISOString().slice(0,10)<=last;d.setUTCDate(d.getUTCDate()+1))out.push(d.toISOString().slice(0,10));return out;};
const seasonOf=d=>[11,12,1,2,3].includes(Number(d.slice(5,7)))?'winter':'summer';
export function p2CalendarWindows(){
 const ranges=[];let range=null;
 for(const date of dates(start,end)){
  const day=calendarDay(date,gradeAt(date,2026),SENIOR_CALENDAR_VERSION);
  // The senior calendar retains a base vacation slot under the formal exam flag.
  // P2's planning authority excludes those P4 dates before splitting the remaining vacation.
  if(day.kind!=='long-vacation'||day.activities.some(a=>a.kind==='formal-gsat')){range=null;continue;}
  if(!range){range=[];ranges.push(range);}
  range.push(date);
 }
 return ranges.flatMap(range=>Array.from({length:Math.ceil(range.length/7)},(_,i)=>{
  const days=range.slice(i*7,i*7+7), first=days[0],last=days.at(-1),season=seasonOf(first);
  if(days.some(d=>seasonOf(d)!==season))throw new RangeError('P2 calendar window crosses approved seasons');
  return {id:'vacation:'+range[0]+':'+range.at(-1)+':'+i,first,last,length:days.length,season};
 }));
}
export function validateP2StoryWindow(story,windows=p2CalendarWindows()){
 const {segmentDays,season,poolRef}=story.trigger??{};
 if(segmentDays?.length!==1||![1,2,3,4,6,7].includes(segmentDays[0]))throw new RangeError('P2 window: declare exactly one approved length');
 const n=segmentDays[0],eligible=windows.filter(w=>w.length===n&&w.season===season);
 if(!eligible.length|| (n<=4?!eligible.some(w=>w.id===poolRef):!!poolRef))
  throw new RangeError('P2 window: exact short segment required; 6/7-day stories use only the season and length pool');
 const covered=new Set(story.pages.map(p=>p.dayOffset));
 if(covered.size!==n||Array.from({length:n},(_,i)=>i).some(i=>!covered.has(i)))
  throw new RangeError('P2 window: every planned day needs at least one explicit page');
 return story;
}
