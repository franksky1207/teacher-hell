import test from 'node:test';
import assert from 'node:assert/strict';
import {adjacentPages, createPresentationQueue, evictPresentationCache, preloadBudget, presentationResultIds} from '../web/player-preload.js';

test('preload keeps page boundaries and prioritizes next then previous', () => {
 assert.deepEqual(adjacentPages(0, 4),[1,2]);
 assert.deepEqual(adjacentPages(2, 6),[3,1,4]);
 assert.deepEqual(adjacentPages(1, 2),[0]);
});
test('all eight T and four G outcomes remain candidates; selections narrow legal branches without selecting a result', () => {
 const options=['A','B','C','D'].map(id=>({id}));
 const results=Array.from({length:8},(_,i)=>({id:'r'+i}));
 const detail={options,results,matrix:{A:[1,0,1,0,0,0,0,0],B:[0,1,0,0,0,0,0,1]}};
 const frozen=JSON.stringify(detail);
 assert.equal(presentationResultIds('T',detail,null).length,8);
 assert.deepEqual(presentationResultIds('T',detail,'B'),['r1','r7']);
 assert.equal(presentationResultIds('G',{...detail,results:results.slice(0,4)},null).length,4);
 assert.deepEqual(presentationResultIds('G',detail,'D'),['r3']);
 assert.equal(JSON.stringify(detail),frozen);
});
test('constrained devices use a lower decode budget and visible resources survive eviction', () => {
 assert.equal(preloadBudget({kind:'phone'},8).concurrency,1);
 assert.equal(preloadBudget({kind:'computer'},3).portraits,5);
 assert.ok(preloadBudget({kind:'tablet'},8).portraits<preloadBudget({kind:'computer'},8).portraits);
 const map=new Map([['visible',0],['stale',1],['nearby',2],['future',3]]);
 evictPresentationCache(map,2,new Set(['visible','nearby']));
 assert.deepEqual([...map.keys()],['visible','nearby']);
});
test('rapid navigation drops obsolete queued work; at most one active decode on a constrained device', async () => {
 let unblock, schedule=[];
 const visited=[];
 const queue=createPresentationQueue({concurrency:1,idle:fn=>schedule.push(fn)});
 queue.replace([{key:'current',load:async()=>{visited.push('current');await new Promise(resolve=>unblock=resolve);}},
  {key:'obsolete',load:()=>visited.push('obsolete')}]);
 schedule.shift()();
 await Promise.resolve();
 queue.replace([{key:'actual',load:()=>visited.push('actual')}]);
 assert.deepEqual(visited,['current']);
 unblock();
 await new Promise(resolve=>setImmediate(resolve));
 schedule.shift()();
 await Promise.resolve();
 assert.deepEqual(visited,['current','actual']);
 queue.clear();
});
