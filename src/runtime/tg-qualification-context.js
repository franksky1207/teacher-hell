/** Authoritative read-only context gates shared by reviewed manuscripts. */
import {TG_CAREER_CATALOG} from './tg-career-catalog.js';

const admissionPrep=new Map();
for(const story of TG_CAREER_CATALOG){
 if(story.poolId!=='T5-5:before'||!story.window?.phaseConfirmed)continue;
 for(const d of story.window.dates)admissionPrep.set(d,story.window.grade);
}
// calendar.js can emit assembly/class-meeting without its activity flag.
export const tgSlotReservedForSchool=slot=>slot.protected||['assembly','class-meeting','exam','activity'].includes(slot.kind);
export const TG_DAY_CONDITIONS=Object.freeze(['outside-admissions-exam-prep']);
export const TG_SLOT_CONDITIONS=Object.freeze(['end-of-night-study','before-class-meeting']);
export function allowsTgReviewDay(day,requirements=[]){
 return requirements.every(r=>r==='outside-admissions-exam-prep'&&admissionPrep.get(day.date)!==day.grade);
}
export function allowsTgReviewSlot(day,slot,requirements=[]){
 if(!requirements.length)return true;
 const i=day.slots.findIndex(s=>s.id===slot.id);
 return requirements.every(r=>{
  if(day.kind!=='school'||i<0)return false;
  if(r==='end-of-night-study')return slot.id==='study3'&&slot.kind==='study3'&&
   day.slots.some(s=>s.id==='study1'&&s.kind==='study1')&&day.slots.some(s=>s.id==='study2'&&s.kind==='study2');
  if(r==='before-class-meeting')return day.slots.slice(i+1).some(s=>s.kind==='class-meeting');
  return false;
 });
}
