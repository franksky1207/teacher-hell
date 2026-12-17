/** Fixed-cohort P scheduling and selection, separate from the T/G story seeds and UI. */
import { assessmentCalendar, calendarDay, careerRange, examSchedule, gradeAt, SENIOR_CALENDAR_VERSION, THREE_YEAR } from "../calendar/calendar.r-8865a87d3cef0033.js";
import { addDays, dayNumber, freezeData } from '../calendar/civil.js';
import { seasonForDate } from '../calendar/season.js';
import { restoreRandom } from '../numeric/random.js';

const START_YEAR = 2026;
const {start: START, end: END} = careerRange(START_YEAR, THREE_YEAR);
const CEREMONY = assessmentCalendar('2029:spring', 3, SENIOR_CALENDAR_VERSION).ceremonyDate;
const ACTIVITY_KINDS = new Set(['teachers-day','halloween','japan-visit','field-trip','sports','anniversary','christmas','clubs','university-fair','class-song','fair','english-song','graduation-trip-1','graduation-trip-2','graduation-trip-3','graduation']);
const HOLIDAYS = new Map([['中秋節','mid-autumn'],['教師節／孔子誕辰','teachers-day'],['開國紀念日','new-year'],['端午節','dragon-boat']]);
const ZERO_P4 = Object.freeze({ parents:'parent-day','grade3-saturday':'saturday-study','mock-gsat':'gsat-mock','mock-subject':'subject-mock',
  'formal-gsat-day1':'gsat-day1','formal-gsat-day2':'gsat-day2','formal-gsat-day3':'gsat-day3' });
const DAYTIME = new Set(['morning','afternoon','early','p1','p2','p3','p4','lunch','noon','p5','p6','p7','p8']);
// Narrative insertion only: this is deliberately absent from the civil calendar's
// slotIds and cursor. The existing afternoon cursor is the entrance barrier.
export const P4_SATURDAY_LUNCH = Object.freeze({
  slotId:'lunch', afterSlot:'morning', beforeSlot:'afternoon'
});
const PROBABILITY = Object.freeze({ P1:0.30, P2:1, P3:1, P4:0.40, P5:1 });
const officialDay = (date) => calendarDay(date,gradeAt(date,START_YEAR),SENIOR_CALENDAR_VERSION);

export function p4CalendarPool(day,grade) {
  const kinds = day.activities;
  const formal = kinds.find(a=>a.kind==='formal-gsat');
  if (formal) return 'formal-gsat-day'+(formal.dates.indexOf(day.date)+1);
  if (grade===3 && day.holiday.some(h=>h.name==='高三學測考前放假')) return 'gsat-eve';
  for (const id of ['parents','mock-gsat','mock-subject']) if (kinds.some(a=>a.kind===id)) return id;
  if (day.exam) {
    const rounds=examSchedule(day.courseSemesterId,grade),round=rounds.find(r=>r.dates.includes(day.date));
    if (!round) throw new RangeError('P4 exam date not resolved: '+day.date);
    return round.kind==='graduation-exam'?'graduation-exam':round.round===rounds.at(-1).round?'final-exam':'regular-exam';
  }
  return day.kind==='grade3-saturday' && !day.activities.length ? 'grade3-saturday' : null;
}

function buildWindows() {
  const ranges=[];
  let active=null;
  for (let date=START;date<=CEREMONY;date=addDays(date,1)) {
    const d=officialDay(date);
    // The source calendar's base vacation remains beneath the protected GSAT flag.
    if (d.kind!=='long-vacation'||d.activities.some(a=>a.kind==='formal-gsat')) { active=null;continue; }
    if (!active) {active=[];ranges.push(active);}
    active.push(date);
  }
  return freezeData(ranges.flatMap(range=>Array.from({length:Math.ceil(range.length/7)},(_,i)=>{
    const days=range.slice(i*7,i*7+7),first=days[0],last=days.at(-1),season=seasonForDate(first);
    if (days.some(d=>seasonForDate(d)!==season)) throw new RangeError('P2 window spans seasonal pools: '+first);
    return {id:'vacation:'+range[0]+':'+range.at(-1)+':'+i,first,last,length:days.length,season};
  })));
}
let windows;
export function pCareerWindows() { return windows??=buildWindows(); }

function springDay(date) {
  let first=date;
  while (officialDay(addDays(first,-1)).kind==='spring-festival') first=addDays(first,-1);
  const offset=dayNumber(date)-dayNumber(first);
  if (offset<0||offset>5) throw new RangeError('Unexpected spring-festival date: '+date);
  return {festivalDay:offset,festivalStart:first};
}

function resolveDay(date) {
  const grade=gradeAt(date,START_YEAR), day=officialDay(date), slotIds=day.slots.map(s=>s.id);
  const base={date,grade,slotIds,firstSlot:slotIds[0],occurrenceKey:'p-day:'+date};
  if (date>CEREMONY) return {...base,category:'H4'};
  const activity=day.activities.filter(a=>ACTIVITY_KINDS.has(a.kind));
  const p4=p4CalendarPool(day,grade);
  const spring=day.kind==='spring-festival';
  const special=day.holiday.find(h=>!h.observedFor&&HOLIDAYS.has(h.name));
  const segment=pCareerWindows().find(w=>w.first<=date&&date<=w.last);
  if (activity.length+Number(!!p4)+Number(spring||!!special)+Number(!!segment)>1) {
    throw new RangeError('Conflicting formal P ownership: '+date);
  }
  if (activity.length) {
    const a=activity[0];
    const activitySlots=a.slots.includes('all')?slotIds:slotIds.filter(s=>a.slots.includes(s));
    if (!activitySlots.length) throw new RangeError('No slots for P5 activity: '+a.id);
    return {...base,category:'P5',poolRef:a.id,activitySlots};
  }
  if (p4) {
    const calendarActivity=day.activities.find(a=>['parents','mock-gsat','mock-subject','formal-gsat'].includes(a.kind));
    const activitySlots=slotIds.filter(s=>DAYTIME.has(s)&&(p4==='parents'?s==='morning':
      !calendarActivity||calendarActivity.slots.includes('all')||calendarActivity.slots.includes(s)));
    if (!activitySlots.length) throw new RangeError('No eligible daytime slots for P4: '+date);
    return {...base,category:'P4',poolRef:p4,activitySlots,
      ...(p4==='grade3-saturday'?{interlude:P4_SATURDAY_LUNCH}:{}),zeroPool:p4==='final-exam'?(grade===3?'final-exam-senior':'final-exam-junior'):(ZERO_P4[p4]??p4)};
  }
  if (spring) return {...base,category:'P3',poolRef:'spring-festival',...springDay(date)};
  if (special) return {...base,category:'P3',poolRef:HOLIDAYS.get(special.name)};
  if (segment) return {...base,category:'P2',window:segment,occurrenceKey:segment.id};
  if (['holiday','weekend'].includes(day.kind)) return {...base,category:'P1',zeroPool:'general-holiday'};
  return {...base,category:'TG',zeroPool:'general-school-day'};
}

// Replays repeatedly verify the same fixed days; immutability prevents accidental
// caller edits from influencing another career or a subsequent validation.
const dayCache=new Map();
export function pDay(date) {
  const cached=dayCache.get(date);
  if (cached) return cached;
  dayNumber(date);
  if (date<START||date>END) throw new RangeError('Outside the fixed three-year P calendar: '+date);
  const day=freezeData(resolveDay(date));
  dayCache.set(date,day);
  return day;
}

/** The active home-class registry is the only student eligibility source. */
export function pActiveStudents(world) {
  const n=world.numeric.evolution.world, r=n.registry, at=world.position.date;
  if (!r) throw new RangeError('P role binding requires the initialized V1 homeroom registry');
  return [...new Set(r.enrollments.filter(e=>e.classId===r.homeClassId && e.status==='enrolled' &&
    e.from<=at && e.until===null && n.people[e.personId]?.kind==='student').map(e=>e.personId))].sort();
}

const roleKeys = story => Object.entries(story.participants??{})
  .filter(([,p])=>p.art?.kind==='student').map(([key])=>key).sort();

function coveredSlots(day,story) {
  const t=story.trigger??{};
  let covered;
  if (day.category==='P2' || day.festivalDay!==undefined) covered=[day.firstSlot];
  else if (day.category==='P5') {
    if (t.slots && !t.slots.every(slot=>day.activitySlots.includes(slot))) return [];
    covered=t.slots??day.activitySlots;
  } else if (day.category==='P4') {
    if(day.interlude && story.window===day.interlude.slotId &&
      (!t.slots || t.slots.length===1&&t.slots[0]===day.interlude.slotId))
      return [day.interlude.slotId];
    const available=day.activitySlots;
    if (t.slots) covered=t.slots;
    else {
      const timing=story.window;
      const slot=timing==='end'?available.at(-1):
        timing==='between'?(available.find(s=>['p5','afternoon'].includes(s))??available.at(-1)):
        timing==='daytime'?(available.find(s=>['p1','morning'].includes(s))??available[0]):
        timing==='lunch'||timing==='noon'?timing:available[0];
      covered=[slot];
    }
    if (!covered.every(s=>available.includes(s))) return [];
  } else covered=story.narrativeSlots??t.slots??[];
  return day.slotIds.filter(s=>covered.includes(s));
}

export function pCandidates(day, storyRows, usedStoryIds=[], rosterIds=[]) {
  const used=new Set(usedStoryIds), seen=new Set(), rosterSize=new Set(rosterIds).size;
  const candidates=[];
  for (const story of storyRows) {
    if (story.category!==day.category||used.has(story.id)) continue;
    if (seen.has(story.id)) throw new RangeError('Duplicate career story ID: '+story.id);
    seen.add(story.id);
    const trigger=story.trigger??{};
    if (trigger.grades&&!trigger.grades.includes(day.grade)) continue;
    if (day.category==='P2') {
      if (!trigger.segmentDays?.includes(day.window.length)||trigger.season!==day.window.season||
          !!trigger.poolRef&&trigger.poolRef!==day.window.id) continue;
    } else if (['P3','P4','P5'].includes(day.category)&&trigger.poolRef!==day.poolRef) continue;
    if (day.festivalDay!==undefined&&!trigger.festivalDays?.includes(day.festivalDay)) continue;
    const slots=coveredSlots(day,story),roles=roleKeys(story);
    if (slots.length&&roles.length<=rosterSize) candidates.push({ story,slots,roles });
  }
  return candidates.sort((a,b)=>a.story.id.localeCompare(b.story.id,'en'));
}

/** Pure planner: caller persists the exact selected data before presentation.
 * No T/G seed/eligibility heuristics, no fake role IDs, and no implicit date advance. */
export function planPDraw({date,storyRows,usedStoryIds=[],rosterIds=[],random,legacySaturday=false}) {
  const current=pDay(date);
  // Saved draws from before the interlude must replay against their old pool.
  const day=legacySaturday&&current.interlude?{...current,interlude:undefined}:current;
  const {category,occurrenceKey}=day;
  const base={date,category,occurrenceKey};
  if (!(category in PROBABILITY)||category==='P2'&&date!==day.window.first) return {...base,status:'not-opening',random};
  const rng=restoreRandom(random);
  if (!rng.chance(PROBABILITY[category])) return {...base,status:'zero',poolId:day.zeroPool,random:rng.snapshot()};
  const roster=[...new Set(rosterIds)].sort(), options=pCandidates(day,storyRows,usedStoryIds,roster);
  if (!options.length) return {...base,status:'blocked',random,message:`沒有可用的 ${category} 故事（${date}；池 ${day.poolRef??day.window?.id??'general'}；在籍學生 ${roster.length} 人）。`};
  let pool=options;
  if (day.festivalDay!==undefined) {
    const exclusive=options.filter(x=>x.story.trigger.festivalDays.length===1);
    const shared=options.filter(x=>x.story.trigger.festivalDays.length>1);
    const legacy=rng.chance(2/3)?[exclusive,shared]:[shared,exclusive];
    pool=legacy[0].length?legacy[0]:legacy[1];
  }
  const {story,slots,roles}=pool[rng.integer(0,pool.length-1)];
  const roleBindings=Object.fromEntries(roles.map(role=>[role,roster.splice(rng.integer(0,roster.length-1),1)[0]]));
  return {...base,status:'selected',storyId:story.id,storySha256:story.sha256,pageCount:story.pageCount,
    roleBindings,teacherDelta:story.teacherDelta??null,startSlot:slots[0],coveredSlots:slots,
    ...(slots[0]===day.interlude?.slotId?{interlude:day.interlude}:{}),random:rng.snapshot()};
}

export function selectPZeroLine({day,resources,state={nextIndexByPool:{},lastShown:null}}) {
  if (!day.zeroPool) throw new RangeError('No zero-event narration for '+day.category);
  const pool=resources[day.category]?.find(p=>p.id===day.zeroPool);
  if (!pool||!pool.grades.includes(day.grade)||pool.date&&pool.date!==day.date||!Number.isInteger(pool.lineCount)||pool.lineCount<1) {
    throw new RangeError('Zero-event narration pool missing or invalid for '+day.date);
  }
  const key=day.category+':'+pool.id;
  const shown=state.lastShown;
  const same=shown?.date===day.date;
  if (same&&(shown.poolId!==pool.id||shown.category!==day.category)) throw new RangeError('Conflicting same-date zero-event narration');
  const index=same?shown.index:(state.nextIndexByPool[key]??0);
  if (!Number.isInteger(index)||index<0||index>=pool.lineCount) throw new RangeError('Invalid zero-event narration index: '+key);
  const record={date:day.date,category:day.category,poolId:pool.id,index};
  return {state:same?state:{nextIndexByPool:{...state.nextIndexByPool,[key]:(index+1)%pool.lineCount},lastShown:record},
    ...record,presentation:pool.presentation,line:pool.lines?.[index]};
}
