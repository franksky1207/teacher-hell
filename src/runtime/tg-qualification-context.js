/** Authoritative read-only context gates shared by reviewed manuscripts. */
import {weekday} from '../calendar/civil.js';
import {TG_CAREER_CATALOG} from './tg-career-catalog.js';

const admissionPrep=new Map();
for(const story of TG_CAREER_CATALOG){
 if(story.poolId!=='T5-5:before'||!story.window?.phaseConfirmed)continue;
 for(const d of story.window.dates)admissionPrep.set(d,story.window.grade);
}
// calendar.js can emit assembly/class-meeting without its activity flag.
export const tgSlotReservedForSchool=slot=>slot.protected||['assembly','class-meeting','exam','activity'].includes(slot.kind);
export const TG_DAY_CONDITIONS=Object.freeze(['outside-admissions-exam-prep','school-night-study','school-monday']);
export const TG_SLOT_CONDITIONS=Object.freeze(['end-of-night-study','before-class-meeting']);
function regularNightStudy(day){
 return day.kind==='school'&&['study1','study2','study3'].every(id=>day.slots.some(s=>s.id===id&&s.kind===id&&!tgSlotReservedForSchool(s)));
}
export function allowsTgReviewDay(day,requirements=[]){
 return requirements.every(r=>{
  if(r==='outside-admissions-exam-prep')return admissionPrep.get(day.date)!==day.grade;
  if(r==='school-night-study')return regularNightStudy(day);
  if(r==='school-monday')return day.kind==='school'&&weekday(day.date)===1;
  return false;
 });
}
export function allowsTgReviewSlot(day,slot,requirements=[]){
 if(!requirements.length)return true;
 const i=day.slots.findIndex(s=>s.id===slot.id);
 return requirements.every(r=>{
  if(day.kind!=='school'||i<0)return false;
  if(r==='end-of-night-study')return slot.id==='study3'&&regularNightStudy(day);
  if(r==='before-class-meeting')return day.slots.slice(i+1).some(s=>s.kind==='class-meeting');
  return false;
 });
}
