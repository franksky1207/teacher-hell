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
import {tgCareerDay} from '../src/runtime/tg-eligibility.js';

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
 const slots=tgCareerDay(w).slots.map(s=>s.id);
 const [first,second]=proposal.selected.toSorted((a,b)=>slots.indexOf(a.slotId)-slots.indexOf(b.slotId));
 assert.notEqual(second.slotId,first.slotId,'multiple candidates need distinct carriers');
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
 const saved=restoreSave(await tab.export());assert.equal(saved.version,3);assert.equal(record(saved.world).version,6);assert.deepEqual(record(saved.world),proposal);
 assert.deepEqual(saved.world.random,w.random);assert.deepEqual(saved.world.numeric,w.numeric);
 assert.equal((await other.execute(next.request,{expectedToken:token})).duplicate,true);
 await assert.rejects(other.execute(command(w,'stale-different',[{type:'tg-career-draw'}]),{expectedToken:token}),{code:'STALE'});
 const fresh=await createStoredSession(db,1),restored=fresh.snapshot().payload.world;
 const immediate=first.slotId===restored.position.slotId;
 assert.equal(nextProgression(restored,options).status,immediate?'tg-presentation-pending':'action');
 assert.equal(tgCurrentCareerReservation(restored)?.storyId??null,immediate?first.storyId:null);
 assert.ok(!JSON.stringify(progressionContext(restored,options)).includes(second.storyId));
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
 const retired=structuredClone(saved);
 Object.assign(record(retired.world),{version:4});
 for(const key of ['provisional','allocation','unfilled'])delete record(retired.world)[key];
 assert.throws(()=>restoreSave(retired),/日鎖格式錯誤/);
 const tampered=structuredClone(saved);
 record(tampered.world).randomAfter.state^=1;
 assert.throws(()=>restoreSave(tampered),/亂數狀態不一致/);
 for(const edit of [
  d=>d.selected[1].slotId=d.selected[0].slotId,
  d=>d.selected.pop(),
  d=>d.provisional[0].legalSlotIds.pop(),
  d=>d.provisional[0].sourceSha256='0'.repeat(64),
  d=>d.provisional.push(structuredClone(d.provisional[0])),
  d=>d.allocation.rank++,
  d=>d.allocation.total++,
  d=>d.hasTWindow=!d.hasTWindow,
 ]){const bad=structuredClone(saved);edit(record(bad.world));assert.throws(()=>restoreSave(bad),/T\/G/);}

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
 // A zero-target day has identical RNG consumption in v5 and v6. Restore
 // the prior schema and verify the reader does not re-plan that old lock.
 const legacy=JSON.parse(await tab.export());
 const oldLock=record(legacy.world);oldLock.version=5;
 for(const key of ['provisional','allocation','unfilled'])delete oldLock[key];
 const oldWorld=restoreSave(legacy).world;
 assert.deepEqual(record(oldWorld),oldLock);
 assert.deepEqual(oldWorld.position,read.position);

});

test('a contextual NPC is a pinned scene slot through a v3 reload, never a new person or numerical input',async()=>{
 const {w,proposal,db,tab}=await drawFixture(9);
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

test('reservation alone never counts; the approved substantive interaction contract deduplicates and disallows invented students',async()=>{
 const {tgFormalExposureCounts,tgFormalDirection}=await import('../src/runtime/tg-career-casting.js');
 const {TG_INTERACTION_FACT}=await import('../src/runtime/student-exposure.js');
 const {tgCareerStory}=await import('../src/runtime/tg-career-catalog.js');
 const {w,tab}=await drawFixture(6);
 await tab.execute(nextProgression(w,options).request);
 const world=structuredClone(tab.snapshot().payload.world);
 const history=runtimeOf(world).history,lock=history.find(h=>h.type==='tg-career-draw');
 const booking=lock.data.selected.find(s=>s.storyId==='T1-001'),id=booking.bindings.student_a;
 assert.equal(tgFormalExposureCounts(world).size,0);
 const n=world.numeric.evolution.world;
 const expected=(n.relationships[JSON.stringify([id,world.identity.playerId])].values['5-1']+50+50+50)/4;
 assert.equal(tgFormalDirection(world,tgCareerStory('T1-001'),id),expected);
 assert.equal(tgFormalDirection(world,tgCareerStory('G0001'),id),50);
 const eventId='formal-event-fixture';
 world.events.push({id:eventId,definitionId:'formal-tg:T1-001',participantIds:[id,world.identity.playerId]});
 const fact={eventId,order:lock.order+1,occurredAt:{date:lock.at.date,slotId:booking.slotId},
  subjectIds:[id],witnessIds:[world.identity.playerId],
  data:{type:TG_INTERACTION_FACT,storyId:booking.storyId,sourceSha256:booking.sourceSha256,students:[id]}};
 const facts=runtimeOf(world).facts;
 facts.push({...fact,data:{...fact.data,type:'name-mention'}});
 assert.equal(tgFormalExposureCounts(world).size,0);
 facts.push(fact,{...fact,order:fact.order+1});
 assert.equal(tgFormalExposureCounts(world).get(id),1);
 const other=n.classroom.studentIds.find(person=>person!==id);
 facts.push({...fact,data:{...fact.data,students:[other]}});
 assert.throws(()=>tgFormalExposureCounts(world),/Illegal formal T\/G substantive interaction/);
});

test('formal day planner applies senior priority to real roster and actual G IDs without selecting anyone twice',()=>{
 const base=open('19B-fixed-2');
 const recordFor=date=>tgDrawRecord({...base,position:{...base.position,date,serviceYear:3}});
 const fall=recordFor('2028-09-04'),spring=recordFor('2029-03-05');
 assert.ok(fall.selected.some(row=>row.priorityChecked&&!row.priorityStudent),'fixed 50% miss');
 assert.ok(fall.selected.some(row=>row.priorityChecked&&row.priorityStudent),'fixed 50% hit');
 const reserved=new Set();
 for(const row of fall.selected){
  if(row.priorityStudent){
   assert.ok(base.numeric.evolution.world.classroom.studentIds.includes(row.priorityStudent));
   assert.ok(!reserved.has(row.priorityStudent));
   assert.ok(Object.values(row.bindings).includes(row.priorityStudent));
  }
  for(const id of Object.values(row.bindings))reserved.add(id);
 }
 assert.ok(spring.selected.some(row=>row.priorityStudent));
 assert.ok(spring.selected.every(row=>!row.priorityChecked||row.priorityStudent),'fixed 100%');
 assert.throws(()=>recordFor('2029-06-02'),/非正式 T\/G 日期/);
});
