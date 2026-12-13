import test from 'node:test';
import assert from 'node:assert/strict';
import {
 displayProjectionCache,projectionCost,READ_PROJECTION_LIMIT,READ_WORLD_LIMIT_MS,
 READ_PROJECTION_IDLE_MS,storageAuthorityMatches
} from '../web/save-reading-session.js';

test('detached cache charges object graph, does not grow on duplicate, and refuses values above budget',()=>{
 const source={rows:[{id:'甲',value:0}],dynamic:undefined};
 const bytes=projectionCost(source,10000);
 assert.ok(bytes>100);
 const cache=displayProjectionCache(bytes);
 assert.equal(cache.put('report',source),true);
 source.rows[0].value=80;
 assert.deepEqual(cache.get('report'),{rows:[{id:'甲',value:0}],dynamic:undefined});
 assert.equal(cache.put('report',{other:true}),true);
 assert.equal(cache.put('different',{}),false);
 assert.equal(cache.count,1);
 assert.equal(cache.bytes,bytes);
});
test('budget traverses shared references once, handles cycles and refuses exotic types',()=>{
 const item={points:['學業',1,null]};
 const a={left:item,right:item};a.loop=a;
 assert.ok(projectionCost(a,5000)<projectionCost({left:item,right:structuredClone(item)},5000)+160);
 assert.equal(projectionCost(new Map(),5000),null);
 assert.equal(projectionCost('語'.repeat(5000),5000),null);
 assert.equal(projectionCost(new Array(2000),5000),null);
});
test('physical authority is fail closed and the short world limit is independent of the bounded display lease',()=>{
 const physical=[2,'gzip',223196151,'a'.repeat(64),43];
 assert.ok(storageAuthorityMatches(physical,[...physical]));
 for(const live of [undefined,null,[],physical.slice(0,-1),[...physical.slice(0,-1),44],[2,'gzip',223196151,'b'.repeat(64),43]])
  assert.equal(storageAuthorityMatches(physical,live),false);
 assert.equal(storageAuthorityMatches(null,null),false);
 assert.equal(READ_PROJECTION_LIMIT,24*1024*1024);
 assert.equal(READ_WORLD_LIMIT_MS,20000);
 assert.ok(READ_PROJECTION_IDLE_MS>=120000);
});

test('career projection reuses the supplied replay for the same world and yields the same display',async()=>{
 const {createIntegratedDirectOpening}=await import('../src/runtime/opening.js');
 const {createDirectAbilityDraft}=await import('../src/player/direct-ability-draft.js');
 const {academicState}=await import('../src/runtime/academics.js');
 const {projectPhase20CareerView}=await import('../web/phase20-career-view.js');
 const normal='normal',seed=26006;
 const world=createIntegratedDirectOpening({seed,difficulty:normal,subject:'數學',careerKey:'phase26f-career-parity',
  taipeiDate:'2026-12-13',abilityDraft:createDirectAbilityDraft(seed,normal)});
 const baseline=projectPhase20CareerView(world),viewInput=academicState(world);
 let calls=0;
 const actual=projectPhase20CareerView(world,{readAcademics(input){assert.equal(input,world);calls++;return viewInput;}});
 assert.equal(calls,1);
 assert.deepEqual(actual,baseline);
});
