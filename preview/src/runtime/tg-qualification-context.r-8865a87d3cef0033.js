/** Authoritative read-only context gates shared by reviewed manuscripts. */
import {addDays,weekday,weekMonday} from '../calendar/civil.js';
import {CALENDAR,SENIOR_CALENDAR_VERSION,calendarDay,examSchedule,assessmentCalendar,teachingTerm} from "../calendar/calendar.r-8865a87d3cef0033.js";
import {TG_CAREER_CATALOG} from './tg-career-catalog.js';

const fieldTripDates=Object.freeze(CALENDAR.years.flatMap(y=>y.activities)
 .filter(a=>a.kind==='field-trip').map(a=>a.date));
const admissionPrep=new Map(),admissionWindows=new Map(),tThemeDates=new Set(),firstSummerDates=new Set();
const admissionPools=new Set(['T5-5:before','T6-1:after','T6-2:after','T6-3:single']);
for(const story of TG_CAREER_CATALOG){
 if(story.type==='T'&&story.window)for(const d of story.window.dates)tThemeDates.add(d+':'+story.window.grade);
 if(story.poolId==='T1-1:single'&&story.window?.grade===1&&story.window.phaseConfirmed)
  for(const date of story.window.dates)firstSummerDates.add(date);
 if(!admissionPools.has(story.poolId)||!story.window)continue;
 for(const d of story.window.dates){
  admissionWindows.set(d,story.window.grade);
  if(story.poolId==='T5-5:before'&&story.window.phaseConfirmed)admissionPrep.set(d,story.window.grade);
 }
}
// calendar.js can emit assembly/class-meeting without its activity flag.
export const tgSlotReservedForSchool=slot=>slot.protected||['assembly','class-meeting','exam','activity'].includes(slot.kind);

// A period is a story eligibility category, not a new calendar slot. Preserve the
// authoritative cursor, reservation identity, occupied slots and quotas; projection
// never asks which class, subject, break or meeting is being held right now.
export const TG_STORY_PERIODS=Object.freeze(['morning','afternoon','evening']);
const storyPeriodByCarrier=Object.freeze({
 morning:'morning',early:'morning',p1:'morning',p2:'morning',p3:'morning',p4:'morning',
 afternoon:'afternoon',lunch:'afternoon',noon:'afternoon',p5:'afternoon',p6:'afternoon',p7:'afternoon',p8:'afternoon',
 evening:'evening',dinner:'evening',study1:'evening',study2:'evening',study3:'evening',private:'evening',
});
export function tgStoryPeriodForSlot(slotOrId){
 const id=typeof slotOrId==='string'?slotOrId:slotOrId?.id;
 return Object.hasOwn(storyPeriodByCarrier,id)?storyPeriodByCarrier[id]:null;
}
export function allowsTgStoryPeriod(slot,periods){
 if(!slot||typeof slot!=='object'||!Array.isArray(periods)||tgSlotReservedForSchool(slot))return false;
 const period=tgStoryPeriodForSlot(slot);
 return period!==null&&periods.includes(period);
}

export const TG_DAY_CONDITIONS=Object.freeze(['outside-admissions-exam-prep','school-night-study','school-monday','school-wednesday','outside-t-admissions-windows','yesterday-instruction-day','two-days-ago-instruction-day','tomorrow-instruction-day','school-without-night-study','school-grade-2','outside-t-theme-windows','week-before-regular-exam','two-weeks-before-regular-exam','before-regular-exam-in-term','after-regular-exam-in-term','after-regular-exam-publication-in-term','before-field-trip-in-term','before-friday-field-trip-in-term','tomorrow-class-meeting','school-friday','school-month-end','tomorrow-first-summer-instruction','portfolio-early-secondary-term']);
// Keep the same cardinality contract at compile time and at run time (42 roster slots, one bound).
export const isTgPeerMinimum=n=>Number.isInteger(n)&&n>=1&&n<=41;
export const TG_SLOT_CONDITIONS=Object.freeze(['end-of-night-study','before-class-meeting','immediately-after-class-meeting','immediately-after-ordinary-period','before-this-weeks-class-meeting','immediately-after-morning-study','immediately-after-noon']);
function regularNightStudy(day){
 return day.kind==='school'&&['study1','study2','study3'].every(id=>day.slots.some(s=>s.id===id&&s.kind===id&&!tgSlotReservedForSchool(s)));
}
export function allowsTgReviewDay(day,requirements=[]){
 return requirements.every(r=>{
  if(r==='outside-admissions-exam-prep')return admissionPrep.get(day.date)!==day.grade;
  if(r==='school-night-study')return regularNightStudy(day);
  if(r==='school-without-night-study')return day.kind==='school'&&!day.slots.some(s=>/^study[123]$/.test(s.id));
  if(r==='portfolio-early-secondary-term'){
   // R3 uses enrolled grade 1/2 coursework and activities as portfolio inputs.
   const term=teachingTerm(day.date,SENIOR_CALENDAR_VERSION);
   return day.kind==='school'&&[1,2].includes(day.grade)&&!!term&&!term.camp;
  }
  if(r==='school-grade-2')return day.kind==='school'&&day.grade===2;
  if(r==='school-monday')return day.kind==='school'&&weekday(day.date)===1;
  if(r==='school-wednesday')return day.kind==='school'&&weekday(day.date)===3;
  if(r==='school-friday')return day.kind==='school'&&weekday(day.date)===5;
  if(r==='school-month-end')return day.kind==='school'&&addDays(day.date,1).endsWith('-01');
  if(r==='outside-t-admissions-windows')return admissionWindows.get(day.date)!==day.grade;
  if(r==='outside-t-theme-windows')return !tThemeDates.has(day.date+':'+day.grade);
  if(['week-before-regular-exam','two-weeks-before-regular-exam','before-regular-exam-in-term','after-regular-exam-in-term'].includes(r)){
   if(day.kind!=='school')return false;
   const term=teachingTerm(day.date,SENIOR_CALENDAR_VERSION);
   if(!term||term.camp)return false;
   const nextMonday=addDays(weekMonday(day.date),7);
   const nextSunday=addDays(nextMonday,r==='two-weeks-before-regular-exam'?13:6);
   return examSchedule(term.id,day.grade,SENIOR_CALENDAR_VERSION).some(round=>
      round.kind==='term-exam'&&(r==='before-regular-exam-in-term'?round.dates[0]>day.date:
        r==='after-regular-exam-in-term'?round.dates.at(-1)<day.date:
        round.dates[0]>=nextMonday&&round.dates[0]<=nextSunday));
  }
  if(r==='tomorrow-first-summer-instruction'){
   if(day.kind!=='summer-camp'||day.grade!==1||!firstSummerDates.has(day.date))return false;
   const tomorrow=addDays(day.date,1);
   if(!firstSummerDates.has(tomorrow))return false;
   const next=calendarDay(tomorrow,1,SENIOR_CALENDAR_VERSION);
   return next.kind==='summer-camp'&&!next.exam&&!next.holiday.length&&!next.activities.length&&
     next.slots.some(s=>s.kind==='period'&&!tgSlotReservedForSchool(s));
  }
  if(r==='tomorrow-class-meeting'){
   if(day.kind!=='school')return false;
   const tomorrow=addDays(day.date,1);
   if(tomorrow>CALENDAR.range[1]||teachingTerm(tomorrow,SENIOR_CALENDAR_VERSION)?.id!==
     teachingTerm(day.date,SENIOR_CALENDAR_VERSION)?.id)return false;
   const next=calendarDay(tomorrow,day.grade,SENIOR_CALENDAR_VERSION);
   return next.kind==='school'&&!next.exam&&!next.holiday.length&&
     next.slots.some(s=>s.kind==='class-meeting');
  }
  if(['before-field-trip-in-term','before-friday-field-trip-in-term'].includes(r)){
   if(day.kind!=='school')return false;
   const term=teachingTerm(day.date,SENIOR_CALENDAR_VERSION);
   if(!term||term.camp)return false;
   return fieldTripDates.some(date=>date>day.date&&(r!=='before-friday-field-trip-in-term'||weekday(date)===5)&&teachingTerm(date,SENIOR_CALENDAR_VERSION)?.id===term.id&&
      calendarDay(date,day.grade,SENIOR_CALENDAR_VERSION).activities.some(a=>a.kind==='field-trip'));
  }
  if(r==='after-regular-exam-publication-in-term'){
   if(day.kind!=='school')return false;
   const term=teachingTerm(day.date,SENIOR_CALENDAR_VERSION);
   if(!term||term.camp)return false;
   const policy=assessmentCalendar(term.id,day.grade,SENIOR_CALENDAR_VERSION);
   // Only an earlier civil date is unambiguously after publication: the
   // formal calendar does not expose the hour when grades are released.
   return policy.exams.some(round=>round.kind==='term-exam'&&
      policy.examPublications.some(p=>p.round===round.round&&p.date<day.date));
  }
  if(['yesterday-instruction-day','two-days-ago-instruction-day','tomorrow-instruction-day'].includes(r)){
   const date=addDays(day.date,r==='tomorrow-instruction-day'?1:r==='yesterday-instruction-day'?-1:-2);
   if(day.kind!=='school'||date<CALENDAR.range[0]||date>CALENDAR.range[1])return false;
   const prior=calendarDay(date,day.grade,SENIOR_CALENDAR_VERSION);
   return prior.kind==='school'&&!prior.exam&&!prior.holiday.length&&
      prior.slots.some(s=>s.kind==='period'&&!tgSlotReservedForSchool(s));
  }
  return false;
 });
}
export function allowsTgReviewSlot(day,slot,requirements=[]){
 if(!requirements.length)return true;
 const i=day.slots.findIndex(s=>s.id===slot.id);
 return requirements.every(r=>{
  if(day.kind!=='school'||i<0)return false;
  if(r==='end-of-night-study')return slot.id==='study3'&&regularNightStudy(day);
  if(['immediately-after-morning-study','immediately-after-noon'].includes(r)){
   const prior=day.slots[i-1], noon=r==='immediately-after-noon';
   const expectedPrior=noon?'noon':'early';
   return slot.id===(noon?'p5':'p1')&&slot.kind==='period'&&!tgSlotReservedForSchool(slot)&&
     prior?.id===expectedPrior&&prior.kind===expectedPrior&&!tgSlotReservedForSchool(prior);
  }
  if(r==='before-class-meeting')return day.slots.slice(i+1).some(s=>s.kind==='class-meeting');
  if(r==='immediately-after-class-meeting')return slot.kind==='period'&&day.slots[i-1]?.kind==='class-meeting';
  if(r==='immediately-after-ordinary-period')return slot.kind==='period'&&day.slots[i-1]?.kind==='period'&&!tgSlotReservedForSchool(day.slots[i-1]);
  if(r==='before-this-weeks-class-meeting'){
   if(day.slots.slice(i+1).some(s=>s.kind==='class-meeting'))return true;
   // Consult only the legal Friday in this civil week. The calendar may
   // cancel/reclassify the meeting; do not infer it from parity alone.
   const offset=5-weekday(day.date);
   if(offset<=0)return false;
   const friday=addDays(day.date,offset);
   if(friday>CALENDAR.range[1])return false;
   const official=calendarDay(friday,day.grade,SENIOR_CALENDAR_VERSION);
   return official.kind==='school'&&!official.exam&&!official.holiday.length&&
     official.slots.some(s=>s.kind==='class-meeting');
  }
  return false;
 });
}
