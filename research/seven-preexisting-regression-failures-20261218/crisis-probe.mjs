// Research only; run node research/.../crisis-probe.mjs [checkout root].
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const root=pathToFileURL(resolve(process.argv[2]??'.')+'/');
const mod=p=>import(new URL(p,root));
const {createDirectAbilityDraft}=await mod('src/player/direct-ability-draft.js');
const {createIntegratedDirectOpening}=await mod('src/runtime/opening.js');
const {failureRequest,catalogueFor}=await mod('test/support/failure-scenario.js');
const {createStoredSession}=await mod('src/storage/session.js');
const {saveToken,sameToken}=await mod('src/storage/format.js');
const {nextProgression}=await mod('src/runtime/progression.js');
const {crisisContext}=await mod('src/runtime/homeroom.js');
for(const difficulty of ['hard','normal','easy']){
 const w=createIntegratedDirectOpening({abilityDraft:createDirectAbilityDraft(74,difficulty),seed:75,taipeiDate:'2026-11-06',difficulty,subject:'國文',careerKey:'crisis-audit-'+difficulty});
 let rec={payload:null,token:null},writes=0;
 const db={async read(){return structuredClone(rec)},async write(_,payload,expected){assert.ok(sameToken(rec.token,expected));rec={payload:structuredClone(payload),token:saveToken({payload,generation:++writes})};return structuredClone(rec)}};
 const s=await createStoredSession(db,1);await s.initialize(w);const initial=(await db.read()).token;
 for(const op of [catalogueFor('pressure','homeroom:physical'),{type:'draw-events',catalogueId:'homeroom:physical'}]) await assert.rejects(s.execute(failureRequest(w,[op])),{code:'PHASE20_NOT_ACTIVE'});
 assert.deepEqual((await db.read()).token,initial);assert.equal(writes,1);
 const reopened=await createStoredSession(db,1);assert.deepEqual(reopened.snapshot().token,initial);
 // Negative contract diagnostic only, NOT a supported player entry.
 assert.throws(()=>crisisContext(w),/Expected a finite number/);
 console.log(JSON.stringify({difficulty,planned:nextProgression(w,{enableTGCareer:true}).request?.operations.map(x=>x.type),rejections:2,unchanged:writes===1,coldOpenSame:true,states:w.numeric.evolution.world.teacherStates,legacyKernelUnsupported:true}));
}
