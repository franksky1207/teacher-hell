import test from 'node:test';
import assert from 'node:assert/strict';
import { eventWorld } from './support/event-fixtures.js';
import { request } from './support/runtime.js';
import { academicState, academicTermStatus, checkedAcademicProjection, withDraftAcademicProjection } from '../src/runtime/academics.js';
import { runtimeOf, validateWorldState } from '../src/runtime/model.js';
import { prepareWorldOperation } from '../src/runtime/transactions.js';

const fixture=()=>{
 const w=eventWorld(74),op={...request(w,'26j-academic-open',[{type:'academic',action:'open'}]),calendarContext:{kind:'routine'}};
 return {w,next:prepareWorldOperation(w,op).world};
};

test('official prefix, actual academic suffix and a full replay have equal complete state',()=>{
 const {w,next}=fixture(),before=academicState(w),after=academicState(next);
 assert.notDeepEqual(before,after);
 const past=runtimeOf(w).history.length;
 const draft=structuredClone(w);
 withDraftAcademicProjection(draft,()=>{
  assert.deepEqual(academicState(draft),before);
  runtimeOf(draft).history.push(...structuredClone(runtimeOf(next).history.slice(past)));
  draft.random=structuredClone(next.random);
  assert.deepEqual(academicState(draft),after);
  const detached=academicState(draft);detached.terms={};
  assert.deepEqual(academicState(draft),after);
 });
});

test('prefix rewinding, replacement, order changes and attempt boundaries do not use old state',()=>{
 const {w,next}=fixture(),draft=structuredClone(next),empty=academicState(w);
 const rt=runtimeOf(draft),old=rt.history.slice(),base=runtimeOf(w).history.length;
 withDraftAcademicProjection(draft,()=>{
  assert.deepEqual(academicState(draft),academicState(next));
  const acad=old.find(h=>h.type==='academic');
  assert.throws(()=>{acad.data.input.classes[0].size++;},TypeError);
  rt.history.length=base;
  assert.deepEqual(academicState(draft),empty);
  rt.history=[...old].reverse();
  assert.deepEqual(academicState(draft),academicState({...draft}));
  rt.history=[...old];draft.identity.attemptId='attempt:another';
  draft.random.academics={kind:'audit-only'};
  assert.deepEqual(academicState(draft),academicState({...draft}));
 });
});

test('failed suffix and forged validation capabilities never become a later source',()=>{
 const {w,next}=fixture(),draft=structuredClone(next),expected=academicState(next);
 assert.throws(()=>withDraftAcademicProjection(draft,()=>{
  assert.deepEqual(academicState(draft),expected);
  const rt=runtimeOf(draft),record=structuredClone(rt.history.find(x=>x.type==='academic'));
  record.order=rt.history.length+1;record.data.input.action='invalid';
  rt.history.push(record);
  try{academicState(draft);}finally{rt.history.pop();}
 }),/ACADEMICS:/);
 withDraftAcademicProjection(draft,()=>assert.deepEqual(academicState(draft),expected));
 assert.equal(checkedAcademicProjection(next,{trusted:true}),undefined);
 const dead=validateWorldState(next,proof=>proof);
 assert.equal(checkedAcademicProjection(next,dead),undefined);
 const term=Object.keys(expected.terms)[0];
 assert.equal(academicTermStatus(next,term).publishedAt??null,null);
});
