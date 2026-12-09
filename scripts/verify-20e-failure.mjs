/** Deliberately picks one legal option per actual T/G encounter, no forged
 * meters, cleared history or result rerolls. Stops at the first true zero. */
import assert from 'node:assert/strict';
import {readFile,writeFile,rename} from 'node:fs/promises';
import {gunzipSync,gzipSync} from 'node:zlib';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createId} from '../src/contracts/foundation.js';
import {prepareWorldOperation,prepareWorldSequence,prepareWorldSequenceWithStories,forkWorldAttempt} from '../src/runtime/transactions.js';
import {planProgression} from '../src/runtime/progression.js';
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
 const starting=seen,baseRevision=runtimeOf(w).revision;
 let active=null,ops=null,option=0;
 w=(await prepareWorldSequenceWithStories(w,async c=>{
  if(c.failed||seen>=120||c.position.date>=end||(!active&&c.revision-baseRevision>=500)||seen>=starting+10)return null;
  if(c.reservation){
   const a=c.reservation;
   if(!active){
    const source=await loadTgCareerResultSource(a,p=>readFile(new URL('../'+p,import.meta.url)));
    const selected='ABCD'.split('').map(id=>[id,drawTgCareerResult(source,id,c.randomEvents).input.states[target]])
      .sort((a,b)=>a[1]-b[1])[0][0];
    active={source,storyId:a.storyId};option=0;
    ops=[{type:'tg-career-start',storyId:a.storyId},{type:'tg-career-confirm',storyId:a.storyId,optionId:selected,pages:[]},{type:'tg-career-finish',storyId:a.storyId,pages:[]}];
   }
   assert.equal(active.storyId,a.storyId);
   const op=ops[option++],source=active.source;
   const command={...request(w,op),expectedRevision:c.revision,id:createId('operation',[c.identity.attemptId,'e-failure',String(c.revision)])};
   if(option===3){active=null;seen++;if(seen%5===0)console.log('STORIES',seen,c.position.date);}
   return {request:command,source};
  }
  assert.ok(!c.tg?.blocked,`Blocked at ${c.position.date} ${c.position.slotId} without a legally playable reservation`);
  const plan=planProgression(c);assert.equal(plan.status,'action');return {request:plan.request};
 },{limit:510})).world;
 assert.ok(runtimeOf(w).revision>baseRevision);
 if(process.env.RUNFILE)await saveProgress(w,process.env.RUNFILE);
 console.log('VERIFIED',seen,w.position.date,w.numeric.evolution.world.teacherStates);
}
const f=failureResult(w);assert.ok(f,'No legal state failure developed in the bounded test route');
assert.equal(w.numeric.evolution.world.teacherStates[target],0,'the selected meter must reach true zero');
if(process.env.FAILURE_FILE)await writeFile(process.env.FAILURE_FILE,encode(w));
const avgCommand=(w,op)=>({...request(w,op),calendarContext:{kind:'routine'}});
const premature=avgCommand(w,{type:'phase20-avg-finish',sourceId:f.id});
assert.throws(()=>prepareWorldOperation(w,premature),{code:'PHASE20_AVG_PENDING'});
for(const [start,endPage] of [[0,4],[4,10]]){
 const before=w,rev=runtimeOf(w).revision;
 const drawn=new Map();
 const result=prepareWorldSequence(w,c=>{
  const page=start+c.revision-rev;
  if(page===endPage)return null;
  assert.equal(c.specialAvg.page,page);
  const request=avgCommand(before,page===9?{type:'phase20-avg-finish',sourceId:f.id}:{type:'phase20-avg-page',sourceId:f.id,direction:'next'});
  request.id=createId('operation',[c.identity.attemptId,'e-failure',String(c.revision)]);
  request.expectedRevision=c.revision;
  drawn.set(c.revision,request);
  return request;
 },{limit:endPage-start});
 w=result.world;
 assert.equal(result.receipts.length,endPage-start);
 assert.ok(result.receipts.every(receipt=>receipt.numericReceiptIds.length===0&&receipt.draws.length===0));
 assert.deepEqual(w.numeric,before.numeric);
 assert.equal(prepareWorldOperation(w,drawn.get(rev)).duplicate,true);
 if(start===0)w=restoreSave(encode(w)).world;
}
const restored=restoreSave(encode(w));assert.equal(failureResult(restored.world).id,f.id);
const retry=forkWorldAttempt(restored.opening,{failureId:f.id,failedAttemptId:w.identity.attemptId,schoolYearId:w.position.schoolYearId,
 expectedRevision:runtimeOf(w).revision,attemptId:createId('attempt',['phase20-e-verified-retry',o.identity.attemptId,o.position.date]),
 seeds:{settlement:4,streams:Object.fromEntries(Object.keys(o.random).map(k=>[k,4]))}},restored.world);
assert.deepEqual(retry.position,o.position);
assert.deepEqual(retry.numeric.evolution.world,o.numeric.evolution.world);
assert.deepEqual(retry.random,o.random);
assert.ok(!failureResult(restoreSave(encode(retry)).world));
console.log('RETRIED',seen,f.at,retry.position.date);
