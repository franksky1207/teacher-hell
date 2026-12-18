/** Configured real P12 week, using a cold-validated existing V3 save. */
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {restoreSave,createSave,encodeSave} from '../src/storage/format.js';
import {createId} from '../src/contracts/foundation.js';
import {prepareWorldOperation,prepareWorldSequenceWithStories} from '../src/runtime/transactions.js';
import {studentAppearanceUnit,studentAppearanceState,studentAppearanceOpportunity,studentAppearanceRequest} from '../src/runtime/student-appearance.js';
import {calendarDay,gradeAt} from '../src/calendar/calendar.js';
import {boundaryKind} from '../web/calendar-boundary-view.js';
import {nextVacationOperation} from '../src/runtime/schedule.js';
import {currentPCareerStory} from '../src/runtime/p-career-state.js';
import {pendingPhase21dNarration} from '../src/runtime/phase21d-narration.js';
import {pendingPanelSettlement} from '../src/runtime/panel-settlement.js';
const [path,out]=process.argv.slice(2);
assert.ok(path&&out,'Usage: node scripts/verify-p29-week-fixture.mjs existing-v3 out-v3');
const bytes=readFileSync(path),payload=restoreSave(bytes.toString()),K='teacher-hell/world';
let w=payload.world,configured=false;
const first=calendarDay(w.position.date,gradeAt(w.position.date,w.extensions[K].plan.startYear),w.extensions[K].plan.calendarVersion);
assert.equal(first.kind,'long-vacation');
const segment=first.segment,logs=[],initial=studentAppearanceState(w);
const request=(op,kind='routine',id=createId('operation',[w.identity.attemptId,'p29-week-fixture',String(w.extensions[K].revision)]))=>({id,attemptId:w.identity.attemptId,actorId:w.identity.playerId,expectedRevision:w.extensions[K].revision,calendarContext:{kind},preconditions:[],operations:[op]});
const policy={enablePCareer:true,enableTGCareer:true,enableP6:true,enableP29:true};
const batch=async(kind)=>{const cmds=[];const result=await prepareWorldSequenceWithStories(w,c=>{let operation;
 if(kind==='story'){const p=c.pStory;if(!p||p.completed)return null;operation=p.page<p.pageCount-1?{type:'p-page',direction:'next',occurrenceKey:p.occurrenceKey}:{type:'p-complete',occurrenceKey:p.occurrenceKey};}
 else if(kind==='appearance'){if(!c.appearance?.request)return null;cmds.push({before:c.position,operations:c.appearance.request.operations.map(o=>o.type)});return {request:c.appearance.request};}
 const q={id:createId('operation',[c.identity.attemptId,'p29-week-fixture',String(c.revision)]),attemptId:c.identity.attemptId,actorId:c.identity.playerId,expectedRevision:c.revision,calendarContext:{kind:'formal-event'},preconditions:[],operations:[operation]};cmds.push({before:c.position,operations:[operation.type]});return {request:q};
 },{limit:300,headless:true,progressionOptions:policy});w=result.world;for(const cmd of cmds){logs.push(cmd);console.log(JSON.stringify(cmd));}};
const apply=q=>{const before=w.position,r=prepareWorldOperation(w,q);w=r.world;logs.push({before,after:w.position,operations:q.operations.map(x=>x.type)});console.log(JSON.stringify(logs.at(-1)));};
for(let i=0;i<100&&w.position.date<=segment.end;i++){
 const panel=pendingPanelSettlement(w),narration=pendingPhase21dNarration(w),story=currentPCareerStory(w);
 if(panel){apply(request({type:'panel-settlement-read',receiptId:panel.receiptId}));continue;}
 if(narration){apply(request({type:'phase21d-narration-page',sourceId:narration.sourceId,page:narration.page+1}));continue;}
 if(story&&!story.completed){await batch('story');continue;}
 if(!configured){const id=createId('operation',[w.identity.attemptId,'vacation-plan',String(w.extensions[K].revision)]);apply(request({type:'plan-vacation',id,weeks:1,direction:'rest'},'routine',id));configured=true;continue;}
 const a=studentAppearanceOpportunity(w);
 if(a){
  assert.equal(w.position.date,segment.end);assert.equal(a.mode,'week-end');
  await batch('appearance');
  continue;
 }
 const next=nextVacationOperation(w),day=calendarDay(w.position.date,gradeAt(w.position.date,w.extensions[K].plan.startYear),w.extensions[K].plan.calendarVersion);
 assert.ok(next.request,next.status);
 const requestBoundary=boundaryKind(w.position,w.extensions[K].plan,day,next.request);
 if(requestBoundary==='week'&&next.request.operations.length>1)apply({...next.request,id:createId('operation',[next.request.id,'before-week-boundary']),operations:next.request.operations.slice(0,-1)});
 else apply(next.request);
}
assert.ok(w.position.date>segment.end,'Configured week did not advance');
assert.equal(logs.filter(x=>x.operations.includes('p29-complete')).length,1);
const state=studentAppearanceState(w);
assert.equal(Object.values(state.counts).reduce((a,b)=>a+b,0)-Object.values(initial.counts).reduce((a,b)=>a+b,0),1);
const final=encodeSave(createSave(w,payload.opening));assert.deepEqual(restoreSave(final).world,w);writeFileSync(out,final,{mode:0o600});
console.log(JSON.stringify({passed:true,fixtureSha256:createHash('sha256').update(bytes).digest('hex'),source:payload.world.position,segment,final:w.position,appearance:state.current,commands:logs.length,coldRead:true,finalSha256:createHash('sha256').update(final).digest('hex')}));
