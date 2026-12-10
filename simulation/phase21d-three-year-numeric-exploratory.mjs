/** Three-year *numeric-only* trajectory, intentionally NOT an official parity claim.
 * No World, transaction, AVG, story pages, person portraits or journal.
 * Numeric eligibility coverage is explicit; unsupported dynamic qualifications
 * are excluded and counted, NEVER treated as satisfied by static metadata.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {TG_ACTIVE_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';
import {pDay,planPDraw} from '../src/runtime/p-career.js';
import {calendarDay,gradeAt,careerRange,THREE_YEAR,SENIOR_CALENDAR_VERSION,yearData} from '../src/calendar/calendar.js';
import {numericTeacherPolicy} from './phase21d-numeric-teacher-policy.mjs';
import {newNumericRescueInventory,numericSupplyRescue,numericChooseRescue} from './phase21d-numeric-rescue.mjs';
import {planNumericSingleStudentTg} from './phase21d-numeric-single-role-draw.mjs';
import {allowsTgReviewDay,allowsTgReviewSlot,tgSlotReservedForSchool,allowsTgStoryPeriod} from '../src/runtime/tg-qualification-context.js';
import {tgZeroExposureChance} from '../src/runtime/tg-exposure-selection.js';
import {createRandom} from '../src/numeric/random.js';
import {readStoryMetadata,parseReaderStory} from '../src/runtime/story-manuscript.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {C_STORY_ABILITY_WEIGHTS} from '../src/player/c-story-abilities.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';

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
  return {state,ability};
 });
 stories.set(s.id,{outcomes,matrix:parsed.matrix,type:s.type});
}
const sourceMs=performance.now()-sourceStart;
const {start,end}=careerRange(2026,THREE_YEAR);
const dates=[];
const floorDates=new Set([2026,2027,2028].flatMap(y=>[yearData(y,SENIOR_CALENDAR_VERSION).summerCamp,yearData(y,SENIOR_CALENDAR_VERSION).winterFinal]));
const excluded={dynamicChecks:0,complexRoles:0,unresolvedSlot:0};

for(let ts=Date.parse(start+'T00:00:00Z');ts<=Date.parse(end+'T00:00:00Z');ts+=86400000){
 const date=new Date(ts).toISOString().slice(0,10),pd=pDay(date),grade=gradeAt(date,2026);
 const cd=calendarDay(date,grade,SENIOR_CALENDAR_VERSION);
 const eligible=pd.category==='TG'&&['school','summer-camp','winter-camp'].includes(cd.kind)&&
  !cd.exam&&!cd.holiday.length&&!cd.activities.length;
 const candidates=[];
 // Match the formal hasTWindow definition, which requires a phase-approved
 // T window, rather than considering every T manuscript date sufficient.
 const hasTWindow=eligible&&catalog.some(s=>{
  if(s.type!=='T'||!s.window?.dates.includes(date)||s.window.grade!==grade)return false;
  if(s.window.phaseConfirmed)return true;
  const q=TG_ACTIVE_QUALIFICATIONS[s.id];
  return !!q?.phaseReviewed&&q.sha256===s.sha256&&q.dayKinds.includes(cd.kind)&&
   (!q.dates||q.dates.includes(date));
 });
 if(eligible)for(let si=0;si<catalog.length;si++){
  const s=catalog[si],q=TG_ACTIVE_QUALIFICATIONS[s.id];
  if(!q||q.sha256!==s.sha256||!q.dayKinds.includes(cd.kind)||
    q.grades&&!q.grades.includes(grade)||q.dates&&!q.dates.includes(date))continue;
  if(s.type==='T'){
   const w=s.window;
   if(!w?.dates.includes(date)||w.grade!==grade)continue;
   if(!w.phaseConfirmed&&!q.phaseReviewed)continue;
   if(w.prerequisites.some(p=>!['results-published','participant-informed'].includes(p)))continue;
   if(w.prerequisites.includes('results-published')&&
     !q.checks?.some(c=>['entrance','publication'].includes(c.kind)))continue;
   if(w.prerequisites.includes('participant-informed')&&!q.participantInformedByOpening&&
     !q.checks?.some(c=>c.kind==='known-fact'))continue;
  }
  // Unsupported rules must never silently become eligible.
  if(q.checks?.length){excluded.dynamicChecks++;continue;}
  if(!allowsTgReviewDay({...cd,date,grade},q.dayRequirements??[]))continue;
  // rolesFor() admits a scene NPC token, player, or each currently present
  // student without creating a person. Gender, transfer and history-gated
  // student roles are not assumed to admit the entire class.
  const role=q.roles.length===1?q.roles[0]:null;
  const kind=role?.kind;
  const simple=role?.mode==='onsite'&&(
   kind==='npc'||kind==='player'||kind==='student'&&role.gender===undefined&&!role.completedTransfer);
  if(!simple){excluded.complexRoles++;continue;}
  const slots=cd.slots.filter(slot=>(q.periods?allowsTgStoryPeriod(slot,q.periods):
    !tgSlotReservedForSchool(slot)&&q.slotIds?.includes(slot.id))&&
    allowsTgReviewSlot({...cd,date,grade},slot,q.slotRequirements??[]));
  if(!slots.length){excluded.unresolvedSlot++;continue;}
  candidates.push({si,slotIndices:slots.map(x=>cd.slots.indexOf(x)),roleKind:kind});
 }
 candidates.sort((a,b)=>catalog[a.si].id.localeCompare(catalog[b.si].id));
 dates.push({date,day:pd,calendar:cd,eligible,hasTWindow,candidates,
  numericSlots:cd.slots.map(x=>({nightStudy:/^study[123]$/.test(x.id)})),
  holidayRecovery:['weekend','holiday'].includes(cd.kind)&&!cd.exam&&!cd.finalReview&&!cd.slots.some(x=>x.protected),
  semesterRecovery:floorDates.has(date)});
}
assert.equal(dates.length,1076);
const prepMs=performance.now()-sourceStart-sourceMs;
const S=Number(process.env.NUMERIC_CAREER_SAMPLES??4);
const rescueStrategy=process.env.NUMERIC_RESCUE_STRATEGY??'never';
assert.ok(['never','lowest'].includes(rescueStrategy));
assert.ok(Number.isSafeInteger(S)&&S>=1&&S<=1000);
function trajectory(seed,difficulty){
 const r=createRandom(seed);let rp=createRandom((seed^0x9e3779b9)>>>0);
 const opening=createDirectAbilityDraft(seed,difficulty).abilities;
 const abilities=Float64Array.from(ABILITY_NAMES.map(k=>opening[k]));
 const states=new Float64Array(4).fill(100);
 const exposure=new Uint16Array(40),usedTg=new Uint8Array(catalog.length);
 const usedP=[],counts={T:0,G:0,P1:0,P2:0,P3:0,P4:0,P5:0,H4:0},flags={shortDays:0,zeroStateDays:0,unsupportedPoolDates:0,holidayRecoveryDays:0,semesterRecoveryDays:0};
 const pIds=new Set(),cards=newNumericRescueInventory('numeric-career:'+seed+':'+difficulty);
 let processedDays=0,lastDate=start,outcome='calendar-end-provisional';
 career: for(let dayIndex=0;dayIndex<dates.length;dayIndex++){
  processedDays=dayIndex+1;lastDate=dates[dayIndex].date;
  const d=dates[dayIndex];
  if(d.semesterRecovery){if(numericTeacherPolicy(states,'semester'))flags.semesterRecoveryDays++;}
  if(d.eligible){
   const activeCandidates=d.candidates.filter(e=>!usedTg[e.si]).map(e=>({
    storyId:catalog[e.si].id,type:catalog[e.si].type,slotIndices:e.slotIndices,roleKind:e.roleKind,fullRoster:e.roleKind==='student'
   }));
   const planned=planNumericSingleStudentTg(r,{
    hasTWindow:d.hasTWindow,candidates:activeCandidates,slots:d.numericSlots,
    exposure,priorityChance:tgZeroExposureChance(d.date)
   });
   if(planned.selected.length<planned.target)flags.shortDays++;
   if(planned.target&&activeCandidates.length===0)flags.unsupportedPoolDates++;
   for(const chosen of planned.selected){
    const si=storyIndex.get(chosen.storyId),student=chosen.studentIndex;
    assert.ok(Number.isSafeInteger(si)&&
     (student===null||Number.isSafeInteger(student)&&student>=0&&student<40));
    if(student!==null)exposure[student]++;
    const story=catalog[si],data=stories.get(story.id);
    const opt=r.integer(0,3);
    const weights=story.type==='T'?data.matrix['ABCD'[opt]]:[0,1,2,3].map(i=>Number(i===opt));
    const result=story.type==='T'?r.weightedIndex(weights):opt;
    const effect=data.outcomes[result];
    assert.ok(effect,story.id+' result absent '+result);
    for(let k=0;k<4;k++){
     const avg=abilities.reduce((a,b)=>a+b,0)/6;
     const raw=effect.state[k],factor=raw<0?1+(60-avg)/200:1+(avg-60)/400;
     states[k]=clamp(states[k]+raw*factor);
    }
    for(let k=0;k<6;k++)abilities[k]=clamp(abilities[k]+effect.ability[k]);
    counts[story.type]++;usedTg[si]=1;
    if(states.some(x=>x===0)){
     flags.zeroStateDays++;outcome='teacher-state-zero-provisional';break career;
    }
   }
   // Official supply is a day-end opportunity, not an automatic daily grant.
   numericSupplyRescue(cards,{target:planned.target,finished:planned.selected.length,states});
  }else if(/^P[1-5]$/.test(d.day.category)){
   const result=planPDraw({date:d.date,storyRows:P,usedStoryIds:usedP,rosterIds:roster,random:rp.snapshot()});
   if(result.status==='selected'){
    rp=createRandom(result.random.state);usedP.push(result.storyId);pIds.add(result.storyId);
    const p=pIndex.get(result.storyId),raw=p.teacherDelta;
    if(raw){const avg=abilities.reduce((a,b)=>a+b,0)/6;for(let k=0;k<4;k++){
     const v=raw[STATE_NAMES[k]],factor=v<0?1+(60-avg)/200:1+(avg-60)/400;
     states[k]=clamp(states[k]+v*factor);
    }}
    counts[p.category]++;
   }else if(result.status==='zero'){rp=createRandom(result.random.state);}
   else if(result.status==='blocked'){flags.unsupportedPoolDates++;}
  }else if(d.day.category==='H4')counts.H4++;
  if(states.some(x=>x===0)){
   flags.zeroStateDays++;outcome='teacher-state-zero-provisional';break career;
  }
  const cardDayLegal=!['long-vacation','aftercare'].includes(d.calendar.kind)&&d.day.category!=='H4';
  numericChooseRescue(cards,states,{dayLegal:cardDayLegal,strategy:rescueStrategy});
  if(d.holidayRecovery){if(numericTeacherPolicy(states,'holiday'))flags.holidayRecoveryDays++;}
 }
 return {seed,difficulty,lastDate,days:processedDays,outcome,strategy:rescueStrategy,
  cards:{initial:20,used:cards.used,final:cards.count,supplyAttempts:cards.supplyAttempts,supplySuccesses:cards.supplySuccesses},
  counts,flags,usedTg:usedTg.reduce((a,b)=>a+b,0),
 usedP:pIds.size,states:[...states],abilities:[...abilities]};
}
let all=[];const startRun=performance.now();
for(const difficulty of ['easy','normal','hard'])for(let i=0;i<S;i++)all.push(trajectory((20261210+i*7919)>>>0,difficulty));
const runtimeMs=performance.now()-startRun;
assert.ok(all.every(x=>x.outcome==='teacher-state-zero-provisional'||x.days===1076&&x.lastDate===end));
console.log('NUMERIC_THREE_YEAR_EXPLORATORY '+JSON.stringify({status:'NUMERIC_TERMINAL_OR_CALENDAR_END_NOT_GAME_EQUIVALENT',
 sampleCount:all.length,days:dates.length,sourceMs:+sourceMs.toFixed(2),preprocessMs:+prepMs.toFixed(2),
 runtimeMs:+runtimeMs.toFixed(2),msPerCareer:+(runtimeMs/all.length).toFixed(2),excluded,examples:all.slice(0,3),
 limitations:['T/G checks, multi-role casts and specialized student roles excluded; numeric single-role student, NPC and player casting has a restricted parity proof only',
 'Holiday/semester recovery, immediate zero-state interruption, 20% supply and explicitly selected rescue strategy modeled; other homeroom failures, retry, academics and official terminal NOT implemented',
 'P6 graduation aftercare completion and official terminal not modeled. Never infer win/loss rates',
 'P roster is fixed to 40; teacher initial abilities now use the official seeded numeric draft',
 'T/G source single-role subset excludes the remaining story catalog; never treat this as official gameplay probability',
 'P draw uses official planPDraw, but does not reproduce complete formal career event and RNG sequencing']}));
