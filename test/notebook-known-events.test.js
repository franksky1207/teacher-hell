import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {planProgression} from '../src/runtime/progression.js';
import {prepareWorldOperation,prepareWorldSequenceWithStories} from '../src/runtime/transactions.js';
import {pendingPhase21dNarration} from '../src/runtime/phase21d-narration.js';
import {createId} from '../src/contracts/foundation.js';
import {readPlayerView} from '../src/runtime/views.js';
import {pDay} from '../src/runtime/p-career.js';
import {pCareerHistory} from '../src/runtime/p-career-state.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {sourceFor} from '../simulation/phase21d-source.mjs';
import {renderNotebookPPresentedRoles,presentedRoles} from '../scripts/generate-notebook-p-presented-roles.mjs';
import {projectNotebookKnownEvents} from '../web/notebook-known-events.js';
import {projectPhase20People,renderPhase20PersonDetails} from '../web/phase20-people.js';
import {projectPhase20Journal,renderPhase20Journal} from '../web/phase20-journal.js';
import {eventWorld} from './support/event-fixtures.js';
import {academicAt} from './support/senior-academic.js';

const key='teacher-hell/world';
const title='冷氣再冷一點！有人卻在發抖';
const policy={enablePCareer:true,enableTGCareer:true,enableP6:true,confirmAftercareBoundary:true};
const formal='formal-event';
const q=(c,op,kind='routine')=>({id:createId('operation',[c.identity.attemptId,op.type,String(c.revision)]),
 actorId:c.identity.playerId,attemptId:c.identity.attemptId,expectedRevision:c.revision,calendarContext:{kind},preconditions:[],operations:[op]});

let tFixture;
async function formalT(){
 if(tFixture)return tFixture;
 const seed=25025,difficulty='normal';
 const opening=createIntegratedDirectOpening({seed,difficulty,careerKey:'nb-events-0',subject:'國文',taipeiDate:'2026-12-16',
  teacherName:{surname:'許',givenName:'知禾'},abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 let world=opening,stage=0,steps=0,confirmed=null,bindings;
 for(let turn=0;turn<22&&stage<2;turn++){
  const narration=pendingPhase21dNarration(world);let count=0,stop=false;
  const result=await prepareWorldSequenceWithStories(world,async c=>{
   if((narration&&count)||stop||c.position.date!=='2026-07-20')return null;
   count++;steps++;
   if(narration)return {request:q(c,{type:'phase21d-narration-page',sourceId:narration.sourceId,page:narration.page+1})};
   if(c.panelReceiptId)return {request:q(c,{type:'panel-settlement-read',receiptId:c.panelReceiptId})};
   if(c.tg?.blocked){
    const r=c.reservation,{source,claims}=await sourceFor(r),storyId=r.storyId,st=c.tgStatus;
    const op=!st.started?{type:'tg-career-start',storyId}:!st.confirmed?
     {type:'tg-career-confirm',storyId,optionId:'A',pages:claims('opening',r)}:
     {type:'tg-career-finish',storyId,pages:claims(st.confirmed.resultId,r)};
    if(storyId==='T1-006'&&st.started){stop=true;bindings=r.bindings;stage++;}
    return {request:q(c,op,formal),source};
   }
   const next=planProgression(c);assert.ok(next.request,next.status);
   return {request:next.request};
  },{headless:true,progressionOptions:policy,limit:80});
  world=result.world;
  if(stage===1&&!confirmed)confirmed=world;
 }
 assert.equal(stage,2);
 assert.equal(world.position.date,'2026-07-20');assert.equal(world.position.slotId,'p3');
 assert.equal(steps,19);
 const finish=world.extensions[key].history.find(h=>h.type==='tg-career-finish'&&h.data.storyId==='T1-006');
 return tFixture={world,opening,confirmed,bindings,eventKey:'tg:'+finish.eventId,eventId:finish.eventId};
}

test('T1-006: one completed known event appears for both actual actors, not before finish or by text name',async()=>{
 const {world,opening,confirmed,bindings,eventKey}=await formalT(),ids=new Set(Object.values(bindings));
 assert.equal(projectPhase20Journal(confirmed).entries.some(x=>x.title===title),false);
 for(const p of projectPhase20People(confirmed).people)
  assert.ok(!p.recentKnown.some(x=>x.eventKey===eventKey));
 const serialized=encodeSave(createSave(world,opening));
 for(const w of [world,restoreSave(serialized).world]){
  const journal=projectPhase20Journal(w),matches=journal.entries.filter(e=>e.eventKey===eventKey);
  assert.equal(matches.length,1);assert.equal(matches[0].title,title);
  assert.ok(matches[0].choice&&matches[0].result);
  assert.deepEqual(new Set(matches[0].people.map(p=>p.id)),ids);
  const view=projectPhase20People(w);
  for(const id of ids){
   const p=view.people.find(p=>p.id===id);
   assert.equal(p.recentKnown.filter(e=>e.eventKey===eventKey).length,1);
   assert.equal(p.recentKnown.find(e=>e.eventKey===eventKey).description,matches[0].result);
   assert.match(renderPhase20PersonDetails(view,{selectedId:id}),/notebook-person-event:tg:/);
  }
 }
 assert.equal(encodeSave(createSave(world,opening)),serialized);
});

test('Bound alone, private or future facts, duplicate exposure and choice text cannot leak actor identity or outcome',async()=>{
 // Synthetic projection delta over a legal completed fixture; not written or accepted as V3.
 const {world,eventId,eventKey,bindings}=await formalT(),w=structuredClone(world),known=readPlayerView(world);
 const p=w.identity.playerId,keeper=bindings.student_a,silent=bindings.student_b,history=w.extensions[key];
 const outsider=Object.keys(w.numeric.evolution.world.registry.profiles).find(id=>id!==p&&id!==keeper&&id!==silent);
 const direct=history.facts.find(f=>f.eventId===eventId&&f.data.students?.includes(keeper));
 const hidden=history.facts.find(f=>f.eventId===eventId&&f.data.students?.includes(silent));
 hidden.witnessIds=[];hidden.description='hidden-identity';
 const result=history.facts.find(f=>f.eventId===eventId&&f.data.type==='tg-formal-outcome');
 result.witnessIds=[];result.description='hidden-outcome';
 history.facts.push({...direct,id:'duplicate',data:{...direct.data,students:[keeper,outsider]},
  subjectIds:[keeper,outsider]},{...hidden,id:'future',witnessIds:[p],occurredAt:{...hidden.occurredAt,date:'2026-07-21'}},
  {...hidden,id:'known-mention',data:{type:'observation'},description:'A name in an observation is not a presented participant'});
 known.facts.push({id:'known-mention',subjectIds:[silent],learnedAt:{date:'2026-07-20'}});
 const rows=projectNotebookKnownEvents(w,known);
 const e=rows.rows.find(x=>x.eventKey===eventKey);
 assert.deepEqual(e.people.map(x=>x.id),[keeper]);
 assert.equal(rows.byActor.get(keeper).filter(x=>x.eventKey===eventKey).length,1);
 assert.equal(e.result,null);assert.deepEqual(e.changes,[]);
 assert.ok(!JSON.stringify(rows.rows).includes('hidden-outcome'));
 assert.ok(!JSON.stringify(rows.rows).includes('hidden-identity'));
});

test('P5-002: actor from pinned authored speaking page and completed occurrence, including V3 re-read',()=>{
 const opening=eventWorld(74,null,null,{version:1,mode:'three-year',difficulty:'hard'}),date='2026-09-24';
 const op=(w,operation)=>prepareWorldOperation(w,q({revision:w.extensions[key].revision,identity:w.identity},operation,formal)).world;
 let w=academicAt(opening,date,pDay(date).firstSlot),old=w.numeric.evolution.world;
 delete old.teacherStates;w.numeric.evolution.clock.lastNaturalDate=w.position.date;
 old.player.current.life['7-4']=0;old.player.current.person['2-3']=100;
 w=op(op(w,{type:'p-adopt'}),{type:'p-draw'});
 const story=pCareerHistory(w)[0];assert.equal(story.storyId,'P5-002');
 const eventKey='p:'+story.occurrenceKey, id=story.bindings.a;
 assert.equal(projectPhase20Journal(w).entries.some(e=>e.eventKey===eventKey),false);
 w=academicAt(w,date,story.startSlot);
 for(let i=1;i<story.pageCount;i++)w=op(w,{type:'p-page',direction:'next',occurrenceKey:story.occurrenceKey});
 assert.equal(projectPhase20Journal(w).entries.some(e=>e.eventKey===eventKey),false);
 w=op(w,{type:'p-complete',occurrenceKey:story.occurrenceKey});
 for(const state of [w,restoreSave(encodeSave(createSave(w,opening))).world]){
  const rows=projectPhase20Journal(state).entries.filter(e=>e.eventKey===eventKey);
  assert.equal(rows.length,1);assert.equal(rows[0].result,null);assert.equal(rows[0].choice,null);
  assert.deepEqual(rows[0].people.map(x=>x.id),[id]);
  assert.equal(projectPhase20People(state).people.find(p=>p.id===id).recentKnown[0].eventKey,eventKey);
 }
});

test('P proof is regenerated from all 618 original digests; unused, silent and inferred roles do not qualify',()=>{
 assert.equal(renderNotebookPPresentedRoles(),readFileSync(new URL('../web/notebook-p-presented-roles.generated.js',import.meta.url),'utf8'));
 const art={kind:'student'};
 assert.deepEqual(presentedRoles({participants:{a:{art},b:{art},c:{art}},pages:[
  {speaker:null,text:'無人說話。',enter:['a']},
  {speaker:'b',text:'已公開訊息',presentation:'chat'},
  {speaker:'c',text:'   ',presentation:'email'},
 ]}),['b']);
});

test('Same-name actors and exact occurrence filter use IDs; clearing exact event is explicit',()=>{
 const row=(title,eventKey,id,order)=>({title,eventKey,date:'2026-07-20',term:'測試學期',order,
  people:[{id,name:'同名測試'}],changes:[]});
 const data={today:'2026-07-20',entries:[row('甲的事件','tg:x','a',3),row('乙的事件','p:y','b',2),row('甲另件','p:z','a',1)]};
 const personal=renderPhase20Journal(data,{personId:'a'});
 assert.match(personal,/甲的事件/);assert.match(personal,/甲另件/);assert.doesNotMatch(personal,/乙的事件/);
 assert.match(personal,/value="a" selected>同名測試（同名 1）/);
 assert.match(personal,/value="b">同名測試（同名 2）/);
 const exact=renderPhase20Journal(data,{personId:'a',eventKey:'p:z'});
 assert.match(exact,/甲另件/);assert.doesNotMatch(exact,/甲的事件|乙的事件/);
 assert.match(exact,/notebook-clear-event-filter/);
 assert.doesNotMatch(renderPhase20Journal(data,{personId:'b',eventKey:'p:z'}),/甲另件/);
});
