import test from 'node:test';
import assert from 'node:assert/strict';
import {createCandidate} from '../src/player/creation.js';
import {createCareerOpening} from '../src/runtime/opening.js';
import {runtimeOf,WorldError} from '../src/runtime/model.js';
import {nextProgression,progressionContext} from '../src/runtime/progression.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {tgDrawRecord,tgCurrentCareerReservation} from '../src/runtime/tg-career-state.js';
import {sameToken,saveToken,restoreSave} from '../src/storage/format.js';
import {createStoredSession} from '../src/storage/session.js';

const open=key=>createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),
 seed:75,taipeiDate:'2026-11-06',difficulty:'normal',subject:'國文',careerKey:key});
const record=w=>runtimeOf(w).history.find(h=>h.type==='tg-career-draw')?.data;
const options={enableTGCareer:true};
function memory(){
 const slots=new Map();let gen=0,fail=false;
 return {failNext(){fail=true;},async read(slot){return structuredClone(slots.get(slot)??{token:null,payload:null});},
  async write(slot,payload,expected){
   if(!sameToken((await this.read(slot)).token,expected))throw new WorldError('STALE','Slot replaced');
   if(fail){fail=false;throw Error('quota');}
   const row={payload,token:saveToken({payload,generation:++gen})};slots.set(slot,structuredClone(row));return structuredClone(row);
  }};
}
function command(w,tag,operations,kind='formal-event'){
 return {id:'operation:'+JSON.stringify([tag]),attemptId:w.identity.attemptId,expectedRevision:runtimeOf(w).revision,
   actorId:w.identity.playerId,preconditions:[],calendarContext:{kind},operations};
}
async function drawFixture(key){
 const base=open('19B-fixed-'+key),db=memory(),tab=await createStoredSession(db,1);
 await tab.initialize(base);
 const setup=nextProgression(base,options);
 if(!setup.automaticTG)await tab.execute(setup.request);
 const w=tab.snapshot().payload.world;
 return {w,proposal:tgDrawRecord(w),db,tab};
}

test('formal draw is atomic; failed write, reopened page and competing writes cannot reroll',async()=>{
 // The broadened pool can use the initial carrier. At least one of
 // the multiple locked reservations must remain future-only.
 const {w,proposal,db,tab}=await drawFixture(2);
 assert.ok(proposal.selected.length>=2,'fixture must lock multiple authentic candidates');
 const first=proposal.selected[0];
 assert.notEqual(proposal.selected[1].slotId,first.slotId,'multiple candidates need distinct carriers');
 const other=await createStoredSession(db,1),token=tab.snapshot().token;
 const next=nextProgression(w,options);
 assert.equal(next.automaticTG,true);
 assert.deepEqual(next.request.operations,[{type:'tg-career-draw'}]);
 const beforeDraw=JSON.stringify(progressionContext(w,options));
 assert.doesNotMatch(beforeDraw,/randomBefore|target/);
 for(const story of proposal.selected)assert.ok(!beforeDraw.includes(story.storyId));
 db.failNext();
 await assert.rejects(tab.execute(next.request,{expectedToken:token}),/quota/);
 assert.deepEqual(tab.snapshot(),await db.read(1));assert.equal(record(tab.snapshot().payload.world),undefined);
 const ok=await tab.execute(next.request,{expectedToken:token});assert.equal(ok.committed,true);
 const saved=restoreSave(await tab.export());assert.equal(saved.version,3);assert.equal(record(saved.world).version,4);assert.deepEqual(record(saved.world),proposal);
 assert.deepEqual(saved.world.random,w.random);assert.deepEqual(saved.world.numeric,w.numeric);
 assert.equal((await other.execute(next.request,{expectedToken:token})).duplicate,true);
 await assert.rejects(other.execute(command(w,'stale-different',[{type:'tg-career-draw'}]),{expectedToken:token}),{code:'STALE'});
 const fresh=await createStoredSession(db,1),restored=fresh.snapshot().payload.world;
 const immediate=first.slotId===restored.position.slotId;
 assert.equal(nextProgression(restored,options).status,immediate?'tg-presentation-pending':'action');
 assert.equal(tgCurrentCareerReservation(restored)?.storyId??null,immediate?first.storyId:null);
 assert.ok(!JSON.stringify(progressionContext(restored,options)).includes(proposal.selected[1].storyId));
 assert.throws(()=>prepareWorldOperation(restored,command(restored,'invalid-redraw',[{type:'tg-career-draw'}])),/不重新抽選/);
 let due=restored;
 for(let i=0;i<12&&due.position.slotId!==first.slotId;i++){
  await fresh.execute(nextProgression(due,options).request);due=fresh.snapshot().payload.world;
 }
 assert.equal(due.position.slotId,first.slotId);
 assert.equal(nextProgression(due,options).status,'tg-presentation-pending');
 const dueStory=tgCurrentCareerReservation(due);
 assert.equal(dueStory.storyId,first.storyId);assert.deepEqual(dueStory.bindings,first.bindings);
 assert.throws(()=>prepareWorldOperation(due,command(due,'invalid-skip',[{type:'finish-slot',completedActivityIds:[]}],'routine')),{code:'TG_PRESENTATION_PENDING'});
 assert.deepEqual(record(fresh.snapshot().payload.world),proposal);
 // The policy version changes new plans, not the world save version or
 // replay of already locked journal data.
 const legacy=structuredClone(saved);
 for(const version of [1,2,3]){
  record(legacy.world).version=version;
  assert.deepEqual(record(restoreSave(legacy).world),{...proposal,version});
 }
 const tampered=structuredClone(saved);
 record(tampered.world).randomAfter.state^=1;
 assert.throws(()=>restoreSave(tampered),/亂數狀態不一致/);
});

test('fixed zero-target draw persists no event or result, and routine time is still saved',async()=>{
 const {w,proposal,db,tab}=await drawFixture(1);
 assert.equal(proposal.target,0);await tab.execute(nextProgression(w,options).request);
 let current=tab.snapshot().payload.world;
 assert.equal(record(current).zero,0);assert.deepEqual(record(current).selected,[]);
 assert.equal(current.position.slotId,'early');
 for(let i=0;i<4&&current.position.slotId==='early';i++){
  await tab.execute(nextProgression(current,options).request);
  current=tab.snapshot().payload.world;
 }
 const read=(await createStoredSession(db,1)).snapshot().payload.world;
 assert.notEqual(read.position.slotId,'early');
 assert.deepEqual(read.position,current.position);assert.deepEqual(record(read),record(current));
 assert.equal(runtimeOf(read).history.filter(h=>h.type==='tg-career-draw').length,1);
});

test('a contextual NPC is a pinned scene slot through a v3 reload, never a new person or numerical input',async()=>{
 const {w,proposal,db,tab}=await drawFixture(7);
 const event=proposal.selected.find(row=>Object.values(row.bindings).some(id=>id.startsWith('tg-local:')));
 assert.ok(event,'fixture must lock an official story with a contextual NPC');
 const [key,local]=Object.entries(event.bindings).find(([,id])=>id.startsWith('tg-local:'));
 assert.equal(local,`tg-local:${event.storyId}:${key}`);
 assert.ok(Object.values(event.bindings).some(id=>w.numeric.evolution.world.people[id]?.kind==='student'));
 assert.equal(Object.hasOwn(w.numeric.evolution.world.people,local),false);
 await tab.execute(nextProgression(w,options).request);
 const roundTrip=restoreSave(await tab.export()).world;
 const fresh=await createStoredSession(db,1);
 const reopened=fresh.snapshot().payload.world;
 assert.deepEqual(record(roundTrip),proposal);
 assert.deepEqual(record(reopened),proposal);
 for(const saved of [roundTrip,reopened]){
  assert.deepEqual(saved.numeric,w.numeric);
  assert.deepEqual(saved.random,w.random);
  for(const field of ['facts','knowledge','disclosures'])assert.deepEqual(runtimeOf(saved)[field],runtimeOf(w)[field]);
  assert.equal(Object.hasOwn(saved.numeric.evolution.world.people,local),false);
 }
 let due=reopened;
 for(let i=0;i<12&&due.position.slotId!==event.slotId;i++){
  await fresh.execute(nextProgression(due,options).request);
  due=fresh.snapshot().payload.world;
 }
 assert.equal(due.position.slotId,event.slotId);
 assert.deepEqual(tgCurrentCareerReservation(due)?.bindings,event.bindings);
 assert.equal(nextProgression(due,options).status,'tg-presentation-pending');
});
