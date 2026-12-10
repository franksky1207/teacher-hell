/** Isolated formal probability kernel preflight. Pure numeric, no world or narrative.
 * Static prefilter is an UPPER BOUND, not authoritative dynamic eligibility.
 */
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {TG_ACTIVE_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';
import {drawTgTarget,drawTgCategories} from '../src/runtime/tg-draw.js';
import {tgZeroExposureChance} from '../src/runtime/tg-exposure-selection.js';
import {calendarDay,gradeAt,careerRange,THREE_YEAR,SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {pDay} from '../src/runtime/p-career.js';
import {createRandom} from '../src/numeric/random.js';

const prob={TG:0,P1:.3,P2:1,P3:1,P4:.4,P5:1,H4:0},categoryId={TG:0,P1:1,P2:2,P3:3,P4:4,P5:5,H4:6};
const {start,end}=careerRange(2026,THREE_YEAR),startStamp=Date.parse(start+'T00:00:00Z'),endStamp=Date.parse(end+'T00:00:00Z');
const DAY=86400000,dates=[],cat=[],chance=[],tWindow=[],staticT=[],staticG=[],zeroPriority=[],p2Opening=[];
const prepareAt=performance.now();
for(let ts=startStamp;ts<=endStamp;ts+=DAY){
 const date=new Date(ts).toISOString().slice(0,10),day=pDay(date),grade=gradeAt(date,2026);
 const calendar=calendarDay(date,grade,SENIOR_CALENDAR_VERSION);
 const validTG=day.category==='TG'&&['school','summer-camp','winter-camp'].includes(calendar.kind)&&!calendar.exam&&!calendar.holiday.length&&!calendar.activities.length;
 const hasT=validTG&&TG_CAREER_CATALOG.some(s=>{
  if(s.type!=='T'||!s.window?.dates.includes(date)||s.window.grade!==grade)return false;
  if(s.window.phaseConfirmed)return true;
  const q=TG_ACTIVE_QUALIFICATIONS[s.id];
  return !!q?.phaseReviewed&&q.sha256===s.sha256&&q.dayKinds.includes(calendar.kind)&&(!q.dates||q.dates.includes(date));
 });
 let t=0,g=0;
 if(validTG)for(const s of TG_CAREER_CATALOG){
  const q=TG_ACTIVE_QUALIFICATIONS[s.id];
  if(!q||q.sha256!==s.sha256||!q.dayKinds.includes(calendar.kind)||(q.grades&&!q.grades.includes(grade))||(q.dates&&!q.dates.includes(date)))continue;
  if(s.type==='T'&&(!s.window?.dates.includes(date)||s.window.grade!==grade))continue;
  if(s.type==='T')t++;else g++;
 }
 dates.push(date);cat.push(categoryId[day.category]);chance.push(prob[day.category]);tWindow.push(Number(hasT));staticT.push(t);staticG.push(g);
 zeroPriority.push(validTG?tgZeroExposureChance(date):0);
 p2Opening.push(Number(day.category==='P2'&&date===day.window.first));
}
const days=dates.length,types=Uint8Array.from(cat),tgWindows=Uint8Array.from(tWindow);
const tgCandidateT=Uint16Array.from(staticT),tgCandidateG=Uint16Array.from(staticG);
const probabilities=Float32Array.from(chance),priorities=Float32Array.from(zeroPriority),p2Starts=Uint8Array.from(p2Opening);
assert.equal(days,1076);assert.ok(staticG.some(n=>n>0));assert.ok(staticT.some(n=>n>0));
const prepMs=performance.now()-prepareAt;
const S=Number(process.env.NUMERIC_PROB_SAMPLES??200000);assert.ok(Number.isInteger(S)&&S>=10000&&S<=1000000);
const refRng=createRandom(20261210),numRng=createRandom(20261210);
let mismatch=0,totalTG=0,totalP=0,targetSum=0,targetCounts=new Int32Array(6),T=0,G=0,zeroExposureChecks=0;
const startTime=performance.now();
for(let i=0;i<S;i++){
 const d=i%days,date=dates[d],kind=types[d],isTG=kind===0;
 if(isTG){
  // Fixed TG day target and category formula; mirror formal RNG draws without allocating categories.
  const officialCount=drawTgTarget(refRng);
  const official=drawTgCategories(refRng,officialCount,!!tgWindows[d]);
  const n=numRng.integer(1,100);let x=n,localCount=0;
  for(let z=0;z<6;z++){x-=[10,15,25,30,15,5][z];if(x<=0){localCount=z;break;}}
  if(officialCount!==localCount)mismatch++;
  targetCounts[officialCount]++;targetSum+=officialCount;totalTG++;
  for(let j=0;j<localCount;j++){
   const own=tgWindows[d]&&(j<2||numRng.chance(.5))?'T':'G';
   if(own!==official[j])mismatch++;own==='T'?T++:G++;
  }
  assert.equal(priorities[d],tgZeroExposureChance(date));
  zeroExposureChecks++;
 }else if(kind>=1&&kind<=5){
  // P1/P4 draw a chance; P2 uses one draw only at first window day; all other P3/P5 eligible days certain.
  const first=(kind!==2||p2Starts[d]===1),p=first?prob[Object.keys(categoryId).find(k=>categoryId[k]===kind)]:0;
  const official=first&&refRng.chance(p),local=first&&numRng.chance(p);
  if(official!==local)mismatch++;
  if(official)totalP++;
 }
}
const drawMs=performance.now()-startTime;
assert.equal(mismatch,0,'Official random draw order/selection mismatch');
console.log('NUMERIC_PROBABILITY_PROOF '+JSON.stringify({status:'PASS',sourceCommit:process.env.GITHUB_SHA,days,preprocessMs:+prepMs.toFixed(3),samples:S,drawMs:+drawMs.toFixed(3),microsecondsPerSample:+(1000*drawMs/S).toFixed(3),rngParityMismatches:mismatch,tgDaysSampled:totalTG,tgTargets:[...targetCounts],tgCategorySample:{T,G},pChanceSuccess:totalP,priorityChecks:zeroExposureChecks,staticCandidateUpperBounds:{T:{max:Math.max(...staticT),total:staticT.reduce((a,b)=>a+b,0)},G:{max:Math.max(...staticG),total:staticG.reduce((a,b)=>a+b,0)}},limitations:['Static T/G candidates omit slot requirements, grade-specific runtime data, saved histories, roster binding and dynamic checks','P probability test excludes conditional P roster/pool availability and P6 aftercare selection','Does not yet simulate career state, story exhaustion or completed three-year outcomes']}));
