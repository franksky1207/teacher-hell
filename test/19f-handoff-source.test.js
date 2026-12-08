import test from 'node:test';
import assert from 'node:assert/strict';
import {projectHandoffSource,qualifiesHandoff} from './support/handoff-source.js';

const observation='teacher-hell/annual-observations';
const runtime='teacher-hell/world';
const snapshot=(date,marker,history)=>({position:{date},extensions:{
 [observation]:marker,[runtime]:{history,noise:[42,true,'隨機"\\', {type:'annual-success'}]}
}});
const summarize=w=>({date:w.position.date,observations:!!w.extensions[observation],
 annualSuccess:w.extensions[runtime].history.some(h=>h.type==='annual-success')});
function blocks(raw,size=2){
 return Array.from({length:Math.ceil(raw.length/size)},(_,i)=>raw.slice(i*size,(i+1)*size));
}

test('streaming prerequisites equal whole-save checks only on their exact paths',async()=>{
 for(const marker of [false,true,0,1,null,'','校務',[],{},1e-250]){
  const world=snapshot('2028-07-24',marker,[{type:'retry'},{type:'annual-success'},{type:'other'}]);
  const opening=snapshot('2029-08-01',marker,[{type:'not-success',proof:{type:'annual-success'}}]);
  const source=JSON.stringify({world,opening,archives:[{world:opening}]});
  for(const size of [1,2,4,11,32,256])
   assert.deepEqual(await projectHandoffSource(blocks(source,size)),{world:summarize(world),opening:summarize(opening)});
 }
});

test('malformed JSON fails instead of reporting missing prerequisite skips',async()=>{
 const world=snapshot('2028-07-24',true,[{type:'annual-success'}]);
 const raw=JSON.stringify({world,opening:world});
 for(const damaged of [raw.slice(0,-1),raw+'{}',raw.replace('annual-success','bad\\q'),
   raw.replace('42','04'),raw.replace('42','42:42'),raw.replace('42','42,')])
  await assert.rejects(projectHandoffSource(blocks(damaged)),/Invalid JSON/);
});

test('a date-matched observed checkpoint with missing or malformed history fails closed',async()=>{
 const date='2028-07-24',opening=snapshot('2026-07-20',null,[]);
 for(const history of [undefined,null,true,{},[null,{type:'annual-success'}]]){
  const {world}=await projectHandoffSource(blocks(JSON.stringify({world:snapshot(date,{},history),opening})));
  assert.equal(qualifiesHandoff(world,opening.position.date),false,'wrong date does not inspect history');
  assert.throws(()=>qualifiesHandoff(world,date),/missing or unreadable runtime history/);
 }
 const {world}=await projectHandoffSource(blocks(JSON.stringify({world:snapshot(date,{},[{type:'annual-success'},null]),opening})));
 assert.equal(qualifiesHandoff(world,date),true,'whole-save Array.some stops on the first exact match');
});
