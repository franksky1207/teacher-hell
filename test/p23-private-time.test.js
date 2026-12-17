import test from 'node:test';
import assert from 'node:assert/strict';
import {createId} from '../src/contracts/foundation.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {prepareWorldOperation,prepareWorldSequence} from '../src/runtime/transactions.js';
import {nextProgression,planProgression} from '../src/runtime/progression.js';
import {pendingPhase21dNarration} from '../src/runtime/phase21d-narration.js';
import {canRollPrivateTime,privateTimePending,privateTimeRequest} from '../src/runtime/private-time.js';
import {PRIVATE_TIME_SCENES,privateTimeDice,privateTimePool,privateTimeState,privateTimeTeacherDayOff,privateTimeWindow} from '../src/runtime/private-time-journal.js';
import {calendarDay,careerRange,gradeAt,SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {addDays} from '../src/calendar/civil.js';
import {pDay} from '../src/runtime/p-career.js';
import {boundaryKind,finishBeforeBoundary} from '../web/calendar-boundary-view.js';
import {createSave,encodeSave,restoreSave,saveToken,sameToken} from '../src/storage/format.js';
import {createStoredSession} from '../src/storage/session.js';

const K='teacher-hell/world';
const policy={enablePCareer:true,enableTGCareer:true,enableP6:true,confirmAftercareBoundary:true};
const plan={validation:'fixed-calendar-v2',startYear:2026,calendarVersion:SENIOR_CALENDAR_VERSION,
 career:{version:2,mode:'three-year',difficulty:'normal',backgroundSeed:1},vacation:null};

function formalNight(key){
 const seed=25025,difficulty='normal';
 const opening=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'p23-formal-fixture-'+key,abilityDraft:createDirectAbilityDraft(seed,difficulty),taipeiDate:'2026-12-17'});
 let world=opening,pending;
 assert.equal(canRollPrivateTime(opening),false);
 while((pending=pendingPhase21dNarration(world))){
  const {revision}=world.extensions[K],{attemptId,playerId}=world.identity,type='phase21d-narration-page';
  world=prepareWorldOperation(world,{id:createId('operation',[attemptId,type,String(revision)]),
   actorId:playerId,attemptId,expectedRevision:revision,calendarContext:{kind:'routine'},preconditions:[],
   operations:[{type,sourceId:pending.sourceId,page:pending.page+1}]}).world;
 }
 world=prepareWorldSequence(world,c=>{
  assert.equal(c.position.date,opening.position.date,'Must not cross the first day');
  if(c.position.slotId==='private'&&c.slotComplete)return null;
  const next=planProgression(c);
  assert.ok(next.request,next.status);
  const {date}=c.position;
  const day=calendarDay(date,gradeAt(date,c.plan.startYear),c.plan.calendarVersion);
  return boundaryKind(c.position,c.plan,day,next.request)==='day'?
   finishBeforeBoundary(next.request,day.slots.at(-1)):next.request;
 },{limit:32,progressionOptions:policy}).world;
 assert.deepEqual(world.extensions[K].history.find(h=>h.type==='tg-career-draw')?.data.selected,[]);
 assert.equal(world.position.slotId,'private');
 assert.equal(canRollPrivateTime(world),true);
 return {opening,world};
}

function p23(world,type){
 return prepareWorldOperation(world,privateTimeRequest(world,type));
}
function worldWithoutP23Delta(world){
 const clone=structuredClone(world),r=clone.extensions[K];
 delete r.privateTime; delete r.revision;
 r.history=r.history.filter(h=>h.type!=='private-time-v1');
 r.commits=r.commits.filter(c=>!c.request.includes('"type":"p23-'));
 return clone;
}

test('all three independent six-sided dice outcomes use the inclusive threshold of 13',()=>{
 const counts=new Map();
 let wins=0;
 for(let a=1;a<=6;a++)for(let b=1;b<=6;b++)for(let c=1;c<=6;c++){
  const r=privateTimeDice([a,b,c]);
  assert.equal(r.total,a+b+c);
  assert.equal(r.success,a+b+c>=13);
  wins+=Number(r.success);
  counts.set(r.total,(counts.get(r.total)??0)+1);
 }
 assert.equal(wins,56);
 assert.equal(counts.size,16);
 assert.deepEqual(privateTimeDice([6,5,1]),{dice:[6,5,1],total:12,success:false});
 assert.deepEqual(privateTimeDice([6,6,1]),{dice:[6,6,1],total:13,success:true});
 for(const bad of [[1,2],[1,2,7],[1,2,1.5],[1,'2',3]])assert.throws(()=>privateTimeDice(bad));
});

test('formal calendar puts the evening offer only after applicable final daily slots',()=>{
 const {start,end}=careerRange(2026),counts={};
 for(let date=start;date<=end;date=addDays(date,1)){
  const p=pDay(date),day=calendarDay(date,gradeAt(date,2026),SENIOR_CALENDAR_VERSION);
  const matches=day.slots.filter(s=>privateTimeWindow(plan,{date,slotId:s.id}));
  if(matches.length){
   assert.deepEqual(matches,[day.slots.at(-1)]);
   assert.ok(['private','evening'].includes(matches[0].id));
   counts[p.category]=(counts[p.category]??0)+1;
  }
 }
 assert.deepEqual(counts,{TG:550,P1:243,P3:11,P4:80});
 assert.equal(privateTimeWindow(plan,{date:'2029-01-20',slotId:'private'}),true,'GSAT P4 remains eligible from its true last home slot');
 assert.equal(privateTimeWindow(plan,{date:'2026-07-20',slotId:'early'}),false);
 assert.equal(privateTimeWindow({...plan,vacation:{}},{date:'2026-07-20',slotId:'private'}),false);
});

test('150 IDs use lowest eligible completed view layer, with four special restrictions',()=>{
 assert.equal(new Set(PRIVATE_TIME_SCENES).size,150);
 const counts=Object.fromEntries(PRIVATE_TIME_SCENES.map(id=>[id,id==='P23-02-04'?0:1]));
 for(const id of ['P23-01-09','P23-02-01'])assert.ok(privateTimePool(plan,'2026-07-20',counts).includes(id));
 assert.ok(!privateTimePool(plan,'2026-07-20',counts).includes('P23-02-04'));
 assert.deepEqual(privateTimePool(plan,'2026-12-01',counts),['P23-02-04']);
 assert.ok(privateTimePool(plan,'2027-03-31',{}).includes('P23-02-04'));
 assert.ok(!privateTimePool(plan,'2027-04-01',{}).includes('P23-02-04'));
 assert.equal(privateTimeTeacherDayOff(plan,'2026-07-24'),true);
 assert.equal(privateTimeTeacherDayOff(plan,'2026-07-20'),false);
 assert.equal(privateTimeTeacherDayOff(plan,'2029-01-19'),false,'P4 duties matter even on nominal holidays');
 assert.ok(privateTimePool(plan,'2026-07-24',{}).includes('P23-02-05'));
 assert.ok(!privateTimePool(plan,'2026-07-20',{}).includes('P23-02-05'));
 const two=Object.fromEntries(PRIVATE_TIME_SCENES.map(id=>[id,2]));
 two['P23-13-01']=1;two['P23-13-02']=1;
 assert.deepEqual(privateTimePool(plan,'2026-07-24',two,'P23-13-01'),['P23-13-02']);
 two['P23-09-03']=1;
 assert.deepEqual(privateTimePool(plan,'2026-07-24',two,'P23-13-01'),['P23-09-03']);
 two['P23-09-03']=2;two['P23-13-02']=2;
 assert.deepEqual(privateTimePool(plan,'2026-07-24',two,'P23-13-01'),['P23-13-01']);
});

const fixtures=new Map();
function fixture(key){
 if(!fixtures.has(key))fixtures.set(key,formalNight(key));
 return fixtures.get(key);
}

for(const [key,win] of [[17,false],[14,true]])test('legal first-day boundary: '+(win?'success and replay':'failure, no replay'),()=>{
 const {opening,world}=fixture(key);
 assert.deepEqual(privateTimeState(restoreSave(encodeSave(createSave(world,opening))).world).current,null);
 assert.throws(()=>prepareWorldOperation(opening,privateTimeRequest(opening,'p23-roll')),/PRIVATE_TIME/);
 const {request:leave}=nextProgression(world,policy);
 assert.notEqual(prepareWorldOperation(world,leave).world.position.date,world.position.date,'Not rolling never blocks legitimate advance');
 const q=privateTimeRequest(world,'p23-roll'),rolled=prepareWorldOperation(world,q).world;
 const dice=privateTimeState(rolled).current;
 assert.equal(dice.phase,'dice');assert.equal(dice.success,win);
 assert.equal(canRollPrivateTime(rolled),false);assert.equal(privateTimePending(rolled),true);
 assert.deepEqual(Object.keys(privateTimeState(rolled).counts),[]);
 assert.deepEqual(worldWithoutP23Delta(rolled),worldWithoutP23Delta(world));
 assert.deepEqual(privateTimeState(restoreSave(encodeSave(createSave(rolled,opening))).world).current,dice);
 const repeated=prepareWorldOperation(rolled,q);
 assert.ok(repeated.duplicate);assert.deepEqual(repeated.world,rolled);
 assert.throws(()=>p23(rolled,'p23-roll'),/PRIVATE_TIME/);
 assert.throws(()=>p23(rolled,'p23-confirm'),/PRIVATE_TIME/);
 const blocked=nextProgression(rolled,policy);
 if(blocked.request)assert.throws(()=>prepareWorldOperation(rolled,blocked.request),/PRIVATE_TIME_PENDING/);
 else assert.throws(()=>prepareWorldOperation(rolled,{...leave,id:createId('operation',[rolled.identity.attemptId,'forced-day']),expectedRevision:rolled.extensions[K].revision}),/PRIVATE_TIME_PENDING/);
 for(const change of [
  data=>{data.total++;},
  data=>{data.dice=[6,6,6];},
  data=>{data.rngAfter.state^=1;},
  data=>{data.sceneId=data.sceneId==='P23-15-10'?'P23-15-09':'P23-15-10';},
 ]){
  const tampered=structuredClone(rolled);
  change(tampered.extensions[K].history.at(-1).data);
  assert.throws(()=>createSave(tampered,opening),/private time|PRIVATE_TIME/i);
 }
 const hostile=privateTimeRequest(world,'p23-roll');
 hostile.operations[0].dice=[6,6,6];
 assert.throws(()=>prepareWorldOperation(world,hostile),/PRIVATE_TIME/);
 const combined=privateTimeRequest(world,'p23-roll');
 combined.operations.push(leave.operations[0]);
 assert.throws(()=>prepareWorldOperation(world,combined),/PRIVATE_TIME/);
 const markerless=structuredClone(rolled);delete markerless.extensions[K].privateTime;
 assert.throws(()=>createSave(markerless,opening));
 const afterDice=p23(rolled,'p23-dice-finish').world;
 assert.equal(privateTimeState(afterDice).current.phase,win?'awaiting-confirm':'failed-home');
 if(!win){
  assert.equal(dice.sceneId,null);
  assert.equal(privateTimePending(afterDice),false);
  assert.throws(()=>p23(afterDice,'p23-roll'),/PRIVATE_TIME/);
  assert.notEqual(prepareWorldOperation(afterDice,nextProgression(afterDice,policy).request).world.position.date,world.position.date);
  return;
 }
 assert.ok(PRIVATE_TIME_SCENES.includes(dice.sceneId));
 const scene=p23(afterDice,'p23-confirm').world;
 assert.equal(privateTimeState(scene).current.phase,'scene');
 assert.throws(()=>p23(scene,'p23-return'),/PRIVATE_TIME/);
 assert.deepEqual(Object.keys(privateTimeState(scene).counts),[]);
 const finished=p23(scene,'p23-scene-finish').world;
 assert.equal(privateTimeState(finished).counts[dice.sceneId],1);
 const replay=p23(finished,'p23-replay').world;
 const restored=restoreSave(encodeSave(createSave(replay,opening))).world;
 assert.equal(privateTimeState(restored).current.phase,'replay');
 assert.deepEqual(privateTimeState(restored).current.dice,dice.dice);
 assert.equal(privateTimeState(restored).current.sceneId,dice.sceneId);
 assert.throws(()=>p23(restored,'p23-scene-finish'),/PRIVATE_TIME/);
 const replayEnd=p23(restored,'p23-replay-finish').world;
 const returned=p23(replayEnd,'p23-return').world;
 assert.equal(privateTimeState(returned).counts[dice.sceneId],1);
 assert.equal(privateTimePending(returned),false);
 assert.equal(canRollPrivateTime(returned),false);
 assert.deepEqual(worldWithoutP23Delta(returned),worldWithoutP23Delta(world));
 const next=prepareWorldOperation(returned,nextProgression(returned,policy).request).world;
 assert.notEqual(next.position.date,world.position.date);
 assert.equal(privateTimeState(next).counts[dice.sceneId],1);
});

test('store failure, replay after stale tab and cross-slot isolation preserve the selected result',async()=>{
 const {opening,world}=fixture(14);
 const records=new Map();let fail=false;
 const get=slot=>structuredClone(records.get(slot)??{payload:null,token:null});
 const disk={async read(slot){return get(slot);},async write(slot,payload,expected){
  const current=get(slot);
  assert.ok(sameToken(current.token,expected),'Store CAS must use current token');
  if(fail){fail=false;throw Object.assign(Error('quota'),{code:'QUOTA'});}
  records.set(slot,{payload:structuredClone(payload),token:saveToken({payload,generation:(current.token?.generation??0)+1})});
  return get(slot);
 }};
 const a=await createStoredSession(disk,1);
 const encoded=encodeSave(createSave(world,opening));
 await a.import(encoded,{expectedToken:null,confirmed:false});
 const b=await createStoredSession(disk,1),c=await createStoredSession(disk,2),d=await createStoredSession(disk,3);
 await c.import(encoded,{expectedToken:null,confirmed:false});
 await d.import(encoded,{expectedToken:null,confirmed:false});
 const q=privateTimeRequest(world,'p23-roll'),token=a.token();
 fail=true;
 await assert.rejects(a.execute(q,{expectedToken:token}),{code:'QUOTA'});
 assert.deepEqual(a.token(),token);
 assert.equal(privateTimeState(a.snapshot().payload.world).current,null);
 const applied=await a.execute(q,{expectedToken:token});
 assert.ok(applied.committed&&!applied.duplicate);
 const replay=await b.execute(q,{expectedToken:token});
 assert.ok(replay.committed&&replay.duplicate);
 assert.deepEqual(replay.token,applied.token);
 assert.deepEqual(privateTimeState(b.snapshot().payload.world),privateTimeState(a.snapshot().payload.world));
 assert.equal(privateTimeState(c.snapshot().payload.world).current,null);
 assert.equal(privateTimeState(d.snapshot().payload.world).current,null);
});
