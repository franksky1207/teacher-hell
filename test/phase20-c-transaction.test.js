import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {createDirectCareerOpening} from '../src/runtime/opening.js';
import {tgDrawRecord,tgCurrentCareerReservation,tgCareerStatus} from '../src/runtime/tg-career-state.js';
import {loadTgCareerResultSource,drawTgCareerResult} from '../src/runtime/tg-career-result.js';
import {bindTgCareerEffects} from '../src/runtime/tg-career-targets.js';
import {prepareWorldOperation,prepareDirectTgVerification as tx,forkWorldAttempt} from '../src/runtime/transactions.js';
import {pendingPanelSettlement} from '../src/runtime/panel-settlement.js';
import {createId} from '../src/contracts/foundation.js';
import {createSave,encodeSave,restoreSave,saveToken,sameToken} from '../src/storage/format.js';
import {createStoredSession} from '../src/storage/session.js';
import {formalNpcValue} from '../src/world/story-value-contract.js';
import {deriveWorldPanel} from '../src/social/reputation.js';
import {applyDelta} from '../src/numeric/math.js';
import {visiblePanelChanges} from '../src/player/panel-display.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {academicAt} from './support/senior-academic.js';
import {loadTGCareerAvg,projectTGCareerAvg,tgCareerPresentationKey} from '../web/tg-career-view.js';

const base=new URL('../',import.meta.url),read=p=>readFile(new URL(p,base));
const r=w=>w.extensions['teacher-hell/world'],n=w=>w.numeric.evolution.world;
function request(w,op){
 return {id:createId('operation',[w.identity.attemptId,op.type,String(r(w).revision)]),attemptId:w.identity.attemptId,
  actorId:w.identity.playerId,expectedRevision:r(w).revision,calendarContext:{kind:op.type==='panel-settlement-read'?'routine':'formal-event'},preconditions:[],operations:[op]};
}
const opening=(seed=75)=>createDirectCareerOpening({abilityDraft:createDirectAbilityDraft(seed,'normal'),seed,difficulty:'normal',
 subject:'數學',careerKey:'20c-'+seed,taipeiDate:'2026-12-09',teacherName:{surname:'馮',givenName:'老師'}});
async function fixture(date,id,seed){
 const o=opening(seed),day=academicAt(o,date),cmd=request(day,{type:'tg-career-draw'});
 const saved=tx(day,cmd).world;
 const row=tgDrawRecord(day).selected.find(x=>x.storyId===id);
 assert.ok(row,'Representative story must be naturally drawn by its fixed seed');
 // This fixture places the legal calendar cursor at the already-drawn slot.
 // It never injects a reservation, actor, result, score or completed transaction.
 const w=academicAt(saved,date,row.slotId),locked=tgCurrentCareerReservation(w);
 assert.equal(locked.storyId,id);
 const source=await loadTgCareerResultSource(locked,read);
 const started=tx(w,request(w,{type:'tg-career-start',storyId:id}),{tgSource:source}).world;
 return {o,w,locked,source,started};
}
const examples=[
 ['2026-07-20','T1-022','R2',[{code:'11-1',delta:1}],[0,0,0,-.04,0,0],['student'],2],
 ['2026-07-20','T1-024','R2',[],[0,0,0,0,0,0],['student'],2],
 ['2026-09-03','T1-064','R2',[{code:'6-2',delta:-1}],[0,.05,0,0,0,0],['caregiver'],1],
 ['2026-07-20','T1-005','R7',[],[0,0,0,0,0,0],['caregiver','student'],2,80],
 ['2026-10-12','G1284','R1',[{code:'4-4',delta:-1},{code:'9-3',delta:1}],[.04,.07,0,0,0,.07],['student'],1]
];
for(const [date,id,resultId,raw,delta,kinds,npcCount,seed] of examples)test(`${id} A → ${resultId}: pinned formal C transaction, NPC and receipt separation`,async()=>{
 const {o,locked,source,started}=await fixture(date,id,seed),old=n(started),choice=request(started,{type:'tg-career-confirm',storyId:id,optionId:'A',pages:[]});
 assert.throws(()=>prepareWorldOperation(started,choice,{tgSource:source}),{code:'PHASE20_NOT_ACTIVE'});
 const original=drawTgCareerResult(source,'A',started.random.events);
 const prepared=tx(started,choice,{tgSource:source}),w=prepared.world,after=n(w);
 assert.notDeepEqual(started.numeric,w.numeric);
 const receipt=w.numeric.receipts.find(x=>x.tgTeacherAbilities),ability=receipt.tgTeacherAbilities;
 assert.deepEqual(JSON.parse(receipt.request).operation.raw,raw);
 assert.deepEqual(Object.values(ability.requested),delta);
 assert.deepEqual(ability.before,old.player.abilities);
 assert.deepEqual(ability.after,after.player.abilities);
 assert.deepEqual(ability.after,Object.fromEntries(ABILITY_NAMES.map((key,i)=>[key,old.player.abilities[key]+delta[i]])));
 const outcome=tgCareerStatus(w,locked).confirmed;
 assert.equal(outcome.resultId,resultId);
 assert.deepEqual(w.random.events,original.randomAfter);
 assert.ok(prepared.receipt.numericReceiptIds.includes(receipt.id));
 const npcReceipt=w.numeric.receipts.find(x=>x.changes.length);
 assert.ok(npcReceipt.changes.every(x=>x.target.id!==w.identity.playerId));
 const changeHistory=r(w).history.find(h=>h.type==='effect'&&h.data.effectId===npcReceipt.id);
 const npc=original.input.deltas.filter(x=>x.delta&&x.role!=='teacher'&&locked.bindings[x.role]!==w.identity.playerId);
 assert.deepEqual([...new Set(npc.map(x=>old.people[locked.bindings[x.role]].kind))],kinds);
 assert.equal(new Set(npc.map(x=>locked.bindings[x.role])).size,npcCount);
 for(const x of npc){
  const actor=locked.bindings[x.role],line=changeHistory.data.observed.find(v=>v.code===x.code&&(v.target.id===actor||v.target.id===JSON.stringify([actor,w.identity.playerId])));
  assert.ok(line,'Missing actual NPC effect');assert.equal(line.after,applyDelta(line.before,x.delta));
  assert.equal(formalNpcValue(after,actor,x.code,['relationship','formal-story-relationship','reputation'].includes(line.target.kind)?'toward-teacher':'personal'),line.after);
 }
 assert.equal(after.formalStoryValues.people[w.identity.playerId],undefined);
 for(const key of ['person','life','work'])assert.equal(after.player.current[key],undefined);
 for(const key of STATE_NAMES)assert.equal(after.teacherStates[key],applyDelta(old.teacherStates[key],original.input.states[key]));
 for(const key of ABILITY_NAMES){
  assert.equal(deriveWorldPanel(after)[key],ability.after[key]);
  assert.equal(outcome.panelBefore[key],ability.before[key]);assert.equal(outcome.panelAfter[key],ability.after[key]);
 }
 const reloaded=restoreSave(encodeSave(createSave(w,o)));
 assert.deepEqual(reloaded.opening,o);assert.deepEqual(reloaded.world,w);
 assert.equal(tx(reloaded.world,choice).duplicate,true);
 assert.deepEqual(tx(reloaded.world,choice).world.numeric,w.numeric);
 const newChoice=request(w,{...choice.operations[0],optionId:'B'});
 assert.throws(()=>tx(w,newChoice,{tgSource:source}),/已經確認/);
 const compiled=await loadTGCareerAvg(base,locked,{fetcher:async url=>{const u=new URL(url);u.search='';return new Response(await readFile(u));}});
 assert.equal(projectTGCareerAvg(w,compiled,locked,{page:0},{...outcome,reservationKey:tgCareerPresentationKey(w,locked)}).view.choices.length,0);
 const finished=tx(w,request(w,{type:'tg-career-finish',storyId:id,pages:[]}),{tgSource:source}).world;
 assert.deepEqual(finished.numeric,w.numeric);
 assert.deepEqual(finished.random,w.random);
 assert.deepEqual(finished.position,w.position);
 const notice=pendingPanelSettlement(finished);
 const visible=visiblePanelChanges(outcome.panelBefore,outcome.panelAfter);
 if(visible.length){
  assert.deepEqual(notice.changes,visible);
  const viewed=tx(finished,request(finished,{type:'panel-settlement-read',receiptId:notice.receiptId})).world;
  assert.equal(pendingPanelSettlement(viewed),null);
  assert.deepEqual(viewed.numeric,w.numeric);
 }else assert.equal(notice,null);
});
test('Illegal recipient/absent holder refuses the entire effect plan, without materializing a recipient',async()=>{
 const {started,locked,source}=await fixture('2026-09-03','T1-064');
 const original=drawTgCareerResult(source,'A',started.random.events);
 const invalid=structuredClone(started);delete n(invalid).people[locked.bindings.guardian_a];
 assert.throws(()=>bindTgCareerEffects(invalid,locked,original),{code:'TG_RESULT_ROLE'});
 const missing=structuredClone(started);
 delete n(missing).formalStoryValues.towardTeacher[locked.bindings.guardian_a]['9-1'];
 const blocked=bindTgCareerEffects(missing,locked,original);
 assert.equal(blocked.status,'blocked');assert.equal(blocked.changes,undefined);assert.equal(blocked.teacherRaw,undefined);
 assert.throws(()=>tx(missing,request(missing,{type:'tg-career-confirm',storyId:locked.storyId,optionId:'A',pages:[]}),{tgSource:source}));
 assert.equal(missing.numeric.receipts.length,0);
});
test('A rejected persistence write leaves the complete C proposal unpublished; valid v3 reload keeps both worlds distinct',async()=>{
 const {o,started,locked,source}=await fixture('2026-10-12','G1284');
 const choice=request(started,{type:'tg-career-confirm',storyId:locked.storyId,optionId:'A',pages:[]});
 const prepared=tx(started,choice,{tgSource:source});
 let record={payload:null,token:null},generation=0,fail=false;
 const storage={async read(){return structuredClone(record);},async write(_,payload,token){
  assert.ok(sameToken(token,record.token));
  if(fail)throw Object.assign(Error('quota'),{code:'QUOTA'});
  record={payload:structuredClone(payload),token:saveToken({payload,generation:++generation})};return structuredClone(record);
 }};
 const session=await createStoredSession(storage,1);
 await session.import(encodeSave(createSave(started,o)),{expectedToken:null});
 const snapshot=session.snapshot(),encoded=encodeSave(createSave(prepared.world,o));
 fail=true;
 await assert.rejects(session.import(encoded,{expectedToken:snapshot.token,confirmed:true}),{code:'QUOTA'});
 assert.deepEqual(session.snapshot(),snapshot);assert.deepEqual(await storage.read(),snapshot);
 fail=false;
 await session.import(encoded,{expectedToken:snapshot.token,confirmed:true});
 const fresh=await createStoredSession(storage,1);
 assert.deepEqual(restoreSave(await fresh.export()),createSave(prepared.world,o));
 await assert.rejects(fresh.execute(choice),{code:'PHASE20_NOT_ACTIVE'});
 assert.throws(()=>forkWorldAttempt(o,{attemptId:createId('attempt',['phase20-c-forbidden-test'])}),{code:'PHASE20_NOT_ACTIVE'});
 const tampered=structuredClone(fresh.snapshot().payload);n(tampered.world).player.abilities.教學能力+=.01;
 assert.throws(()=>restoreSave(tampered),/differ from the last committed result/);
 const alteredOpening=structuredClone(fresh.snapshot().payload);n(alteredOpening.opening).player.abilities.教學能力+=.01;n(alteredOpening.opening).player.abilities.班級經營-=.01;
 assert.throws(()=>restoreSave(alteredOpening),/differ from their opening checkpoint/);
});
