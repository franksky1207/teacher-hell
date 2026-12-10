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
import {calendarDay,gradeAt,careerRange,THREE_YEAR,SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {drawTgTarget,drawTgCategories} from '../src/runtime/tg-draw.js';
import {allowsTgReviewDay,allowsTgReviewSlot,tgSlotReservedForSchool,allowsTgStoryPeriod} from '../src/runtime/tg-qualification-context.js';
import {tgZeroExposureChance} from '../src/runtime/tg-exposure-selection.js';
import {createRandom} from '../src/numeric/random.js';
import {readStoryMetadata,parseReaderStory} from '../src/runtime/story-manuscript.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {C_STORY_ABILITY_WEIGHTS} from '../src/player/c-story-abilities.js';
import {OPENING_ABILITY_TOTALS} from '../src/player/direct-abilities.js';

const clamp=x=>Math.min(100,Math.max(0,x));
const sha=x=>createHash('sha256').update(x).digest('hex');
const roster=Array.from({length:40},(_,i)=>'student-'+String(i).padStart(2,'0'));
const catalog=TG_CAREER_CATALOG, P=P_CAREER_STORIES;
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
const excluded={dynamicChecks:0,complexRoles:0,unresolvedSlot:0};
const statics=[];
for(let ts=Date.parse(start+'T00:00:00Z');ts<=Date.parse(end+'T00:00:00Z');ts+=86400000){
 const date=new Date(ts).toISOString().slice(0,10),pd=pDay(date),grade=gradeAt(date,2026);
 const cd=calendarDay(date,grade,SENIOR_CALENDAR_VERSION);
 const eligible=pd.category==='TG'&&['school','summer-camp','winter-camp'].includes(cd.kind)&&
  !cd.exam&&!cd.holiday.length&&!cd.activities.length;
 const candidates=[];
 if(eligible)for(let si=0;si<catalog.length;si++){
  const s=catalog[si],q=TG_ACTIVE_QUALIFICATIONS[s.id];
  if(!q||q.sha256!==s.sha256||!q.dayKinds.includes(cd.kind)||
    q.grades&&!q.grades.includes(grade)||q.dates&&!q.dates.includes(date))continue;
  if(s.type==='T'&&(!s.window?.dates.includes(date)||s.window.grade!==grade))continue;
  // Unsupported rules must never silently become eligible.
  if(q.checks?.length){excluded.dynamicChecks++;continue;}
  if(!allowsTgReviewDay({...cd,date,grade},q.dayRequirements??[]))continue;
  if(q.roles.length!==1||q.roles[0].kind!=='student'||q.roles[0].mode!=='onsite'){excluded.complexRoles++;continue;}
  const slots=cd.slots.filter(slot=>(q.periods?allowsTgStoryPeriod(slot,q.periods):
    !tgSlotReservedForSchool(slot)&&q.slotIds?.includes(slot.id))&&
    allowsTgReviewSlot({...cd,date,grade},slot,q.slotRequirements??[]));
  if(!slots.length){excluded.unresolvedSlot++;continue;}
  candidates.push({si,slots:slots.map(x=>x.id),studentKey:q.roles[0].key});
 }
 dates.push({date,day:pd,calendar:cd,eligible,candidates});
}
assert.equal(dates.length,1076);
const prepMs=performance.now()-sourceStart-sourceMs;
const S=Number(process.env.NUMERIC_CAREER_SAMPLES??4);
assert.ok(Number.isSafeInteger(S)&&S>=1&&S<=1000);
function trajectory(seed,difficulty){
 const r=createRandom(seed);let rp=createRandom((seed^0x9e3779b9)>>>0);
 const abilities=new Float64Array(6).fill(OPENING_ABILITY_TOTALS[difficulty]/6);
 const states=new Float64Array(4).fill(100);
 const exposure=new Uint16Array(40),usedTg=new Uint8Array(catalog.length);
 const usedP=[],counts={T:0,G:0,P1:0,P2:0,P3:0,P4:0,P5:0,H4:0},flags={shortDays:0,zeroStateDays:0,unsupportedPoolDates:0};
 const pIds=new Set(),studentBindings=new Int32Array(40);
 for(let dayIndex=0;dayIndex<dates.length;dayIndex++){
  const d=dates[dayIndex];
  if(d.eligible){
   const target=drawTgTarget(r),hasTWindow=catalog.some(s=>s.type==='T'&&s.window?.dates.includes(d.date)&&s.window.grade===d.day.grade);
   const categories=drawTgCategories(r,target,hasTWindow);
   let previous=-1,nightUsed=false,picked=0;
   const dayStudents=new Set();
   for(const type of categories){
    const options=[];
    for(const entry of d.candidates){
     const story=catalog[entry.si];
     if(story.type!==type||usedTg[entry.si])continue;
     const slotIndex=d.calendar.slots.findIndex((s,i)=>i>previous&&entry.slots.includes(s.id)&&!(nightUsed&&/^study[123]$/.test(s.id)));
     if(slotIndex<0)continue;
     options.push({...entry,slotIndex});
    }
    if(!options.length)continue;
    // Numeric-only one-student subset: weighting uses the official exposure factor.
    let maxExposure=0;for(const x of exposure)maxExposure=Math.max(maxExposure,x);
    const priority=tgZeroExposureChance(d.date);
    let priorityStudent=-1;
    if(priority>0){
     const zero=[];for(let j=0;j<40;j++)if(!exposure[j]&&!dayStudents.has(j))zero.push(j);
     if(zero.length&&r.chance(priority))priorityStudent=zero[r.integer(0,zero.length-1)];
    }
    const chosen=options[r.integer(0,options.length-1)];
    const eligibleStudents=priorityStudent>=0?[priorityStudent]:roster.map((_,i)=>i).filter(i=>!dayStudents.has(i));
    if(!eligibleStudents.length)continue;
    const student=eligibleStudents[r.integer(0,eligibleStudents.length-1)];
    dayStudents.add(student);exposure[student]++;
    const story=catalog[chosen.si],data=stories.get(story.id);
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
    counts[type]++;picked++;usedTg[chosen.si]=1;previous=chosen.slotIndex;
    nightUsed||=/^study[123]$/.test(d.calendar.slots[previous].id);
   }
   if(picked<target)flags.shortDays++;
   if(target&&d.candidates.length===0)flags.unsupportedPoolDates++;
  }else if(/^P[1-5]$/.test(d.day.category)){
   const result=planPDraw({date:d.date,storyRows:P,usedStoryIds:usedP,rosterIds:roster,random:rp.snapshot()});
   if(result.status==='selected'){
    rp=createRandom(result.random.state);usedP.push(result.storyId);pIds.add(result.storyId);
    const p=P.find(s=>s.id===result.storyId),raw=p.teacherDelta;
    if(raw){const avg=abilities.reduce((a,b)=>a+b,0)/6;for(let k=0;k<4;k++){
     const v=raw[STATE_NAMES[k]],factor=v<0?1+(60-avg)/200:1+(avg-60)/400;
     states[k]=clamp(states[k]+v*factor);
    }}
    counts[p.category]++;
   }else if(result.status==='zero'){rp=createRandom(result.random.state);}
   else if(result.status==='blocked'){flags.unsupportedPoolDates++;}
  }else if(d.day.category==='H4')counts.H4++;
  if(states.some(x=>x===0))flags.zeroStateDays++;
 }
 return {seed,difficulty,lastDate:dates.at(-1).date,days:dates.length,counts,flags,usedTg:usedTg.reduce((a,b)=>a+b,0),
 usedP:pIds.size,states:[...states],abilities:[...abilities]};
}
let all=[];const startRun=performance.now();
for(const difficulty of ['easy','normal','hard'])for(let i=0;i<S;i++)all.push(trajectory((20261210+i*7919)>>>0,difficulty));
const runtimeMs=performance.now()-startRun;
assert.ok(all.every(x=>x.days===1076&&x.lastDate===end));
console.log('NUMERIC_THREE_YEAR_EXPLORATORY '+JSON.stringify({status:'CALENDAR_COMPLETE_NOT_GAME_EQUIVALENT',
 sampleCount:all.length,days:dates.length,sourceMs:+sourceMs.toFixed(2),preprocessMs:+prepMs.toFixed(2),
 runtimeMs:+runtimeMs.toFixed(2),msPerCareer:+(runtimeMs/all.length).toFixed(2),excluded,examples:all.slice(0,3),
 limitations:['T/G dynamic qualifications, full NPC casts, official slot reservations and direction weights NOT equivalent',
 'Teacher/card rescue, recovery, retries, examinations, academic values, loss and ending NOT implemented',
 'No P6 graduation aftercare event effects, no official career outcome. Never infer win/loss rates',
 'P roster is fixed to 40, teacher initial abilities distributed equally rather than official seeded draft',
 'T/G story selection deliberately only uses a safe simple-role subset; not a gameplay probability estimate',
 'P draw uses official planPDraw, but does not reproduce complete formal career event and RNG sequencing']}));
