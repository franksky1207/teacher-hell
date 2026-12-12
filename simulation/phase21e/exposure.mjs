/** Exercise the formal headless transaction runner, not a second story picker. */
import {writeFile} from 'node:fs/promises';
import {writeFileSync,renameSync} from 'node:fs';
import {simulate} from '../phase21d-runner.mjs';
import {manifest} from '../phase21d-contract.mjs';
import {runtimeOf} from '../../src/runtime/model.js';
import {createIntegratedDirectOpening} from '../../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../../src/player/direct-ability-draft.js';
import {latestPreparedSemester} from '../../src/calendar/calendar.js';
import {tgFormalExposureCounts} from '../../src/runtime/tg-career-casting.js';
import {tgZeroExposureChance} from '../../src/runtime/tg-exposure-selection.js';
const [difficulty='normal', index='1', output='/tmp/21e-exposure.json', cap='115000',strategy='never',stopDate=null]=process.argv.slice(2);
const seedRow=manifest.seeds[Number(index)-1];
const initial=createIntegratedDirectOpening({abilityDraft:createDirectAbilityDraft(seedRow.seed,difficulty),seed:seedRow.seed,difficulty,subject:'數學',taipeiDate:'2026-12-10',careerKey:'phase21d-v1-'+seedRow.seedIndex});
function project(w){
 const r=runtimeOf(w), registry=w.numeric.evolution.world.registry;
 const initialIds=registry.cohorts[0].initialStudentIds;
 const days=r.history.filter(h=>h.type==='tg-career-draw').map(h=>h.data);
 const finishes=r.history.filter(h=>h.type==='tg-career-finish');
 const exposures=r.facts.filter(f=>f.data?.type==='tg-substantive-interaction');
 const seen=new Map(), formal=tgFormalExposureCounts(w);
 for(const f of exposures)for(const id of f.data.students){const key=JSON.stringify([f.eventId,id]);if(!seen.has(key))seen.set(key,{id,date:f.occurredAt.date,storyId:f.data.storyId});}
 const terms=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'];
 const byStudent=initialIds.map((id,idx)=>{
  const evidence=[...seen.values()].filter(x=>x.id===id);
  if(evidence.length!==(formal.get(id)??0))throw new Error('Exposure count disagrees with formal casting state');
  const enrollment=registry.enrollments.find(e=>e.personId===id&&e.reason==='initial');
  return {seatIndex:idx+1,terms:terms.map(term=>evidence.filter(x=>latestPreparedSemester(x.date).id===term).length),departure:enrollment?.status==='graduated'?null:enrollment?.until??null};
 });
 const counts=(xs,k)=>Object.fromEntries([...new Set(xs.map(k))].sort().map(v=>[v,xs.filter(x=>k(x)===v).length]));
 return {openSeed:initial.random.academics,through:w.position,drawDays:days.length,targetTotals:days.reduce((a,d)=>a+d.target,0),selected:counts(days.flatMap(d=>d.selected),d=>d.storyId[0]),performed:counts(finishes,h=>h.data.storyId[0]),shortDays:days.filter(d=>d.selected.length<d.target).length,
 designCategory:counts(days.flatMap(d=>d.categories),x=>x), exposureFacts:exposures.length,
 stages:[0,.5,1].map(chance=>{const ds=days.filter(d=>tgZeroExposureChance(d.date)===chance);return {chance,days:ds.length,designTargets:ds.reduce((a,d)=>a+d.target,0),reservations:ds.reduce((a,d)=>a+d.selected.length,0),priorityEligiblePositions:ds.flatMap(d=>d.selected).filter(x=>x.priorityChecked).length,priorityActivated:ds.flatMap(d=>d.selected).filter(x=>x.priorityStudent!==null).length,priorityExposed:ds.flatMap(d=>d.selected).filter(x=>[...seen.values()].some(f=>f.storyId===x.storyId&&f.id===x.priorityStudent)).length};}),byStudent};
}
let snapshot=null, batches=0;
const run=await simulate(seedRow,difficulty,{maxMs:Number(cap),strategy,stopDate,trace:x=>console.error(JSON.stringify(x)),diagnostic:{optionPolicy:'baseline',onBatch:({after})=>{snapshot=project(after);const temp=output+'.checkpoint.tmp';writeFileSync(temp,JSON.stringify({status:'PREFIX_ONLY',seedRow,difficulty,strategy,batches:++batches,exposure:snapshot})+'\n');renameSync(temp,output+'.checkpoint');global.gc?.();}}});
await writeFile(output,JSON.stringify({run,exposure:snapshot},null,2)+'\n');
console.log(run.outcome,run.error,snapshot?.through,snapshot?.exposureFacts,run.elapsedMs);
