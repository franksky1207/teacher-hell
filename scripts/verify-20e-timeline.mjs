/** One fixed-seed, genuine calendar / school transaction path. T/G stories
 * are separately checked through the same world entry point; this runner
 * exercises P/P6 plus the chronological boundaries, not a balance run. */
import assert from 'node:assert/strict';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {prepareWorldSequence,prepareWorldSequenceWithStories} from '../src/runtime/transactions.js';
import {planProgression} from '../src/runtime/progression.js';
import {createId} from '../src/contracts/foundation.js';
import {readFile,writeFile,rename,mkdir} from 'node:fs/promises';
import {gzipSync,gunzipSync} from 'node:zlib';
import {captureRetryCheckpoint,retrySemester} from '../src/runtime/retry-checkpoint.js';
import {SAVE_KIND,SAVE_VERSION,encodeSave,restoreSave} from '../src/storage/format.js';
import {nextPosition,planMode,yearData} from '../src/calendar/calendar.js';
import {pendingPhase20Avg} from '../src/runtime/phase20-avg-state.js';
import {PHASE20_RATING_KEY} from '../src/runtime/phase20-rating-data.js';
const root=process.env.OUT??'/tmp/teacher20e-run';
await mkdir(root,{recursive:true});
const base=createIntegratedDirectOpening({abilityDraft:createDirectAbilityDraft(75,'normal'),seed:75,subject:'數學',difficulty:'normal',taipeiDate:'2026-12-09',careerKey:process.env.CAREER_KEY??'20-e-smoke'});
let w=base,opening=base;
if(process.env.RESUME)({world:w,opening}=restoreSave(gunzipSync(await readFile(process.env.RESUME)).toString()));
const rt=w=>w.extensions['teacher-hell/world'];
const winter=new Set(['2027-01-22','2028-01-21','2029-01-19']);
const stopAt=process.env.STOP_AT??'2029-06-29';
const options={enablePCareer:process.env.NO_P!=='1',enableP6:process.env.NO_P!=='1'||process.env.P6==='1'};
const savedAvg=new Set();
const headless=process.env.HEADLESS==='1';
const limit=headless?4096:768;
const prepare=(w,produce)=>headless
 ?prepareWorldSequenceWithStories(w,async c=>{const request=produce(c);return request?{request}:null;},
  {limit,progressionOptions:options,headless:true,retryOpening:opening,returnAt:limit})
 :prepareWorldSequence(w,produce,{progressionOptions:options});
const save=async name=>{
 const file=root+'/'+name+'.json.gz';
 // encodeSave validates both formal worlds without allocating an extra detached
 // copy of the whole three-year history merely to write its disk envelope.
 global.gc?.();
 await writeFile(file+'.tmp',gzipSync(encodeSave({kind:SAVE_KIND,version:SAVE_VERSION,world:w,opening})));await rename(file+'.tmp',file);
};
if(!process.env.RESUME)await save('opening-'+opening.position.date);
let lastLog=w.position.date;
while(true){
 let count=0,stopForCheckpoint=false,avgMarker=null;
 const result=await prepare(w,c=>{
  if(stopForCheckpoint||c.completed||c.failed||count>=limit||c.position.date>stopAt)return null;
  if(c.position.date!==lastLog){lastLog=c.position.date;if(lastLog.endsWith('-01'))console.log('MONTH',lastLog,c.revision);}
  const q=(operations,kind='routine')=>({id:createId('operation',[c.identity.attemptId,'phase20-e-timeline',String(c.revision)]),actorId:c.identity.playerId,attemptId:c.identity.attemptId,expectedRevision:c.revision,calendarContext:{kind},preconditions:[],operations});
  let next;
  if(c.specialAvg){
   const record=c.specialAvg;
   if(process.env.CAPTURE_AVG==='1'&&[0,4].includes(record.page)&&!savedAvg.has(record.id+':'+record.page)){
    avgMarker={...record,mark:'page'+record.page};return null;
   }
   if(process.env.CAPTURE_AVG==='1'&&record.page===9){
    avgMarker={...record,mark:'completed'};stopForCheckpoint=true;
   }
   next=q([record.page===9?{type:'phase20-avg-finish',sourceId:record.id}:{type:'phase20-avg-page',sourceId:record.id,direction:'next'}]);
   if(record.page===9&&((record.kind==='out'&&winter.has(c.position.date))||(record.kind==='in'&&c.position.date===yearData(Number(c.position.date.slice(0,4))).summerCamp)))stopForCheckpoint=true;
  }else if(c.pendingReview)next=q([{type:'read-semester-review',reviewId:c.pendingReview}]);
  else if(c.pStory&&!c.pStory.completed){
   const p=c.pStory;next=q([p.page<p.pageCount-1?{type:'p-page',direction:'next',occurrenceKey:p.occurrenceKey}:{type:'p-complete',occurrenceKey:p.occurrenceKey}],'formal-event');
  }else{
   const s=c.stories.find(s=>!s.waiting||s.canResume);
   if(s){
    const action=s.canResume?'resume':s.canNext?'next':s.confirmation?'confirm':s.choices.length?'select':s.canFinish?'finish':null;
    assert.ok(action);next=q([{type:'story',eventId:s.eventId,action,optionId:action==='select'?s.choices[0].id:null}],'formal-event');
   }else next=planProgression(c).request;
  }
  assert.ok(next,JSON.stringify({position:c.position,progression:planProgression(c)}));
  if(c.pendingReview&&winter.has(c.position.date))stopForCheckpoint=true;
  if(next.operations.some(o=>['advance-time','school-action'].includes(o.type))&&c.position.date<'2029-06-29'){
   const p=nextPosition(c.position,c.plan.startYear,planMode(c.plan),c.plan.calendarVersion);
   if(p.date!==c.position.date&&p.date===yearData(Number(p.date.slice(0,4))).summerCamp)stopForCheckpoint=true;
  }
  count++;
  return next;
 });
 const prior=w;w=result.world;
 if(captureRetryCheckpoint(prior,w,opening)){
  opening=w;assert.equal(retrySemester(opening),retrySemester(w));
  await save('opening-'+w.position.date);console.log('CHECKPOINT',w.position.date,retrySemester(w),rt(w).revision);
 }
 if(avgMarker){
  savedAvg.add(avgMarker.id+':'+avgMarker.page);
  await save('avg-'+avgMarker.kind+'-'+avgMarker.mark);
  if(avgMarker.mark!=='completed'){
   const loaded=restoreSave(gunzipSync(await readFile(root+'/avg-'+avgMarker.kind+'-'+avgMarker.mark+'.json.gz')).toString());
   assert.equal(pendingPhase20Avg(loaded.world)?.page,avgMarker.page);w=loaded.world;opening=loaded.opening;
  }
 }
 if(!headless||stopForCheckpoint||avgMarker||w.position.date>=stopAt)await save('latest');
 console.log('BATCH',w.position.date,w.position.slotId,rt(w).revision,result.receipts.length);
 const ended=rt(w).history.find(h=>h.type==='career-completion');
 if(ended){
  assert.equal(ended.at.date,'2029-06-29');assert.ok(w.extensions[PHASE20_RATING_KEY].terminal);assert.equal(ended.data.rating.status,'pending');
  await save('completed');console.log('COMPLETE',rt(w).revision,ended.id);break;
 }
 assert.ok(!rt(w).history.some(h=>h.type==='annual-failure'),'Expected healthy representative path');
 if(!result.receipts.length&&!avgMarker||w.position.date>stopAt)break;
}
