// Optional continuous calendar acceptance of the two annual openings.
// No story draws; the engine still executes every legal slot and school boundary.
// node --max-old-space-size=1200 --expose-gc scripts/verify-21d-opening-awards.mjs
import assert from 'node:assert/strict';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {prepareWorldSequenceWithStories,prepareWorldOperation} from '../src/runtime/transactions.js';
import {runtimeOf} from '../src/runtime/model.js';
import {planProgression} from '../src/runtime/progression.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {validateRetryPair} from '../src/runtime/retry-checkpoint.js';
import {rescueCardInventory} from '../src/runtime/rescue-card-state.js';
import {createId} from '../src/contracts/foundation.js';

let w=createIntegratedDirectOpening({seed:75,abilityDraft:createDirectAbilityDraft(75,'easy'),difficulty:'easy',
 subject:'數學',taipeiDate:'2026-12-11',careerKey:'phase21d-calendar-proof'});
let opening=w,priorAwards=0,lastDate='';
const expectedDates=['2027-07-19','2028-07-24'];
const request=(c,operation)=>({id:createId('operation',[c.identity.attemptId,'21d-calendar-proof',String(c.revision)]),
 attemptId:c.identity.attemptId,expectedRevision:c.revision,preconditions:[],actorId:c.identity.playerId,
 calendarContext:{kind:'routine'},operations:[operation]});

for(let i=0;i<80;i++){
 const next=async c=>{
  if(c.position.date!==lastDate){
   lastDate=c.position.date;
   if(lastDate.endsWith('-01'))console.log('DATE',lastDate);
  }
  if(c.specialAvg){
   const a=c.specialAvg;
   return {request:request(c,a.page===9?{type:'phase20-avg-finish',sourceId:a.id}:{type:'phase20-avg-page',sourceId:a.id,direction:'next'})};
  }
  if(c.pendingReview)return {request:request(c,{type:'read-semester-review',reviewId:c.pendingReview})};
  if(c.panelReceiptId)return {request:request(c,{type:'panel-settlement-read',receiptId:c.panelReceiptId})};
  if(c.position.date>=expectedDates.at(-1))return null;
  const p=planProgression(c);
  assert.ok(p.request,JSON.stringify({position:c.position,status:p.status,label:p.label}));
  return {request:p.request};
 };
 const a=await prepareWorldSequenceWithStories(w,next,{progressionOptions:{},headless:true,retryOpening:opening,limit:513,returnAt:512});
 w=a.world;if(a.checkpoint)opening=w;
 const awards=runtimeOf(w).history.filter(h=>h.type==='rescue-annual-award');
 if(awards.length>priorAwards){
  assert.equal(awards.length,priorAwards+1);
  validateRetryPair(opening,w);
  const restored=restoreSave(encodeSave(createSave(w,opening)));
  const award=awards.at(-1),owner=runtimeOf(w).commits.find(c=>c.id===award.operationId);
  assert.deepEqual(award.at,{date:expectedDates[priorAwards],slotId:'early'});
  assert.deepEqual(award.data,{beforeCount:20,afterCount:20,granted:0});
  assert.equal(prepareWorldOperation(restored.world,JSON.parse(owner.request)).duplicate,true);
  assert.equal(rescueCardInventory(restored.world).count,award.data.afterCount);
  assert.equal(rescueCardInventory(restored.opening).count,award.data.afterCount);
  console.log('AWARD',JSON.stringify({date:award.at.date,slot:award.at.slotId,data:award.data,checkpoint:opening.position.date,exactReplayDuplicate:true,roundtrip:true}));
  priorAwards=awards.length;
 }
 if(w.position.date>=expectedDates.at(-1)&&priorAwards===2){console.log('PASS',w.position.date);break;}
 assert(a.receipts.length);
 global.gc?.();
}
assert.equal(priorAwards,2);
