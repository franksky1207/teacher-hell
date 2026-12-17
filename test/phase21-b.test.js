import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {restoreWorldState,runtimeOf} from '../src/runtime/model.js';
import {createSave,restoreSave} from '../src/storage/format.js';
import {createStoredSession} from '../src/storage/session.js';
import {RESCUE_CARD_KEY,rescueCardInventory,rescueSupplyRoll} from '../src/runtime/rescue-card-state.js';
import {rescueCardSupplyOpportunity,rescueCardOptions} from '../src/runtime/rescue-card-window.js';
import {nextProgression} from '../src/runtime/progression.js';
import {tgDrawRecord} from '../src/runtime/tg-career-state.js';
import {SUPPLY_COPY,USE_COPY} from '../web/rescue-card-copy.js';
import {renderRescueOptions,renderRescueUse,renderRescueSupply} from '../web/rescue-card-view.js';
import {apply,memory,ready,use,readUse,options,ack,n} from './support/rescue-cards.js';
import {fiveEventDay,ackSupply,supplyRequest} from './support/rescue-supply.js';
import {academicAt} from './support/senior-academic.js';
import {formalSlot} from '../src/runtime/schedule.js';

test('formal prose matches all 10 groups of three passages and four card quotes exactly',async()=>{
 const spec=await readFile(new URL('../docs/21-教師救命卡與今日的小確幸完整規格及10組旁白-20261209.md',import.meta.url),'utf8');
 const blocks=spec.split(/^### 第(\d\d)組｜(.+)$/m).slice(1);
 assert.equal(blocks.length,30);
 for(let i=0;i<10;i++){
  const [id,title,section]=blocks.slice(i*3,i*3+3);
  const paragraphs=section.split(/^\*\*(?:共同開場|抽中（20%）|未抽中（80%）)\*\*$/m).slice(1).map(s=>[...s.split(/^## 六/m)[0].matchAll(/^> (.+)$/gm)].map(m=>m[1]));
  assert.equal(+id,i+1);assert.deepEqual(SUPPLY_COPY[i],{title,opening:paragraphs[0],success:paragraphs[1],failure:paragraphs[2]});
 }
 for(const [k,text] of Object.entries(USE_COPY))assert.ok(spec.includes(`| **${k} +5** | ${text} |`));
 assert.equal(Object.keys(USE_COPY).length,4);
});

test('supply view has sentence steps and skip, required card prose has neither skip nor cross-day action',()=>{
 const p={rotation:1,success:true,beforeCount:19,afterCount:20};
 const opening=renderRescueSupply(p);
 assert.match(opening,/下一句/);assert.match(opening,/略過/);assert.match(opening,/data-action="rescue-reveal" disabled/);
 assert.doesNotMatch(opening,/獲得救命卡 × 1/);
 const earned=renderRescueSupply(p,{revealed:true,lines:100});
 assert.match(earned,/獲得救命卡 × 1/);for(const para of SUPPLY_COPY[0].success)assert.ok(earned.includes(para));
 assert.match(renderRescueSupply({...p,success:false,afterCount:19},{revealed:true}),/沒有獲得救命卡/);
 for(const k of Object.keys(USE_COPY)){
  const body=renderRescueUse({state:k,before:9.96,after:14.96});
  assert.ok(body.includes(USE_COPY[k]));assert.match(body,/10.0 → 15.0/);assert.doesNotMatch(body,/略過/);
 }
 const states={精神:9.96,熱忱:10,情緒:100,掌控:.04};
 const view=renderRescueOptions({count:19},states,['精神','掌控']);
 assert.match(view,/實際資格依真實值判定/);assert.equal(view.match(/disabled/g).length,2);
});

test('isolated stream repeats from a snapshot, advances on success/failure, wraps from ten to one',()=>{
 let seed=null;const grants=[];
 for(let i=0;i<11;i++){
  const p=rescueSupplyRoll('career-rotation',seed,i);
  assert.deepEqual(rescueSupplyRoll('career-rotation',seed,i),p);
  assert.equal(p.rotation,i%10+1);
  if(seed)assert.deepEqual(p.randomBefore,seed);
  assert.notDeepEqual(p.randomAfter,p.randomBefore);seed=p.randomAfter;grants.push(p.success);
 }
 assert.ok(grants.includes(true)&&grants.includes(false));
});

test('real five locked routes complete before supply; +1 is atomic, immutable, restored, and isolated from story RNG',async()=>{
 const {opening,early,closed,beforeClose}=await fiveEventDay();
 assert.throws(()=>prepareWorldOperation(early,supplyRequest(early)),{code:'RESCUE_CARD'});
 const original=nextProgression(beforeClose,options);
 const held=ack(prepareWorldOperation(beforeClose,original.request).world);
 assert.deepEqual(held.position,closed.position);
 const qualifying=rescueCardSupplyOpportunity(closed);
 assert.equal(qualifying.finishIds.length,5);
 for(let target=0;target<5;target++){
  const probe=structuredClone(closed);
  runtimeOf(probe).history.find(h=>h.id===qualifying.drawId).data.target=target;
  assert.equal(rescueCardSupplyOpportunity(probe),null);
 }
 const incomplete=structuredClone(closed);
 runtimeOf(incomplete).history=runtimeOf(incomplete).history.filter(h=>h.id!==qualifying.finishIds.at(-1));
 assert.equal(rescueCardSupplyOpportunity(incomplete),null);
 assert.throws(()=>prepareWorldOperation(closed,nextProgression(closed,options).request),{code:'RESCUE_SUPPLY_PENDING'});
 assert.deepEqual(rescueCardOptions(closed),[]);
 const zero=structuredClone(closed);zero.extensions[RESCUE_CARD_KEY].count=0;
 assert.ok(rescueCardSupplyOpportunity(zero)); // Eligibility projection, not a fabricated persisted balance.
 const db=memory(createSave(closed,opening)),a=await createStoredSession(db,1),b=await createStoredSession(db,1),q=supplyRequest(closed);
 db.fail();await assert.rejects(a.execute(q),/quota/);
 assert.equal(db.writes(),0);assert.equal(rescueCardInventory(a.snapshot().payload.world).supply.random,null);
 assert.equal((await a.execute(q)).committed,true);
 const record=restoreSave(await a.export()),saved=record.world,inv=rescueCardInventory(saved);
 assert.equal(inv.supply.pending.success,true);assert.equal(inv.count,20);assert.equal(inv.supply.pending.rotation,1);
 assert.deepEqual(saved.random,closed.random);assert.deepEqual(saved.numeric,closed.numeric);
 assert.deepEqual(record.opening,opening);
 assert.equal((await b.execute(q)).duplicate,true);assert.equal(db.writes(),1);
 assert.throws(()=>prepareWorldOperation(saved,supplyRequest(saved)),{code:'RESCUE_CARD_PENDING'});
 assert.throws(()=>prepareWorldOperation(saved,use(saved)),{code:'RESCUE_CARD_PENDING'});
 const tampered=structuredClone(saved);tampered.extensions[RESCUE_CARD_KEY].supply.pending.rotation=9;
 assert.throws(()=>restoreWorldState(tampered),/inventory/);
 const shown=ackSupply(saved);
 assert.equal(rescueCardInventory(shown).supply.pending,null);
 assert.equal(rescueCardSupplyOpportunity(shown),null);
 assert.equal(rescueCardInventory(shown).count,20);
 assert.deepEqual(tgDrawRecord(academicAt(shown,'2026-09-02')),tgDrawRecord(academicAt(closed,'2026-09-02')));
});

test('full cards skip original five entirely, prior P and use do not create supply eligibility',async()=>{
 const {closed}=await fiveEventDay({spend:false});
 assert.equal(rescueCardInventory(closed).count,20);
 assert.equal(rescueCardSupplyOpportunity(closed),null);
 assert.deepEqual(rescueCardInventory(closed).supply,{attempts:0,random:null,pending:null});
 assert.throws(()=>prepareWorldOperation(closed,supplyRequest(closed)),{code:'RESCUE_CARD'});
 assert.ok(rescueCardOptions(closed).includes('精神'));
 const sameDay=readUse(prepareWorldOperation(closed,use(closed)).world);
 assert.equal(rescueCardInventory(sameDay).count,19);
 assert.equal(rescueCardSupplyOpportunity(sameDay),null);
 assert.deepEqual(rescueCardInventory(sameDay).supply,{attempts:0,random:null,pending:null});
 assert.throws(()=>prepareWorldOperation(sameDay,supplyRequest(sameDay)),{code:'RESCUE_CARD'});
 const regular=ready().closed;
 const used=readUse(prepareWorldOperation(regular,use(regular)).world);
 assert.equal(rescueCardInventory(used).count,19);assert.equal(rescueCardSupplyOpportunity(used),null);
 assert.equal(n(used).teacherStates.精神,9);
 assert.equal(runtimeOf(used).history.filter(h=>h.type==='rescue-card-ack').length,1);
});

test('21-A save with a previous spend is not forced to reread prose added in 21-B',()=>{
 const {closed}=ready();
 const modern=prepareWorldOperation(closed,use(closed)).world;
 const previous=structuredClone(modern);
 previous.extensions[RESCUE_CARD_KEY].version=1;previous.extensions[RESCUE_CARD_KEY].pendingUse=null;
 delete runtimeOf(previous).history.at(-1).data.presentation;
 const accepted=restoreWorldState(previous);
 assert.deepEqual(restoreWorldState(accepted),accepted);
 const next=prepareWorldOperation(accepted,use(accepted)).world;
 assert.equal(n(next).teacherStates.精神,14);
 assert.equal(rescueCardInventory(next).version,2);
 assert.ok(rescueCardInventory(next).pendingUse);
});

test('a real unsuccessful day saves the loss, rotates once, and never retries or charges a card',async()=>{
 const {closed,opening}=await fiveEventDay({careerKey:'21-b-supply-59'});
 const db=memory(createSave(closed,opening)),s=await createStoredSession(db,1);
 const q=supplyRequest(closed);await s.execute(q);
 const saved=restoreSave(await s.export()).world,inv=rescueCardInventory(saved);
 assert.equal(inv.count,19);assert.equal(inv.supply.pending.success,false);
 assert.equal(inv.supply.pending.rotation,1);assert.equal(inv.supply.attempts,1);
 assert.equal((await s.execute(q)).duplicate,true);
 const done=ackSupply(saved);
 assert.deepEqual(rescueCardInventory(done).supply,{...inv.supply,pending:null});
 assert.equal(rescueCardSupplyOpportunity(done),null);
});

test('real state-zero retry restores the opening and rewinds supply RNG, rotation and five-event evidence',async()=>{
 // Choose an initial state low enough for the locked real stories to reach zero.
 // The previous history-driven 8.96 setup no longer reliably failed in five dates.
 const {opening,closed}=await fiveEventDay({mentalStart:2.96});
 let w=ackSupply(prepareWorldOperation(closed,supplyRequest(closed)).world);
 const {forkWorldAttempt}=await import('../src/runtime/transactions.js');
 const {tgCurrentCareerReservation}=await import('../src/runtime/tg-career-state.js');
 const {drawTgCareerResult,loadTgCareerResultSource}=await import('../src/runtime/tg-career-result.js');
 const {failureResult}=await import('../src/runtime/homeroom.js');
 const {pendingPhase20Avg}=await import('../src/runtime/phase20-avg-state.js');
 const {id}=await import('./support/runtime.js');
 const {op}=await import('./support/rescue-cards.js');
 for(const date of ['2026-09-02','2026-09-03','2026-09-04','2026-09-07','2026-09-08']){
  if(failureResult(w))break;
  w=academicAt(w,date);
  const lock=tgDrawRecord(w);
  w=apply(w,[{type:'tg-career-draw'}],'formal-event');
  const slotOrder=new Map(formalSlot(w).day.slots.map((slot,index)=>[slot.id,index]));
  assert.ok(lock.selected.every(row=>slotOrder.has(row.slotId)));
  for(const row of [...lock.selected].sort((a,b)=>slotOrder.get(a.slotId)-slotOrder.get(b.slotId))){
   w=academicAt(w,date,row.slotId);
   const r=tgCurrentCareerReservation(w);
   const source=await loadTgCareerResultSource(r,p=>readFile(new URL('../'+p,import.meta.url)));
   const go=(from,o)=>prepareWorldOperation(from,op(from,[o],'formal-event'),{tgSource:source}).world;
   w=go(w,{type:'tg-career-start',storyId:r.storyId});
   const choice=['A','B','C','D'].map(k=>[k,drawTgCareerResult(source,k,w.random.events).input.states.精神]).sort((a,b)=>a[1]-b[1])[0][0];
   w=go(w,{type:'tg-career-confirm',storyId:r.storyId,optionId:choice,pages:[]});
   w=go(w,{type:'tg-career-finish',storyId:r.storyId,pages:[]});
   if(failureResult(w))break;
   w=ack(w);
  }
 }
 assert.ok(failureResult(w)?.data.kinds.includes('state-zero'));
 assert.equal(rescueCardInventory(w).supply.attempts,1);
 while(pendingPhase20Avg(w)){
  const a=pendingPhase20Avg(w);
  w=apply(w,[a.page===9?{type:'phase20-avg-finish',sourceId:a.id}:{type:'phase20-avg-page',sourceId:a.id,direction:'next'}]);
 }
 const reset=forkWorldAttempt(opening,{attemptId:id('attempt','retry-21b'),failureId:failureResult(w).id,failedAttemptId:w.identity.attemptId,
  schoolYearId:w.position.schoolYearId,expectedRevision:runtimeOf(w).revision,seeds:{settlement:5,streams:Object.fromEntries(Object.keys(opening.random).map(k=>[k,7]))}},w);
 assert.deepEqual(rescueCardInventory(reset),rescueCardInventory(opening));
 assert.equal(runtimeOf(reset).history.some(h=>h.type==='rescue-supply-draw'),false);
 assert.doesNotThrow(()=>createSave(reset,opening));
});
