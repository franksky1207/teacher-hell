/** Compile P1-P5 official date/grade/trigger/slot/roster filters to integer pools.
 * No world, performances, conversations, P6 aftercare or release.
 * The only dynamic inputs in this exact sub-filter are used story IDs and
 * roster size, both checked against authoritative pCandidates().
 */
import assert from 'node:assert/strict';
import {performance} from 'node:perf_hooks';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';
import {pDay,pCandidates} from '../src/runtime/p-career.js';
import {careerRange,THREE_YEAR} from '../src/calendar/calendar.js';
import {createRandom} from '../src/numeric/random.js';
const stories=P_CAREER_STORIES,roster=Array.from({length:40},(_,i)=>'student-'+i),rng=createRandom(20261210);
const index=new Map(stories.map((s,i)=>[s.id,i]));assert.equal(index.size,stories.length);
const maxRoles=Math.max(...stories.map(s=>Object.values(s.participants??{}).filter(x=>x.art?.kind==='student').length));
const {start,end}=careerRange(2026,THREE_YEAR),first=Date.parse(start+'T00:00:00Z'),last=Date.parse(end+'T00:00:00Z');
const startMs=performance.now(),dates=[],pools=[],starts=[],lengths=[],cats=[],candidatePool=[];
for(let t=first;t<=last;t+=86400000){
 const date=new Date(t).toISOString().slice(0,10),day=pDay(date);
 dates.push(date);cats.push(day.category);
 starts.push(candidatePool.length);
 if(!/^P[1-5]$/.test(day.category)){lengths.push(0);pools.push(null);continue;}
 const available=pCandidates(day,stories,[],roster);
 pools.push(available.map(x=>index.get(x.story.id)));lengths.push(available.length);
 for(const x of available){assert.ok(index.has(x.story.id));candidatePool.push(index.get(x.story.id));}
}
const flat=Uint16Array.from(candidatePool),offset=Int32Array.from(starts),length=Uint16Array.from(lengths);
const compileMs=performance.now()-startMs;
assert.equal(dates.length,1076);
const sampleStart=performance.now(),S=1000;
for(let i=0;i<S;i++){
 const d=rng.integer(0,dates.length-1),size=rng.integer(0,40),date=dates[d],day=pDay(date);
 const sampledUsed=new Set();
 for(let k=0;k<25;k++)sampledUsed.add(rng.integer(0,stories.length-1));
 const used=Array.from(sampledUsed,n=>stories[n].id);
 const official=pCandidates(day,stories,used,roster.slice(0,size)).map(c=>index.get(c.story.id));
 // Most P stories have zero role slots, but lower roster sizes must still be exact.
 const fast=[];
 for(let k=0;k<length[d];k++){
  const id=flat[offset[d]+k],s=stories[id];
  const roles=Object.values(s.participants??{}).filter(v=>v.art?.kind==='student').length;
  if(roles<=size&&!sampledUsed.has(id))fast.push(id);
 }
 assert.deepEqual(fast,official,'P roster/used filter mismatch at '+date);
}
const parityMs=performance.now()-sampleStart;
// Compact steady-state used-story filtering. Story ID lookup is integer-only.
const hotStart=performance.now(),total=Number(process.env.NUMERIC_P_CANDIDATE_SAMPLES??200000);
assert.ok(Number.isSafeInteger(total)&&total<=1000000);
const used=new Uint8Array(stories.length),counter=new Uint8Array(stories.length),hotRng=createRandom(20261211);
let checks=0,valid=0,sum=0;
for(let i=0;i<total;i++){
 const d=hotRng.integer(0,dates.length-1),count=length[d],begin=offset[d];
 for(let k=0;k<count;k++){
  const story=flat[begin+k];checks++;
  if(!used[story]){valid++;sum=(sum+story+1)>>>0;}
 }
 const picked= count?flat[begin+hotRng.integer(0,count-1)]:-1;
 if(picked>=0)used[picked]=1;
 if((i&1023)===1023)used.fill(0);
}
const hotMs=performance.now()-hotStart;
console.log('NUMERIC_P_CANDIDATES '+JSON.stringify({status:'PASS',sourceCommit:process.env.GITHUB_SHA,
 stories:stories.length,days:dates.length,staticCandidateEntries:flat.length,maxRosterSlots:maxRoles,
 compileMs:+compileMs.toFixed(3),parityCases:S,parityMs:+parityMs.toFixed(3),
 hotSamples:total,hotCandidateChecks:checks,hotMs:+hotMs.toFixed(3),
 microsecondsPerSample:+(hotMs/total*1000).toFixed(3),checksum:sum,availableChecks:valid,
 limits:['Exact for official pCandidates date, grade, trigger, slot, used ID, and roster-size filters','Does not replace planPDraw RNG, P6, P event ownership, or P state effects','Not yet a three-year simulated career']}));
