import test from 'node:test';
import assert from 'node:assert/strict';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {nextProgression} from '../src/runtime/progression.js';
import {createSave,restoreSave} from '../src/storage/format.js';
import {projectNotebookTeacher,renderNotebookTeacher} from '../web/notebook-teacher.js';
import {projectPhase20Journal,renderPhase20Journal} from '../web/phase20-journal.js';
import {projectRescueHistory} from '../web/notebook-rescue.js';
import {daily,op,options,readUse,use} from './support/rescue-cards.js';
import {fiveEventDay,supplyRequest} from './support/rescue-supply.js';
import {annualRescueAward,openingRescueCards,RESCUE_CARD_KEY,rescueCardInventory} from '../src/runtime/rescue-card-state.js';
import {formalSlot} from '../src/runtime/schedule.js';
import {academicAt} from './support/senior-academic.js';

test('teacher and journal read each acknowledged card once and close the day at its saved value',()=>{
 const {opening,closed}=daily(4,1,false);
 const pending=prepareWorldOperation(closed,use(closed)).world;
 assert.deepEqual(projectRescueHistory(pending),{count:20,used:0,received:0,entries:[]});
 const once=readUse(pending);
 const twice=readUse(prepareWorldOperation(once,use(once,'掌控')).world);
 const next=prepareWorldOperation(twice,nextProgression(twice,options).request).world;
 const w=restoreSave(createSave(next,opening)).world;
 const before=JSON.stringify(w),d=projectNotebookTeacher(w);
 const last=d.daily.at(-1);
 assert.equal(last.date,closed.position.date);
 assert.equal(last.values.精神,10);
 assert.equal(last.values.掌控,7);
 assert.match(renderNotebookTeacher(d),/持有 18 張・累計使用 2 張/);
 const entries=projectPhase20Journal(w).entries.filter(e=>e.title==='使用救命卡');
 assert.deepEqual(entries.map(({date,title,result})=>({date,title,result})),d.rescue.entries);
 assert.equal(entries.length,2);
 assert.match(entries[0].result,/恢復精神/);
 assert.match(entries[1].result,/恢復掌控/);
 assert.equal(JSON.stringify(w),before);
});

test('supply reveal protects both count and journal, with no draw metadata or writes',async()=>{
 const {opening,early,closed}=await fiveEventDay();
 assert.throws(()=>academicAt(early,early.position.date,formalSlot(early).day.slots[0].id),{code:'TIME'});
 const cold=w=>restoreSave(JSON.stringify(createSave(w,opening))).world;
 const draw=supplyRequest(closed);
 const pending=cold(prepareWorldOperation(closed,draw).world);
 const retry=(w,command)=>{
  const result=prepareWorldOperation(w,command);
  assert.equal(result.duplicate,true);
  assert.deepEqual(result.world,w);
 };
 retry(pending,draw);
 const cards=projectRescueHistory(pending);
 assert.equal(cards.count,19);
 assert.equal(cards.received,0);
 const search=w=>renderPhase20Journal(projectPhase20Journal(w),{search:'小確幸'});
 assert.doesNotMatch(search(pending),/今日的小確幸/);
 const ack=op(pending,[{type:'rescue-supply-ack',resultId:rescueCardInventory(pending).supply.pending.resultId}]);
 const w=cold(prepareWorldOperation(pending,ack).world),before=JSON.stringify(w);
 retry(w,ack);
 retry(w,draw);
 const d=projectNotebookTeacher(w);
 assert.equal(d.rescue.received,1);
 assert.equal(d.rescue.count,20);
 assert.match(search(w),/獲得救命卡 1 張/);
 assert.doesNotMatch(JSON.stringify(d.rescue),/random|rotation|receiptId|resultId|finishIds/);
 assert.equal(d.rescue.entries.filter(e=>e.title==='今日的小確幸').length,1);
 assert.equal(JSON.stringify(w),before);
});

test('isolated receipt projections count neither a full annual award nor an unsuccessful supply as gains',()=>{
 const at={date:'2027-07-19'},history=[
  {type:'rescue-supply-draw',at,data:{resultId:'r',beforeCount:19,afterCount:19}},
  {type:'rescue-annual-award',at,data:annualRescueAward(19)},
  {type:'rescue-annual-award',at,data:annualRescueAward(20)}];
 const w={position:{date:'2028-07-25'},extensions:{'teacher-hell/world':{history}}};
 assert.equal(projectRescueHistory(w),null);
 w.extensions[RESCUE_CARD_KEY]=openingRescueCards();
 const d=projectRescueHistory(w);
 assert.equal(d.received,1);
 assert.match(d.entries[0].result,/未獲得/);
 assert.match(d.entries[2].result,/上限/);
});
