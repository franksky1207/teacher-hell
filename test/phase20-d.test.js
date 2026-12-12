import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {createDirectCareerOpening} from '../src/runtime/opening.js';
import {tgDrawRecord,tgCurrentCareerReservation,tgCareerStatus} from '../src/runtime/tg-career-state.js';
import {loadTgCareerResultSource,drawTgCareerResult} from '../src/runtime/tg-career-result.js';
import {prepareWorldOperation,prepareDirectTgVerification as tx} from '../src/runtime/transactions.js';
import {pendingPanelSettlement} from '../src/runtime/panel-settlement.js';
import {createId} from '../src/contracts/foundation.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {academicAt} from './support/senior-academic.js';

const base=new URL('../',import.meta.url),read=p=>readFile(new URL(p,base));
const r=w=>w.extensions['teacher-hell/world'],n=w=>w.numeric.evolution.world;
function request(w,op){
 return {id:createId('operation',[w.identity.attemptId,op.type,String(r(w).revision)]),attemptId:w.identity.attemptId,
  actorId:w.identity.playerId,expectedRevision:r(w).revision,calendarContext:{kind:op.type==='panel-settlement-read'?'routine':'formal-event'},preconditions:[],operations:[op]};
}
const opening=(seed=75,difficulty='normal')=>createDirectCareerOpening({abilityDraft:createDirectAbilityDraft(seed,difficulty),seed,difficulty,
 subject:'數學',careerKey:'20c-'+seed,taipeiDate:'2026-12-09',teacherName:{surname:'馮',givenName:'老師'}});
async function fixture(date,id,seed,difficulty){
 const o=opening(seed,difficulty),day=academicAt(o,date),cmd=request(day,{type:'tg-career-draw'});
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
import {storyAbilityAverage,scaledStoryStateTransition,teacherPolicyTransition} from '../src/player/p-state.js';
import {pCareerHistory,currentPCareerStory} from '../src/runtime/p-career-state.js';
import {pDay} from '../src/runtime/p-career.js';
import {zeroTeacherStates} from '../src/runtime/homeroom.js';
import {generalRecoveryDay} from '../src/runtime/teacher-state-policy.js';
import {calendarDay} from '../src/calendar/calendar.js';
import {displayPanelValue} from '../src/player/panel-display.js';
import {prepareDirectStoryVerification as ptx} from '../src/runtime/transactions.js';

const value=(keys,v)=>Object.fromEntries(keys.map(k=>[k,v]));
for(const [average,negative,positive] of [[0,1.3,.85],[45,1.075,.9625],[60,1,1],[75,.925,1.0375],[100,.8,1.1]])
 test(`20-D mixed state effects, A=${average}`,()=>{
  assert.equal(storyAbilityAverage(value(ABILITY_NAMES,average)),average);
  const x=scaledStoryStateTransition({精神:-2,熱忱:3,情緒:0,掌控:-1},value(STATE_NAMES,50.1234),average);
  assert.equal(x.negative,negative);assert.equal(x.positive,positive);
  assert.deepEqual(x.scaled,{精神:-2*negative,熱忱:3*positive,情緒:0,掌控:-negative});
  assert.equal(x.after.熱忱,50.1234+3*positive);
  assert.equal(x.after.情緒,50.1234);
 });
test('A real zero is distinct from visible zero; later holiday or semester recovery cannot rescue it',()=>{
 for(const key of STATE_NAMES){
  const change={...value(STATE_NAMES,0),[key]:-1};
  let x=scaledStoryStateTransition(change,{...value(STATE_NAMES,60),[key]:1.075},45);
  assert.deepEqual(zeroTeacherStates(x.after),[key]);
  assert.deepEqual(teacherPolicyTransition('holiday',x.after).after,x.after);
  assert.deepEqual(teacherPolicyTransition('semester',x.after).after,x.after);
  x=scaledStoryStateTransition(change,{...value(STATE_NAMES,60),[key]:1.08},45);
  assert.equal(displayPanelValue(x.after[key],key),'0');assert.deepEqual(zeroTeacherStates(x.after),[]);
 }
 const a=scaledStoryStateTransition({精神:1,熱忱:0,情緒:0,掌控:0},value(STATE_NAMES,99.99),75);
 assert.equal(a.after.精神,100);
 const b={精神:39.3,熱忱:99.5,情緒:40,掌控:66};
 assert.deepEqual(teacherPolicyTransition('holiday',b).after,{精神:40.3,熱忱:100,情緒:41,掌控:67});
 assert.deepEqual(teacherPolicyTransition('semester',b).after,{精神:40,熱忱:99.5,情緒:40,掌控:66});
 assert.equal(generalRecoveryDay(calendarDay('2026-09-03',1)),false);
 assert.equal(generalRecoveryDay(calendarDay('2026-09-06',1)),true);
 assert.equal(generalRecoveryDay(calendarDay('2026-08-22',1)),false);
});
for(const [date,id,difficulty,average] of [['2026-07-20','T1-022','hard',45],['2026-10-12','G1284','easy',75]])
 test(`${id} uses ${average} from before its own C update and survives reload`,async t=>{
  const {o,locked,source,started}=await fixture(date,id,75,difficulty);
  const optionId='A',rawResult=drawTgCareerResult(source,optionId,started.random.events);
  const choice=request(started,{type:'tg-career-confirm',storyId:id,optionId,pages:[]});
  const {world:w,receipt:commit}=tx(started,choice,{tgSource:source}), state=w.numeric.receipts.find(r=>r.tgTeacherState);
  const effect=state.tgTeacherState,old=n(started),post=n(w),raw=rawResult.input.states;
  const abilities=w.numeric.receipts.find(r=>r.tgTeacherAbilities);
  assert.notEqual(storyAbilityAverage(post.player.abilities),average);
  assert.equal(effect.version,3);assert.equal(effect.abilityAverage,average);
  assert.deepEqual(effect,scaledStoryStateTransition(raw,old.teacherStates,average));
  assert.ok(STATE_NAMES.some(k=>effect.scaled[k]!==scaledStoryStateTransition(raw,old.teacherStates,storyAbilityAverage(post.player.abilities)).scaled[k]));
  assert.deepEqual(post.teacherStates,effect.after);
  assert.ok(commit.numericReceiptIds.includes(state.id)&&commit.numericReceiptIds.includes(abilities.id)&&state.sequence<abilities.sequence);
  assert.ok(w.numeric.receipts.some(r=>r.changes.length>0&&commit.numericReceiptIds.includes(r.id)));
  const status=tgCareerStatus(w,locked).confirmed;assert.equal(status.resultId,rawResult.resultId);
  const reloaded=restoreSave(encodeSave(createSave(w,o)));
  assert.deepEqual(reloaded.world,w);assert.deepEqual(reloaded.opening,o);
  const replay=tx(reloaded.world,choice);assert.equal(replay.duplicate,true);assert.deepEqual(replay.world.numeric,w.numeric);
  assert.throws(()=>tx(started,{...choice,operations:[{...choice.operations[0],pages:[{page:999}]}]},{tgSource:source}),/頁碼/);
  assert.equal(started.numeric.receipts.length,0);
  const finished=tx(w,request(w,{type:'tg-career-finish',storyId:id,pages:[]}),{tgSource:source}).world;
  assert.deepEqual(finished.numeric,w.numeric);
  const notice=pendingPanelSettlement(finished);
  if(notice)assert.deepEqual(tx(finished,request(finished,{type:'panel-settlement-read',receiptId:notice.receiptId})).world.numeric,w.numeric);
  const bad=structuredClone(w),wrong=bad.numeric.receipts.find(r=>r.tgTeacherState),operation=JSON.parse(wrong.request);
  // Try changing both the request and the recomputed receipt, not just a display copy.
  operation.operation.abilityAverage=60;
  const {canonicalData}=await import('../src/changes/settlement.js');
  wrong.request=canonicalData(operation);wrong.tgTeacherState=scaledStoryStateTransition(raw,effect.before,60);
  assert.throws(()=>createSave(bad,o),/pre-result abilities/);
  t.diagnostic(JSON.stringify({story:id,result:status.resultId,raw,abilityDelta:abilities.tgTeacherAbilities.requested,...effect}));
 });
async function pExample(date,difficulty,kind,t){
 const day=pDay(date);
 assert.equal(day.category,kind);
 // Fixed candidate seeds in order, no injected story or replayed failed write.
 for(const seed of [75,76,77,78,79,80,81,82,83,84,85,86]){
  const o=opening(seed,difficulty),adoption=ptx(o,request(o,{type:'p-adopt'})).world;
  const at=academicAt(adoption,date,day.firstSlot),draw=request(at,{type:'p-draw'});
  const locked=ptx(at,draw).world,story=pCareerHistory(locked).at(-1);
  if(story.status!=='selected')continue;
  let w=academicAt(locked,date,story.startSlot);
  const before=structuredClone(w.numeric);
  assert.ok(currentPCareerStory(w));
  const end={type:'p-complete',occurrenceKey:story.occurrenceKey};
  assert.throws(()=>ptx(w,request(w,end)),/最後一頁/);
  for(let page=1;page<story.pageCount;page++){
   const op={type:'p-page',direction:'next',occurrenceKey:story.occurrenceKey};
   w=ptx(w,request(w,op)).world;
   if(page===1)w=restoreSave(encodeSave(createSave(w,o))).world;
  }
  assert.deepEqual(w.numeric,before);
  const ask=request(w,end),out=ptx(w,ask),completed=out.world;
  assert.ok(currentPCareerStory(completed).completed);
  const saved=restoreSave(encodeSave(createSave(completed,o)));
  assert.deepEqual(saved.world,completed);assert.deepEqual(saved.opening,o);
  assert.equal(ptx(saved.world,ask).duplicate,true);
  assert.deepEqual(ptx(saved.world,ask).world.numeric,completed.numeric);
  assert.throws(()=>ptx(saved.world,request(saved.world,end)),/已完成/);
  assert.throws(()=>prepareWorldOperation(w,ask),{code:'PHASE20_NOT_ACTIVE'});
  if(kind==='P1'||kind==='P2'){
   assert.equal(story.teacherDelta,null);
   assert.deepEqual(completed.numeric,before);
   assert.deepEqual(out.receipt.numericReceiptIds,[]);
   t.diagnostic(JSON.stringify({story:story.storyId,category:kind,seed,date,effects:0}));
  }else{
   const effect=completed.numeric.receipts.at(-1).pTeacherState;
   const average=storyAbilityAverage(before.evolution.world.player.abilities);
   assert.deepEqual(effect,scaledStoryStateTransition(story.teacherDelta,before.evolution.world.teacherStates,average));
   assert.equal(effect.abilityAverage,difficulty==='hard'?45:75);
   assert.deepEqual(n(completed).player.abilities,before.evolution.world.player.abilities);
   assert.equal(out.receipt.numericReceiptIds.length,1);
   t.diagnostic(JSON.stringify({story:story.storyId,category:kind,seed,date,raw:story.teacherDelta,...effect}));
  }
  return;
 }
 assert.fail('No legitimate P draw for fixed test seeds');
}
for(const [date,difficulty,kind] of [['2026-07-25','hard','P1'],['2026-08-17','easy','P2'],['2026-09-25','hard','P3'],
 ['2026-09-05','easy','P4'],['2026-10-01','easy','P5']])
 test(`${kind} uses the official draw, page completion and v3 path`,t=>pExample(date,difficulty,kind,t));
test('P3 reads the persisted ability head changed by a prior T result, not the difficulty default',async t=>{
 const {o,locked,source,started}=await fixture('2026-07-20','T1-022',75,'hard');
 const confirmed=tx(started,request(started,{type:'tg-career-confirm',storyId:locked.storyId,optionId:'A',pages:[]}),{tgSource:source}).world;
 const done=tx(confirmed,request(confirmed,{type:'tg-career-finish',storyId:locked.storyId,pages:[]}),{tgSource:source}).world;
 const adopted=ptx(done,request(done,{type:'p-adopt'})).world;
 const date='2026-09-25',day=academicAt(adopted,date,pDay(date).firstSlot);
 const draw=ptx(day,request(day,{type:'p-draw'})).world,story=pCareerHistory(draw).at(-1);
 let w=academicAt(draw,date,story.startSlot);
 for(let page=1;page<story.pageCount;page++){
  const op={type:'p-page',direction:'next',occurrenceKey:story.occurrenceKey};
  w=ptx(w,request(w,op)).world;
 }
 const before=n(w),doneP=ptx(w,request(w,{type:'p-complete',occurrenceKey:story.occurrenceKey})).world;
 const effect=doneP.numeric.receipts.at(-1).pTeacherState;
 assert.equal(effect.abilityAverage,storyAbilityAverage(n(confirmed).player.abilities));assert.notEqual(effect.abilityAverage,45);
 assert.deepEqual(effect,scaledStoryStateTransition(story.teacherDelta,before.teacherStates,effect.abilityAverage));
 assert.deepEqual(n(restoreSave(encodeSave(createSave(doneP,o))).world).teacherStates,effect.after);
 t.diagnostic(JSON.stringify({story:story.storyId,afterStory:locked.storyId,raw:story.teacherDelta,...effect}));
});
