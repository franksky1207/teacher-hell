import assert from 'node:assert/strict';
import test from 'node:test';
import {pathToFileURL} from 'node:url';
const root=process.argv[2];
const {beginDraft,hasAppendOnlyPrefix}=await import(pathToFileURL(root+'/src/runtime/tracked-cow.js'));
const history=Object.freeze([Object.freeze({order:1}),Object.freeze({order:2})]);
const draft=h=>beginDraft({history:h}).history;

test('only the exact immutable source array can seed a draft',()=>{
 const d=draft(history);
 assert.equal(hasAppendOnlyPrefix(d,history),true);
 d.push(Object.freeze({order:3}));
 assert.equal(hasAppendOnlyPrefix(d,history),true);
 assert.equal(hasAppendOnlyPrefix(d,Object.freeze([...history])),false);
 assert.equal(hasAppendOnlyPrefix([...d],history),false);
 assert.equal(hasAppendOnlyPrefix(draft([...history]),history),false);
});
test('same-length replacement, reorder and splice cannot reuse a trusted prefix',()=>{
 for(const change of [d=>{d[0]=history[0];},d=>d.reverse(),d=>d.splice(0,1,history[0]),d=>{delete d[0];}]){
  const d=draft(history);change(d);assert.equal(hasAppendOnlyPrefix(d,history),false);
 }
});
test('truncation of even a restored length invalidates the witness',()=>{
 const d=draft(history);d.length=1;d.length=2;assert.equal(hasAppendOnlyPrefix(d,history),false);
 const warm=draft(history);warm.push({order:3});warm.length=2;
 assert.equal(hasAppendOnlyPrefix(warm,history),true);
});
const {withCompilerHistory,initializeCompilerHistory,publishCompilerHistory,firstJournalRow,lastJournalRow,journalRows,compilerJournalProjection,forkJournalMap}=
 await import(pathToFileURL(root+'/src/runtime/history-query.js'));
const freeze=x=>{
 if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x);}
 return x;
};
const K='teacher-hell/world';
const row=(id,type='school',date='2028-02-21')=>({id,type,at:{date},cursor:7,eventId:'e'});
const make=(rows,revision=1)=>freeze({identity:{careerId:'unit-c',attemptId:'unit-a'},versions:{rules:'unit'},extensions:{[K]:{plan:{calendarVersion:'cal'},revision,history:rows}}});
const rows=w=>w.extensions[K].history;
const spec=Object.freeze({create:()=>new Map(),accept:x=>x.type==='school',apply:(s,h)=>s.set('last',h.id),fork:forkJournalMap});
test('type, date, cursor and event preserve first/last order across a durable append',()=>{
 const prior=make([row('a'),row('b','p')]);initializeCompilerHistory(prior);
 const w=beginDraft(prior),next=make([...rows(prior),row('c')],2);
 const proposal=withCompilerHistory(w,prior,()=>{
  rows(w).push(row('c'));
  assert.equal(firstJournalRow(w,'school').id,'a');
  assert.equal(lastJournalRow(w,'e',h=>h.type==='school','event').id,'c');
  assert.deepEqual(journalRows(w,'2028-02-21','date').map(h=>h.id),['a','b','c']);
  assert.equal(compilerJournalProjection(w,spec).get('last'),'c');
  return {result:{duplicate:false}};
 });
 proposal.stageHistory(next);
 withCompilerHistory(beginDraft(prior),prior,()=>{assert.equal(lastJournalRow(prior,'school').id,'a');return {result:{duplicate:true}};});
 publishCompilerHistory(next);
 const draft=beginDraft(next);
 withCompilerHistory(draft,next,()=>{
  assert.equal(compilerJournalProjection(draft,spec).get('last'),'c');
  assert.equal(firstJournalRow(draft,7,()=>true,'cursor').id,'a');return {result:{duplicate:true}};
 });
});
test('failed draft reductions and rewritten old indices cannot seed trusted reads',()=>{
 const prior=make([row('original')]);initializeCompilerHistory(prior);
 const w=beginDraft(prior);
 assert.throws(()=>withCompilerHistory(w,prior,()=>{
  rows(w).push(row('discard'));
  assert.equal(compilerJournalProjection(w,spec).get('last'),'discard');throw Error('abort');
 }),/abort/);
 const retry=beginDraft(prior);
 withCompilerHistory(retry,prior,()=>{
  assert.equal(compilerJournalProjection(retry,spec).get('last'),'original');
  rows(retry)[0]=row('rewritten');
  assert.equal(compilerJournalProjection(retry,spec),null);
  assert.equal(firstJournalRow(retry,'school').id,'rewritten');return {result:{duplicate:true}};
 });
});
