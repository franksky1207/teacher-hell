/** Official H4 P6 transaction verification from untouched, validated v3 checkpoints.
 * Usage: node --expose-gc scripts/verify-p6-career.mjs --input save.json[.gz]
 *        [--input another.json.gz ...] --out p6-evidence.ndjson [--strict]
 *
 * Create a genuine checkpoint with scripts/senior-integration.js, then use the
 * untouched stage-2029-06-02.json.gz. For interrupted/late-adoption cases supply
 * an actually advanced save at that point. Never edit saves, IDs, RNG, or marks.
 * Independent seeded careers are separate input files. The script neither
 * chooses a story nor uses developer preview, and never loads someone’s browser
 * IndexedDB. File round trips are format validation; native CAS is separate.
 */
import assert from 'node:assert/strict';
import {readFile,appendFile,readdir} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {createId} from '../src/contracts/foundation.js';
import {runtimeOf} from '../src/runtime/model.js';
import {prepareWorldOperation,prepareWorldSequence} from '../src/runtime/transactions.js';
import {progressionContext,nextProgression} from '../src/runtime/progression.js';
import {currentPCareerStory} from '../src/runtime/p-career-state.js';
import {nextAftercareOperation,readAftercare} from '../src/runtime/aftercare.js';
import {admissionCalendar} from '../src/calendar/admissions.js';
import {readAdmissions} from '../src/runtime/academics.js';
import {encodeSave,restoreSave} from '../src/storage/format.js';
import {loadPCareerStory,makePCareerStoryRequest,projectPCareerStory} from '../web/p-career-view.js';
import {renderStoryView} from '../web/story-view.js';
import {P6_WARDROBE_CELLS} from '../src/runtime/p6-career.js';
import {studentArtForActor} from '../web/story-scene.js';
import {P6_CAREER_STORIES} from '../src/runtime/p6-career-catalog.generated.js';

const base=new URL('../',import.meta.url);
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const metadata=new Map(P6_CAREER_STORIES.map(row=>[row.id,row]));
const fetcher=async url=>{url=new URL(url);url.search='';return new Response(await readFile(url));};
const options={enableP6:true};
const weekStarts=['2029-06-02','2029-06-09','2029-06-16','2029-06-23'];
const drawType='p-career-h4-draw';
const command=(w,op,kind='routine')=>({id:createId('operation',[w.identity.attemptId,'verify-p6',String(runtimeOf(w).revision),op.type]),attemptId:w.identity.attemptId,expectedRevision:runtimeOf(w).revision,actorId:w.identity.playerId,preconditions:[],calendarContext:{kind},operations:[op]});
const serialize=(payload,w)=>restoreSave(encodeSave({...payload,world:w}));
const findDraws=w=>runtimeOf(w).history.filter(h=>h.type===drawType);
const idsWithStatus=(rows,status)=>[...new Set(rows.filter(r=>r.status===status&&metadata.has(r.id)).map(r=>r.id))].sort();
const projection = (w,story,record) => {
 const {view,scene}=projectPCareerStory(w,story,record);
 assert.equal(view.pageIndex,record.page);
 assert.equal(view.pageCount,record.pageCount);
 assert.equal(view.page.text,story.pages[record.page].text);
 assert.equal(view.ended,false);
 assert.equal(view.canFinish,record.page===record.pageCount-1);
 assert.ok(!view.sceneView.choices?.length);
 assert.ok(!scene.warning,scene.warning);
 assert.match(renderStoryView(view),/story-reader/);
 assert.ok(view.sceneView.cast.length<=2);
 const registry=w.numeric.evolution.world.registry;
 for(const actor of view.sceneView.cast.filter(a=>a.kind==='student')){
  assert.equal(actor.id,record.bindings[actor.role]);
  assert.equal(actor.name,registry.profiles[actor.id].displayName);
  assert.equal(actor.artId,studentArtForActor(registry,actor.id));
  assert.equal(actor.wear,'casual');
  assert.equal(actor.cell,record.wardrobe[actor.role]);
 }
 const sourcePage=story.pages[record.page],remote=['phone','chat','email'].includes(sourcePage.presentation);
 if(remote&&record.bindings[sourcePage.speaker]){
  assert.ok(!view.sceneView.cast.some(a=>a.role===sourcePage.speaker),'remote participant appeared in the cast');
  assert.equal(view.sceneView.speaker,registry.profiles[record.bindings[sourcePage.speaker]].displayName);
 }
 return {page:record.page+1,speaker:view.sceneView.speaker??null,
  background:scene.background,variant:scene.variant,format:sourcePage.presentation??null,
  cast:view.sceneView.cast.map(p=>({role:p.role,id:p.id??null,name:p.name??null,artId:p.artId??null,wear:p.wear??null,cell:p.cell??null}))};
};
async function fingerprint(){
 const hash=createHash('sha256');
 for(const dir of ['src','web']){
  const entries=await readdir(new URL(dir+'/',base),{recursive:true});
  for(const path of entries.filter(p=>/\.(?:js|css|html)$/.test(p)&&!p.startsWith('assets/')).sort()){
   hash.update(dir+'/'+path+'\0');hash.update(await readFile(new URL(dir+'/'+path,base)));hash.update('\0');
  }
 }
 return hash.digest('hex');
}

async function exerciseStory(payload,w,record){
 const meta=metadata.get(record.storyId);
 assert.ok(meta,'Not a formal P6 source: '+record.storyId);
 assert.equal(record.page,0,'expected the untouched formally drawn P6 playhead');
 const {date,slotId}=w.position,story=await loadPCareerStory(base,meta,{fetcher});
 assert.ok(story.trigger.dates.includes(date));
 assert.ok(story.trigger.slots.includes(record.narrativeSlot));
 assert.equal(slotId,'vacation-day');
 const draw=findDraws(w).findLast(h=>h.data.plan?.storyId===story.id||h.data.storyId===story.id);
 assert.ok(draw,'No formal H4 draw transaction in the journal');
 assert.equal(draw.data.plan.storyId,story.id);
 assert.equal(draw.data.plan.sourceSha256,meta.sha256);
 assert.equal(draw.data.plan.date,date);
 assert.equal(draw.data.plan.narrativeSlot,record.narrativeSlot);
 assert.ok(draw.data.candidateIds.includes(story.id));
 assert.ok(draw.data.randomBefore&&draw.data.plan.random);
 assert.ok(Object.values(record.bindings).every(person=>draw.data.graduateIds.includes(person)));
 const expectedOutfits=Object.keys(meta.participants).filter(role=>meta.participants[role].onsite).sort();
 assert.deepEqual(Object.keys(record.wardrobe).sort(),expectedOutfits);
 assert.deepEqual(record.wardrobe,draw.data.plan.wardrobe);
 assert.ok(Object.values(record.wardrobe).every(cell=>P6_WARDROBE_CELLS.includes(cell)));
 const drawOwner=runtimeOf(w).commits.find(c=>c.id===draw.operationId&&c.attemptId===draw.attemptId);
 assert.deepEqual(JSON.parse(drawOwner.request).operations,[{type:'aftercare-week',includeP6:true}]);
 assert.equal(story.trigger.poolRef,'week-'+(weekStarts.findLastIndex(day=>day<=date)+1));
 w=serialize(payload,w).world;
 assert.deepEqual(currentPCareerStory(w),record,'draw did not survive v3 export/import');
 const bindingIds=Object.values(record.bindings);
 assert.equal(new Set(bindingIds).size,bindingIds.length,'duplicate graduate bindings');
 const initial=w,views=[];
 let completion,completionRequest;
 // Prove backward navigation as a genuine world transaction, not through preview state.
 if(story.pages.length>1){
  w=prepareWorldOperation(w,makePCareerStoryRequest(w,record,'next')).world;
  const atNext=currentPCareerStory(w);
  assert.equal(atNext.page,1);
  w=serialize(payload,w).world;
  assert.deepEqual(currentPCareerStory(w),atNext);
  w=prepareWorldOperation(w,makePCareerStoryRequest(w,atNext,'previous')).world;
  assert.deepEqual(currentPCareerStory(w),record);
 }
 const completedSequence=prepareWorldSequence(w,c=>{
  const i=views.length;
  if(i===story.pages.length)return null;
  const now=c.pStory;
  assert.equal(now.storyId,story.id);
  assert.equal(now.page,i);
  assert.deepEqual(now.bindings,record.bindings);
  assert.deepEqual(now.wardrobe,record.wardrobe);
  assert.deepEqual(c.position,initial.position);
  views.push(projection(w,story,now));
  // Compute the same UI command against the authoritative sequence context.
  // Only its version is supplied by the draft; immutable registry/scene data
  // comes from the reloaded world, whose numbers remain invariant during P6.
  const requestWorld={identity:c.identity,extensions:{'teacher-hell/world':{revision:c.revision}}};
  const request=makePCareerStoryRequest(requestWorld,now,i===story.pages.length-1?'finish':'next');
  if(i===story.pages.length-1)completionRequest=request;
  return request;
 },{limit:story.pages.length});
 assert.equal(completedSequence.receipts.length,story.pages.length);
 assert.ok(completedSequence.receipts.every(receipt=>!receipt.numericReceiptIds.length));
 w=completedSequence.world;completion=completedSequence.receipts.at(-1);
 for(const role of expectedOutfits)assert.ok(views.some(v=>v.cast.some(a=>a.role===role)),'onsite graduate never appeared');
 const done=currentPCareerStory(w);
 assert.ok(done?.completed);
 assert.equal(done.page,story.pages.length-1);
 assert.throws(()=>makePCareerStoryRequest(w,done,'finish'));
 assert.throws(()=>prepareWorldOperation(w,command(w,{type:'p-complete',occurrenceKey:record.occurrenceKey},'formal-event')),/完成|不在本時段/);
 assert.deepEqual(w.position,initial.position);
 assert.deepEqual(w.numeric,initial.numeric,'P6 playback changed numerical state or receipts');
 assert.deepEqual(w.random,initial.random,'P6 pages consumed unrelated random state');
 const restored=serialize(payload,w).world;
 assert.deepEqual(currentPCareerStory(restored),done);
 assert.deepEqual(restored.numeric,w.numeric);
 const replay=prepareWorldOperation(restored,completionRequest);
 assert.ok(replay.duplicate);
 assert.deepEqual(replay.world,restored);
 const finishHistory=runtimeOf(restored).history.filter(h=>h.type==='p-career-complete'&&h.data.occurrenceKey===record.occurrenceKey);
 assert.equal(finishHistory.length,1);
 return {world:restored,evidence:{id:story.id,title:story.title,sha256:meta.sha256,week:story.trigger.poolRef,date,slotId,
  narrativeSlot:record.narrativeSlot,draw:draw.data,drawOperationId:drawOwner.id,bindings:record.bindings,views,
  wardrobe:record.wardrobe,completeOperationId:completion.id,completion:finishHistory[0],numericChanges:0,reload:true,replayDuplicate:true}};
}

async function drive(payload,report,{dateIsolated=false}={}){
 let w=payload.world;
 assert.equal(w.position.serviceYear,3);
 assert.equal(runtimeOf(w).plan.startYear,2026);
 assert.ok(w.position.date>='2029-06-01'&&w.position.date<='2029-06-29','supply an original H4 or June 1 save');
 const start=w,admissionsBefore=readAdmissions(w)?.completed??[], beginningHistory=runtimeOf(w).history.map(h=>h.id);
 const visits=new Set();
 for(let guard=0;guard<320;guard++){
  const c=progressionContext(w,options),p6=currentPCareerStory(w);
  if(p6?.storyId?.startsWith('P6-')&&!p6.completed&&!c.stories.some(s=>!s.waiting||s.canResume)&&!c.reserved.length){
   let result;
   try{result=await exerciseStory(payload,w,p6);}
   catch(err){
    await report({id:p6.storyId,title:metadata.get(p6.storyId)?.title,sha256:metadata.get(p6.storyId)?.sha256,
     date:w.position.date,status:'fail',reason:err.message});
    throw err;
   }
   assert.ok(!visits.has(result.evidence.week),'another story already played in this week');
   visits.add(result.evidence.week);
   w=result.world;
   await report({...result.evidence,status:'pass'});
   continue;
  }
  const progression=nextProgression(w,options);
  if(c.completed||c.failed||progression.status==='boundary'||dateIsolated&&nextAftercareOperation(w).status==='boundary'){
   w=serialize(payload,w).world;
   const read=readAftercare(w),r=runtimeOf(w);
   assert.deepEqual(r.history.slice(0,beginningHistory.length).map(h=>h.id),beginningHistory);
   const completedAdmissions=readAdmissions(w)?.completed??[];
   assert.deepEqual(completedAdmissions.slice(0,admissionsBefore.length),admissionsBefore);
   const due=admissionCalendar(r.plan.startYear,r.plan.calendarVersion).filter(n=>n.date>=start.position.date&&n.date<=w.position.date);
   for(const node of due)assert.equal(completedAdmissions.filter(n=>n.id===node.id&&n.date===node.date).length,1,
    'missing or repeated official admissions operation: '+node.id);
   assert.ok(completedAdmissions.every(n=>n.date<=w.position.date),'computed a future admissions result');
   assert.equal(w.position.date,'2029-06-29');
   assert.equal(c.failed,false);
   if(c.completed)assert.equal(r.history.filter(h=>h.type==='career-completion').length,1);
   assert.ok(read.weeks.every(entry=>entry.endDate<=w.position.date));
   if(start.position.date<='2029-06-02'&&!readAftercare(start).activeWeek&&!findDraws(start).length){
    assert.deepEqual(read.weeks.map(x=>x.startDate),weekStarts);
    assert.equal(visits.size,4,'a normal four-week H4 must play one story each week');
   }
   assert.equal(findDraws(w).filter(h=>h.order>beginningHistory.length).length,visits.size);
   await report({status:'boundary',date:w.position.date,completed:c.completed,weeks:read.weeks,
    terminalSettlementExecuted:c.completed,startedAt:start.position.date,adoption:read.adoption,admissionNodes:completedAdmissions.map(n=>({id:n.id,date:n.date}))});
   return;
  }
  let request;
  const story=c.stories.find(s=>!s.waiting||s.canResume);
  if(c.pendingReview)request=command(w,{type:'read-semester-review',reviewId:c.pendingReview});
  else if(story){
   const action=story.canResume?'resume':story.canNext?'next':story.confirmation?'confirm':story.choices.length?'select':story.canFinish?'finish':null;
   assert.ok(action,'normal H4 case cannot advance its existing story');
   request=command(w,{type:'story',eventId:story.eventId,action,optionId:action==='select'?story.choices[0].id:null},'formal-event');
  }else{
   assert.equal(progression.status,'action',JSON.stringify(progression));
   request=progression.request;
  }
  const drawCount=findDraws(w).length;
  const next=prepareWorldOperation(w,request);
  assert.ok(!next.duplicate);
  w=next.world;
  if(request.operations[0].type==='aftercare-week'&&findDraws(w).length>drawCount){
   const reloaded=serialize(payload,w).world;
   assert.deepEqual(findDraws(reloaded),findDraws(w),'aftercare draw not saved');
   assert.ok(prepareWorldOperation(reloaded,request).duplicate,'Duplicate week command is not idempotent');
   w=reloaded;
  }
 }
 throw Error('bounded H4 verification did not terminate');
}

const args=process.argv.slice(2),inputs=[];
let out=null,strict=false,scope="formal";
for(let i=0;i<args.length;i++){
 if(args[i]==='--input'&&args[i+1])inputs.push(args[++i]);
 else if(args[i]==='--out'&&args[i+1]&&!out)out=args[++i];
 else if(args[i]==='--strict')strict=true;
 else if(args[i]==='--date-isolated-smoke')scope='date-isolated-smoke';
 else throw Error('unknown argument: '+args[i]);
}
assert.ok(inputs.length&&out,'use --input FILE (repeat for each seed) and --out FILE');
assert.ok(!strict||scope==='formal','date-isolated smoke cannot count as strict formal proof');
const buildSha=await fingerprint(),harnessSha=digest(await readFile(new URL(import.meta.url))),sourceCommit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const rows=[];
try{
 for(const line of (await readFile(out,'utf8')).split('\n').filter(Boolean)){
  const row=JSON.parse(line);
  if(row.buildSha===buildSha&&row.harnessSha===harnessSha&&row.scope===scope&&(!row.id||metadata.get(row.id)?.sha256===row.sha256))rows.push(row);
 }
}catch(err){if(err.code!=='ENOENT')throw err;}
let failedRun=false;
for(const input of inputs){
 const bytes=await readFile(input),fixtureSha=digest(bytes);
 if(rows.some(r=>r.fixtureSha===fixtureSha&&r.status==='boundary'))continue;
 const report=async row=>{
  if(row.status==='pass'&&rows.some(r=>r.status==='pass'&&r.fixtureSha===fixtureSha&&r.id===row.id&&r.sha256===row.sha256))return;
  const full={sourceCommit,buildSha,harnessSha,fixtureSha,scope,...row};
  await appendFile(out,JSON.stringify(full)+'\n');rows.push(full);console.log(JSON.stringify({id:row.id,date:row.date,status:row.status,reason:row.reason}));
 };
 try{
  const payload=restoreSave((bytes[0]===0x1f&&bytes[1]===0x8b?gunzipSync(bytes):bytes).toString('utf8'));
  if(scope==='formal'){
   assert.equal(payload.world.extensions['teacher-hell/testing'],undefined,'synthetic fixtures can only run with --date-isolated-smoke');
   assert.ok(payload.opening,'a native three-year career needs its untouched opening checkpoint');
  }
  await drive(payload,report,{dateIsolated:scope==='date-isolated-smoke'});
 }catch(err){failedRun=true;await report({status:'run-failed',reason:err.stack});}
 globalThis.gc?.();
}
const pass=idsWithStatus(rows,'pass'),failed=idsWithStatus(rows,'fail').filter(id=>!pass.includes(id)),unexecuted=[...metadata.keys()].filter(id=>!pass.includes(id)&&!failed.includes(id));
console.log(JSON.stringify({sourceCommit,buildSha,harnessSha,scope,pass,failed,unexecuted,runFailures:rows.filter(r=>r.status==='run-failed').length,boundaries:rows.filter(r=>r.status==='boundary').length}));
if(failedRun||strict&&pass.length!==metadata.size)process.exitCode=1;
