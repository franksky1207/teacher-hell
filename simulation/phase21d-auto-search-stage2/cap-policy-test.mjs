import assert from 'node:assert/strict';
import {choose,summarize,rank,enough,routes,fourStatesTogether,factors} from './search-policy.mjs';
import {levels,retryCap} from './engine.mjs';
const row=(difficulty,retries,status='COMPLETED')=>({difficulty,retries,status,zeros:[retries,0,0,0],semesters:[retries,0,0,0,0,0]});
const done=counts=>summarize(Array.from({length:100},()=>({rows:levels.map((k,i)=>row(k,counts[i]))})));
const one=summarize([{capped:true,rows:[row('easy',0),row('normal',0,'CANCELLED_AFTER_PEER_CAP'),row('hard',retryCap,'FAILED_RETRY_LIMIT_'+retryCap)]}]);
assert.equal(one.out.hard.limit,1);assert.equal(one.H,100);assert.equal(one.out.normal.cancelled,1);assert.equal(one.near,false);
const candidate=(route,round,summary,pressure=routes[route].start)=>({route,retryCap,testedPairs:100,factorCount:[1,3,2,1,3,3,4,5][route],parameters:Object.fromEntries(levels.map((k,i)=>[k,routes[route].set(pressure[i])])),id:'fixture-'+round,round,summary,pressure});
const h=routes.map((r,i)=>candidate(i,i+1,one));
const next=choose(h,new Set(h.map(x=>x.id)));
assert.ok(next);assert.ok(next.pressure[2]<routes[next.route].start[2]);
assert.deepEqual(rank(h),[]);
const far=candidate(0,10,done([2,1,10]));
assert.ok(far.summary.eligible);assert.equal(far.summary.near,false);assert.ok(choose([...h,far],new Set()));assert.deepEqual(rank([...h,far]),[]);
const good=done([2,6,18]);assert.equal(good.near,true);
assert.equal(enough([...h,...[0,1,2,1].map((r,i)=>candidate(r,11+i,good))]),false);
assert.equal(enough([...h,...[0,1,2,1,2].map((r,i)=>candidate(r,11+i,good))]),true);
for(const route of routes)for(const p of [route.min,...route.start,route.max]){
 assert.ok(fourStatesTogether({parameters:Object.fromEntries(levels.map(k=>[k,route.set(p)]))}));
}
const old=candidate(1,99,good);
old.parameters.easy.opening=[90,100,100,100];assert.ok(!fourStatesTogether(old));assert.deepEqual(rank([old]),[]);
for(const [i,n] of [[5,3],[6,4],[7,5]]) {
 const p=routes[i].set(routes[i].start[0]);
 assert.equal(factors(p).length,n);
}
const oldCap=candidate(0,98,good);delete oldCap.retryCap;assert.deepEqual(rank([oldCap]),[]);
console.log(JSON.stringify({status:'PASS',capRetained:100,peerCancellationRetained:true,roundAfterCap:true,pressureReduced:true,fullOffTargetNotRanked:true,requiresFiveNearTarget:true,fourStatesTogether:true,asymmetricHistoryExcluded:true,multiFactorCounts:[3,4,5]}));
