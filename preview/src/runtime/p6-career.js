/** A P6 story uses a dated H4 vacation-day cursor, not an added calendar slot. */
import { addDays,dayNumber } from '../calendar/civil.js';
import { createRandom } from '../numeric/random.js';
import { P6_CAREER_STORIES } from './p6-career-catalog.generated.js';

const START='2029-06-02', END='2029-06-29';
const WORLD='teacher-hell/world';
// 2026-12-09 decision: use the three existing summer trip outfits; only P6
// draws one per onsite graduate. The calendar's school trip remains ordered.
export const P6_WARDROBE_CELLS=Object.freeze(['graduation-trip-1','graduation-trip-2','graduation-trip-3']);
export const p6Week=date=>date>=START&&date<=END?'week-'+(1+Math.floor((dayNumber(date)-dayNumber(START))/7)):null;
export const p6OccurrenceKey=date=>p6Week(date)?'p6:'+p6Week(date):null;
export function p6QualifiedGraduates(world,adoption,order=Infinity){
 const n=world.numeric.evolution.world,r=world.extensions[WORLD];
 const cohort=n.registry?.cohorts.find(c=>c.startYear===r.plan.startYear);
 if(!cohort||!adoption?.ceremonyFactId)return [];
 const ceremony=r.facts.find(f=>f.id===adoption.ceremonyFactId&&f.order<order);
 if(!ceremony)return [];
 const excluded=new Set(r.history.filter(h=>h.order<order&&h.order>ceremony.order&&h.type==='school')
  .flatMap(h=>{const c=h.data.change;
   return c.type==='school-leave'&&c.status!=='graduated'||c.type==='school-transfer-complete'?
    [c.personId??n.registry.transfers.find(t=>t.id===c.id)?.personId]:[];
  }));
 return ceremony.data.graduationSummary.students.filter(s=>s.qualification?.eligible&&n.people[s.personId]?.kind==='student'&&
   !excluded.has(s.personId)&&n.registry.enrollments.some(e=>e.personId===s.personId&&e.classId===cohort.classId&&
     e.from<=adoption.ceremonyDate&&(e.until===null||e.until>=adoption.ceremonyDate)))
  .map(s=>s.personId).sort();
}
function weekRandom(attemptId,week){
 let seed=0x811c9dc5;
 for(const ch of 'P6-H4-v1:'+attemptId+':'+week)seed=Math.imul(seed^ch.codePointAt(0),0x01000193);
 return createRandom(seed>>>0);
}
/** Lock one selection per absolute week. Late adoption may qualify only
 * future compatible dates and never changes the originally authored gates. */
export function planP6Draw({date,attemptId,graduateIds,availableDates}){
 const week=p6Week(date);
 if(!week)return null;
 const last=addDays(START,Number(week.at(-1))*7-1), dates=new Set(availableDates);
 const candidates=P6_CAREER_STORIES.filter(s=>s.trigger.poolRef===week).flatMap(story=>{
   const roles=Object.keys(story.participants).sort();
   const legal=story.trigger.dates.filter(d=>d>=date&&d<=last&&dates.has(d));
   return roles.length<=graduateIds.length&&legal.length?[{story,legal,roles}]:[];
 });
 if(!candidates.length)return null;
 const random=weekRandom(attemptId,week),randomBefore=random.snapshot();
 const {story,legal,roles}=candidates[random.integer(0,candidates.length-1)];
 const plannedDate=legal[random.integer(0,legal.length-1)],narrativeSlot=story.trigger.slots[random.integer(0,story.trigger.slots.length-1)];
 const available=[...graduateIds];
 const roleBindings=Object.fromEntries(roles.map(role=>[role,available.splice(random.integer(0,available.length-1),1)[0]]));
 const onsite=roles.filter(role=>story.participants[role].onsite);
 const wardrobe=Object.fromEntries(onsite.map(role=>[role,P6_WARDROBE_CELLS[random.integer(0,P6_WARDROBE_CELLS.length-1)]]));
 return {version:1,graduateIds:[...graduateIds],candidateIds:candidates.map(c=>c.story.id),randomBefore,plan:{
   occurrenceKey:'p6:'+week,status:'selected',category:'P6',storyId:story.id,sourceSha256:story.sha256,pageCount:story.pageCount,
   date:plannedDate,startSlot:'vacation-day',narrativeSlot,coveredSlots:[],roleBindings,wardrobe,random:random.snapshot()
 }};
}
