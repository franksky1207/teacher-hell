/** P2 authoring QA and runtime share the same fixed legal windows. */
import {pCareerWindows} from '../../src/runtime/p-career.js';
export {pCareerWindows as p2CalendarWindows};
export function validateP2StoryWindow(story,windows=pCareerWindows()){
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
