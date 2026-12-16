import test from 'node:test';
import assert from 'node:assert/strict';
import {createRandom} from '../src/numeric/random.js';
import {drawTgTarget,drawTgCategories,planTgDraw,planTgDrawFullDay,TG_DAILY_WEIGHTS} from '../src/runtime/tg-draw.js';
test('19-B exact count buckets and 2.4 mean; no-T means G only',()=>{
 const counts=Array(6).fill(0);
 for(let i=1;i<=100;i++)counts[drawTgTarget({integer:()=>i})]++;
 assert.deepEqual(counts,TG_DAILY_WEIGHTS);
 assert.equal(counts.reduce((s,c,i)=>s+i*c,0)/100,2.4);
 assert.deepEqual(drawTgCategories({chance:()=>{throw Error('unnecessary draw');}},5,false),Array(5).fill('G'));
 for(let mask=0;mask<8;mask++){
  let n=0;
  assert.deepEqual(drawTgCategories({chance:p=>{assert.equal(p,.5);return !!(mask&(1<<n++));}},5,true),
   ['T','T',...Array.from({length:3},(_,i)=>mask&(1<<i)?'T':'G')]);
  assert.equal(n,3);
 }
});
const casting={reservedStudentIds:[],priorityChance:0,count:()=>0,factor:()=>1,roleWeight:()=>1};
const c=(storyId,type,slotIds,bindings={})=>({storyId,type,slotIds,
 studentSlots:Object.hasOwn(bindings,'student')?['student']:[],
 bindingsBySlot:Object.fromEntries(slotIds.map(id=>[id,[bindings]]))});
test('19-C one ticket per story, max exposure, no K or old preference weights',()=>{
 const slots=[{id:'p1'}],a=c('G0001','G',['p1'],{student:'s1'}),b={...c('G0002','G',['p1']),valence:'negative',rawWeight:999};
 a.bindingsBySlot.p1.push({student:'s2'});
 for(const [value,id] of [[.65,'G0001'],[.67,'G0002']]){
  const actual=planTgDraw({integer:()=>11,next:()=>value},{hasTWindow:false,candidates:[b,a],slots,
   casting:{...casting,factor:id=>id==='s2'?2:1}});
  assert.equal(actual.selected[0].storyId,id);
  assert.equal(actual.selected[0].weightedReceipts[0].total,3);
 }
});
test('19-C one priority decision per position; excludes same-day reservations and falls back',()=>{
 const slots=['p1','p2','p3'].map(id=>({id}));
 const candidates=['G0001','G0002','G0003'].map(id=>c(id,'G',['p1','p2','p3'],{student:'s1'}));
 for(const story of candidates)for(const id of story.slotIds)
  story.bindingsBySlot[id].push({student:'s2'});
 const probabilities=[];
 const result=planTgDraw({integer:()=>51,next:()=>0,chance:p=>{probabilities.push(p);return true;}},
  {hasTWindow:false,slots,candidates,casting:{...casting,priorityChance:.5}});
 assert.deepEqual(probabilities,[.5,.5]);
 assert.deepEqual(result.selected.map(s=>s.priorityStudent),['s1','s2',null]);
 assert.deepEqual(result.selected.slice(0,2).map(s=>s.bindings.student),['s1','s2']);
 assert.equal(new Set(result.selected.map(s=>s.storyId)).size,3);
});
test('19-C casts among lawful unique people without duplicating tickets for remaining pairings',()=>{
 const story=c('G0001','G',['p1'],{student:'s1',parent:'p1'});
 story.bindingsBySlot.p1.push({student:'s1',parent:'p2'},{student:'s2',parent:'p3'});
 const result=planTgDraw({integer:()=>11,next:()=>.6},{hasTWindow:false,candidates:[story],slots:[{id:'p1'}],
  casting:{...casting,roleWeight:(_s,key,id)=>key==='student'&&id==='s2'?4:1}});
 assert.deepEqual(result.selected[0].bindings,{student:'s2',parent:'p3'});
});
test('19-B chronology, once per story, night-study cap, no forced refill',()=>{
 const slots=[{id:'p1'},{id:'p2'},{id:'n1',nightStudy:true},{id:'n2',nightStudy:true}];
 const candidates=[c('T001','T',['p1','p2']),c('G0001','G',['n1']),c('G0002','G',['n2'])];
 const got=planTgDraw({integer:min=>min===1?100:min,chance:()=>false,next:()=>0},{hasTWindow:true,candidates,slots,casting});
 assert.deepEqual(got.selected.map(({position,slotId})=>[position,slotId]),[[0,'p1'],[2,'n1']]);
 const rng=createRandom(19),prev=rng.snapshot();
 assert.deepEqual(planTgDraw(rng,{hasTWindow:true,candidates,slots,casting}),planTgDraw(createRandom(prev.state),{hasTWindow:true,candidates,slots,casting}));
});

test('v6 maximizes fixed picks and replays a separate unbiased allocation rank',()=>{
 const slots=['early','p1','p2'].map(id=>({id}));
 const candidates=[c('G0001','G',['p1','p2']),c('G0002','G',['early'])];
 const options={hasTWindow:false,candidates,slots,casting,balanced:true};
 for(const rank of [0,1]){
  const rng={integer:min=>min===1?25:rank,next:()=>0};
  const row=planTgDrawFullDay(rng,options);
  assert.deepEqual(row.allocation,{rank,total:2});
  assert.deepEqual(row.selected.map(r=>[r.storyId,r.slotId]),[['G0001',rank===0?'p2':'p1'],['G0002','early']]);
  assert.deepEqual(row.unfilled,[]);
 }
 assert.equal(planTgDraw({integer:()=>25,next:()=>0},options).selected.length,1);
});

test('v6 slot shortage never substitutes a story or consumes dropped locks',()=>{
 const slots=['study1','study2','study3'].map(id=>({id}));
 const candidates=slots.map((s,i)=>c('G000'+(1+i),'G',[s.id]));
 for(let seed=0;seed<200;seed++){
  const options={hasTWindow:false,candidates,slots,casting};
  const rng=createRandom(seed),replay=createRandom(seed);
  const x=planTgDrawFullDay(rng,options);
  assert.deepEqual(x,planTgDrawFullDay(replay,options));
  assert.deepEqual(rng.snapshot(),replay.snapshot());
  assert.equal(x.selected.length,Number(x.target>0));
  assert.equal(x.provisional.length,Math.min(x.target,3));
  assert.equal(x.unfilled.length+x.selected.length,x.target);
  assert.equal(new Set(x.provisional.map(r=>r.storyId)).size,x.provisional.length);
 }
});
