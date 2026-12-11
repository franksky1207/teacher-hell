import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {journal} from '../journal.mjs';
import {levels,seedFor,sha} from '../engine.mjs';
import {summarize} from '../search-policy.mjs';
const work=resolve(process.argv[2]);
const old=JSON.parse(readFileSync(new URL('../79-15-52-result.json',import.meta.url)));
const biweekly=JSON.parse(readFileSync(new URL('../79-15-52-saturday-card-test/result.json',import.meta.url)));
const fourWeek=JSON.parse(readFileSync(new URL('../79-15-52-saturday-card-4week-test/result.json',import.meta.url)));
const sixWeek=JSON.parse(readFileSync(new URL('../79-15-52-saturday-card-6week-test/result.json',import.meta.url)));
const j=journal(join(work,'events'));
try{
 const preflight=j.events[0].study, pairs=j.events.filter(e=>e.type==='pair').map(e=>e.pair), r=j.events.find(e=>e.type==='round').report;
 assert.equal(j.events.at(-1).type,'finished');
 assert.deepEqual(r.parameters,old.result.parameters);
 assert.deepEqual(r.parameters,biweekly.parameters);
 assert.equal(preflight.seedDigest,biweekly.controls.seedDigest);
 assert.deepEqual(r.parameters,fourWeek.parameters);
 assert.equal(preflight.seedDigest,fourWeek.controls.seedDigest);
 assert.equal(preflight.saturdaySchedule.mode,"summer-camp-first-day-only");
 assert.equal(preflight.seedDigest,sixWeek.controls.seedDigest);
 assert.deepEqual(r.parameters,sixWeek.parameters);
 assert.equal(preflight.seedDigest,old.controls.seedDigest);
 assert.equal(preflight.modelSha,old.result.activeModelSha);
 assert.equal(preflight.holidayPolicySha,old.controls.holidayPolicySha);
 assert.deepEqual(r.summary,summarize(pairs));
 const overlap=pairs.filter(p=>!p.capped&&Math.max(...p.rows.map(v=>v.start))<Math.min(...p.rows.map(v=>v.end))).length;
 assert.equal(overlap,pairs.length-Number(!!pairs.at(-1)?.capped));
 for(const [i,p] of pairs.entries()){assert.equal(p.index,i+1);assert.equal(p.seed,seedFor(101+i));}
 const awards=preflight.saturdaySchedule.planned.filter(d=>d.active).length;
 const diagnosis=Object.fromEntries(levels.map(k=>{
  const rows=pairs.flatMap(p=>p.rows).filter(r=>r.difficulty===k&&r.saturday);
  const add=key=>rows.reduce((t,r)=>t+r.saturday[key],0);
  const inventory=Array.from({length:21},(_,i)=>rows.reduce((t,r)=>t+r.saturday.failuresInventory[i],0));
  const d={retainedScheduledVisits:add('scheduledVisitsRetained'),scheduledPerFullCalendar:awards,scheduledVisitsAcrossAttempts:add('reached'),grantedAcrossAttempts:add('granted'),blockedAt20AcrossAttempts:add('blockedAtCap'),seniorAutumnFailureInventoryHistogram0To20:inventory,totalRescueUsesAcrossAttempts:add('usedAllAttempts'),seniorAutumnRescueUsesAcrossAttempts:add('usedSeniorAutumnAllAttempts'),totalRescueUsesRetained:add('usedRetainedTimeline')};
  assert.equal(d.scheduledVisitsAcrossAttempts,d.grantedAcrossAttempts+d.blockedAt20AcrossAttempts);
  assert.equal(inventory.reduce((a,b)=>a+b,0),r.summary.out[k].semesters[4]);
  if(r.summary.full)assert.equal(d.retainedScheduledVisits,awards*100);
  return [k,d];
 }));
 const comparison=Object.fromEntries(levels.map(k=>{
  const a=old.result.summary.out[k],b=r.summary.out[k];
  return [k,{control:a,biweekly:biweekly.comparison[k].experiment,fourWeek:fourWeek.comparison[k].experiment,sixWeek:sixWeek.comparison[k].experiment,experiment:b,deltaSeniorAutumn:r.summary.full?b.semesters[4]-a.semesters[4]:null,percentChangeSeniorAutumn:r.summary.full&&a.semesters[4]?100*(b.semesters[4]-a.semesters[4])/a.semesters[4]:null}];
 }));
 const result={label:r.label,parameters:r.parameters,sixWeekRef:"35bb599d55449d5432e8f7437565c8cc4ccb3d3b",sixWeekPath:"simulation/phase21d-round79-search/79-15-52-saturday-card-6week-test/result.json",fourWeekRef:"91356f68dba1d134d3132a06174af9159747cc7d",fourWeekPath:"simulation/phase21d-round79-search/79-15-52-saturday-card-4week-test/result.json",biweeklyRef:"6f648a774f75abb687471ac65bc5bfd008b737c6",biweeklyPath:"simulation/phase21d-round79-search/79-15-52-saturday-card-test/result.json",controlRef:"97da4a66f54587b7dfa1da93d2817e2190376202",controlRefPath:"simulation/phase21d-round79-search/79-15-52-result.json",schedule:preflight.saturdaySchedule,controls:{baselineModel:preflight.modelSha,variantModel:preflight.experimentSha,policySha256:sha(readFileSync(new URL('./policy.mjs',import.meta.url))),biweeklyPolicySha256:sha(readFileSync(new URL('../79-15-52-saturday-card-test/policy.mjs',import.meta.url))),seedIndexRange:[101,200],seedDigest:preflight.seedDigest,retryCap:r.retryCap},roundStatus:r.roundStatus,comparison,diagnosis,capEvidence:r.capEvidence,verification:{pairsStarted:pairs.length,threeWorkerOverlapVerified:overlap,technicalInterruptedAttempts:j.events.filter(e=>e.type==='technical').length,journalFinalDigest:sha(JSON.stringify(j.events.at(-1)))}};
 writeFileSync(new URL('./result.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result));
}finally{j.close();}
