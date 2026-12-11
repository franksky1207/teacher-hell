import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {journal} from '../journal.mjs';
import {levels,seedFor,sha} from '../engine.mjs';
import {summarize} from '../search-policy.mjs';
const work=resolve(process.argv[2]);
const batch=Number(process.argv[3]);
assert.ok([1,2,3,4,5].includes(batch));
const offset=batch*100;
const controlFile=batch===1?'79-15-52-result.json':'79-15-52-r'+batch+'-result.json';
const refs={1:'97da4a66f54587b7dfa1da93d2817e2190376202',2:'e01884aac3acc384802e899473cf840478b910dc',3:'632d45e6762dbd41572ab9fb1def972ca570a80a',4:'260d3c668c29ec82441de93849f1bb9a2fca7ab2',5:'db1a85c3ab97c3e8514a2ccca27bb3fd969e7295'};
const old=JSON.parse(readFileSync(new URL('../'+controlFile,import.meta.url)));
const j=journal(join(work,'events'));
try{
 const preflight=j.events[0].study, pairs=j.events.filter(e=>e.type==='pair').map(e=>e.pair), r=j.events.find(e=>e.type==='round').report;
 assert.equal(j.events.at(-1).type,'finished');
 assert.deepEqual(r.parameters,old.result.parameters);
 assert.equal(preflight.saturdaySchedule.mode,"summer-camp-first-day-split");
 assert.equal(preflight.seedDigest,old.controls.seedDigest);
 assert.equal(preflight.saturdaySchedule.planned.length,2);
 assert.equal(preflight.saturdaySchedule.cardsPerVisit,1);
 assert.equal(preflight.saturdaySchedule.anchor,"2028-07-24");
 assert.equal(r.label,"79-15-52-SUMMER-START-SPLIT-R"+batch);
 assert.equal(preflight.modelSha,old.result.activeModelSha);
 assert.equal(preflight.holidayPolicySha,old.controls.holidayPolicySha);
 assert.deepEqual(r.summary,summarize(pairs));
 const overlap=pairs.filter(p=>!p.capped&&Math.max(...p.rows.map(v=>v.start))<Math.min(...p.rows.map(v=>v.end))).length;
 assert.equal(overlap,pairs.length-Number(!!pairs.at(-1)?.capped));
 for(const [i,p] of pairs.entries()){assert.equal(p.index,i+1);assert.equal(p.seed,seedFor(offset+1+i));}
 const awards=preflight.saturdaySchedule.planned.filter(d=>d.active).length;
 const diagnosis=Object.fromEntries(levels.map(k=>{
  const rows=pairs.flatMap(p=>p.rows).filter(r=>r.difficulty===k&&r.saturday);
  const add=key=>rows.reduce((t,r)=>t+r.saturday[key],0);
  const inventory=Array.from({length:21},(_,i)=>rows.reduce((t,r)=>t+r.saturday.failuresInventory[i],0));
  const d={retainedScheduledVisits:add('scheduledVisitsRetained'),scheduledPerFullCalendar:awards,scheduledVisitsAcrossAttempts:add('reached'),grantedAcrossAttempts:add('granted'),blockedCardsAt20AcrossAttempts:add('blockedAtCap'),seniorAutumnFailureInventoryHistogram0To20:inventory,totalRescueUsesAcrossAttempts:add('usedAllAttempts'),seniorAutumnRescueUsesAcrossAttempts:add('usedSeniorAutumnAllAttempts'),totalRescueUsesRetained:add('usedRetainedTimeline')};
  assert.equal(d.scheduledVisitsAcrossAttempts,d.grantedAcrossAttempts+d.blockedCardsAt20AcrossAttempts);
  assert.equal(inventory.reduce((a,b)=>a+b,0),r.summary.out[k].semesters[4]);
  if(r.summary.full)assert.equal(d.retainedScheduledVisits,awards*100);
  d.byTerm=Object.fromEntries(preflight.saturdaySchedule.planned.map(({term})=>[term,Object.fromEntries(['reached','granted','blockedAtCap'].map(key=>[key,rows.reduce((t,v)=>t+(v.saturday.byTerm[term]?.[key]??0),0)]))]));
  return [k,d];
 }));
 const comparison=Object.fromEntries(levels.map(k=>{
  const a=old.result.summary.out[k],b=r.summary.out[k];
  return [k,{control:a,experiment:b,deltaSeniorAutumn:r.summary.full?b.semesters[4]-a.semesters[4]:null,percentChangeSeniorAutumn:r.summary.full&&a.semesters[4]?100*(b.semesters[4]-a.semesters[4])/a.semesters[4]:null}];
 }));
 const result={label:r.label,parameters:r.parameters,controlRef:refs[batch],controlRefPath:"simulation/phase21d-round79-search/"+controlFile,schedule:preflight.saturdaySchedule,controls:{baselineModel:preflight.modelSha,variantModel:preflight.experimentSha,policySha256:sha(readFileSync(new URL('./policy.mjs',import.meta.url))),biweeklyPolicySha256:sha(readFileSync(new URL('../79-15-52-saturday-card-test/policy.mjs',import.meta.url))),seedIndexRange:[offset+1,offset+100],seedDigest:preflight.seedDigest,retryCap:r.retryCap},roundStatus:r.roundStatus,comparison,diagnosis,capEvidence:r.capEvidence,verification:{pairsStarted:pairs.length,threeWorkerOverlapVerified:overlap,technicalInterruptedAttempts:j.events.filter(e=>e.type==='technical').length,journalFinalDigest:sha(JSON.stringify(j.events.at(-1)))}};
 writeFileSync(new URL('./result-r'+batch+'.json',import.meta.url),JSON.stringify(result,null,2)+'\n');
 console.log(JSON.stringify(result));
}finally{j.close();}
