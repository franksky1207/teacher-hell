/** Three-year numeric Monte Carlo: all 2400 T/G stories admitted by
 * DATE / GRADE / ACTIVITY / SLOT, never by characters or narrative facts.
 * No World, AVG, story pages, people registry, journal, or save files.
 * This is a numeric stress test; not a claim of official game-play parity.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {pathToFileURL} from 'node:url';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {TG_ACTIVE_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';
import {pDay,planPDraw} from '../src/runtime/p-career.js';
import {calendarDay,gradeAt,careerRange,THREE_YEAR,SENIOR_CALENDAR_VERSION,yearData} from '../src/calendar/calendar.js';
import {numericTeacherPolicy} from './phase21d-numeric-teacher-policy.mjs';
import {newNumericRescueInventory,numericSupplyRescue,numericChooseRescue} from './phase21d-numeric-rescue.mjs';
import {drawTgTarget,drawTgCategories} from '../src/runtime/tg-draw.js';
import {NUMERIC_ACTOR_CODES} from './phase21d-numeric-actor-direction.mjs';
import {allowsTgReviewDay,allowsTgReviewSlot,tgSlotReservedForSchool,allowsTgStoryPeriod} from '../src/runtime/tg-qualification-context.js';
import {createRandom} from '../src/numeric/random.js';
import {readStoryMetadata,parseReaderStory} from '../src/runtime/story-manuscript.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {C_STORY_ABILITY_WEIGHTS} from '../src/player/c-story-abilities.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';

/** Test-only adjustment. Story raw deltas and official src/player/p-state.js stay untouched.
 * baseline: the official direct-teacher multipliers (200/400).
 * amplified-v1: 2.5x greater deviation from 1 (80/160), same pivot at 60.
 */
export const NUMERIC_MULTIPLIER_PROFILES=Object.freeze({
 baseline:Object.freeze({negativeDenominator:200,positiveDenominator:400}),
 'amplified-v1':Object.freeze({negativeDenominator:80,positiveDenominator:160})
});
export function numericStoryFactor(raw,abilityAverage,profile='baseline'){
 const settings=NUMERIC_MULTIPLIER_PROFILES[profile];
 if(!settings||!Number.isFinite(raw)||!Number.isFinite(abilityAverage)||abilityAverage<0||abilityAverage>100)
  throw new RangeError('Invalid numeric multiplier experiment');
 return raw<0?1+(60-abilityAverage)/settings.negativeDenominator:
        raw>0?1+(abilityAverage-60)/settings.positiveDenominator:1;
}

const clamp=x=>Math.min(100,Math.max(0,x));
const sha=x=>createHash('sha256').update(x).digest('hex');
const roster=Array.from({length:40},(_,i)=>'student-'+String(i).padStart(2,'0'));
const catalog=TG_CAREER_CATALOG, P=P_CAREER_STORIES;
const storyIndex=new Map(catalog.map((s,i)=>[s.id,i]));
const pIndex=new Map(P.map(s=>[s.id,s]));
const stories=new Map();
const sourceStart=performance.now();
for(const s of catalog){
 const bytes=readFileSync(s.sourcePath);
 assert.equal(sha(bytes),s.sha256,'Pinned story changed: '+s.id);
 const markdown=bytes.toString('utf8');
 const parsed=parseReaderStory(markdown,readStoryMetadata(markdown,s.id,s.sourcePath));
 const outcomes=parsed.results.map(r=>{
  const state=r.playerStates.split(/[,，]/).map(v=>Number(v.replaceAll('`','').trim()));
  assert.equal(state.length,4);assert.ok(state.every(Number.isFinite));
  const raw=r.deltas.replaceAll('`','').trim();
  const effects=raw==='無'?[]:raw.split(/[;；]/).map(x=>x.trim()).filter(Boolean).map(x=>{
   const m=x.match(/^([a-z][a-z0-9_]*):(\d{1,2}-[1-4]):([+-]?\d+)$/);
   assert.ok(m,'Cannot parse '+s.id+' '+x);
   return {role:m[1],code:m[2],delta:Number(m[3])};
  });
  const teacher=effects.filter(x=>x.role==='teacher');
  const ability=ABILITY_NAMES.map(k=>teacher.reduce((v,e)=>v+(C_STORY_ABILITY_WEIGHTS[k][e.code]??0)*e.delta/100,0));
  return {state,ability,effects};
 });
 stories.set(s.id,{outcomes,matrix:parsed.matrix,type:s.type});
}
const sourceMs=performance.now()-sourceStart;
const {start,end}=careerRange(2026,THREE_YEAR);
const dates=[];
const floorDates=new Set([2026,2027,2028].flatMap(y=>[yearData(y,SENIOR_CALENDAR_VERSION).summerCamp,yearData(y+1,SENIOR_CALENDAR_VERSION).winterFinal]));
const coverage=new Uint8Array(catalog.length);
const dateEligibleDays=new Uint16Array(catalog.length);

for(let ts=Date.parse(start+'T00:00:00Z');ts<=Date.parse(end+'T00:00:00Z');ts+=86400000){
 const date=new Date(ts).toISOString().slice(0,10),pd=pDay(date),grade=gradeAt(date,2026);
 const cd=calendarDay(date,grade,SENIOR_CALENDAR_VERSION);
 const eligible=pd.category==='TG'&&['school','summer-camp','winter-camp'].includes(cd.kind)&&
  !cd.exam&&!cd.holiday.length&&!cd.activities.length;
 const candidates=[];
 // DATE gates only: official calendar, story day/grade/date, T window,
 // period and slot. Never check roles, backstory, relationships or checks[].
 const hasTWindow=eligible&&catalog.some(story=>story.type==='T'&&
  story.window?.dates.includes(date)&&story.window.grade===grade);
 if(eligible)for(let si=0;si<catalog.length;si++){
  const story=catalog[si],q=TG_ACTIVE_QUALIFICATIONS[story.id];
  if(!q||!q.dayKinds.includes(cd.kind)||
   q.grades&&!q.grades.includes(grade)||q.dates&&!q.dates.includes(date))continue;
  if(story.type==='T'&&(!story.window?.dates.includes(date)||story.window.grade!==grade))continue;
  if(!allowsTgReviewDay({...cd,date,grade},q.dayRequirements??[]))continue;
  const slots=cd.slots.filter(slot=>(q.periods?allowsTgStoryPeriod(slot,q.periods):
   !tgSlotReservedForSchool(slot)&&q.slotIds?.includes(slot.id))&&
   allowsTgReviewSlot({...cd,date,grade},slot,q.slotRequirements??[]));
  if(!slots.length)continue;
  candidates.push({si,slotIndices:slots.map(x=>cd.slots.indexOf(x))});
  coverage[si]=1;dateEligibleDays[si]++;
 }
 candidates.sort((a,b)=>catalog[a.si].id.localeCompare(catalog[b.si].id));
 dates.push({date,day:pd,calendar:cd,eligible,hasTWindow,candidates,
  numericSlots:cd.slots.map(x=>({nightStudy:/^study[123]$/.test(x.id)})),
  holidayRecovery:['weekend','holiday'].includes(cd.kind)&&!cd.exam&&!cd.finalReview&&!cd.slots.some(x=>x.protected),
  semesterRecovery:floorDates.has(date)});
}
assert.equal(dates.length,1076);
const covered=coverage.reduce((a,b)=>a+b,0);
const uncovered=catalog.filter((_,i)=>!coverage[i]).map(s=>s.id);
export const dateCoverage = {catalog:catalog.length,covered,uncoveredCount:uncovered.length,uncoveredIds:uncovered,dateOnly:true};
assert.deepEqual([catalog.length,covered,uncovered.length],[2400,2400,0]);
assert.equal(catalog.filter(s=>s.type==='T').length,648);
assert.deepEqual(Object.values(NUMERIC_ACTOR_CODES).map(c=>new Set(c).size),[48,46]);
const prepMs=performance.now()-sourceStart-sourceMs;
const S=Number(process.env.NUMERIC_CAREER_SAMPLES??4);
const rescueStrategy=process.env.NUMERIC_RESCUE_STRATEGY??'never';
assert.ok(['never','lowest'].includes(rescueStrategy));
assert.ok(Number.isSafeInteger(S)&&S>=1&&S<=1000);
// Difficulty is never part of a paired event key. Scope, day and draw purpose
// are independent: a skipped draw cannot advance another day's stream.
export function pairedStream(seed, semester, attempt, date, lane, position=0){
 const key=JSON.stringify(['21d-paired-100-v1',seed,semester,attempt,date,lane,position]);
 return createRandom(createHash('sha256').update(key).digest().readUInt32BE(0));
}

export function trajectory(seed,difficulty,{paired=false,strategy=rescueStrategy,multiplierProfile='baseline',probe,trace}={}){
 assert.ok(Object.hasOwn(NUMERIC_MULTIPLIER_PROFILES,multiplierProfile));
 assert.ok(['never','lowest'].includes(strategy));
 let r=createRandom(seed);let rp=createRandom((seed^0x9e3779b9)>>>0);
 const opening=createDirectAbilityDraft(seed,difficulty).abilities;
 const abilities=Float64Array.from(ABILITY_NAMES.map(k=>opening[k]));
 const states=new Float64Array(4).fill(100);
 const usedTg=new Uint8Array(catalog.length);
 const studentCodes=NUMERIC_ACTOR_CODES.student,caregiverCodes=NUMERIC_ACTOR_CODES.caregiver;
 const students=Array.from({length:40},()=>Float64Array.from(studentCodes.map(()=>50)));
 const caregivers=Array.from({length:40},()=>Float64Array.from(caregiverCodes.map(()=>50)));
 const studentIndex=new Map(studentCodes.map((code,i)=>[code,i]));
 const caregiverIndex=new Map(caregiverCodes.map((code,i)=>[code,i]));
 let studentEffects=0,caregiverEffects=0,unmappedEffects=0;
 const pickTargets=(effects,random=r)=>{
  // Choose one independent numeric participant per referenced story role,
  // without attempting to recreate narrative character identities.
  const bindings=new Map();
  for(const effect of effects){
   if(effect.role==='teacher')continue;
   if(!bindings.has(effect.role)){
    const isCaregiver=/guardian|caregiver|parent|father|mother/.test(effect.role);
    bindings.set(effect.role,{kind:isCaregiver?'caregiver':'student',id:random.integer(0,39)});
   }
  }
  return bindings;
 };
 const usedP=[],counts={T:0,G:0,P1:0,P2:0,P3:0,P4:0,P5:0,H4:0},flags={shortDays:0,zeroStateDays:0,unsupportedPoolDates:0,holidayRecoveryDays:0,semesterRecoveryDays:0};
 const pIds=new Set(),cards=newNumericRescueInventory('numeric-career:'+seed+':'+difficulty);
 let processedDays=0,lastDate=start,status='COMPLETED';
 let dayIndex=0,totalSimulatedDays=0,retryCount=0;
 const retriesBySemester={},failedDates=[],zeroCounts=[0,0,0,0];
 const stream=(date,lane,position)=>pairedStream(seed,checkpoint.label,retriesBySemester[checkpoint.label]??0,date,lane,position);
 const snapshot=(index,label)=>({
  index,label,states:states.slice(),abilities:abilities.slice(),
  students:students.map(x=>x.slice()),caregivers:caregivers.map(x=>x.slice()),
  usedTg:usedTg.slice(),usedP:[...usedP],pIds:[...pIds],
  counts:{...counts},flags:{...flags},cards:structuredClone(cards)
 });
 let checkpoint=snapshot(0,'2026:autumn');
 function retryFailedSemester(date,phase){
  const zeroStates=STATE_NAMES.filter((_,i)=>states[i]===0);
  assert.ok(zeroStates.length>0);
  STATE_NAMES.forEach((name,i)=>{if(zeroStates.includes(name))zeroCounts[i]++;});
  // Formal semester retry replaces the failed branch with the latest
  // checkpoint. Draw randomness is newly seeded per attempt. A fixed
  // attempt number/seed reproduces this numerical experiment; this is not
  // the original graphical game's source-stream recreation.
  retryCount++;
  retriesBySemester[checkpoint.label]=(retriesBySemester[checkpoint.label]??0)+1;
  failedDates.push({date,semester:checkpoint.label,attempt:retryCount,phase,zeroStates});
  if(retryCount===2000){status='FAILED_RETRY_LIMIT_2000';return false;}
  states.set(checkpoint.states);abilities.set(checkpoint.abilities);
  for(let i=0;i<40;i++){students[i].set(checkpoint.students[i]);caregivers[i].set(checkpoint.caregivers[i]);}
  usedTg.set(checkpoint.usedTg);usedP.splice(0,usedP.length,...checkpoint.usedP);
  pIds.clear();for(const id of checkpoint.pIds)pIds.add(id);
  Object.assign(counts,checkpoint.counts);Object.assign(flags,checkpoint.flags);
  Object.assign(cards,structuredClone(checkpoint.cards));
  // A new failed-attempt RNG stream is necessary or the same checkpoint
  // would replay the same failure forever. Store its deterministic rule.
  r=createRandom((seed^Math.imul(retryCount,0x9e3779b9))>>>0);
  rp=createRandom((seed^Math.imul(retryCount,0x85ebca6b)^0x9e3779b9)>>>0);
  dayIndex=checkpoint.index;
  return true;
 }
 career: while(dayIndex<dates.length){
  processedDays=dayIndex+1;lastDate=dates[dayIndex].date;
  totalSimulatedDays++;
  const d=dates[dayIndex];
  if(d.semesterRecovery&&d.date===yearData(Number(d.date.slice(0,4)),SENIOR_CALENDAR_VERSION).summerCamp){
   checkpoint=snapshot(dayIndex,d.date.slice(0,4)+':autumn');
  }
  // Summer semester starts at summerCamp. Winter semester transition is
  // post-review at winterFinal, not before the day's events.
  if(d.semesterRecovery&&d.date===yearData(Number(d.date.slice(0,4)),SENIOR_CALENDAR_VERSION).summerCamp){
   if(numericTeacherPolicy(states,'semester'))flags.semesterRecoveryDays++;
  }
  if(d.eligible){
   const daily=paired?stream(d.date,'tg-day'):r;
   const target=drawTgTarget(daily),categories=drawTgCategories(daily,target,d.hasTWindow);
   trace?.({date:d.date,semester:checkpoint.label,attempt:retriesBySemester[checkpoint.label]??0,target,categories});
   let next=0,nightUsed=false,picked=0;
   for(const [position,type] of categories.entries()){
    const pool=d.candidates.filter(c=>!usedTg[c.si]&&catalog[c.si].type===type&&
     c.slotIndices.some(idx=>idx>=next&&(!nightUsed||!d.numericSlots[idx].nightStudy)));
    if(!pool.length)continue;
    const select=paired?stream(d.date,'tg-story',position):r;
    const chosen=pool[select.integer(0,pool.length-1)];
    const slotIndex=chosen.slotIndices.find(idx=>idx>=next&&(!nightUsed||!d.numericSlots[idx].nightStudy));
    const si=chosen.si;
    next=slotIndex+1;nightUsed||=d.numericSlots[slotIndex].nightStudy;
    picked++;
    const story=catalog[si],data=stories.get(story.id);
    const pick=paired?stream(d.date,'tg-option',position):r;
    const opt=pick.integer(0,3);
    const weights=story.type==='T'?data.matrix['ABCD'[opt]]:[0,1,2,3].map(i=>Number(i===opt));
    const result=story.type==='T'?(paired?stream(d.date,'tg-result',position):r).weightedIndex(weights):opt;
    const effect=data.outcomes[result];
    assert.ok(effect,story.id+' result absent '+result);
    for(let k=0;k<4;k++){
     const avg=abilities.reduce((a,b)=>a+b,0)/6;
     const raw=effect.state[k],factor=numericStoryFactor(raw,avg,multiplierProfile);
     states[k]=clamp(states[k]+raw*factor);
    }
    for(let k=0;k<6;k++)abilities[k]=clamp(abilities[k]+effect.ability[k]);
    const actorBindings=pickTargets(effect.effects,paired?stream(d.date,'actor',position):r);
    for(const entry of effect.effects){
     if(entry.role==='teacher')continue;
     const binding=actorBindings.get(entry.role);
     if(!binding){unmappedEffects++;continue;}
     const index=binding.kind==='caregiver'?caregiverIndex:studentIndex;
     const holder=binding.kind==='caregiver'?caregivers[binding.id]:students[binding.id];
     const field=index.get(entry.code);
     if(field===undefined){unmappedEffects++;continue;}
     holder[field]=clamp(holder[field]+entry.delta);
     if(binding.kind==='caregiver')caregiverEffects++;else studentEffects++;
    }
    counts[story.type]++;usedTg[si]=1;
    const attempt=retriesBySemester[checkpoint.label]??0;
    trace?.({date:d.date,semester:checkpoint.label,attempt,position,storyId:story.id,opt,result});
    probe?.({phase:'tg',date:d.date,semester:checkpoint.label,attempt,states,solverTrace:paired?stream(d.date,'tg-day').snapshot().state:null});
    if(states.some(x=>x===0)){
     if(!retryFailedSemester(d.date,'tg'))break career;
     continue career;
    }
   }
   if(picked<target)flags.shortDays++;
   if(target>0&&!d.candidates.length)flags.unsupportedPoolDates++;
   numericSupplyRescue(cards,{target,finished:picked,states,random:paired?stream(d.date,'rescue').snapshot():undefined});
  }else if(/^P[1-5]$/.test(d.day.category)){
   const result=planPDraw({date:d.date,storyRows:P,usedStoryIds:usedP,rosterIds:roster,random:(paired?stream(d.date,'p'):rp).snapshot()});
   if(result.status==='selected'){
    trace?.({date:d.date,semester:checkpoint.label,attempt:retriesBySemester[checkpoint.label]??0,storyId:result.storyId});
    rp=createRandom(result.random.state);usedP.push(result.storyId);pIds.add(result.storyId);
    const p=pIndex.get(result.storyId),raw=p.teacherDelta;
    if(raw){const avg=abilities.reduce((a,b)=>a+b,0)/6;for(let k=0;k<4;k++){
     const v=raw[STATE_NAMES[k]],factor=numericStoryFactor(v,avg,multiplierProfile);
     states[k]=clamp(states[k]+v*factor);
    }}
    counts[p.category]++;
   }else if(result.status==='zero'){rp=createRandom(result.random.state);}
   else if(result.status==='blocked'){flags.unsupportedPoolDates++;}
  }else if(d.day.category==='H4')counts.H4++;
  probe?.({phase:'day-end',date:d.date,semester:checkpoint.label,attempt:retriesBySemester[checkpoint.label]??0,states});
  if(states.some(x=>x===0)){
   if(!retryFailedSemester(d.date,'day-end'))break career;
     continue career;
  }
  const cardDayLegal=!['long-vacation','aftercare'].includes(d.calendar.kind)&&d.day.category!=='H4';
  numericChooseRescue(cards,states,{dayLegal:cardDayLegal,strategy});
  if(d.holidayRecovery){if(numericTeacherPolicy(states,'holiday'))flags.holidayRecoveryDays++;}
  // Winter checkpoint belongs to the NEXT spring period: the semester
  // review and its numeric floor have already settled on the winterFinal.
  if(d.semesterRecovery&&d.date===yearData(Number(d.date.slice(0,4)),SENIOR_CALENDAR_VERSION).winterFinal){
   if(numericTeacherPolicy(states,'semester'))flags.semesterRecoveryDays++;
   checkpoint=snapshot(dayIndex+1,d.date.slice(0,4)+':spring');
  }
  dayIndex++;
 }
 return {seed,difficulty,lastDate,days:processedDays,totalSimulatedDays,
  retryCount,attemptCount:retryCount+1,retriesBySemester,failedDates,
  zeroCounts:Object.fromEntries(STATE_NAMES.map((k,i)=>[k,zeroCounts[i]])),zeroRetries:retryCount===0,
  retryStreamPolicy:paired?'semester-attempt-date-purpose-position/v1':'fresh-deterministic-attempt-stream-per-failed-semester',
  status,lastFailedSemester:failedDates.at(-1)?.semester??null,
  outcome:status==='COMPLETED'?'calendar-end-provisional':status,strategy,
  cards:{initial:20,used:cards.used,final:cards.count,supplyAttempts:cards.supplyAttempts,supplySuccesses:cards.supplySuccesses},
  counts,flags,actorEffects:{student:studentEffects,caregiver:caregiverEffects,unmapped:unmappedEffects},usedTg:usedTg.reduce((a,b)=>a+b,0),
 usedP:pIds.size,states:[...states],abilities:[...abilities]};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
console.log('NUMERIC_2400_DATE_COVERAGE '+JSON.stringify(dateCoverage));
let all=[];const startRun=performance.now();
for(const difficulty of ['easy','normal','hard'])for(let i=0;i<S;i++)all.push(trajectory((20261210+i*7919)>>>0,difficulty));
const runtimeMs=performance.now()-startRun;
assert.ok(all.every(x=>x.retryCount===x.failedDates.length&&(x.status==='COMPLETED'?x.days===1076&&x.lastDate===end:x.status==='FAILED_RETRY_LIMIT_2000'&&x.retryCount===2000)));
console.log('NUMERIC_THREE_YEAR_EXPLORATORY '+JSON.stringify({status:'NUMERIC_TERMINAL_OR_CALENDAR_END_NOT_GAME_EQUIVALENT',
 sampleCount:all.length,days:dates.length,coverage:{total:catalog.length,dateEligible:covered,uncovered:uncovered.length},sourceMs:+sourceMs.toFixed(2),preprocessMs:+prepMs.toFixed(2),
 runtimeMs:+runtimeMs.toFixed(2),msPerCareer:+(runtimeMs/all.length).toFixed(2),examples:all.slice(0,3),
 limitations:['All 2400 T/G story sources included where DATE/GRADE/ACTIVITY/SLOT allow; never filtered by person/story eligibility',
 'Numerical actor arrays have 48 student and 46 caregiver fields, initialized to 50 for this one-shot stress test; role indexing is synthetic, not a game cast',
 'Semester checkpoint numeric rollback and cumulative retries now modeled; academic and official terminal rules still incomplete',
 'P draws use official calendar pools, but full narrative and P6/H4 settlement are not modeled; calendar end is NOT an official win'] }));
}
