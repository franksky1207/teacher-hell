// Research only: internal legacy reducer, not the public direct-career route.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=pathToFileURL(resolve(process.argv[2]??'.')+'/');
const mod=p=>import(new URL(p,root));
const {failureOpening,runFailure}=await mod('test/support/failure-scenario.js');
const {crisisContext,failureResult}=await mod('src/runtime/homeroom.js');
const {runtimeOf}=await mod('src/runtime/model.js');
const {createSave,restoreSave}=await mod('src/storage/format.js');
const opening=failureOpening();
const before=runFailure(opening,{route:'physical',maxDays:2}).world;
assert.equal(crisisContext(before).ordinary,3);
const out=runFailure(before,{route:'support',option:'leave',maxDays:0}).world;
const rows=runtimeOf(out).history.filter(h=>h.type==='homeroom-result'&&h.data.kind==='temporary');
assert.equal(rows.length,1);assert.equal(rows[0].data.effectiveAt,null);assert.equal(failureResult(out),null);
assert.deepEqual(runtimeOf(restoreSave(JSON.stringify(createSave(out,opening))).world).history,runtimeOf(out).history);
console.log(JSON.stringify({before:before.position.date,ordinary:crisisContext(before).ordinary,beforeBand:crisisContext(before).risk.band,beforeRisk:crisisContext(before).risk.score,afterRisk:crisisContext(out).risk.score,temporary:rows.length,effectiveAt:rows[0].data.effectiveAt,failure:false,cold:true}));
