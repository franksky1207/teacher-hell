import test from 'node:test';
import assert from 'node:assert/strict';
import {createRandom} from '../src/numeric/random.js';
import {drawTgTarget,drawTgCategories,planTgDraw,TG_DAILY_WEIGHTS} from '../src/runtime/tg-draw.js';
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
const c=(storyId,type,slotIds,bindings={})=>({storyId,type,slotIds,bindings});
test('19-B uses one uniform integer per eligible ID, independent of cast or K weights',()=>{
 const slots=[{id:'p1'}],candidates=[{...c('G0002','G',['p1']),valence:'negative'},c('G0001','G',['p1'],{student:'s1'})];
 for(let i=0;i<2;i++){
  const calls=[];
  const actual=planTgDraw({integer:(min,max)=>{calls.push([min,max]);return calls.length===1?11:i;}},{hasTWindow:false,candidates,slots});
  assert.equal(actual.selected[0].storyId,['G0001','G0002'][i]);assert.deepEqual(calls,[[1,100],[0,1]]);
 }
});
test('19-B chronology, once per story, night-study cap, no forced refill',()=>{
 const slots=[{id:'p1'},{id:'p2'},{id:'n1',nightStudy:true},{id:'n2',nightStudy:true}];
 const candidates=[c('T001','T',['p1','p2']),c('G0001','G',['n1']),c('G0002','G',['n2'])];
 const got=planTgDraw({integer:min=>min===1?100:min,chance:()=>false},{hasTWindow:true,candidates,slots});
 assert.deepEqual(got.selected.map(({position,slotId})=>[position,slotId]),[[0,'p1'],[2,'n1']]);
 const rng=createRandom(19),prev=rng.snapshot();
 assert.deepEqual(planTgDraw(rng,{hasTWindow:true,candidates,slots}),planTgDraw(createRandom(prev.state),{hasTWindow:true,candidates,slots}));
});
