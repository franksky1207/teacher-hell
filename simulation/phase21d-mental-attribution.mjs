/** Quantify associations conditional on actual formal draws and settlements.
 * The expected rows do not re-run eligibility and cannot estimate causal policy effects. */
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {STATE_NAMES as states,ABILITY_NAMES} from '../src/player/panel.js';
import {tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';
import {P6_CAREER_STORIES} from '../src/runtime/p6-career-catalog.generated.js';
import {loadMentalTgStory} from './phase21d-mental-corpus.mjs';
const zero=()=>Object.fromEntries(states.map(k=>[k,0]));
const eps=1e-9;
const near=(x,y,label)=>assert.ok(Math.abs(x-y)<=eps,`${label}: ${x} != ${y}`);
const add=(to,from,weight=1)=>{for(const k of states)to[k]+=from[k]*weight;};
const names=['raw','uniformOptionExpected','actualOptionExpected','scaled','positive','negative','upper','lower','applied','positiveEntries','upperClippedEntries'];
const total=()=>Object.fromEntries(['count',...names].map(k=>[k,k==='count'?0:zero()]));
const options=['A','B','C','D'];
const pEntries=new Map([...P_CAREER_STORIES,...P6_CAREER_STORIES].map(s=>[s.id,s]));
const cache=new Map();
const readTg=async id=>{
 if(!cache.has(id))cache.set(id,await loadMentalTgStory(tgCareerStory(id)));
 return cache.get(id);
};
function expect(s,option){
 const out=zero();
 for(const [i,r] of s.outcomes.entries())
  add(out,r.raw,option?s.options[option][i]:options.reduce((sum,o)=>sum+s.options[o][i]/4,0));
 return out;
}
function record(g,r){
 g.count++;
 for(const k of states){
  for(const type of ['raw','scaled','upper','lower','applied'])g[type][k]+=r[type][k];
  g.positive[k]+=Math.max(0,r.scaled[k]);g.negative[k]+=Math.max(0,-r.scaled[k]);
  g.positiveEntries[k]+=Number(r.scaled[k]>0);g.upperClippedEntries[k]+=Number(r.upper[k]>eps);
 }
}
const vectorsEq=(a,b,label)=>states.forEach(k=>near(a[k],b[k],label+' '+k));
const by=(obj,key)=>obj[key]??=total();

export async function attribute(trace){
 const run=trace.result,attempts=[];
 for(const t of trace.attempts){
  const groups={},branches={},ids=new Set(),storyOwners=new Set();
  const eligibilityPool={T:{count:0,uniform:zero()},G:{count:0,uniform:zero()}};
  for(const day of t.draws)for(const id of day.selected){
   const s=await readTg(id),g=eligibilityPool[s.type];g.count++;add(g.uniform,expect(s));
  }
  let current=t.initialStates;
  for(const r of t.rows){
   const g=by(groups,r.category);record(g,r);
   vectorsEq(r.before,current,'receipt chain');current=r.after;
   if(r.receiptId){assert.ok(!ids.has(r.receiptId),'duplicate state receipt '+r.receiptId);ids.add(r.receiptId);}
   if(r.storyId){assert.ok(!storyOwners.has(r.storyHistoryId),'duplicate story owner '+r.storyHistoryId);storyOwners.add(r.storyHistoryId);}
   const tg=['T','G'].includes(r.category),p=r.category.startsWith('P'),story=tg||p;
   let e1=r.raw,e2=r.raw;
   if(tg){
    const s=await readTg(r.storyId);
    const i=s.outcomes.findIndex(x=>x.id===r.resultId);
    assert.ok(i>=0&&s.options[r.optionId]?.[i]>0,'illegal option/result '+r.storyId);
    if(Array.isArray(r.weights)){
     const mass=r.weights.reduce((a,b)=>a+b,0);
     assert.equal(r.weights.length,s.outcomes.length);
     r.weights.forEach((w,j)=>near(w/mass,s.options[r.optionId][j],'formal R probability'));
    }else assert.equal(r.category,'G','missing formal T probability weights');
    vectorsEq(s.outcomes[i].raw,r.raw,'authored T/G raw');
    e1=expect(s);e2=expect(s,r.optionId);
    const b=by(branches,[r.category,r.optionId,r.resultId].join(':'));record(b,r);
    add(b.uniformOptionExpected,e1);add(b.actualOptionExpected,e2);
   }else if(p){
    const source=pEntries.get(r.storyId);
    assert.ok(source?.category===r.category,'illegal P source '+r.storyId);
    vectorsEq(source.teacherDelta??zero(),r.raw,'authored P raw');
   }
   add(g.uniformOptionExpected,e1);add(g.actualOptionExpected,e2);
   if(story){
    const a=ABILITY_NAMES.reduce((x,k)=>x+r.beforeAbilities[k],0)/6;
    near(r.abilityAverage,a,'pre-result six abilities');
    const scale=k=>r.raw[k]>=0?1+(a-60)/400:1+(60-a)/200;
    vectorsEq(r.scaled,Object.fromEntries(states.map(k=>[k,r.raw[k]*scale(k)])),'independent scaled raw');
   }else if(r.category==='holiday'){
    states.forEach(k=>near(r.raw[k],1,'calendar recovery'));
   }else if(r.category==='semester'){
    states.forEach(k=>near(r.raw[k],Math.max(0,40-r.before[k]),'opening floor'));
   }else if(r.category==='rescue-card'){
    assert.fail('no card use in this diagnostic');
   }
   for(const k of states){
    const tentative=r.before[k]+r.scaled[k];
    near(r.after[k],Math.min(100,Math.max(0,tentative)),'clamp replay');
    near(r.applied[k],r.after[k]-r.before[k],'applied effect');
    near(r.upper[k],Math.max(0,tentative-100),'upper clamp');
    near(r.lower[k],Math.max(0,-tentative),'lower clamp');
   }
  }
  vectorsEq(current,t.finalStates,'terminal state');
  assert.equal(t.holidays.length,new Set(t.holidays.map(h=>h.date)).size,'duplicate legal holiday');
  for(const h of t.holidays){
   if(!h.suppressedByZero)assert.ok(t.rows.some(r=>r.category==='holiday'&&r.receiptId===h.receiptId&&r.date===h.date),'missing holiday receipt '+h.date);
  }
  assert.equal(groups.holiday?.count??0,t.holidays.filter(h=>h.receiptId).length);
  attempts.push({attempt:t.attempt,semester:t.semester,startsAt:t.startsAt,endsAt:t.endsAt,initial:t.initialStates,final:t.finalStates,
   draws:t.draws.length,eligibilityPool,failures:t.failures,groups,branches,receiptRows:ids.size});
 }
 return {difficulty:run.difficulty,seed:run.seed,seedIndex:run.seedIndex,optionPolicy:trace.optionPolicy,
  outcome:run.outcome,error:run.error,attempts,fingerprint:run.fingerprint};
}
const [out,...paths]=process.argv.slice(2);
if(out&&paths.length){
 const runs=[];
 for(const path of paths)runs.push(await attribute(JSON.parse(await readFile(path,'utf8'))));
 await writeFile(out,JSON.stringify({method:'Uniform and actual-option expectations on the same actual stories, using pinned formal T matrices and deterministic G mappings; not a causal swap of choices in a static world.',runs})+'\n');
}
