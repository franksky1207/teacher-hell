import {p5TransitionAnimationCodes} from "./p5-transition.r-8865a87d3cef0033.js";
/** Presentation only. Never consumes a persisted RNG, constructs an operation,
 * or assumes that a date by itself is a result/participation receipt. */
import {addDays,dayNumber} from '../src/calendar/civil.js';
import {calendarDay,examSchedule,gradeAt,yearData} from "../src/calendar/calendar.r-8865a87d3cef0033.js";
import {academicState,readAdmissions} from "../src/runtime/academics.r-8865a87d3cef0033.js";
import {runtimeCalendarDay,aftercareActive} from "../src/runtime/aftercare-calendar.r-8865a87d3cef0033.js";
import {readCareerCompletion} from "../src/runtime/career.r-8865a87d3cef0033.js";
import {readVerifiedSummerIntake} from "../src/runtime/summer-intake.r-8865a87d3cef0033.js";
import {studentArtForActor} from "./story-scene.r-8865a87d3cef0033.js";
import {storyCostume} from "./story-art-context.r-8865a87d3cef0033.js";
import {FULL_SHEET_CASUAL_SCENES} from "./full-sheet-preview.r-3167398ef2bdbf6b.js";

const KEY='teacher-hell:career-animation:v1:';
const runtime=w=>w.extensions['teacher-hell/world'];
const ranks=['SSS','SS','S','A','B','C'];
const graded=(day,g)=>2*(g-1)+Number((day.term?.id??day.courseSemesterId??'').endsWith(':spring'));
const ceremony=['sports','anniversary','graduation-trip-3','graduation'];

export function animationHash(...parts){
 const value=JSON.stringify(parts);
 let n=2166136261;
 for(let i=0;i<value.length;i++)n=Math.imul(n^value.charCodeAt(i),16777619)>>>0;
 // Mix the trailing calendar/slot digits as well as the high bits so
 // nearby dates do not share an accidental FNV prefix threshold.
 n=Math.imul(n^(n>>>16),0x85ebca6b);
 n=Math.imul(n^(n>>>13),0xc2b2ae35);
 return (n^(n>>>16))>>>0;
}
const select=(code,key,date,version=0,details={})=>({code,key:`${code}/${key}`,date,version,important:true,...details});

export function admittedAnimationCast(w,date,scope,kind='any',allowed=null,max=2){
 const {registry,people}=w.numeric.evolution.world;
 if(!registry||!people||!registry.homeClassId||kind==='none')return [];
 const {wear,cell}=storyCostume(date===w.position.date?w:{...w,position:{...w.position,date,slotId:'early'}});
 const ids=[...new Set(registry.enrollments.filter(e=>e.status==='enrolled'&&e.classId===registry.homeClassId&&
  e.from<=date&&(!e.until||date<e.until)&&people[e.personId]?.kind==='student'&&(!allowed||allowed.has(e.personId)))
  .map(e=>e.personId))].sort((a,b)=>animationHash(scope,a)-animationHash(scope,b)||a.localeCompare(b));
 return ids.flatMap(id=>{
  const identifier=studentArtForActor(registry,id);
  if(!identifier)return [];
  const index=cell?FULL_SHEET_CASUAL_SCENES.findIndex(([key])=>key===cell):null;
  return [{art:Number(identifier.slice(-3)),wear,cell:index>=0&&Number.isInteger(index)?index:null}];
 }).slice(0,max);
}

/** Only local visual preferences are stored; v3 envelopes and formal transaction
 * tokens are untouched. Persist a pending marker before mounting, to allow a
 * matching, still-legitimate boundary to resume after reload (without redraw). */
export function createAnimationJournal(storage){
 const memory=new Map();
 function load(id){
  try{
   const saved=storage?.getItem(KEY+id);
   if(saved){
    const rows=JSON.parse(saved);
    if(rows&&typeof rows==='object'&&!Array.isArray(rows))return rows;
   }
  }catch{}
  return memory.get(id)??{};
 }
 function write(id,rows){
  memory.set(id,rows);
  try{storage?.setItem(KEY+id,JSON.stringify(rows));}catch{}
 }
 return {
  state:(id,key)=>load(id)[key]?.state??null,
  dailyAllowed(id,date){
   const day=dayNumber(date);
   return !Object.values(load(id)).some(row=>{
    if(row?.important&&row.date===date)return true;
    if(!row?.daily||typeof row.date!=='string'||row.date>date)return false;
    try{return day-dayNumber(row.date)<4;}catch{return false;}
   });
  },
  begin(id,entry){
   const rows=load(id);
   if(rows[entry.key]?.state==='seen')return false;
   write(id,{...rows,[entry.key]:{state:'pending',date:entry.date,daily:!!entry.daily,important:!!entry.important}});
   return true;
  },
  finish(id,entry){
   const rows=load(id);
   if(rows[entry.key]?.state!=='pending')return;
   write(id,{...rows,[entry.key]:{...rows[entry.key],state:'seen'}});
  }
 };
}

export function dailyCareerAnimation({date,slot,lastCampusSlotCompleted=false,identity,eligible=true}){
 if(!eligible)return null;
 const code={early:'C01',lunch:'C02',noon:'C03',study1:'C05'}[slot]??(lastCampusSlotCompleted?'C04':null);
 if(!code)return null;
 // Keyed variates independent of formal school events, attempts and reloads.
 const roll=animationHash('daily-8pc-v1',identity,date,code)/4294967296;
 return roll<.08?select(code,date,date,animationHash('daily-variant-v1',identity,date,code)%3,{important:false,daily:true}):null;
}

export function milestoneCareerAnimations(w,{review=null,opening=false,allowDaily=false,allowEntry=true}={}){
 const r=runtime(w),{date,slotId}=w.position;
 if(!r?.plan)return [];
 const day=runtimeCalendarDay(w),current=day.slots.find(s=>s.id===slotId),g=day.grade;
 if(!current)return [];
 const first=day.slots[0]?.id===slotId;
 const rows=[],pick=(code,key,version,details)=>rows.push(select(code,key,date,version,details));
 const previousDate=date>yearData(r.plan.startYear,r.plan.calendarVersion).summerCamp?addDays(date,-1):null;
 const lastDay=first&&previousDate?runtimeCalendarDay(w,previousDate):null;
 const entryDates=[day,...(lastDay?[lastDay]:[])];
 const eventDone=(a,context)=>r.history.some(h=>h.type==='slot-complete'&&h.at.date===context.date&&
  h.at.slotId===context.slots.findLast(s=>s.activityIds.includes(a.id))?.id&&h.data?.activityIds?.includes(a.id));
 const entered=a=>allowEntry&&current.activityIds.includes(a.id)&&day.slots.find(s=>s.activityIds.includes(a.id)).id===slotId;
 const lastSlot=r.history.findLast(h=>h.type==='slot-complete');
 const completeCurrent=!!lastSlot&&lastSlot.cursor===r.plan.cursor&&lastSlot.at.date===date&&lastSlot.at.slotId===slotId;
 const school=['school','summer-camp','winter-camp'].includes(day.kind);
 const calendarYear=yearData(Number(date.slice(0,4)),r.plan.calendarVersion);
 if(opening&&date===yearData(r.plan.startYear,r.plan.calendarVersion).summerCamp&&g===1)
  pick('C06','opening',0,{important:false,cast:'none'});
 if(review){
  const period=review.data?.periodId??'';
  const year=Number(period.slice(0,4));
  const autumn=period.endsWith(':autumn');
  const offset=year-r.plan.startYear-(autumn?0:1);
  const version=2*offset+Number(!autumn);
  if(/^\d{4}:(autumn|spring)$/.test(period)&&version>=0&&version<6)pick('A06',review.id,version,{cast:'none'});
 }
 if(opening||review)return rows;
 if(allowEntry&&first&&date===yearData(r.plan.startYear,r.plan.calendarVersion).summerCamp&&g===1&&day.kind==='summer-camp')
  pick('A01','first-classroom',0,{maxActors:4});
 // A slot action may atomically finish and advance. Accept a result
 // only during its actual day or the immediately following first slot.
 for(const context of entryDates)for(const a of context.activities){
  if(!ceremony.includes(a.kind)||!eventDone(a,context))continue;
  const at=context.date,g0=context.grade;
  const award=(code,key,version,details)=>rows.push(select(code,key,at,version,details));
  if(a.kind==='sports')award('A02',a.id,g0-1,{clip:[0,3.75],title:'運動會',caption:'運動會'});
  if(a.kind==='anniversary')award('A02',a.id,g0-1,{clip:[4.65,10],title:'校慶',caption:'校慶'});
  if(a.kind==='graduation-trip-3'&&g0===2){
   const days=[1,2].map((_,i)=>calendarDay(addDays(at,i-2),g0,r.plan.calendarVersion).activities.find(x=>x.kind===`graduation-trip-${i+1}`));
   if(days.every(x=>x&&r.history.some(h=>h.type==='slot-complete'&&h.at.date===x.date&&h.data?.activityIds?.includes(x.id))))
    award('A05',a.id,0,{cast:'none',actorsByShot:[0,0,0,1,1,2,2].map(n=>{
     const d=addDays(at,n-2);
     return admittedAnimationCast({...w,position:{...w.position,date:d,slotId:'travel-day'}},d,a.id);
    })});
  }
  if(a.kind==='graduation'&&g0===3){
   const grad=r.facts.find(f=>f.occurredAt?.date===at&&f.data?.graduationSummary);
   if(grad){
    const candidates=new Set((grad.data.graduationSummary.students??[]).map(row=>row.personId));
    const actors=admittedAnimationCast(w,at,a.id,'any',candidates);
    award('A08',a.id,0,{cast:'none',actorsByShot:[actors,[],actors,actors]});
   }
  }
 }
 for(const a of day.activities){
  if(!entered(a))continue;
  if(a.kind==='class-song'||a.kind==='english-song')pick(p5TransitionAnimationCodes[a.kind],a.id,a.kind==='class-song'?0:1);
  if(a.kind==='field-trip'){
   const term=day.term?.id??day.courseSemesterId;
   if(g===1||g===2&&term?.endsWith(':autumn'))pick('A04',a.id,g===2?2:Number(term?.endsWith(':spring')));
  }
  const codes={...p5TransitionAnimationCodes,christmas:'B04',fair:'B05','japan-visit':'B06',parents:'B08'};
  if(codes[a.kind]&&a.kind!=='class-song'&&a.kind!=='english-song'){
   const v=a.kind==='japan-visit'?0:['clubs','parents'].includes(a.kind)?graded(day,g):g-1;
   if((a.kind!=='clubs'&&a.kind!=='university-fair')||g<=2)
    pick(codes[a.kind],a.id,v,{cast:['clubs','parents','japan-visit','christmas','teachers-day'].includes(a.kind)?'none':'any'});
  }
  if(a.date===date&&['mock-gsat','formal-gsat','mock-subject'].includes(a.kind)){
   if(a.kind==='mock-gsat')pick('B13',a.id,a.sequence-1,{cast:'none'});
   else {
    const roster=Object.entries(academicState(w).entrance?.students??{});
    // This mirrors the existing eligibility decision for the mock; projection
    // uses published/registration flags only, never reads scores into the frame.
    const candidates=roster.filter(([,p])=>a.kind==='formal-gsat'?p.gsat?.registered:
     !p.confirmed&&p.graduationFlow!=='employment'&&!['work','technical','retake'].includes(p.intent)&&p.gsat?.registered&&p.gsat?.published)
     .map(([id])=>id);
    const legal=admittedAnimationCast(w,date,a.id,'any',new Set(candidates));
    if(legal.length)pick(a.kind==='formal-gsat'?'B14':'B15',a.id,a.kind==='formal-gsat'?0:a.sequence-1,{actors:legal});
   }
  }
 }
 if(allowEntry&&first&&day.legalOpening&&day.kind==='school')
  pick('B01',`school-year-${g}`,g-1);
 const camp=day.kind==='summer-camp'?'summer':day.kind==='winter-camp'?'winter':null;
 if(allowEntry&&camp&&g<=3&&date===calendarYear[camp+'Camp']&&
  (camp==='summer'?slotId==='p1':first)){
  // The very first early slot is reserved for A01; B10 is the first
  // actual period on that day, not a second scene at the opening boundary.
  pick('B10',`camp-${g}-${camp}`,2*(g-1)+Number(camp==='winter'));
 }
 if(allowEntry&&first&&day.kind==='long-vacation'&&date===day.segment?.continuousStart&&g<=2&&
    !aftercareActive(w)&&!day.activities.length){
  // A camp/festival can split the long holiday into multiple contiguous
  // segments. Only the school-term boundary is the vacation's start.
  const winter=date===addDays(calendarYear.winterFinal,1);
  const summer=date===addDays(calendarYear.springFinal,1);
  if(winter||summer)pick('B11',`vacation-${g}-${summer?'summer':'winter'}`,2*(g-1)+Number(summer),{cast:'none'});
 }
 if(allowEntry&&first&&date.endsWith('-01-01')&&r.history.findLast(h=>h.type==='slot-complete'&&h.at.date<date)?.at.date===addDays(date,-1))
  pick('B12',date,Number(date.slice(0,4))-r.plan.startYear-1,{cast:'none'});
 if(allowEntry&&current.examKind==='graduation-exam'&&day.slots.find(s=>s.examKind==='graduation-exam')?.id===slotId&&
  examSchedule(day.term.id,g,r.plan.calendarVersion).find(n=>n.kind==='graduation-exam')?.dates[0]===date)
  pick('B16',day.term.id,0,{cast:'none'});
 const gsatDay=entryDates.find(d=>d.grade===3&&d.admissions?.some(n=>n.kind==='gsat-score'));
 if(gsatDay){
  const h=r.history.findLast(h=>h.type==='academic'&&h.at.date===gsatDay.date&&h.data?.input?.node==='gsat-release');
  if(h&&Object.values(readAdmissions(w)?.students??{}).some(p=>p.gsat?.published&&p.gsat.publishedAt===gsatDay.date))
   rows.push(select('A07',h.id,gsatDay.date,0,{cast:'none'}));
 }
 if(allowEntry&&current.kind==='assembly')pick('C08',date,0);
 if(allowEntry&&current.kind==='class-meeting')pick('C09',date,0);
 if(g>=2&&first&&date===calendarYear.summerCamp&&camp==='summer'){
  const h=r.history.findLast(x=>x.type==='year-transition'&&x.data.academicYear===calendarYear.year);
  if(h)pick(g===2?'C18':'C19',h.id,0);
 }
 if(allowDaily&&allowEntry&&school&&!day.activities.length&&!day.exam&&!aftercareActive(w)){
  const lastCampus=day.slots.findLast(s=>s.id!=='private');
  const lastCampusSlotCompleted=(slotId==='private'||current.id===lastCampus?.id)&&
   r.history.some(h=>h.type==='slot-complete'&&h.at.date===date&&h.at.slotId===lastCampus?.id);
  const d=dailyCareerAnimation({date,slot:completeCurrent?'':slotId,lastCampusSlotCompleted,identity:w.identity.careerId});
  // Do not invent an individual night-study attendance roster.
  if(d)rows.push(d.code==='C05'?{...d,cast:'none'}:
   d.code==='C04'&&lastCampus?.id==='study3'?{...d,cast:'none',background:'school-gate-night'}:d);
 }
 return rows;
}

export function careerRatingAnimation(w,{graduationStage,summer}={}){
 if(graduationStage!=='sealed'&&summer?.next?.id!=='seal')return null;
 return ratingAnimationForCompletion(readCareerCompletion(w),w.position.date);
}
export function ratingAnimationForCompletion(result,date){
 const v=ranks.indexOf(result?.rating?.grade);
 return result?.rating?.status==='rated'&&v>=0?select('A09',result.id,date,v,{grade:ranks[v],cast:'none'}):null;
}

export function careerSummerExamAnimation(w,node){
 if(!node||!/^ast-sitting-[12]$/.test(node.id)||!Array.isArray(node.subjects))return null;
 const {candidates}=readVerifiedSummerIntake(w);
 return registeredSummerExamAnimation(node,candidates);
}
export function registeredSummerExamAnimation(node,candidates){
 if(!node||!/^ast-sitting-[12]$/.test(node.id)||!Array.isArray(node.subjects)||
    !candidates.some(p=>p.registration?.receiptId&&p.registration.subjects?.some(s=>node.subjects.includes(s))))return null;
 return select('B17',node.id,node.date,Number(node.id.at(-1))-1,{cast:'none',subjects:node.subjects});
}
export function careerUiAnimation(w,code,key=w.position.date,{important=false,title,cast='none'}={}){
 return select(code,key,w.position.date,0,{important,title,cast});
}
