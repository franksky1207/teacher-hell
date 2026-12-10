/** Phase 21-D isolated numeric-only compilation and hot-loop benchmark.
 * No world / transactions / story UI / AVG / history or game publication.
 * Source inspection and SHA occur ONCE, prior to timed samples.
 */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';
import {P6_CAREER_STORIES} from '../src/runtime/p6-career-catalog.generated.js';
import {parseReaderStory,readStoryMetadata} from '../src/runtime/story-manuscript.js';
import {scaledStoryStateTransition} from '../src/player/p-state.js';
import {STATE_NAMES,ABILITY_NAMES} from '../src/player/panel.js';
import {C_STORY_ABILITY_WEIGHTS,cStoryAbilityTransition} from '../src/player/c-story-abilities.js';
import {createRandom} from '../src/numeric/random.js';
import {TG_DAILY_WEIGHTS} from '../src/runtime/tg-draw.js';
import {pDay} from '../src/runtime/p-career.js';
import {careerRange,THREE_YEAR} from '../src/calendar/calendar.js';
const OPT='ABCD',N=Number(process.env.NUMERIC_BENCH_DRAWS??200000);
assert.ok(Number.isSafeInteger(N)&&N>=10000&&N<=2000000);
const memory=()=>process.memoryUsage().rss/1048576;
const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const t0=performance.now(),mem0=memory();
const metas=TG_CAREER_CATALOG,ps=[...P_CAREER_STORIES,...P6_CAREER_STORIES];
const starts=new Int32Array(metas.length),type=new Uint8Array(metas.length),weights=new Uint8Array(metas.length*32);
const deltas=new Int8Array(metas.length*8*4),pDeltas=new Int8Array(ps.length*4),pCat=new Uint8Array(ps.length);
// Six percentages of each authored teacher delta, compiled once and never parsed in the hot loop.
const abilityDeltas=new Float64Array(metas.length*8*6);
let totalTeacherEffects=0;
let gCount=0,tCount=0,pCounts={};
const approved=JSON.parse(readFileSync('simulation/g1752-balanced-study.json','utf8'));
const G=new Map(approved.outcomes.map(r=>[r.storyId+'/'+r.resultId,r.balanced]));
assert.equal(G.size,7008);
for(let i=0;i<metas.length;i++){
 const meta=metas[i],bytes=readFileSync(meta.sourcePath);
 assert.equal(hash(bytes),meta.sha256,'pinned G/T SHA mismatch '+meta.id);
 const markdown=bytes.toString('utf8');
 const story=parseReaderStory(markdown,readStoryMetadata(markdown,meta.id,meta.sourcePath));
 const isT=meta.type==='T';type[i]=isT?1:0;
 if(isT)tCount++;else gCount++;
 starts[i]=i*32;
 for(let option=0;option<4;option++){
  const ow=isT?story.matrix[OPT[option]]:Array.from({length:4},(_,r)=>Number(r===option));
  const sum=ow.reduce((a,b)=>a+b,0);
  assert.ok(sum>0);
  for(let r=0;r<8;r++)weights[i*32+option*8+r]=ow[r]??0;
 }
 for(let r=0;r<story.results.length;r++){
  const raw=story.results[r].playerStates.split(/[,，]/).map(v=>Number(v.replaceAll('`','').trim()));
  assert.equal(raw.length,4);assert.ok(raw.every(Number.isSafeInteger));
  if(!isT)assert.deepEqual(raw,G.get(meta.id+'/R'+(r+1)));
  for(let k=0;k<4;k++)deltas[i*32+r*4+k]=raw[k];
  const authored=story.results[r].deltas.replaceAll('`','').trim();
  const teacherRaw=authored==='無'?[]:authored.split(/[;；]/).map(token=>token.trim()).filter(Boolean).map(token=>{
   const m=token.match(/^([a-z][a-z0-9_]*):(\d{1,2}-[1-4]):([+-]?\d+)$/);
   assert.ok(m,'Invalid formal delta: '+meta.id+'/'+(r+1)+' '+token);
   return {role:m[1],code:m[2],delta:Number(m[3])};
  }).filter(row=>row.role==='teacher').map(({code,delta})=>({code,delta}));
  const before=Object.fromEntries(ABILITY_NAMES.map(name=>[name,75]));
  const official=cStoryAbilityTransition(before,teacherRaw);
  for(let k=0;k<6;k++){
   const name=ABILITY_NAMES[k],compiled=teacherRaw.reduce((sum,effect)=>sum+(C_STORY_ABILITY_WEIGHTS[name][effect.code]??0)*effect.delta,0)/100;
   assert.ok(Math.abs(compiled-official.requested[name])<1e-10);
   abilityDeltas[i*48+r*6+k]=compiled;
  }
  totalTeacherEffects+=teacherRaw.length;
 }
}
const pCode={P1:1,P2:2,P3:3,P4:4,P5:5,P6:6};
for(let i=0;i<ps.length;i++){
 const p=ps[i],category=p.category;
 assert.ok(category in pCode);pCat[i]=pCode[category];pCounts[category]=(pCounts[category]??0)+1;
 const raw=p.teacherDelta;
 // Explicitly zero for P1/P2/P6 and null-valued entries; do not infer any absent effects.
 if(raw){for(let k=0;k<4;k++){assert.ok(Number.isInteger(raw[STATE_NAMES[k]]));pDeltas[i*4+k]=raw[STATE_NAMES[k]];}}
}
assert.equal(tCount,648);assert.equal(gCount,1752);assert.equal(ps.length,618);
// Compile only numerical date ownership once; no slot progression or gameplay world.
const calendarStart=performance.now(),dayCat=[];
const dateStart=Date.UTC(2026,6,20),dateEnd=Date.parse(careerRange(2026,THREE_YEAR).end+'T00:00:00Z'),DAY=86400000;
const categoryCodes={TG:0,P1:1,P2:2,P3:3,P4:4,P5:5,P6:6,H4:7};
const dayCounts={};
for(let t=dateStart;t<=dateEnd;t+=DAY){
 const date=new Date(t).toISOString().slice(0,10),category=pDay(date).category;
 assert.ok(category in categoryCodes);
 dayCat.push(categoryCodes[category]);dayCounts[category]=(dayCounts[category]??0)+1;
}
const dayTypes=Uint8Array.from(dayCat),calendarMs=performance.now()-calendarStart;
assert.ok(dayTypes.length>1000);
const compileMs=performance.now()-t0,mem1=memory();
const rng=createRandom(20261210),state=new Float64Array([75,75,75,75]),ability=new Float64Array([75,75,75,75,75,75]);
function drawIndex(story,option){
 if(type[story]===0)return option;
 const begin=story*32+option*8;
 let total=0;for(let k=0;k<8;k++)total+=weights[begin+k];
 let p=rng.next()*total;
 for(let k=0;k<8;k++){p-=weights[begin+k];if(p<0)return k;}
 return 7;
}
function settle(story,result,abilities=ability){
 let avg=0;for(let k=0;k<6;k++)avg+=abilities[k];avg/=6;
 const negative=1+(60-avg)/200,positive=1+(avg-60)/400,off=story*32+result*4;
 for(let k=0;k<4;k++){const v=deltas[off+k],newValue=state[k]+v*(v<0?negative:positive);state[k]=Math.max(0,Math.min(100,newValue));}
}
let drawChecksum=0;const benchStart=performance.now();
for(let i=0;i<N;i++){
 const story=rng.integer(0,metas.length-1),opt=rng.integer(0,3),result=drawIndex(story,opt);
 settle(story,result);
 drawChecksum=(drawChecksum+story*7+result+1)>>>0;
 if((i&4095)===4095)state.fill(75);
}
const hotMs=performance.now()-benchStart,mem2=memory();
// Same deterministic sample stream and same 4-state work, now with six evolving abilities.
// A precomputed stream avoids RNG variation when comparing baseline and enhanced kernels.
const sequence=new Int32Array(N*2),streamRng=createRandom(28121926);
for(let i=0;i<N;i++){
 const st=streamRng.integer(0,metas.length-1),op=streamRng.integer(0,3);
 const begin=st*32+op*8;let result=op;
 if(type[st]){
  let total=0;for(let k=0;k<8;k++)total+=weights[begin+k];
  let n=streamRng.next()*total;
  for(let k=0;k<8;k++){n-=weights[begin+k];if(n<0){result=k;break;}}
 }
 sequence[i*2]=st;sequence[i*2+1]=result;
}
function replay(withAbilities){
 const st=new Float64Array([75,75,75,75]),ab=new Float64Array([75,75,75,75,75,75]);
 const start=performance.now();let checksum=0;
 for(let i=0;i<N;i++){
  const story=sequence[i*2],result=sequence[i*2+1],off=story*32+result*4,abilityOff=story*48+result*6;
  let avg=0;for(let k=0;k<6;k++)avg+=ab[k];avg/=6;
  const neg=1+(60-avg)/200,pos=1+(avg-60)/400;
  for(let k=0;k<4;k++){
   const v=deltas[off+k];st[k]=Math.min(100,Math.max(0,st[k]+v*(v<0?neg:pos)));
  }
  if(withAbilities)for(let k=0;k<6;k++)ab[k]=Math.min(100,Math.max(0,ab[k]+abilityDeltas[abilityOff+k]));
  checksum=(checksum+story*7+result+1)>>>0;
  if((i&4095)===4095){st.fill(75);ab.fill(75);}
 }
 return {elapsedMs:performance.now()-start,checksum,finalStates:[...st],finalAbilities:[...ab]};
}
// Two alternating pairs dampen JIT warmup and transient machine load.
replay(false);replay(true);
const baseRuns=[],enhancedRuns=[];
for(let i=0;i<6;i++){
 const modes=i%2===0?[false,true]:[true,false];
 for(const mode of modes){const result=replay(mode);(mode===false?baseRuns:enhancedRuns).push(result);}
}
const median=rows=>rows.map(x=>x.elapsedMs).sort((a,b)=>a-b)[Math.floor(rows.length/2)];
const baseMs=median(baseRuns),enhancedMs=median(enhancedRuns),ratio=enhancedMs/baseMs;
assert.ok(baseRuns.every(x=>x.checksum===enhancedRuns[0].checksum));
const mem3=memory();
// Exact numerical formula equivalence against official module, for every authored result (fixed 75 base).
for(let i=0;i<metas.length;i++)for(let r=0;r<(type[i]?8:4);r++){
 const raw=Object.fromEntries(STATE_NAMES.map((key,k)=>[key,deltas[i*32+r*4+k]]));
 const before=Object.fromEntries(STATE_NAMES.map(key=>[key,75]));
 const official=scaledStoryStateTransition(raw,before,75).after;
 const neg=1+(60-75)/200,pos=1+(75-60)/400;
 for(let k=0;k<4;k++){const v=deltas[i*32+r*4+k];const computed=Math.max(0,Math.min(100,75+v*(v<0?neg:pos)));assert.ok(Math.abs(computed-official[STATE_NAMES[k]])<1e-9);}
}
const result={status:'PASS',kind:'numeric-compilation-benchmark',stories:{T:tCount,G:gCount,P:pCounts},totalTGResults:tCount*8+gCount*4,generatedOutcomeValues:deltas.length,teacherEffectsCompiled:totalTeacherEffects,abilityDeltasCompiled:abilityDeltas.length,preprocessMs:+compileMs.toFixed(3),calendarPreprocessMs:+calendarMs.toFixed(3),calendarDays:dayTypes.length,calendarCategoryCounts:dayCounts,hotDraws:N,hotLoopMs:+hotMs.toFixed(3),microsecondsPerDraw:+(hotMs/N*1000).toFixed(3),rssMB:{before:+mem0.toFixed(1),afterCompile:+mem1.toFixed(1),afterHot:+mem2.toFixed(1),afterAbilityReplay:+mem3.toFixed(1)},checksum:drawChecksum,finalStates:[...state],abilityReplay:{baselineMs:+baseMs.toFixed(3),dynamicMs:+enhancedMs.toFixed(3),ratio:+ratio.toFixed(3),incrementalMicrosecondsPerSample:+((enhancedMs-baseMs)/N*1000).toFixed(4),warning:ratio>2?'SIX_MORE_STATE_UPDATES_NOT_DATA_LOADING':null,sampleCount:N,finalAbilities:enhancedRuns.at(-1).finalAbilities},limits:['No legal event candidate filter','P date category precompiled, but no P event candidate or probability draw','Six-ability evolution is included in isolated numeric replay, not NPC effects or legal casting','Not a three-year career sample']};
console.log('NUMERIC_COMPILER_BENCH '+JSON.stringify(result));
