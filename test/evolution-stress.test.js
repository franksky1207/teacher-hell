import test from 'node:test';
import assert from 'node:assert/strict';
import { performance } from 'node:perf_hooks';
import { createRandom } from '../src/numeric/random.js';
import { createCandidate,confirmCandidate } from '../src/player/creation.js';
import { derivePanel } from '../src/player/panel.js';
import { createWorld } from '../src/world/world.js';
import { naturalDelta,dailyStability } from '../src/evolution/model.js';
import { commitRecord,coupledChanges } from '../src/evolution/step.js';
import { startEvolution,advanceDay,nextGameDate,restoreEvolution } from '../src/evolution/time.js';

function summary(values) {
  const sorted=[...values].sort((a,b)=>a-b),n=values.length,mean=values.reduce((a,b)=>a+b,0)/n;
  return {n,mean,sd:Math.sqrt(values.reduce((s,x)=>s+(x-mean)**2,0)/n),min:sorted[0],p05:sorted[Math.floor(n*.05)],p50:sorted[Math.floor(n*.5)],p95:sorted[Math.floor(n*.95)],max:sorted.at(-1)};
}
function correlation(a,b) {
  const x=summary(a),y=summary(b);
  return a.reduce((sum,value,i)=>sum+(value-x.mean)*(b[i]-y.mean),0)/a.length/x.sd/y.sd;
}

test('25,000 draws per class: slow traits, skill variability, fast tails and symmetric tenure damping',t=>{
  const stats={};
  for(const code of ['1-1','3-1','2-1','11-1','7-1','10-1','5-1']) {
    const rng=createRandom(20261101),deltas=[];let zero=0,positive=0,negative=0;
    for(let i=0;i<25000;i++) {
      const delta=naturalDelta(50,code,rng);
      deltas.push(delta);if(delta===0) zero++;else if(delta>0) positive++;else negative++;
    }
    stats[code]={...summary(deltas),zero,positive,negative};
  }
  assert.ok(stats['1-1'].sd<stats['3-1'].sd&&stats['3-1'].sd<stats['2-1'].sd);
  assert.ok(stats['2-1'].max>15&&stats['2-1'].min< -15);
  assert.ok(stats['1-1'].zero>24000);assert.equal(stats['5-1'].zero,25000);
  assert.ok(Math.abs(stats['2-1'].positive-stats['2-1'].negative)<500);
  const rookie=[],veteran=[];const rng=createRandom(88);
  for(let i=0;i<25000;i++) {
    const raw=naturalDelta(50,'2-1',rng);
    rookie.push(commitRecord({'2-1':50},{'2-1':raw},{isPlayer:true,year:1})['2-1']-50);
    veteran.push(commitRecord({'2-1':50},{'2-1':raw},{isPlayer:true,year:20})['2-1']-50);
  }
  const ratio=summary(veteran).sd/summary(rookie).sd;
  assert.ok(Math.abs(ratio-dailyStability(20))<1e-12);
  const left=createRandom(98),right=createRandom(712),rawA=[],rawB=[],coupledA=[],coupledB=[];
  const holder={id:'correlation',kind:'person',isPlayer:false,schoolExposure:0};
  for(let i=0;i<25000;i++) {
    const a=naturalDelta(50,'2-3',left),b=naturalDelta(50,'2-2',right);
    const coupled=coupledChanges(holder,{'2-3':a,'2-2':b},new Map());
    rawA.push(a);rawB.push(b);coupledA.push(coupled['2-3']);coupledB.push(coupled['2-2']);
    assert.ok(Math.abs(coupled['2-3'])<=22.4+1e-12&&Math.abs(coupled['2-2'])<=22.4+1e-12);
  }
  const rawCorrelation=correlation(rawA,rawB),coupledCorrelation=correlation(coupledA,coupledB);
  assert.ok(Math.abs(rawCorrelation)<.03);assert.ok(coupledCorrelation>.18&&coupledCorrelation<.3);
  t.diagnostic(JSON.stringify({drawsPerClass:25000,stats,stabilityRatio:ratio,rawCorrelation,coupledCorrelation}));
});

test('four full worlds evolve 90 consecutive days, including experienced/extreme baselines and reload replay',t=>{
  const rows=[];
  for(let i=0;i<4;i++) {
    const player=confirmCandidate(createCandidate({seed:i+21,playerId:'teacher',schoolId:'school'}));
    const world=structuredClone(createWorld({seed:i,player}));world.player.year=[1,2,10,20][i];
    if(i===2) for(const code of ['2-1','2-2','2-3']) world.player.current.person[code]=100;
    if(i===3) for(const code of ['2-1','2-2','2-3']) world.player.current.person[code]=0;
    const year=world.player.year,schoolYearId=`pressure-${year}`,openingId=`opening-${year}`;
    let state=startEvolution(world,{seed:9090+i,date:'2026-07-01',schoolYearId,openingId});
    const beforeBytes=JSON.stringify(state).length,started=performance.now();let date=state.clock.date;
    for(let day=0;day<90;day++) {
      const input={date,schoolYearId,openingId,serviceYear:year};
      const previous=state;state=advanceDay(state,input);
      if(day%30===0) {
        assert.deepEqual(advanceDay(restoreEvolution(JSON.stringify(previous)),input),state);
        assert.deepEqual(advanceDay(state,input),state);
      }
      assert.equal(state.world.player.year,year);date=nextGameDate(date);
    }
    assert.deepEqual(state.world.player.initial,world.player.initial);
    assert.deepEqual(state.world.relationships,world.relationships);assert.deepEqual(state.world.reputations,world.reputations);
    assert.equal(derivePanel(state.world.player.current).聲望,40);
    assert.notDeepEqual(state.world.people,world.people);assert.notDeepEqual(state.world.school.values,world.school.values);
    const afterBytes=JSON.stringify(state).length;
    assert.ok(Math.abs(afterBytes-beforeBytes)<5000); // no per-day history/stream maps accumulate
    rows.push({year,days:90,elapsedMs:performance.now()-started,beforeBytes,afterBytes,initialPanel:derivePanel(world.player.current),finalPanel:derivePanel(state.world.player.current)});
  }
  t.diagnostic(JSON.stringify({fullWorldPressure:rows}));
});
