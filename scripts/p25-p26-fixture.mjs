/** Build legal V3 checkpoints for the P-25/P-26 browser regression.
 * Use before in the original checkout, then event with that checkpoint.
 * P25_ACTIVITY_DATE also allows 2026-10-01 for the original calendar.
 * The public planner and authoritative transactions alone advance the world. */
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {prepareWorldSequenceWithStories} from '../src/runtime/transactions.js';
import {planProgression} from '../src/runtime/progression.js';
import {pendingPhase21dNarration} from '../src/runtime/phase21d-narration.js';
import {tgCareerDay} from '../src/runtime/tg-eligibility.js';
import {tgCareerEventIdentity,tgCurrentCareerReservation,tgCareerStatus} from '../src/runtime/tg-career-state.js';
import {runtimeOf} from '../src/runtime/model.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {createId} from '../src/contracts/foundation.js';
import {sourceFor} from '../simulation/phase21d-source.mjs';
import {choiceIndex,chooseCard} from '../simulation/phase21d-contract.mjs';

const [mode,out,input]=process.argv.slice(2);
assert.ok(['before','event'].includes(mode)&&out,'Usage: node scripts/p25-p26-fixture.mjs before|event OUTPUT [BASELINE_V3]');
const target=process.env.P25_ACTIVITY_DATE??'2026-09-24';
assert.match(target,/^2026-\d{2}-\d{2}$/);
const targetCategory=process.env.P25_CATEGORY??'P5', checkpoint=process.env.P25_CHECKPOINT;
const eveningMatrix=checkpoint==='evening-matrix', evening=new Map();
const seed=Number(process.env.P25_SEED??25025),difficulty='easy',policy={enablePCareer:true,enableTGCareer:true,enableP6:true,confirmAftercareBoundary:true};
const prior=input?restoreSave(await readFile(input,'utf8')):null;
const opening=prior?.opening??createIntegratedDirectOpening({seed,difficulty,subject:'國文',careerKey:seed===25025?'p25-p26-legal':'p25-p26-legal-'+seed,
 taipeiDate:'2026-12-17',teacherName:{surname:'林',givenName:'驗收'},abilityDraft:createDirectAbilityDraft(seed,difficulty)});
let world=prior?.world??opening,steps=0,stop=false;
const q=(c,op,kind='routine')=>({id:createId('operation',[c.identity.attemptId,'p25-p26-fixture',String(c.revision)]),
 actorId:c.identity.playerId,attemptId:c.identity.attemptId,expectedRevision:c.revision,preconditions:[],calendarContext:{kind},operations:[op]});
const started=Date.now();
const spent=new Map(),total={};
while(!stop){
 const narration=pendingPhase21dNarration(world);
 const run=await prepareWorldSequenceWithStories(world,async c=>{
  if(eveningMatrix&&['empty','study1','study2','study3'].every(slot=>evening.has(slot))){
   stop=true;return null;
  }
  if(mode==='before'&&c.position.date==='2026-09-23'||
     mode==='event'&&c.position.date===target&&((checkpoint==='1'||checkpoint===c.position.slotId)||c.pStory?.category===targetCategory&&!c.pStory.completed&&c.pStory.page===0)){
    stop=true;return null;
  }
  assert.ok(++steps<=6500&&Date.now()-started<1_800_000,'Bounded transaction run exceeded');
  assert.ok(c.position.date<=target&&!c.failed&&!c.completed,'Expected legal pre-event progress');
  if(c.tg?.blocked&&!c.reservation)throw Error('Locked T/G cannot be exposed: '+JSON.stringify({position:c.position,revision:c.revision}));
 if(narration)return {request:q(c,{type:'phase21d-narration-page',sourceId:narration.sourceId,page:narration.page+1})};
  if(c.specialAvg)return {request:q(c,{type:c.specialAvg.page===9?'phase20-avg-finish':'phase20-avg-page',
    sourceId:c.specialAvg.id,...(c.specialAvg.page===9?{}:{direction:'next'})})};
  if(c.panelReceiptId)return {request:q(c,{type:'panel-settlement-read',receiptId:c.panelReceiptId})};
  if(c.rescue?.pendingUse)return {request:q(c,{type:'rescue-card-ack',resultId:c.rescue.pendingUse.resultId})};
  if(c.rescue?.supply.pending)return {request:q(c,{type:'rescue-supply-ack',resultId:c.rescue.supply.pending.resultId})};
  const p=c.pStory;
  if(p&&!p.completed)return {request:q(c,p.page<p.pageCount-1?{type:'p-page',direction:'next',occurrenceKey:p.occurrenceKey}:
    {type:'p-complete',occurrenceKey:p.occurrenceKey},'formal-event')};
  if(c.tg?.blocked&&c.reservation){
   const r=c.reservation, t=c.tgStatus;
   const {source,claims}=await sourceFor(r),storyId=r.storyId;
   const op=!t.started?{type:'tg-career-start',storyId}:!t.confirmed?
    {type:'tg-career-confirm',storyId,optionId:'ABCD'[choiceIndex(seed,0,c.position.date,storyId,4)],pages:claims('opening',r)}:
    {type:'tg-career-finish',storyId,pages:claims(t.confirmed.resultId,r)};
   return {request:q(c,op,'formal-event'),source};
  }
  if(c.supplyDue)return {request:q(c,{type:'rescue-supply-draw'})};
  const d=c.position.date,state=chooseCard('critical',c,spent.get(d)??0,total);
  if(state){spent.set(d,(spent.get(d)??0)+1);total[state]=(total[state]??0)+1;return {request:q(c,{type:'rescue-card-use',state})};}
  const next=planProgression(c);
  if(eveningMatrix&&c.position.slotId==='private'&&evening.get('checked')!==c.position.date){
   // Observe the real finished slot and the active night's booked story after
   // the compiler returns the complete journal, not a fabricated cursor.
   evening.set('probe',{date:c.position.date});return null;
  }
  assert.ok(next.request,`Formal planner stopped: ${next.status} ${c.position.date} ${c.position.slotId}`);
  return {request:next.request};
 },{headless:true,retryOpening:opening,progressionOptions:policy,limit:513,returnAt:narration?1:512});
 world=run.world;
 if(evening.has('probe')){
  const {date}=evening.get('probe');
  evening.delete('probe');evening.set('checked',date);
  const rt=runtimeOf(world),rows=rt.history.filter(h=>h.at.date===date);
  const lock=rows.find(h=>h.type==='tg-career-draw')?.data;
  if(lock&&tgCareerDay(world).slots.some(s=>s.id==='study3')){
   const occupied=slot=>/^study[123]$/.test(slot);
   const night=lock.selected.filter(r=>occupied(r.slotId));
   assert.ok(night.length<=1);
   for(const slot of ['study1','study2','study3'])assert.ok(rows.some(h=>h.type==='slot-complete'&&h.at.slotId===slot));
   const selected=night[0],slot=selected?.slotId??'empty';
   if(selected){
    const reservation={...selected,date};
    const status=tgCareerStatus(world,reservation);
    const {eventId}=tgCareerEventIdentity(world,reservation);
    assert.ok(status.started&&status.confirmed&&status.finished);
    for(const type of ['tg-career-start','tg-career-confirm','tg-career-finish']){
     assert.equal(rows.filter(h=>h.type===type&&h.eventId===eventId).length,1);
    }
    assert.notEqual(tgCurrentCareerReservation(world)?.storyId,selected.storyId);
   }
   if(!evening.has(slot)){
    const bytes=encodeSave(createSave(world,opening));
    assert.equal(encodeSave(restoreSave(bytes)),bytes);
    const result={date,slot,storyId:selected?.storyId??null,kind:selected?.type??null,revision:rt.revision,save: createHash('sha256').update(bytes).digest('hex')};
    evening.set(slot,result);console.log(JSON.stringify({evening:result}));
   }
  }
 }
 console.log(JSON.stringify({steps,date:world.position.date,slot:world.position.slotId,revision:runtimeOf(world).revision,elapsedMs:Date.now()-started}));
}
const bytes=encodeSave(createSave(world,opening));
assert.equal(encodeSave(restoreSave(bytes)),bytes);
await writeFile(out,bytes,{mode:0o600});
console.log(JSON.stringify({mode,sha256:createHash('sha256').update(bytes).digest('hex'),bytes:Buffer.byteLength(bytes)}));
