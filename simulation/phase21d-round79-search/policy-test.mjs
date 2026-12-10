import assert from 'node:assert/strict';
import {choose,changed,rank,summarize,mayExpand,anchor,origin} from './search-policy.mjs';
import {retryCap} from './engine.mjs';
const h=[],ids=new Set();
const p=(d,r,status='COMPLETED')=>({difficulty:d,retries:r,status,zeros:[r,0,0,0],semesters:[0,0,0,0,r,0]});
const cap=summarize([{rows:[p('easy',0),p('normal',0,'CANCELLED_AFTER_PEER_CAP'),p('hard',100,'FAILED_RETRY_LIMIT_100')]}]);
assert.equal(cap.N,null);assert.equal(cap.eligible,false);
for(let i=0;i<5;i++){
 const c=choose(h,ids);assert.equal(c.phase,'sensitivity');assert.equal(changed(c.parameters).length,1);assert.deepEqual(c.parameters.easy,anchor.easy);
 h.push({...c,summary:cap,label:'79-'+(i+1),round:i+1});ids.add(c.id);
}
assert.equal(mayExpand(h),false);
const next=choose(h,ids);assert.notEqual(next.phase,'expanded');assert.ok(!ids.has(next.id));
assert.deepEqual(rank(h),[]);assert.equal(retryCap,100);
assert.equal(mayExpand([...h,...Array(15).fill({phase:'joint'})]),true);
console.log(JSON.stringify({status:'PASS',fiveDistinctSingleFactorDirections:true,cap100NoRanking:true,continueAfterCap:true,sourceId:origin.id,expandedGatedOnFifteenExistingFactorAttempts:true}));
