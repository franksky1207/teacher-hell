import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createId} from '../src/contracts/foundation.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {prepareWorldOperation,prepareWorldSequence,prepareWorldSequenceWithStories} from '../src/runtime/transactions.js';
import {nextProgression,planProgression} from '../src/runtime/progression.js';
import {pendingPhase21dNarration} from '../src/runtime/phase21d-narration.js';
import {canRollPrivateTime,privateTimePending,privateTimeRequest} from '../src/runtime/private-time.js';
import {PRIVATE_TIME_SCENES,privateTimeDice,privateTimePool,privateTimeState,privateTimeTeacherDayOff,privateTimeWindow} from '../src/runtime/private-time-journal.js';
import {calendarDay,careerRange,gradeAt,SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {addDays} from '../src/calendar/civil.js';
import {pDay} from '../src/runtime/p-career.js';
import {boundaryKind,finishBeforeBoundary} from '../web/calendar-boundary-view.js';
import {createSave,encodeSave,restoreSave,saveToken,sameToken} from '../src/storage/format.js';
import {studentAppearanceOpportunity,studentAppearanceRequest,studentAppearanceState} from '../src/runtime/student-appearance.js';

const K='teacher-hell/world';
const policy={enablePCareer:true,enableTGCareer:true,enableP6:true,confirmAftercareBoundary:true};
const plan={validation:'fixed-calendar-v2',startYear:2026,calendarVersion:SENIOR_CALENDAR_VERSION,
 career:{version:2,mode:'three-year',difficulty:'normal',backgroundSeed:1},vacation:null};

async function formalNight(key,enableP29){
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
 world=(await prepareWorldSequenceWithStories(world,c=>{
  if(c.appearance?.request)return {request:c.appearance.request};
  assert.equal(c.position.date,opening.position.date,'Must not cross the first day');
  if(c.position.slotId==='private'&&c.slotComplete)return null;
  const next=planProgression(c);
  assert.ok(next.request,next.status);
  const {date}=c.position;
  const day=calendarDay(date,gradeAt(date,c.plan.startYear),c.plan.calendarVersion);
  return {request:boundaryKind(c.position,c.plan,day,next.request)==='day'?
   finishBeforeBoundary(next.request,day.slots.at(-1)):next.request};
 },{limit:45,headless:true,progressionOptions:{...policy,enableP29}})).world;
 assert.deepEqual(world.extensions[K].history.find(h=>h.type==='tg-career-draw')?.data.selected,[]);
 assert.equal(world.position.slotId,'private');
 assert.equal(canRollPrivateTime(world),true);
 return {opening,world};
}


const p23=(w,type)=>prepareWorldOperation(w,privateTimeRequest(w,type)).world;
import {equivalent} from './support/student-appearance-equivalent.js';
for(const [key,win] of [[17,false],[14,true]])test('P29 on/off same legal opening, same formal receipts, and P23 '+(win?'success with replay':'failure'),async()=>{
 let [a,b]=await Promise.all([formalNight(key,false),formalNight(key,true)]);
 if(process.env.P29_BROWSER_FIXTURES){const dir=resolve(process.env.P29_BROWSER_FIXTURES);mkdirSync(dir,{recursive:true});const bytes=encodeSave(createSave(a.world,a.opening));assert.deepEqual(restoreSave(bytes).world,a.world);writeFileSync(resolve(dir,win?'success-night.json':'failure-night.json'),bytes);}
 assert.deepEqual(a.opening,b.opening);
 assert.equal(Object.values(studentAppearanceState(b.world).counts).reduce((x,y)=>x+y,0),1);
 equivalent(a.world,b.world);
 assert.equal(canRollPrivateTime(a.world),canRollPrivateTime(b.world));
 let x=p23(a.world,'p23-roll'),y=p23(b.world,'p23-roll');
 assert.equal(privateTimeState(x).current.success,win);
 assert.deepEqual(privateTimeState(y).current.dice,privateTimeState(x).current.dice);
 assert.equal(privateTimeState(y).current.sceneId,privateTimeState(x).current.sceneId);
 for(const op of ['p23-dice-finish',...(win?['p23-confirm','p23-scene-finish','p23-replay','p23-replay-finish','p23-return']:[])]){
   x=p23(x,op);y=p23(y,op);
 }
 equivalent(x,y);
 const next=w=>prepareWorldOperation(w,nextProgression(w,policy).request).world;
 x=next(x);y=next(y);equivalent(x,y);
 assert.notEqual(x.position.date,a.world.position.date);
 assert.deepEqual(restoreSave(encodeSave(createSave(y,b.opening))).world,y);
});
