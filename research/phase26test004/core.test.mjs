import test from 'node:test';import assert from 'node:assert/strict';
import {resolve} from 'node:path';
const root=resolve(process.env.TEST004_DIST??'../../../.phase26test004-private/dist-final','src/runtime');
const {beginDraft,finishDraft}=await import(root+'/tracked-cow.js');
const {recordDelta,applyRecorded}=await import(root+'/recorded-delta.js');
const {split,recordChanges,assemble,K}=await import(root+'/columns.js');
const pack=m=>[...m].map(([key,v])=>({key,body:JSON.stringify(v)}));
const freeze=v=>{if(v&&typeof v==='object'){Object.values(v).forEach(freeze);Object.freeze(v);}return v;};
const row=(id,n=0)=>({id,n});
function starting(size){return freeze({kind:'unit-sandbox',world:{events:Array.from({length:size},(_,i)=>row('event'+i)),
 extensions:{[K]:{facts:[row('f0')],effects:[row('e0')],stages:[row('s0')],history:[row('h0')],commits:[{id:'c0',attemptId:'a'}],revision:1}},
 numeric:{receipts:[row('nr0')],evolution:{world:{people:{a:{score:7},b:{score:8}},classroom:{members:['a','b']}}}}},opening:{revision:1}});}
function changes(a,b){
 const edits=recordDelta(a.world,b.world).patch;
 const patch=edits.map(([op,keys,...r])=>[op,['world',...keys],...r]);
 const m=split(a),p=recordChanges(a,b,patch);
 for(const key of p.drop)m.delete(key);for(const [key,v] of p.replace)m.set(key,v);
 assert.equal(JSON.stringify(assemble(pack(m))),JSON.stringify(b));
 assert.equal(JSON.stringify(applyRecorded(structuredClone(a.world),edits)),JSON.stringify(b.world));
 return p;
}
test('cold records rebuild exactly, including original array and JSON field order',()=>{
 const a=starting(100);assert.equal(JSON.stringify(assemble(pack(split(a)))),JSON.stringify(a));
});
test('write size for a single legal-event-shaped append stays flat for 100 versus 10,000 prior rows',()=>{
 let sizes=[];
 for(const n of [100,10000]){
  const a=starting(n),d=beginDraft(a);d.world.events.push(row('new-unique'));d.world.extensions[K].revision++;
  const b=finishDraft(d),p=changes(a,b);
  assert.equal(p.replace.size,3);assert.equal(p.drop.size,0);
  sizes.push(JSON.stringify([...p.replace]).length);
 }
 assert.ok(sizes[1]-sizes[0]<12);
});
test('all four streams use keyed changes, and stable identity survives order movement and removal',()=>{
 const a=starting(10),d=beginDraft(a);
 d.world.events[2].n=5;d.world.events.splice(4,1);d.world.events.reverse();
 d.world.extensions[K].facts.push(row('new-fact'));d.world.extensions[K].effects[0].n=1;
 d.world.extensions[K].stages.unshift(row('first'));
 const b=finishDraft(d),p=changes(a,b);
 assert.ok(p.releasedRows.size>=6);assert.ok(p.drop.has(JSON.stringify(['row',['world','events'],'event4'])));
});
test('one changed person writes a single person row and shares the old neighbor',()=>{
 const a=starting(0),d=beginDraft(a);
 d.world.numeric.evolution.world.people.a.score=19;
 const b=finishDraft(d),p=changes(a,b);
 assert.equal(p.replace.size,1);
 assert.equal(b.world.numeric.evolution.world.people.b,a.world.numeric.evolution.world.people.b);
});
test('bad source position, missing saved record and unknown row identity are rejected',()=>{
 const a=starting(3),b=structuredClone(a);b.world.events[0].n=7;
 const e=recordDelta(a.world,b.world).patch;
 b.world.events[0].id='other';
 assert.throws(()=>applyRecorded(b.world,e),/preimage/);
 const m=split(a);m.delete(JSON.stringify(['row',['world','events'],'event0']));
 assert.throws(()=>assemble(pack(m)),/count/);
 const invalid=structuredClone(a);invalid.world.events.push(row('event0'));
 assert.throws(()=>split(invalid),/Duplicate/);
});
test('compiler replacements with identical official row content are not persisted',()=>{
 const a=starting(10),d=beginDraft(a);
 d.world.events[3]={id:'event3',n:0};
 d.world.extensions[K].facts[0]={id:'f0',n:0};
 const b=finishDraft(d),proof=recordDelta(a.world,b.world);
 assert.equal(proof.patch.length,0);
 assert.equal(proof.identicalCandidates,2);
});
