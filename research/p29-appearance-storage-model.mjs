// P29 R7 isolated research-only selector model. No production import beyond the
// verified existing random implementation; never creates World/Worker commands.
// Usage from repository root: node research/p29-appearance-storage-model.mjs .
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
const repo=resolve(process.argv[2]??'.');
const {createRandom}=await import(pathToFileURL(resolve(repo,'src/numeric/random.js')));
const WEAR=['uniform-summer','uniform-winter','sports-summer','sports-winter'];
const EXPRESSIONS=['calm','happy','angry','sad','surprised','embarrassed'];
const cells=WEAR.flatMap(wear=>EXPRESSIONS.map(expression=>wear+'/'+expression));
function seed(...parts){
 let h=2166136261;
 for(const ch of JSON.stringify(parts))h=Math.imul(h^ch.codePointAt(0),16777619)>>>0;
 h=Math.imul(h^(h>>>16),0x85ebca6b);h=Math.imul(h^(h>>>13),0xc2b2ae35);
 return (h^(h>>>16))>>>0;
}
const pick=(list,...domain)=>list[createRandom(seed('p29:research:v1',...domain)).integer(0,list.length-1)];
const copy=x=>JSON.parse(JSON.stringify(x));
const create=()=>({records:{}});
function completed(s,id){return Object.values(s.records).filter(r=>r.actorId===id&&r.phase==='completed');}
function reserve(state,scope,baseSeed,actors){
 const {careerId,attemptId,boundary}=scope;
 // Key includes attempt identity and period, never plan revision or slot.
 const key=JSON.stringify([careerId,attemptId,boundary]);
 const prior=state.records[key]??Object.values(state.records).find(r=>r.careerId===careerId&&r.boundary===boundary);if(prior)return copy(prior);
 assert(!Object.values(state.records).some(r=>r.phase==='pending'),'another unresolved presentation');
 // Research roster must be supplied as the eligible set; does not prove actual world membership.
 const sorted=[...actors].sort();
 assert.equal(new Set(sorted).size,sorted.length);
 const usedByActor=new Map();
 for(const row of Object.values(state.records))if(row.phase==='completed'){const used=usedByActor.get(row.actorId)??[];used.push(row.cell);usedByActor.set(row.actorId,used);}
 const eligible=sorted.map(id=>({id,used:usedByActor.get(id)??[]})).filter(r=>r.used.length<24);
 if(!eligible.length){const r={...scope,key,phase:'skipped',reason:'capacity'};state.records[key]=r;return copy(r);}
 const min=Math.min(...eligible.map(r=>r.used.length));
 const actor=pick(eligible.filter(r=>r.used.length===min),baseSeed,key,'actor');
 const cell=pick(cells.filter(c=>!actor.used.includes(c)),baseSeed,key,'cell');
 const r={...scope,key,actorId:actor.id,cell,phase:'pending'};state.records[key]=r;return copy(r);
}
function close(state,key,outcome){
 const r=state.records[key];assert.ok(r);assert.ok(['completed','skipped'].includes(outcome));
 if(r.phase===outcome)return copy(r);
 assert.equal(r.phase,'pending');r.phase=outcome;
 if(outcome==='skipped')r.reason='asset-or-explicit-skip';
 return copy(r);
}
const roster=Array.from({length:40},(_,i)=>'actor-'+String(i+1).padStart(2,'0'));
const scope=(boundary,attemptId='attempt1')=>({careerId:'career1',attemptId,boundary:'period:'+boundary});
const run=(state,actors,i,baseSeed=1,attemptId='attempt1')=>{const r=reserve(state,scope(i,attemptId),baseSeed,actors);return r.phase==='pending'?close(state,r.key,'completed'):r;};
const scenarios=[];
function test(name,fn){fn();scenarios.push({name,result:'PASS',level:'isolated-model-only'});}
test('30 seeded exact 955 distributions, unique actor-cell, 35×24 and 5×23',()=>{
 for(let base=0;base<30;base++){
  const s=create();
  for(let i=0;i<955;i++)run(s,roster,i,base);
  const counts=roster.map(id=>completed(s,id).length);
  assert.equal(counts.filter(n=>n===24).length,35);assert.equal(counts.filter(n=>n===23).length,5);
  assert.equal(new Set(Object.values(s.records).map(r=>r.actorId+'/'+r.cell)).size,955);
 }
});
test('newly transferred student starts zero and catches up; removed student not drawn',()=>{
 const s=create();for(let i=0;i<80;i++)run(s,roster,i);
 const next=[...roster.slice(1),'actor-41'];
 assert.equal(run(s,next,80).actorId,'actor-41');assert.equal(run(s,next,81).actorId,'actor-41');
 for(let i=82;i<120;i++)assert.notEqual(run(s,next,i).actorId,roster[0]);
});
test('capacity exhausts without repetition: 38 present for all remaining 955 opportunities',()=>{
 const s=create();for(let i=0;i<955;i++)run(s,roster.slice(2),i);
 assert.equal(Object.values(s.records).filter(r=>r.phase==='completed').length,912);
 assert.equal(Object.values(s.records).filter(r=>r.phase==='skipped').length,43);
});
test('serialization/reload and reserve/finish lost-response retry preserve identity and single count',()=>{
 let s=create();const r=reserve(s,scope(1),9,roster);
 s=copy(s);assert.deepEqual(reserve(s,scope(1),9,roster),r);
 close(s,r.key,'completed');s=copy(s);close(s,r.key,'completed');assert.equal(completed(s,r.actorId).length,1);
 assert.equal(reserve(s,scope(1),9,roster).phase,'completed');
});
test('asset skip does not use combination; same boundary stays skipped; no new draw on reload',()=>{
 let s=create();const r=reserve(s,scope(1),9,roster);close(s,r.key,'skipped');s=copy(s);
 assert.equal(reserve(s,scope(1),9,roster).phase,'skipped');assert.equal(completed(s,r.actorId).length,0);
});
test('isolated checkpoint rollback restores prefix and fresh attempt; abandoned row not carried',()=>{
 const s=create();run(s,roster,1);const checkpoint=copy(s);run(s,roster,2);
 const retried=copy(checkpoint);run(retried,roster,2,1,'attempt2');
 assert.equal(Object.values(retried.records).length,2);assert.equal(Object.values(retried.records).some(r=>r.key===JSON.stringify(['career1','attempt1','period:2'])),false);
});
test('retained period after attempt fork cannot be double counted',()=>{
 const s=create();const before=run(s,roster,1);
 const r=reserve(s,scope(1,'attempt2'),1,roster);
 assert.equal(r.key,before.key);assert.equal(r.phase,'completed');
 assert.equal(Object.values(s.records).length,1);
});
test('one pending marker blocks a new selection; duplicate close does not double count',()=>{
 const s=create();const r=reserve(s,scope(1),3,roster);
 assert.throws(()=>reserve(s,scope(2),3,roster));close(s,r.key,'completed');close(s,r.key,'completed');assert.equal(completed(s,r.actorId).length,1);
});
console.log(JSON.stringify({classification:'isolated policy prototype; no World/Worker/indexedDB/real calendar/overlay/actual roster or V3 validation',scenarios,pass:scenarios.length},null,2));
