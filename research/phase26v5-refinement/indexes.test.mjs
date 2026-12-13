import test from 'node:test';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
const root=process.argv[2];
const {beginDraft,finishDraft}=await import(pathToFileURL(root+'/src/runtime/tracked-cow.js'));
const {indexedExposureFacts,initializeCompilerHistory,withCompilerHistory,publishCompilerHistory}=
 await import(pathToFileURL(root+'/src/runtime/history-query.js'));
const {pendingPanelSettlement}=await import(pathToFileURL(root+'/src/runtime/panel-settlement.js'));
const {ABILITY_NAMES,STATE_NAMES}=await import(pathToFileURL(root+'/src/player/panel.js'));
const K='teacher-hell/world',rt=w=>w.extensions[K],frozen=x=>{
 if(x&&typeof x==='object'&&!Object.isFrozen(x)){Object.values(x).forEach(frozen);Object.freeze(x);}return x;
};
const mk=(history=[],facts=[],receipts=[])=>frozen({identity:{careerId:'test',attemptId:'a'},versions:{rules:'test'},events:[],numeric:{receipts},
 extensions:{[K]:{plan:{calendarVersion:'test'},history,facts,stages:[],effects:[],knowledge:[],claims:[]}}});
const withDraft=(w,prior,fn)=>withCompilerHistory(w,prior,()=>{fn();return {result:{duplicate:false}};});
const fact=(id,type='tg-substantive-interaction')=>({id,data:{type}});
const h=(order,type,id,extra={})=>({order,type,attemptId:'a',data:{receiptId:id,...extra}});
const start=Object.fromEntries([...ABILITY_NAMES,...STATE_NAMES].map(k=>[k,50]));
const end={...start,[STATE_NAMES[0]]:60};
test('formal facts preserve ordered live values, handle type changes and isolate failed drafts',()=>{
 const prior=mk([], [fact('a','other'),fact('b'),fact('c','other')]);initializeCompilerHistory(prior);
 const draft=beginDraft(prior), ids=w=>indexedExposureFacts(w)?.map(x=>x.id);
 const p=withDraft(draft,prior,()=>{
  assert.deepEqual(ids(draft),['b']);
  rt(draft).facts[0].data.type='tg-substantive-interaction';
  rt(draft).facts[1].data.type='other';
  rt(draft).facts.push(fact('d'));
  assert.deepEqual(ids(draft),['a','d']);
 });
 const next=frozen(finishDraft(draft));p.stageHistory(next);
 const other=beginDraft(prior);withDraft(other,prior,()=>assert.deepEqual(ids(other),['b']));
 publishCompilerHistory(next);
 const live=beginDraft(next);withDraft(live,next,()=>{
  assert.deepEqual(ids(live),['a','d']);
  rt(live).facts.length=0;assert.equal(indexedExposureFacts(live),null);
 });
});
test('panel keeps original order, late receipt, consumed marks and no failed publication',()=>{
 const first=h(1,'p-career-complete','p'),second=h(2,'panel-settlement-record','s',{before:start,after:end});
 const prior=mk([first,second]);initializeCompilerHistory(prior);
 const d=beginDraft(prior);
 const p=withDraft(d,prior,()=>{
  assert.equal(pendingPanelSettlement(d).receiptId,'s');
  d.numeric.receipts.push({id:'p',pTeacherState:{before:start,after:end}});
  assert.equal(pendingPanelSettlement(d).receiptId,'p');
  rt(d).history.push(h(3,'panel-settlement-read','p'));
  assert.equal(pendingPanelSettlement(d).receiptId,'s');
 });
 const next=frozen(finishDraft(d));p.stageHistory(next);
 const retry=beginDraft(prior);withDraft(retry,prior,()=>assert.equal(pendingPanelSettlement(retry).receiptId,'s'));
 publishCompilerHistory(next);
 const live=beginDraft(next);withDraft(live,next,()=>{
  assert.equal(pendingPanelSettlement(live).receiptId,'s');
  rt(live).history.push(h(4,'panel-settlement-read','s'));
  assert.equal(pendingPanelSettlement(live),null);
 });
});
