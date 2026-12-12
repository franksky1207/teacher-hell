/** Verify the published research summaries without touching a game save. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {manifest} from '../phase21d-contract.mjs';
const all=JSON.parse(readFileSync(process.argv[2]??new URL('./academic-results.json',import.meta.url)));
const by=new Map(all.map(x=>[x.scenario,x]));
assert.equal(by.size,all.length,'unique scenarios');
const base=by.get('base');
assert(base);
const lane=x=>x.lanes.shared_across_easy_normal_hard??x.lanes.easy;
for(const set of all){
 assert.deepEqual(set.seeds,base.seeds);
 assert.deepEqual(set.seeds.map(([i,s])=>({seedIndex:i,seed:s})),manifest.seeds.slice(0,set.seeds.length));
 assert.deepEqual(set.calendar,base.calendar);
 assert.equal(Object.keys(lane(set).terms).length,6);
 const studentsPerLane=40*set.seeds.length;
 const l=lane(set);
 assert.equal(l.weightedExam.n,studentsPerLane*17);
 assert.equal(l.gsatRegistered,studentsPerLane); assert.equal(l.gsatSat,studentsPerLane);
 assert.equal(l.admitted,l.graduationFlows.education);
 assert.equal(Object.values(l.gsatPublication).reduce((a,b)=>a+b,0),studentsPerLane);
 for(const v of Object.values(l.subjectGradeCounts)){
   assert.equal(v.length,16); assert.equal(v.reduce((a,b)=>a+b,0),l.gsatPublication['2029-02-26']);
 }
 for(const t of Object.values(l.terms)){
   assert(t.weighted.p0>=0&&t.weighted.p100<=100);
   assert.equal(t.natural.up+t.natural.down+t.natural.unchanged,t.natural.n);
 }
}
if(by.has('grade-thresholds')){
 const thresholds=lane(by.get('grade-thresholds'));
 assert.deepEqual(thresholds.routes,lane(base).routes);
 assert.deepEqual(thresholds.gsatMinusMeanMock,lane(base).gsatMinusMeanMock);
 assert.notDeepEqual(thresholds.subjectGradeCounts,lane(base).subjectGradeCounts);
}
if(by.has('peer-continuity')){
 assert.equal(lane(base).peerBoundaryOverlap.p100,0);
 assert.equal(lane(by.get('peer-continuity')).peerBoundaryOverlap.p0,360);
 assert.equal(lane(base).starsRankingPopulation.p100,40);
 assert.equal(lane(by.get('peer-continuity')).starsRankingPopulation.p0,400);
}
console.log('21-E summaries verified: '+[...by.keys()].join(', '));
