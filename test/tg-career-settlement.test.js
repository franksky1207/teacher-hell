import {projectPhase20Journal,renderPhase20Journal} from '../web/phase20-journal.js';
import {tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createCandidate} from '../src/player/creation.js';
import {createCareerOpening} from '../src/runtime/opening.js';
import {nextProgression} from '../src/runtime/progression.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {tgCurrentCareerReservation,tgCareerStatus,tgDrawRecord} from '../src/runtime/tg-career-state.js';
import {tgFormalExposureCounts,tgCastingContext} from '../src/runtime/tg-career-casting.js';
import {loadTgCareerResultSource} from '../src/runtime/tg-career-result.js';
import {academicAt} from './support/senior-academic.js';
import {createId} from '../src/contracts/foundation.js';
import {createSave,encodeSave,saveToken,sameToken} from '../src/storage/format.js';
import {createStoredSession} from '../src/storage/session.js';
import {pendingPanelSettlement} from '../src/runtime/panel-settlement.js';
import {loadTGCareerAvg,projectTGCareerAvg,tgCareerPresentationKey,tgCareerInteractionHandoff} from '../web/tg-career-view.js';

const base=new URL('../',import.meta.url);
const read=path=>readFile(new URL(path,base));
const open=key=>createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),seed:75,
 taipeiDate:'2026-11-06',difficulty:'normal',subject:'國文',careerKey:key});
const request=(w,op)=>({id:createId('operation',[w.identity.attemptId,op.type,String(w.extensions['teacher-hell/world'].revision)]),
 attemptId:w.identity.attemptId,actorId:w.identity.playerId,expectedRevision:w.extensions['teacher-hell/world'].revision,
 calendarContext:{kind:op.type==='panel-settlement-read'?'routine':'formal-event'},preconditions:[],operations:[op]});
function memory(){
 let record={token:null,payload:null},generation=0,fail=false;
 return {failNext(){fail=true;},async read(){return structuredClone(record);},async write(_,payload,expected){
  assert.ok(sameToken(record.token,expected));
  if(fail){fail=false;throw Object.assign(Error('quota'),{code:'QUOTA'});}
  record={payload:structuredClone(payload),token:saveToken({payload,generation:++generation})};return structuredClone(record);
 }};
}
function fixture(kind){
 const o=open(kind==='T'?'19B-fixed-4':'19B-fixed-2');
 if(kind==='T'){
  let w=o;
  // V6 can place the first story later in the day; follow legal progression
  // to the reserved slot instead of assuming four morning operations.
  for(let i=0;i<20&&w.position.date===o.position.date&&!tgCurrentCareerReservation(w);i++)
   w=prepareWorldOperation(w,nextProgression(w,{enableTGCareer:true}).request).world;
  assert.ok(tgCurrentCareerReservation(w),'fixed first-day T fixture must reach its reservation');
  return [o,w];
 }
 for(const date of ['2026-11-09','2026-11-16','2026-11-23']){
  const initialized=prepareWorldOperation(o,nextProgression(o).request).world;
  const start=academicAt(initialized,date,'early');
  const row=tgDrawRecord(start).selected.find(x=>x.type===kind);
  if(row)return [o,academicAt(prepareWorldOperation(start,request(start,{type:'tg-career-draw'})).world,date,row.slotId)];
 }
 throw Error('No reserved G fixture');
}
for(const kind of ['T','G'])test(`${kind} formal confirmation and completion use the existing v3 CAS, evidence, results and numeric receipts`,async()=>{
 const [opening,w]=fixture(kind),locked=tgCurrentCareerReservation(w);assert.equal(locked.type,kind);
 const db=memory(),get=()=>createStoredSession(db,1,{loadTgSource:x=>loadTgCareerResultSource(tgCurrentCareerReservation(x),read)}),a=await get();
 await a.import(encodeSave(createSave(w,opening)),{expectedToken:null,confirmed:false});
 const start=request(w,{type:'tg-career-start',storyId:locked.storyId});
 await assert.rejects(get().then(b=>b.execute({...start,operations:[{...start.operations[0],storyId:'G0000'}]})),/預約/);
 await a.execute(start);
 const saved=a.snapshot(),at=saved.payload.world;
 assert.ok(tgCareerStatus(at,locked).started);
 assert.equal(tgCareerStatus(at,locked).confirmed,null);
 const compiled=await loadTGCareerAvg(base,locked,{fetcher:async url=>{const local=new URL(url);local.search='';return new Response(await readFile(local));}});
 const pages=compiled.pages.flatMap((_,page)=>{const evidence=projectTGCareerAvg(at,compiled,locked,{page}).evidence;return evidence?[evidence]:[];});
 const proof=tgCareerInteractionHandoff(at,compiled,locked,pages).pages;
 if(kind==='T'){assert.ok(proof.length);assert.equal(tgCastingContext(at).count(proof[0].id),0);}
 const op=request(at,{type:'tg-career-confirm',storyId:locked.storyId,optionId:'A',pages:proof});
 const b=await get();
 db.failNext();
 await assert.rejects(a.execute(op,{expectedToken:saved.token}),{code:'QUOTA'});
 assert.deepEqual(a.snapshot(),saved);
 const once=await a.execute(op,{expectedToken:saved.token});assert.ok(once.committed);
 assert.equal((await b.execute(op,{expectedToken:saved.token})).duplicate,true);
 await assert.rejects(b.execute({...op,id:createId('operation',['other-choice'])},{expectedToken:saved.token}),{code:'STALE'});
 const re=await get(),committed=re.snapshot().payload.world;
 const confirmed=tgCareerStatus(committed,locked).confirmed;
 assert.ok(confirmed);assert.equal(confirmed.optionId,'A');
 if(kind==='G'){
  assert.equal(confirmed.resultId,'R1');
  assert.deepEqual(committed.random.events,at.random.events);
 }else{
  assert.notDeepEqual(committed.random.events,at.random.events);
  assert.equal(tgFormalExposureCounts(committed).get(proof[0].id),1);
  assert.equal(tgCastingContext(committed).count(proof[0].id),1);
 }
 const applied=committed.numeric.receipts.find(r=>r.tgTeacherState);
 const values=at.numeric.evolution.world.teacherStates;
 const delta=JSON.parse(applied.request).operation.raw;
 assert.equal(applied.tgTeacherState.version,2);
 assert.deepEqual(applied.tgTeacherState.before,values);
 for(const [k,v] of Object.entries(values)){
  assert.equal(committed.numeric.evolution.world.teacherStates[k],Math.min(100,Math.max(0,v+delta[k])));
  assert.equal(confirmed.panelAfter[k],committed.numeric.evolution.world.teacherStates[k]);
 }
 assert.equal(committed.numeric.evolution.world.pTeacherState,undefined);
 assert.equal(pendingPanelSettlement(committed),null);
 assert.ok(!projectPhase20Journal(committed).entries.some(e=>e.title===tgCareerStory(locked.storyId).title));
 assert.deepEqual(committed.position,at.position);
 const plotted={...confirmed,reservationKey:tgCareerPresentationKey(committed,locked)};
 assert.equal(projectTGCareerAvg(committed,compiled,locked,{page:0},plotted).view.choices.length,0);
 await re.execute(request(committed,{type:'tg-career-finish',storyId:locked.storyId,pages:[]}));
 const finished=(await get()).snapshot().payload.world;
 assert.deepEqual(finished.numeric,committed.numeric);assert.deepEqual(finished.random,committed.random);assert.deepEqual(finished.position,committed.position);
 assert.equal(tgCurrentCareerReservation(finished),null);
 const journal=projectPhase20Journal(finished);
 const log=journal.entries.find(e=>e.title===tgCareerStory(locked.storyId).title);
 assert.ok(log?.choice && log?.result);
 assert.doesNotMatch(renderPhase20Journal(journal),new RegExp(locked.storyId));

 const notice=pendingPanelSettlement(finished);
 if(notice){
  await re.execute(request(finished,{type:'panel-settlement-read',receiptId:notice.receiptId}));
  assert.equal(pendingPanelSettlement((await get()).snapshot().payload.world),null);
 }
 const next=nextProgression(re.snapshot().payload.world,{enableTGCareer:true});
 assert.ok(next.request.operations.some(op=>op.type==='finish-slot'));
});

test('T/G and P direct state transitions share saturation without applying a P category rule to T/G',async()=>{
 const {pTeacherTransition,tgTeacherTransition,zeroPOffset}=await import('../src/player/p-state.js');
 const {zeroTeacherStates}=await import('../src/runtime/homeroom.js');
 const {displayPanelValue}=await import('../src/player/panel-display.js');
 const base={精神:0.4,熱忱:90,情緒:100,掌控:60};
 assert.equal(displayPanelValue(base.精神,'精神'),'0');assert.deepEqual(zeroTeacherStates(base),[]);
 const t=tgTeacherTransition('T',{精神:-1,熱忱:1,情緒:1,掌控:0},base,zeroPOffset());
 assert.equal(t.before.精神,0.4);assert.equal(t.after.精神,0);assert.deepEqual(zeroTeacherStates(t.after),['精神']);
 assert.equal(t.after.情緒,100);
 const g=tgTeacherTransition('G',{精神:1,熱忱:-2,情緒:-1,掌控:0},base,t.offset);
 assert.equal(g.before.精神,0);assert.equal(g.after.精神,1);
 const p=pTeacherTransition('P4',{精神:1,熱忱:-1,情緒:1,掌控:-1},base,g.offset);
 assert.equal(p.before.精神,1);assert.equal(p.after.精神,2);
 assert.throws(()=>tgTeacherTransition('G',{精神:1,熱忱:1,情緒:1,掌控:1},base,zeroPOffset()),/Invalid G direct-state total/);
});
