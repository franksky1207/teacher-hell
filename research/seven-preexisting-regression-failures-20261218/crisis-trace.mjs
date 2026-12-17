// Research only; default 3 days, --full 20 days. Tests the legacy fixture,
// not a public direct-career player route.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=pathToFileURL(resolve(process.argv[2]??'.')+'/');
const mod=p=>import(new URL(p,root));
const {failureOpening,runFailure}=await mod('test/support/failure-scenario.js');
const {crisisContext}=await mod('src/runtime/homeroom.js');
const {runtimeOf}=await mod('src/runtime/model.js');
let prev='';
const result=runFailure(failureOpening(),{route:'physical',maxDays:process.argv.includes('--full')?20:3,onWorld:w=>{
 if(prev===w.position.date)return;prev=w.position.date;
 const c=crisisContext(w);
 console.log(JSON.stringify({date:prev,ordinary:c.ordinary,states:c.states,band:c.risk.band,score:c.risk.score,history:runtimeOf(w).history.filter(h=>h.type==='event-selection').slice(-1)[0]?.data.selected.map(s=>s.definitionId)}));
}});
console.log(JSON.stringify({days:result.days,commands:result.commands,failed:result.failed,crisis:crisisContext(result.world)}));
