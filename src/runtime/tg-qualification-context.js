/** Authoritative read-only context gates shared by reviewed manuscripts. */
import {TG_CAREER_CATALOG} from './tg-career-catalog.js';

const admissionPrep=new Map();
for(const story of TG_CAREER_CATALOG){
 if(story.poolId!=='T5-5:before'||!story.window?.phaseConfirmed)continue;
 for(const d of story.window.dates)admissionPrep.set(d,story.window.grade);
}
export const TG_DAY_CONDITIONS=Object.freeze(['outside-admissions-exam-prep']);
export const TG_SLOT_CONDITIONS=Object.freeze(['end-of-night-study']);
export function allowsTgReviewDay(day,requirements=[]){
 return requirements.every(r=>r==='outside-admissions-exam-prep'&&admissionPrep.get(day.date)!==day.grade);
}
export function allowsTgReviewSlot(day,slot,requirements=[]){
 return requirements.every(r=>r==='end-of-night-study'&&day.kind==='school'&&slot.id==='study3'&&
  slot.kind==='study3'&&day.slots.some(s=>s.id==='study1'&&s.kind==='study1')&&day.slots.some(s=>s.id==='study2'&&s.kind==='study2'));
}
