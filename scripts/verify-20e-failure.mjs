/** Deliberately picks one legal option per actual T/G encounter, no forged
 * meters, cleared history or result rerolls. Stops at the first true zero. */
import assert from 'node:assert/strict';
import {readFile,writeFile,rename} from 'node:fs/promises';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createId} from '../src/contracts/foundation.js';
import {prepareWorldOperation,prepareWorldSequence,forkWorldAttempt} from '../src/runtime/transactions.js';
import {planProgression} from '../src/runtime/progression.js';
import {tgCurrentCareerReservation} from '../src/runtime/tg-career-state.js';
import {loadTgCareerResultSource,drawTgCareerResult} from '../src/runtime/tg-career-result.js';
import {failureResult} from '../src/runtime/homeroom.js';
import {SAVE_KIND,SAVE_VERSION,encodeSave,restoreSave} from '../src/storage/format.js';
import {runtimeOf} from '../src/runtime/model.js';
const target=process.env.TARGET_STATE??'精神';
assert.ok(['精神','熱忱','情緒','掌控'].includes(target));
const seed=75,baseline=createIntegratedDirectOpening({abilityDraft:createDirectAbilityDraft(seed,'hard'),seed,difficulty:'hard',
 subject:'數學',taipeiDate:'2026-12-09',careerKey:'phase20-e-failure-deterministic'});
const request=(w,op)=>({id:createId('operation',[w.identity.attemptId,'e-failure',String(runtimeOf(w).revision)]),
 attemptId:w.identity.attemptId,expectedRevision:runtimeOf(w).revision,actorId:w.identity.playerId,preconditions:[],calendarContext:{kind:'formal-event'},operations:[op]});
const resumed=process.env.RESUME_FAILURE?restoreSave(await readFile(process.env.RESUME_FAILURE,'utf8')):null;
const openingSave=process.env.OPENING?restoreSave(gunzipSync(await readFile(process.env.OPENING)).toString()):null;
if(openingSave)assert.deepEqual(openingSave.world,openingSave.opening);
const running=process.env.RESUME_RUN?restoreSave(gunzipSync(await readFile(process.env.RESUME_RUN)).toString()):null;
const o=resumed?.opening??running?.opening??openingSave?.opening??baseline;
function encode(world){return encodeSave({kind:SAVE_KIND,version:SAVE_VERSION,world,opening:o});}
async function saveProgress(world,path){
 global.gc?.();
 const tmp=path+'.tmp';
 await writeFile(tmp,gzipSync(encode(world)));
 await rename(tmp,path);
}
const end=process.env.STOP_BEFORE??(Number(o.position.date.slice(0,4))+1)+'-01-19';
let w=resumed?.world??running?.world??o;
let seen=runtimeOf(w).history.slice(runtimeOf(o).history.length).filter(h=>h.type==='tg-career-finish').length;
while(!failureResult(w)&&seen<120&&w.position.date<end){
 let count=0;
 const before=runtimeOf(w).revision;
 if(!tgCurrentCareerReservation(w))w=prepareWorldSequence(w,c=>{
  if(c.tg?.blocked||count++===250||c.position.date>=end)return null;
  const plan=planProgression(c);assert.equal(plan.status,'action');return plan.request;
 },{progressionOptions:{enableTGCareer:true}}).world;
 const a=tgCurrentCareerReservation(w);
 if(!a){
  assert.ok(runtimeOf(w).revision>before||w.position.date>=end,`Blocked at ${w.position.date} ${w.position.slotId} without a legally playable reservation`);
  if(process.env.RUNFILE&&runtimeOf(w).revision>before)await saveProgress(w,process.env.RUNFILE);
  console.log('ADVANCE',w.position.date,w.position.slotId,runtimeOf(w).revision);
  continue;
 }
 const source=await loadTgCareerResultSource(a,p=>readFile(new URL('../'+p,import.meta.url)));
 const optionId='ABCD'.split('').map(id=>[id,drawTgCareerResult(source,id,w.random.events).input.states[target]])
  .sort((a,b)=>a[1]-b[1])[0][0];
 const ops=[{type:'tg-career-start',storyId:a.storyId},
  {type:'tg-career-confirm',storyId:a.storyId,optionId,pages:[]},
  {type:'tg-career-finish',storyId:a.storyId,pages:[]}];
 // One owned batch, three real and separately journaled commands. This only
 // avoids re-reading the complete career between verified presentation steps.
 const tx=prepareWorldSequence(w,c=>{
  const index=c.revision-runtimeOf(w).revision;
  if(index>=ops.length){
   if(c.failed||c.tg?.blocked||index>=253||c.position.date>=end)return null;
   const plan=planProgression(c);assert.equal(plan.status,'action');return plan.request;
  }
  assert.equal(c.failed,false,'the legal result page is allowed to finish');
  return {...request(w,ops[index]),id:createId('operation',[w.identity.attemptId,'e-failure',String(c.revision)]),expectedRevision:c.revision};
 },{tgSource:source,limit:253,progressionOptions:{enableTGCareer:true}});
 assert.deepEqual(tx.receipts.slice(0,3).map(x=>JSON.parse(x.request).operations[0]),ops);w=tx.world;
 seen++;
 if(process.env.RUNFILE&&seen%10===0)await saveProgress(w,process.env.RUNFILE);
 if(seen%5===0||failureResult(w))console.log('STORIES',seen,w.position.date,w.numeric.evolution.world.teacherStates);
}
const f=failureResult(w);assert.ok(f,'No legal state failure developed in the bounded test route');
assert.equal(w.numeric.evolution.world.teacherStates[target],0,'the selected meter must reach true zero');
if(process.env.FAILURE_FILE)await writeFile(process.env.FAILURE_FILE,encode(w));
const avgCommand=(w,op)=>({...request(w,op),calendarContext:{kind:'routine'}});
 const premature=avgCommand(w,{type:'phase20-avg-finish',sourceId:f.id});
 assert.throws(()=>prepareWorldOperation(w,premature),{code:'PHASE20_AVG_PENDING'});
 for(let i=1;i<=9;i++){
  const page=avgCommand(w,{type:'phase20-avg-page',sourceId:f.id,direction:'next'});
  const prior=w;
  w=prepareWorldOperation(w,page).world;
  assert.deepEqual(w.numeric,prior.numeric);
  assert.equal(prepareWorldOperation(w,page).duplicate,true);
  if(i===4)w=restoreSave(encode(w)).world;
 }
 w=prepareWorldOperation(w,avgCommand(w,{type:'phase20-avg-finish',sourceId:f.id})).world;
const restored=restoreSave(encode(w));assert.equal(failureResult(restored.world).id,f.id);
const retry=forkWorldAttempt(restored.opening,{failureId:f.id,failedAttemptId:w.identity.attemptId,schoolYearId:w.position.schoolYearId,
 expectedRevision:runtimeOf(w).revision,attemptId:createId('attempt',['phase20-e-verified-retry',o.identity.attemptId,o.position.date]),
 seeds:{settlement:4,streams:Object.fromEntries(Object.keys(o.random).map(k=>[k,4]))}},restored.world);
assert.deepEqual(retry.position,o.position);
assert.deepEqual(retry.numeric.evolution.world,o.numeric.evolution.world);
assert.deepEqual(retry.random,o.random);
assert.ok(!failureResult(restoreSave(encode(retry)).world));
console.log('RETRIED',seen,f.at,retry.position.date);
