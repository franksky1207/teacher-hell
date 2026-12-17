import assert from 'node:assert/strict';
import test from 'node:test';
import {calendarDay,positionFor,SENIOR_CALENDAR_VERSION,THREE_YEAR} from '../src/calendar/calendar.js';
import {SECOND_LISTENING_DATE,SECOND_LISTENING_RELEASE} from '../src/calendar/admissions.js';
import {SECOND_LISTENING_POLICY} from '../src/academics/listening.js';
import {academicState,compileAcademic,readAdmissions,validateAcademicHistory} from '../src/runtime/academics.js';
import {nextEntranceOperations} from '../src/runtime/entrance.js';
import {runtimeOf} from '../src/runtime/model.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';

test('listening: controlled point journal uses the actual academic compiler and strict academic replay',()=>{
 // We isolate the academic journal from the 3-year game clock. The opening,
 // pupils, RNG and academic operations are real. The senior date and owners
 // stand for the chosen point, so this does not validate a full V3 world.
 const seed=118,difficulty='normal';
 const w=createIntegratedDirectOpening({seed,difficulty,subject:'英文',careerKey:'p28-directed-listening',
  taipeiDate:'2026-12-12',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 const rt=runtimeOf(w),registry=w.numeric.evolution.world.registry;
 registry.academicYear=2028;
 rt.history.length=0;rt.commits.length=0;
 const place=(date,complete=false)=>{
  const day=calendarDay(date,3,SENIOR_CALENDAR_VERSION),slotId=day.slots.at(-1).id;
  w.position=positionFor(date,slotId,2026,THREE_YEAR,SENIOR_CALENDAR_VERSION);
  if(!complete)return;
  rt.history.push({type:'slot-complete',at:{date,slotId},order:rt.history.length+1});
 };
 const append=op=>{
  const order=rt.history.length+1,id='listening-check:'+order,attemptId=w.identity.attemptId;
  const data=compileAcademic(w,op);
  rt.commits.push({attemptId,id,request:JSON.stringify({operations:[op]})});
  rt.history.push({type:'academic',order,operationId:id,attemptId,at:{date:w.position.date,slotId:w.position.slotId},data});
  w.random.academics=data.randomAfter;
  return data;
 };
 const op=node=>({type:'academic',action:'entrance',node,nodeId:node});
 place('2028-09-01');
 append({type:'academic',action:'open'});
 append({type:'academic',action:'entrance',node:'init'});
 const roster=Object.keys(academicState(w).students).sort();
 assert.equal(roster.length,40);
 place('2028-10-21',true);append(op('listening-exam'));
 place('2028-10-31',true);append(op('listening-release'));
 const before=readAdmissions(w),first=before.students[roster[0]].listening;
 assert.equal(first.published,true);
 place(SECOND_LISTENING_DATE);
 assert.throws(()=>compileAcademic(w,op('listening-exam-second')),/actual completed day/);
 place(SECOND_LISTENING_DATE,true);
 const sitting=nextEntranceOperations(w,academicState(w)).find(x=>x.node==='listening-exam-second');
 const compiled=append(sitting);
 assert.equal(compiled.input.listeningPolicy,SECOND_LISTENING_POLICY);
 assert.equal(compiled.input.sourceOrder,rt.history.at(-2).order);
 assert.deepEqual([...compiled.result.participation.listening].sort(),roster);
 assert.deepEqual(compiled.randomBefore,compiled.randomAfter);
 assert.equal(readAdmissions(w,roster[0]).listeningSecond.level,undefined);
 assert.equal(readAdmissions(w,roster[0]).listeningSecond.sealedScore,undefined);
 assert.deepEqual(readAdmissions(w,roster[0]).listening,first);
 place(SECOND_LISTENING_RELEASE,true);
 const release=nextEntranceOperations(w,academicState(w)).find(x=>x.node==='listening-release-second');
 const receipt=append(release);
 assert.equal(receipt.input.sourceOrder,rt.history.at(-2).order);
 assert.deepEqual(receipt.randomBefore,receipt.randomAfter);
 const validated=validateAcademicHistory(w,true).state;
 const reloaded=JSON.parse(JSON.stringify(w));
 assert.deepEqual(validateAcademicHistory(reloaded,true).state,validated);
 assert.equal(readAdmissions(reloaded,roster[0]).listeningSecond.published,true);
 assert.deepEqual(readAdmissions(reloaded,roster[0]).listening,first);
 assert.ok(!nextEntranceOperations(reloaded,academicState(reloaded)).some(x=>x.node==='listening-release-second'));
 for(const mutate of [
  h=>h.data.input.sourceOrder--,
  h=>h.data.input.listeningPolicy='unverified',
  h=>h.data.result.participation.listening.pop(),
 ]){
  const bad=structuredClone(reloaded);
  mutate(runtimeOf(bad).history.find(h=>h.data?.input?.node==='listening-exam-second'));
  assert.throws(()=>validateAcademicHistory(bad,true),/entrance source\/calendar|deterministic replay/);
 }
});
