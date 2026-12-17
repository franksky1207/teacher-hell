import test from 'node:test';
import assert from 'node:assert/strict';
import { DEMO_STORY,validateStory,validateStoryReference } from '../src/runtime/story-content.js';
import { readStory,storyState,validateStoryHistory } from '../src/runtime/story.js';
import { runtimeOf,restoreWorldState } from '../src/runtime/model.js';
import { readPlayerView } from '../src/runtime/views.js';
import { prepareWorldOperation } from '../src/runtime/transactions.js';
import { beginDemo,apply,storyAction,storyRequest,advanceDemo,completeRoute } from './support/story-scenario.js';
const clone=x=>structuredClone(x);
const invalid=edit=>{const c=clone(DEMO_STORY);edit(c);assert.throws(()=>validateStory(c));};
const last=()=>{let {world:w,eventId}=beginDemo();while(readStory(w,eventId).canNext)w=apply(w,[storyAction(eventId,'next')]);return {w,eventId};};
const decide=(w,eventId,id)=>{w=apply(w,[storyAction(eventId,'select',id)]);return apply(w,[storyAction(eventId,'confirm')]);};
test('story: page boundaries, positions and legal last-page choices',()=>{let {world:w,eventId}=beginDemo();assert.equal(readStory(w,eventId).canPrevious,false);assert.throws(()=>apply(w,[storyAction(eventId,'previous')]));assert.throws(()=>apply(w,[storyAction(eventId,'select','listen')]));w=apply(w,[storyAction(eventId,'next')]);assert.equal(readStory(w,eventId).page.cast.length,1);w=apply(w,[storyAction(eventId,'previous')]);assert.equal(readStory(w,eventId).pageIndex,0);while(readStory(w,eventId).canNext)w=apply(w,[storyAction(eventId,'next')]);assert.equal(readStory(w,eventId).choices.length,4);assert.throws(()=>apply(w,[storyAction(eventId,'next')]));});
test('story: select/cancel/reselect persist without consequences or random consumption',()=>{let {w,eventId}=last();const before=clone(w);w=apply(w,[storyAction(eventId,'select','listen')]);w=restoreWorldState(JSON.stringify(w));assert.equal(readStory(w,eventId).confirmation.optionId,'listen');w=apply(w,[storyAction(eventId,'cancel')]);w=apply(w,[storyAction(eventId,'select','angry')]);assert.deepEqual(w.numeric,before.numeric);assert.deepEqual(w.random,before.random);assert.deepEqual(runtimeOf(w).facts,runtimeOf(before).facts);assert.equal(readStory(w,eventId).confirmation.optionId,'angry');});
test('story: confirmation deduplication, N6, causal facts and atomic rollback',()=>{let {w,eventId}=last();assert.throws(()=>apply(w,[storyAction(eventId,'confirm')]));w=apply(w,[storyAction(eventId,'select','listen')]);const q=storyRequest(w,[storyAction(eventId,'confirm')]);const saved=clone(w);assert.throws(()=>prepareWorldOperation(w,{...q,operations:[...q.operations,{type:'bad-operation'}]}));assert.deepEqual(w,saved);w=prepareWorldOperation(w,q).world;assert.equal(w.numeric.receipts.length,1);assert.equal(prepareWorldOperation(w,q).duplicate,true);assert.throws(()=>apply(w,[storyAction(eventId,'confirm')]));assert.equal(runtimeOf(w).facts.length,2);assert.equal(w.events[0].results.length,1);assert.equal(runtimeOf(w).history.filter(h=>h.type==='event-exposure').length,1);});
test('story: due continuation blocks time and never draws a second event',()=>{let {w,eventId}=last();w=decide(w,eventId,'listen');w=apply(w,[storyAction(eventId,'finish')]);assert.throws(()=>apply(w,[storyAction(eventId,'resume')]));const reserved=runtimeOf(w).history.filter(h=>h.type==='event-selection').length;while(!readStory(w,eventId).canResume)w=advanceDemo(w);assert.throws(()=>advanceDemo(w));w=apply(w,[storyAction(eventId,'resume')]);assert.equal(runtimeOf(w).history.filter(h=>h.type==='event-selection').length,reserved);assert.equal(storyState(w,eventId).stage,'listen');});
test('story: low level stage/fact/choice/lifecycle injection rejected',()=>{const {world:w,eventId}=beginDemo();for(const type of ['stage','fact','confirm-choice','event-lifecycle'])assert.throws(()=>apply(w,[{type,eventId}]));assert.throws(()=>advanceDemo(w));});
test('story: illegal choice rejected without mutation',()=>{const {w,eventId}=last(),before=clone(w);assert.throws(()=>apply(w,[storyAction(eventId,'select','nonexistent')]));assert.deepEqual(w,before);});
test('story: unreachable stage and cycles rejected',()=>{invalid(c=>c.stages.push({...clone(c.stages[1]),id:'orphan'}));invalid(c=>c.stages[1].choices[0].outcome.next.stage='opening');});
test('story: all branches have valid successors and bounded waits',()=>{invalid(c=>c.stages[0].choices[0].outcome.next.stage='missing');invalid(c=>c.stages[0].choices[0].outcome.next.afterDays=-1);invalid(c=>c.stages[1].choices[0].outcome.next.afterDays=1);});
test('17-B: exactly four choices and 1–2 meaningful emotional markers',()=>{invalid(c=>c.stages[0].choices=c.stages[0].choices.slice(0,2));invalid(c=>c.stages[0].choices=c.stages[0].choices.slice(0,3));invalid(c=>c.stages[0].choices.push(structuredClone(c.stages[0].choices[0])));invalid(c=>c.stages[0].choices.forEach(o=>o.emotional=false));invalid(c=>c.stages[0].choices.forEach(o=>o.emotional=true));invalid(c=>c.stages[0].choices[1].id='listen');});
test('story: empty ready assets, missing versions and engineering publication rejected',()=>{invalid(c=>c.stages[0].pages=[]);invalid(c=>c.status='ready');assert.throws(()=>validateStoryReference({id:DEMO_STORY.definitionId,topicId:DEMO_STORY.topicId,content:{resourceId:DEMO_STORY.resourceId,version:'missing',status:'ready'}}));});
test('story: speaker/cast/order/presentation and numeric/history references checked',()=>{invalid(c=>c.stages[0].pages[0].speaker='unknown');invalid(c=>c.stages[0].pages[1].cast.push(clone(c.stages[0].pages[1].cast[0])));invalid(c=>c.stages[0].pages[0].order=2);invalid(c=>c.stages[0].pages[0].presentation='video');invalid(c=>c.stages[0].choices[0].outcome.changes[0].code='99-1');invalid(c=>c.stages[0].choices[0].outcome.historyCodes=['bad']);});
test('story: resources immutable and hidden output fields rejected',()=>{assert.throws(()=>{DEMO_STORY.version='changed';});invalid(c=>c.stages[0].pages[0].hidden={npc:100});});
test('story: restored stage and outcome tampering rejected',()=>{const {world,eventId}=beginDemo();const w=clone(world);w.events[0].stageId='stage:illegal';assert.throws(()=>restoreWorldState(w));const t=clone(world);runtimeOf(t).history.find(h=>h.type==='story').data.state.page=99;assert.throws(()=>restoreWorldState(t));assert.ok(eventId);});
test('story: two complete branches preserve authored hidden effects and truthful public deltas',()=>{
 const a=completeRoute('listen'),b=completeRoute('angry'),opening=beginDemo(),start=opening.world.numeric.evolution.world;
 const player=opening.world.identity.playerId,student=opening.world.events.find(e=>e.id===opening.eventId).participantIds[0],edge=JSON.stringify([student,player]);
 const field=(n,target,code)=>target==='teacher'?n.player.current.person[code]:n.people[student].values[code];
 const paths=[
  [a,'listen','listen',[-2,-3],'老師願意聽我說，但我還不敢全說。'],
  [b,'angry','boundary',[3,1],'老師很急，我不知道要怎麼回答。']
 ];
 for(const [v,choice,followup,deltas,privateClaim] of paths){
  const rt=runtimeOf(v.world),event=v.world.events.find(e=>e.id===v.eventId);
  assert.equal(v.eventId,opening.eventId);
  assert.ok(v.report.final.ended&&v.report.restored);
  assert.deepEqual(v.report.choices,[choice,'plan']);
  assert.deepEqual(v.report.stages.map(row=>row.stage),['opening',followup]);
  assert.notEqual(v.report.stages[0].date,v.report.stages[1].date);
  assert.equal(rt.facts[1].causeIds[0],rt.facts[0].id);
  const facts=rt.facts.filter(f=>f.eventId===v.eventId&&f.data?.type==='story-action');
  assert.deepEqual(facts.map(f=>f.data.optionId),[choice,'plan']);
  assert.deepEqual(facts[1].causeIds,[facts[0].id]);
  const effectIds=event.results.flatMap(r=>r.effectIds);
  assert.equal(effectIds.length,2);
  assert.equal(new Set(effectIds).size,2);
  assert.deepEqual(v.world.numeric.receipts.filter(r=>effectIds.includes(r.id)).map(r=>r.changes),deltas.map(delta=>[
   {target:{kind:'player-person',id:player},code:'2-1',delta},
   {target:{kind:'person',id:student},code:'1-3',delta:-delta}
  ]));
  const publicView=readPlayerView(v.world);
  assert.equal(publicView.claims.length,2);
  assert.equal(rt.knowledge.filter(k=>event.facts.some(f=>f.id===k.factId)&&[player,student].includes(k.actorId)).length,4);
  assert.ok(rt.claims.some(c=>c.statement===privateClaim));
  assert.equal(JSON.stringify({story:readStory(v.world,v.eventId),player:publicView}).includes(privateClaim),false);
  assert.deepEqual(v.report.final.teacherDelta,Object.fromEntries(Object.keys(readStory(opening.world,opening.eventId).teacherDelta).map(k=>[k,0])));
  const n=v.world.numeric.evolution.world;
  assert.ok(deltas[0]<0?field(n,'teacher','2-1')<field(start,'teacher','2-1'):field(n,'teacher','2-1')>field(start,'teacher','2-1'));
  const cold=restoreWorldState(JSON.stringify(v.world));
  assert.deepEqual(cold,v.world);
  assert.deepEqual(readStory(cold,v.eventId),v.report.final);
  const confirmed=rt.history.findLast(h=>h.type==='story'&&h.data.action.action==='confirm');
  const request=JSON.parse(rt.commits.find(c=>c.id===confirmed.operationId).request);
  const duplicate=prepareWorldOperation(cold,request);
  assert.equal(duplicate.duplicate,true);
  assert.deepEqual(duplicate.world,cold);
  const saved=clone(cold);
  assert.throws(()=>apply(cold,[storyAction(v.eventId,'select','plan')]));
  assert.throws(()=>apply(cold,[storyAction(v.eventId,'confirm')]));
  assert.deepEqual(cold,saved);
 }
 const listen=a.world.numeric.evolution.world,angry=b.world.numeric.evolution.world;
 assert.equal(field(angry,'teacher','2-1')-field(listen,'teacher','2-1'),9);
 assert.equal(field(listen,'student','1-3')-field(angry,'student','1-3'),9);
 assert.equal(listen.relationships[edge].values['5-1'],start.relationships[edge].values['5-1']);
 assert.ok(angry.relationships[edge].values['5-1']<listen.relationships[edge].values['5-1']);
 assert.ok(angry.relationships[edge].values['5-4']>listen.relationships[edge].values['5-4']);
 assert.notDeepEqual(a.report.final.result,b.report.final.result);
});
test('story: single-stage completion uses the same engine',async()=>{const {SHORT_STORY}=await import('../src/runtime/story-content.js');let {world:w,eventId}=beginDemo(1,SHORT_STORY);while(readStory(w,eventId).canNext)w=apply(w,[storyAction(eventId,'next')]);w=decide(w,eventId,'listen');w=apply(w,[storyAction(eventId,'finish')]);assert.ok(readStory(w,eventId).ended);assert.equal(runtimeOf(w).stages.filter(s=>s.eventId===eventId).length,1);});
test('story: immediate stages merge without new admission or clock',async()=>{const {IMMEDIATE_STORY}=await import('../src/runtime/story-content.js');let {world:w,eventId}=beginDemo(1,IMMEDIATE_STORY);while(readStory(w,eventId).canNext)w=apply(w,[storyAction(eventId,'next')]);w=decide(w,eventId,'angry');const cursor=runtimeOf(w).plan.cursor;w=apply(w,[storyAction(eventId,'finish')]);assert.equal(storyState(w,eventId).stage,'listen');assert.equal(runtimeOf(w).plan.cursor,cursor);assert.equal(runtimeOf(w).history.filter(h=>h.type==='stage').length,2);assert.equal(runtimeOf(w).history.filter(h=>h.data.calendarAdmission).length,1);});
test('story: immutable resource digest and transaction selection evidence reject save tampering',()=>{const {world:w}=beginDemo();let bad=clone(w);runtimeOf(bad).history.find(h=>h.type==='story').data.state.contentDigest='bad';assert.throws(()=>restoreWorldState(bad));bad=clone(w);const s=runtimeOf(bad).history.find(h=>h.type==='event-selection').data.selected[0];s.content.version='999';assert.throws(()=>restoreWorldState(bad));bad=clone(w);delete runtimeOf(bad).commits.find(c=>c.draws.some(d=>d.candidate)).draws.find(d=>d.candidate).candidate;assert.throws(()=>restoreWorldState(bad));});
test('story: protected slots forbid both story execution and follow-up availability',async()=>{const {compileStory}=await import('../src/runtime/story.js'),{positionFor,cursorFor}=await import('../src/calendar/calendar.js');let {w,eventId}=last();w=decide(w,eventId,'listen');w=apply(w,[storyAction(eventId,'finish')]);// 2026-11-20 is now a grade-2 song event. Grade-1 class-song moved to 2027-04-09 (p6/p7 protected).
w.position=positionFor('2027-04-09','p6',2026);runtimeOf(w).plan.cursor=cursorFor(w.position.date,w.position.slotId,2026);assert.equal(readStory(w,eventId).canResume,false);assert.throws(()=>compileStory(w,storyAction(eventId,'resume')),/protected/);});
test('17-B: qualified replacement preserves four visible slots with a legal fallback',async()=>{
 const {availableStoryChoices}=await import('../src/runtime/story.js'),{world:w,eventId}=beginDemo(),e=w.events.find(e=>e.id===eventId),stage=clone(DEMO_STORY.stages[0]);
 stage.choices[3].replacement.requires=[{type:'fact',id:'not-yet-observed'}];
 assert.deepEqual(availableStoryChoices(w,e,stage).map(o=>o.id),['listen','angry','defer','support']);
 stage.choices[3].replacement.requires=[{type:'numeric',role:'teacher',holder:'person',code:'3-1',min:0,max:100}];
 assert.deepEqual(availableStoryChoices(w,e,stage).map(o=>o.id),['listen','angry','defer','guided-support']);
 stage.choices[3].replacement.requires[0].min=100;
 assert.equal(availableStoryChoices(w,e,stage).length,4);
 assert.equal(availableStoryChoices(w,e,stage)[3].id,'support');
});
test('17-B: locked replacement cannot be selected when hidden, and survives restore',()=>{
 const {w,eventId}=last(),visible=readStory(w,eventId).choices.map(o=>o.id);
 assert.equal(visible.length,4);assert.equal(new Set(visible).size,4);
 const hidden=visible.includes('support')?'guided-support':'support';
 assert.throws(()=>apply(w,[storyAction(eventId,'select',hidden)]),/illegal or unavailable locked option/);
 const restored=restoreWorldState(JSON.stringify(w));
 assert.deepEqual(readStory(restored,eventId).choices.map(o=>o.id),visible);
 const chosen=visible.includes('guided-support')?'guided-support':'support';
 const committed=decide(restored,eventId,chosen);
 assert.equal(runtimeOf(committed).history.findLast(x=>x.type==='choice').data.optionId,chosen);
 assert.deepEqual(restoreWorldState(JSON.stringify(committed)).events[0].choice.confirmedOptionId,chosen);
});
test('17-B: invalid replacement schema is rejected',()=>{
 invalid(c=>{c.stages[0].choices[3].replacement.requires=[];});
 invalid(c=>{c.stages[0].choices[3].replacement.id='listen';});
 invalid(c=>{c.stages[0].choices[3].replacement.emotional=true;});
 invalid(c=>{c.stages[0].choices[3].replacement.replacement=clone(c.stages[0].choices[0]);});
});
test('story: vacation driver retains direction and resumes at consumed-slot boundary',async()=>{const {nextVacationOperation}=await import('../src/runtime/schedule.js');let {world:w,eventId}=beginDemo(1,DEMO_STORY,'2027-02-01');w=apply(w,[{type:'plan-vacation',id:'story-vacation',weeks:1,direction:'rest'}]);assert.equal(nextVacationOperation(w).status,'decision-required');while(readStory(w,eventId).canNext)w=apply(w,[storyAction(eventId,'next')]);w=decide(w,eventId,'listen');w=apply(w,[storyAction(eventId,'finish')]);const next=nextVacationOperation(w);assert.equal(next.direction,'rest');assert.deepEqual(next.request.operations.map(o=>o.type),['advance-time']);w=prepareWorldOperation(w,next.request).world;assert.equal(nextVacationOperation(w).status,'follow-up-required');w=apply(w,[storyAction(eventId,'resume')]);assert.equal(nextVacationOperation(w).status,'decision-required');assert.equal(runtimeOf(w).plan.vacation.direction,'rest');});

test('13-E: three document presentation kinds satisfy validated content contract',()=>{
 for(const type of ['notice','email','news']){
  const content=structuredClone(DEMO_STORY);
  content.stages[0].pages[0].presentation=type;
  content.stages[0].pages[0].speaker=null;
  assert.doesNotThrow(()=>validateStory(content));
 }
 const invalidDocument=structuredClone(DEMO_STORY);
 invalidDocument.stages[0].pages[0].presentation='unsupported-document';
 assert.throws(()=>validateStory(invalidDocument));
});

test('H5 story history auditing isolates witnesses and event changes on success and rejection',()=>{
 const freeze=v=>{if(v&&typeof v==='object'&&!Object.isFrozen(v)){Object.freeze(v);for(const child of Object.values(v))freeze(child);}return v;};
 for(const option of ['listen','angry']){
  const {world}=completeRoute(option),before=JSON.stringify(world);freeze(world);assert.doesNotThrow(()=>validateStoryHistory(world));assert.equal(JSON.stringify(world),before);
  const bad=structuredClone(world),entry=runtimeOf(bad).history.find(h=>h.type==='story'&&h.data.action.action==='confirm');entry.data.state.panelDelta[Object.keys(entry.data.state.panelDelta)[0]]+=1;const corrupted=JSON.stringify(bad);freeze(bad);assert.throws(()=>validateStoryHistory(bad),/illegal story transition/);assert.equal(JSON.stringify(bad),corrupted);
 }
});

test('17-B: choice ordering is stable through save restore and all stages expose four options',()=>{let {w,eventId}=last();const initial=readStory(w,eventId).choices.map(o=>o.id);assert.equal(initial.length,4);assert.deepEqual(initial,storyState(w,eventId).choiceOrder);const restored=restoreWorldState(JSON.stringify(w));assert.deepEqual(readStory(restored,eventId).choices.map(o=>o.id),initial);assert.equal(new Set(initial).size,4);});
test('17-B: same choice supports multiple weighted outcomes with one persisted causal result',()=>{let {w,eventId}=last();w=decide(w,eventId,'listen');w=apply(w,[storyAction(eventId,'finish')]);while(!readStory(w,eventId).canResume)w=advanceDemo(w);w=apply(w,[storyAction(eventId,'resume')]);while(readStory(w,eventId).canNext)w=apply(w,[storyAction(eventId,'next')]);assert.equal(readStory(w,eventId).choices.length,4);w=decide(w,eventId,'agency');const variant=storyState(w,eventId).chosenVariantId;assert.ok(['progress','hesitation'].includes(variant));const after=restoreWorldState(JSON.stringify(w));assert.equal(storyState(after,eventId).chosenVariantId,variant);assert.ok(runtimeOf(after).facts.some(f=>f.data?.variantId===variant));assert.throws(()=>apply(after,[storyAction(eventId,'confirm')]));});

test('17-E: replacement or base slot confirmation text resolves the actual locked option, survives cancel and restore',()=>{
 let {w,eventId}=last();const visible=readStory(w,eventId).choices;
 const chosen=visible.find(c=>c.id==='guided-support'||c.id==='support');
 assert.ok(chosen,'exactly one legal support slot is visible');
 const hidden=chosen.id==='guided-support'?'support':'guided-support';
 assert.ok(!visible.some(c=>c.id===hidden));
 w=apply(w,[storyAction(eventId,'select',chosen.id)]);
 assert.deepEqual(readStory(w,eventId).confirmation,{optionId:chosen.id,text:chosen.text});
 const reloaded=restoreWorldState(JSON.stringify(w));
 assert.deepEqual(readStory(reloaded,eventId).confirmation,{optionId:chosen.id,text:chosen.text});
 w=apply(reloaded,[storyAction(eventId,'cancel')]);
 assert.equal(readStory(w,eventId).choices.length,4);
 assert.throws(()=>apply(w,[storyAction(eventId,'select',hidden)]));
 w=apply(w,[storyAction(eventId,'select',chosen.id)]);
 w=apply(w,[storyAction(eventId,'confirm')]);
 assert.equal(runtimeOf(w).history.findLast(h=>h.type==='choice')?.data.optionId,chosen.id);
 assert.equal(restoreWorldState(JSON.stringify(w)).events[0].choice.confirmedOptionId,chosen.id);
});
