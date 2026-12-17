import {pendingPanelSettlement} from '../src/runtime/panel-settlement.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {pTeacherTransition,validatePTeacherDelta,zeroPOffset} from '../src/player/p-state.js';
import {pDay,pCandidates,planPDraw} from '../src/runtime/p-career.js';
import {pCareerAction,pCareerHistory,currentPCareerStory,pAllowsTG,pCareerConsumesSlot} from '../src/runtime/p-career-state.js';
import {prepareWorldOperation,forkWorldAttempt} from '../src/runtime/transactions.js';
import {createId} from '../src/contracts/foundation.js';
import {runtimeOf,restoreWorldState} from '../src/runtime/model.js';
import {deriveWorldPanel} from '../src/social/reputation.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {eventWorld,draw} from './support/event-fixtures.js';
import {academicAt} from './support/senior-academic.js';
import {nextProgression} from '../src/runtime/progression.js';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';
const opening=()=>eventWorld(74,null,null,{version:1,mode:'three-year',difficulty:'hard'});
const request=(w,op,kind='formal-event')=>({id:createId('operation',['p-career-test',String(runtimeOf(w).revision),op.type]),attemptId:w.identity.attemptId,expectedRevision:runtimeOf(w).revision,actorId:w.identity.playerId,preconditions:[],calendarContext:{kind},operations:[op]});
const write=(w,op,kind)=>prepareWorldOperation(w,request(w,op,kind)).world;
const freezeSave=(w,o)=>restoreSave(encodeSave(createSave(w,o))).world;
const p5='2026-09-24';
const play=(w,s)=>{
 for(let i=s.page+1;i<s.pageCount;i++)w=write(w,{type:'p-page',direction:'next',occurrenceKey:s.occurrenceKey});
 return w;
};
test('P raw settlement validates category before clamping exactly and laws are not TG seed codes',()=>{
 const raw={精神:4,熱忱:4,情緒:1,掌控:-1};
 const base={精神:99,熱忱:50,情緒:30,掌控:0};
 const settled=pTeacherTransition('P5',raw,base,zeroPOffset());
 assert.deepEqual(settled.after,{精神:100,熱忱:54,情緒:31,掌控:0});
 assert.deepEqual(settled.offset,{精神:1,熱忱:4,情緒:1,掌控:0});
 assert.throws(()=>validatePTeacherDelta('P1',raw),/no P story settlement/);
 assert.throws(()=>validatePTeacherDelta('P3',{精神:4,熱忱:4,情緒:0,掌控:0}),/Invalid raw/);
 assert.doesNotThrow(()=>validatePTeacherDelta('P5',{精神:4,熱忱:4,情緒:0,掌控:0}));
 assert.doesNotThrow(()=>validatePTeacherDelta('P4',{精神:2,熱忱:-1,情緒:-1,掌控:0}));
});
test('Old save remains byte-equivalent and a partially played day is not backfilled on adoption',()=>{
 const o=opening(),w=academicAt(o,'2026-07-25','afternoon'),serialized=encodeSave(createSave(w,o));
 assert.equal(encodeSave(restoreSave(serialized)),serialized);
 assert.equal(nextProgression(w).automaticP,undefined);
 assert.equal(nextProgression(w,{enablePCareer:true}).automaticP,true);
 const adopted=write(w,pCareerAction(w));
 assert.ok(pAllowsTG(adopted));
 assert.deepEqual(pCareerHistory(adopted),[]);
 assert.equal(runtimeOf(adopted).history.at(-1).data.eligibleFrom,'2026-07-26');
 assert.equal(pCareerAction(academicAt(adopted,'2026-07-26','morning')).type,'p-draw');
});
test('P1 zero narration is an effective date record with no effects; round-trip retains its rotation',()=>{
 const o=opening();
 let w=write(academicAt(o,'2026-07-25','morning'),{type:'p-adopt'});
 w=write(w,{type:'p-draw'});
 const z=pCareerHistory(w)[0];
 assert.equal(z.status,'zero');
 assert.ok(z.zeroLine);
 assert.equal(w.numeric.receipts.length,0);
 const a=freezeSave(w,o);
 assert.deepEqual(pCareerHistory(a),[z]);
 let further=academicAt(a,'2026-07-26','morning');
 further=write(further,{type:'p-draw'});
 assert.notEqual(pCareerHistory(further).at(-1).zeroLine,z.zeroLine);
});
test('Formal P5 locks one story and unique active people; saved pages, natural finish and retry no duplicate effects',()=>{
 const o=opening(),p=pDay(p5);
 const before=academicAt(o,p5,p.firstSlot),legacy=before.numeric.evolution.world;
 // A pre-project v3 save with room to exhibit P5's positive effects.
 delete legacy.teacherStates;
 before.numeric.evolution.clock.lastNaturalDate=before.position.date;
 legacy.player.current.life['7-4']=0;legacy.player.current.person['2-3']=100;
 let w=write(before,{type:'p-adopt'});
 assert.equal(pAllowsTG(w),false);
 assert.throws(()=>write(w,draw()),{code:'P_DATE_OWNERSHIP'});
 assert.throws(()=>write(w,{type:'finish-slot',completedActivityIds:[]},'routine'),{code:'P_DRAW_PENDING'});
 const tgRandom=structuredClone(w.random.events);
 w=write(w,{type:'p-draw'});
 assert.deepEqual(w.random.events,tgRandom);
 const selected=pCareerHistory(w)[0];assert.equal(selected.category,'P5');
 assert.ok(selected.storySha256.match(/^[a-f0-9]{64}$/));
 const cast=Object.values(selected.bindings),registry=w.numeric.evolution.world.registry;
 assert.ok(cast.length>0);assert.equal(new Set(cast).size,cast.length);
 assert.ok(cast.every(id=>registry.enrollments.some(e=>e.personId===id&&e.classId===registry.homeClassId&&e.until===null)));
 assert.throws(()=>write(w,{type:'p-draw'}),/本期已抽選/);
 // The fixture jumps to the selected official slot without claiming whole-career coverage.
 w=academicAt(w,p5,selected.startSlot);
 assert.equal(nextProgression(w).status,'p-story-required');
 assert.throws(()=>write(w,{type:'finish-slot',completedActivityIds:[]},'routine'),{code:'P_STORY_PENDING'});
 assert.throws(()=>write(w,{type:'p-complete',occurrenceKey:selected.occurrenceKey}),/最後一頁/);
 const turn=direction=>({type:'p-page',direction,occurrenceKey:selected.occurrenceKey});
 assert.throws(()=>write(w,turn('previous')),/頁碼/);
 const initialNumeric=structuredClone(w.numeric);
 w=write(w,turn('next'));const read=frozen();
 function frozen(){return currentPCareerStory(freezeSave(w,o));}
 assert.equal(read.page,1);assert.deepEqual(read.bindings,selected.bindings);
 assert.deepEqual(w.numeric,initialNumeric);
 w=write(w,turn('previous'));assert.equal(frozen().page,0);
 w=play(w,frozen());
 const close=request(w,{type:'p-complete',occurrenceKey:selected.occurrenceKey});
 const result=prepareWorldOperation(w,close);w=result.world;
 const effect=w.numeric.receipts.at(-1);
 assert.equal(effect.request.includes('p-teacher-state'),true);
 const displayed=deriveWorldPanel(w.numeric.evolution.world);
 assert.equal(effect.pTeacherState.version,2);
 assert.deepEqual(effect.pTeacherState.before,initialNumeric.evolution.world.teacherStates);
 for(const name of Object.keys(selected.teacherDelta))assert.equal(displayed[name],effect.pTeacherState.after[name]);
 assert.equal(currentPCareerStory(w).completed,true);
 assert.ok(pCareerConsumesSlot(w));assert.equal(prepareWorldOperation(w,close).duplicate,true);
 assert.throws(()=>write(w,close.operations[0]),/已完成/);
 const saved=freezeSave(w,o);assert.deepEqual(currentPCareerStory(saved),currentPCareerStory(w));
 const panel=pendingPanelSettlement(saved);assert.equal(panel.receiptId,effect.id);assert.ok(panel.changes.length);
 assert.throws(()=>write(saved,{type:'panel-settlement-read',receiptId:'unrelated'},'routine'),/結算尚未完成/);
 const acknowledgment=request(saved,{type:'panel-settlement-read',receiptId:effect.id},'routine');
 const readResult=prepareWorldOperation(saved,acknowledgment);
 assert.deepEqual(readResult.world.position,saved.position);assert.deepEqual(readResult.world.random,saved.random);
 assert.deepEqual(readResult.world.numeric,saved.numeric);assert.deepEqual(readResult.receipt.numericReceiptIds,[]);
 assert.equal(pendingPanelSettlement(freezeSave(readResult.world,o)),null);
 assert.ok(prepareWorldOperation(readResult.world,acknowledgment).duplicate);
 assert.throws(()=>write(readResult.world,acknowledgment.operations[0],'routine'),/已閱讀/);
 const forged=structuredClone(readResult.world);
 runtimeOf(forged).history.at(-1).data.receiptId='unrelated';
 assert.throws(()=>restoreWorldState(forged),/結算已讀/);

 const bad=structuredClone(saved);runtimeOf(bad).history.find(h=>h.type==='p-career-draw').data.plan.roleBindings.a='teacher';
 assert.throws(()=>restoreWorldState(bad),/人物綁定/);
 const badEffect=structuredClone(saved);badEffect.numeric.evolution.world.teacherStates.精神-=0.1;
 assert.throws(()=>restoreWorldState(badEffect),/transaction history/);
 const retry=forkWorldAttempt(o,{attemptId:createId('attempt',['p-career-test','retry']),seeds:{settlement:3,streams:Object.fromEntries(Object.keys(w.random).map(k=>[k,3]))}},w);
 assert.deepEqual(pCareerHistory(retry),[]);assert.equal(retry.numeric.evolution.world.pTeacherState,undefined);
 assert.notEqual(retry.identity.attemptId,w.identity.attemptId);
});


const saturday='2028-07-29';
const lunchOpening=seed=>{
 const o=opening();
 return forkWorldAttempt(o,{attemptId:createId('attempt',['p-lunch',String(seed)]),
  seeds:{settlement:3,streams:Object.fromEntries(Object.keys(o.random).map(k=>[k,3]))}});
};
function saturdayDraw(o){
 let w=academicAt(o,saturday,'morning');
 w=write(w,{type:'p-adopt'});
 const drawRequest=request(w,{type:'p-draw'});
 return {w:prepareWorldOperation(w,drawRequest).world,drawRequest};
}
for(const [seed,id] of [[97,'P4-071'],[27,'P4-090']]){
 test(id+' is persisted and runs after morning but before routine afternoon, without a new slot',()=>{
  const o=lunchOpening(seed);
  let {w,drawRequest}=saturdayDraw(o);
  const selected=pCareerHistory(w)[0];
  assert.equal(selected.storyId,id);
  assert.equal(selected.startSlot,'lunch');
  assert.equal(currentPCareerStory(w),null);
  assert.throws(()=>write(w,{type:'p-page',direction:'next',occurrenceKey:selected.occurrenceKey}),/不在本時段/);
  w=freezeSave(w);
  assert.deepEqual(pCareerHistory(w),[selected]);
  assert.equal(prepareWorldOperation(w,drawRequest).duplicate,true);
  assert.equal(pCareerAction(w),null);
  const proceed=()=>{const x=nextProgression(w);w=prepareWorldOperation(w,x.request).world;};
  proceed(); // open the academic term
  proceed(); // finish actual morning, and advance exactly once to afternoon
  assert.equal(w.position.date,saturday);
  assert.equal(w.position.slotId,'afternoon');
  assert.equal(runtimeOf(w).history.findLast(h=>h.type==='slot-complete').at.slotId,'morning');
  assert.equal(nextProgression(w).status,'p-story-required');
  assert.throws(()=>write(w,{type:'finish-slot',completedActivityIds:[]},'routine'),{code:'P_STORY_PENDING'});
  assert.throws(()=>write(w,{type:'school-action',activity:'supervise'},'routine'),{code:'P_STORY_PENDING'});
  w=write(w,{type:'p-page',direction:'next',occurrenceKey:selected.occurrenceKey});
  const cursor=runtimeOf(w).plan.cursor;
  w=freezeSave(w);
  const resumed=currentPCareerStory(w);
  assert.equal(resumed.page,1);
  assert.deepEqual(resumed.bindings,selected.bindings);
  assert.equal(resumed.storyId,id);
  w=play(w,resumed);
  const complete=request(w,{type:'p-complete',occurrenceKey:selected.occurrenceKey});
  w=prepareWorldOperation(w,complete).world;
  assert.equal(prepareWorldOperation(w,complete).duplicate,true);
  assert.equal(currentPCareerStory(w).completed,true);
  assert.equal(runtimeOf(w).plan.cursor,cursor);
  assert.equal(w.position.slotId,'afternoon');
  assert.equal(pCareerConsumesSlot(w),false);
  assert.equal(pCareerHistory(w).length,1);
  proceed(); // actual afternoon behavior is independent
  assert.equal(w.position.slotId,'private');
  assert.equal(runtimeOf(w).history.findLast(h=>h.type==='slot-complete').at.slotId,'afternoon');
  assert.equal(currentPCareerStory(w),null);
  assert.equal(pCareerAction(w),null);
  assert.equal(pCareerHistory(freezeSave(w)).length,1);
 });
}

test('P4 Saturday without a lunch draw has no extra pause; earlier v1 Saturday locks are still validated',()=>{
 const o=lunchOpening(97),{w}=saturdayDraw(o);
 const legacy=structuredClone(w);
 const row=runtimeOf(legacy).history.find(h=>h.type==='p-career-draw').data;
 row.version=1;
 row.plan=planPDraw({date:saturday,storyRows:P_CAREER_STORIES,rosterIds:row.rosterIds,random:row.randomBefore,legacySaturday:true});
 assert.equal(row.plan.storyId,'P4-075');
 assert.equal(row.plan.interlude,undefined);
 assert.deepEqual(pCareerHistory(freezeSave(legacy)),pCareerHistory(legacy));
 const invalid=structuredClone(legacy);
 runtimeOf(invalid).history.find(h=>h.type==='p-career-draw').data.version=2;
 assert.throws(()=>restoreWorldState(invalid),/版本/);
 const zeroOpening=lunchOpening(0);
 let zero=saturdayDraw(zeroOpening).w;
 assert.equal(pCareerHistory(zero)[0].status,'zero');
 for(let i=0;i<2;i++)zero=prepareWorldOperation(zero,nextProgression(zero).request).world;
 assert.equal(zero.position.slotId,'afternoon');
 assert.equal(currentPCareerStory(zero),null);
 assert.equal(nextProgression(zero).status,'action');
 assert.equal(pCareerHistory(freezeSave(zero)).length,1);
});

test('P-26: unchanged activity IDs select the same authored P5 pools on the new calendar only',()=>{
 const roster=Array.from({length:40},(_,i)=>'student:'+i);
 for(const [date,year,grade,storyIds] of [
  ['2026-09-24',2026,1,['P5-001','P5-002','P5-003']],
  ['2027-09-27',2027,2,['P5-040','P5-041','P5-042']],
  ['2028-09-27',2028,3,['P5-082','P5-083','P5-084']],
 ]){
  const day=pDay(date);
  assert.equal(day.category,'P5');assert.equal(day.grade,grade);
  assert.equal(day.poolRef,year+':autumn:teachers-day:123');
  assert.deepEqual(day.activitySlots,['p6','p7']);
  const rows=pCandidates(day,P_CAREER_STORIES,[],roster);
  assert.deepEqual(rows.map(x=>x.story.id),storyIds);
  assert.ok(rows.every(x=>x.slots.join(',')==='p6,p7'));
 }
 for(const oldDate of ['2026-10-01','2027-09-30']){
  const day=pDay(oldDate);
  assert.equal(day.category,'TG');
  assert.ok(!pCandidates(day,P_CAREER_STORIES,[],roster).length);
 }
});
