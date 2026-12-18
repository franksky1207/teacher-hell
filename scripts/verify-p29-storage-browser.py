"""Chromium on native IndexedDB; isolated same-origin old/current Workers.

P29_OLD_ROOT=/path/to/unmodified/pre-P29-checkout CHROMIUM_BIN=/path/to/chromium \
  python scripts/verify-p29-storage-browser.py

The audited pre-P29 main cut is 811fdb941cde8b6ee4e0178f8f017f5e1cb785c0.
The old checkout must match the exact Worker, model, and materialized adapter blobs. No live origin or existing saves are used.
"""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
import hashlib,json,os
from playwright.sync_api import sync_playwright
repo=Path(__file__).resolve().parents[1]
old=Path(os.environ['P29_OLD_ROOT']).resolve()
for path, expected in {
 'src/storage/materialized.js':'a9f6c73a197048b6421a032835753d10d94d75ac',
 'web/progress-worker.js':'207eced71bf52dccae5f303cf00da1747540c6e6',
 'src/runtime/model.js':'2f45efe2a814edbbffb8034ef1010e8df1157628',
}.items():
 blob=(old/path).read_bytes()
 if hashlib.sha1(f'blob {len(blob)}\0'.encode()+blob).hexdigest()!=expected:
  raise ValueError('Pre-P29 Git blob differs: '+path)
class Serve(SimpleHTTPRequestHandler):
 def __init__(self,*a,**kw): super().__init__(*a,directory=str(repo),**kw)
 def translate_path(self,path):
  rel=Path(super().translate_path(path)).relative_to(repo)
  if rel.parts and rel.parts[0] in ('old','new'):
   return str((old if rel.parts[0]=='old' else repo).joinpath(*rel.parts[1:]))
  return str(repo/'.p29-unreachable')
 def do_GET(self):
  if self.path=='/index.html':
   self.send_response(200);self.send_header('Content-Type','text/html; charset=utf-8');self.end_headers()
   self.wfile.write(b'<meta charset=utf-8><title>Private storage contract proof</title>');return
  if not self.path.startswith(('/old/','/new/')):
   self.send_error(404);return
  super().do_GET()
 def log_message(self,*a):pass

server=ThreadingHTTPServer(('127.0.0.1',0),Serve)
Thread(target=server.serve_forever,daemon=True).start()
with sync_playwright() as p:
 engine=os.environ.get('P29_BROWSER','chromium')
 b=p.webkit.launch() if engine=='webkit' else p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox','--disable-dev-shm-usage','--single-process'])
 c=b.new_context(service_workers='block')
 page=c.new_page()
 page.goto(f'http://127.0.0.1:{server.server_port}/index.html')
 page.set_default_timeout(180000)
 result=page.evaluate("""async () => {
 const attempt=async job=>{try{await job();return null;}catch(error){return {code:error.code,name:error.name,message:error.message};}};
 const check=(ok,label)=>{if(!ok)throw Error(label);};
 const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
 const {createIndexedDBStorage}=await import('/new/src/storage/indexeddb.js');
 const {createIndexedDBStorage:createOldStorage}=await import('/old/src/storage/indexeddb.js');
 const {studentAppearanceRequest}=await import('/new/src/runtime/student-appearance.js');
 const {studentAppearanceState}=await import('/new/src/runtime/student-appearance-journal.js');
 const {createIntegratedDirectOpening}=await import('/new/src/runtime/opening.js');
 const {createDirectAbilityDraft}=await import('/new/src/player/direct-ability-draft.js');
 const {prepareWorldSequenceWithStories,prepareWorldOperation}=await import('/new/src/runtime/transactions.js');
 const {createSave}=await import('/new/src/storage/format.js');
 const {planProgression,nextProgression}=await import('/new/src/runtime/progression.js');
 const {finishBeforeBoundary}=await import('/new/web/calendar-boundary-view.js');
 const {calendarDay,gradeAt}=await import('/new/src/calendar/calendar.js');
 const {studentAppearanceOpportunity}=await import('/new/src/runtime/student-appearance.js');
 const seed=25025,difficulty='normal',options={enablePCareer:true,enableTGCareer:true,enableP6:true,confirmAftercareBoundary:true,enableP29:true};
 const opening=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'p29-formal-fixture',taipeiDate:'2026-12-17',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 const {pendingPhase21dNarration}=await import('/new/src/runtime/phase21d-narration.js');
 const {createId}=await import('/new/src/contracts/foundation.js');
 let start=opening, pending;
 while((pending=pendingPhase21dNarration(start))){
  const {revision}=start.extensions['teacher-hell/world'],{attemptId,playerId}=start.identity,type='phase21d-narration-page';
  start=prepareWorldOperation(start,{id:createId('operation',[attemptId,type,String(revision)]),actorId:playerId,attemptId,expectedRevision:revision,calendarContext:{kind:'routine'},preconditions:[],operations:[{type,sourceId:pending.sourceId,page:pending.page+1}]}).world;
 }
 const reached=(await prepareWorldSequenceWithStories(start,c=>{
  check(c.position.date===opening.position.date,'Unexpected first-day departure');
  if(c.appearance)return null;
  const next=planProgression(c);
  check(next.status==='action','No routine appointment path: '+next.status);
  return {request:next.request};
 },{limit:70,progressionOptions:options,headless:true})).world;
 check(studentAppearanceOpportunity(reached),'Fixture no longer reaches legal appearance');
 const fixture=JSON.stringify(createSave(reached,opening));
 const ordinaryAdvance=nextProgression(reached,options).request;
 const starts=[];
 const make=(layout)=>{
  const worker=new Worker('/'+layout+'/web/progress-worker.js',{type:'module'});
  starts.push(worker);
  return (message)=>new Promise((resolve,reject)=>{
   const timeout=setTimeout(()=>reject(Error(layout+' timeout '+JSON.stringify(Object.keys(message)))),75000);
   worker.onmessage=e=>{clearTimeout(timeout);resolve(e.data);};
   worker.onerror=e=>{clearTimeout(timeout);reject(Error(e.message));};
   worker.postMessage({slot:1,changeClient:'p29-qa-'+layout,...message});
  });
 };
 const old=make('old'),reviewOld=make('old'),freshOld=make('old'),fresh=make('new'),peer=make('new');
 const driverOpts={factory:indexedDB,namespace:'test',testId:'preview-no-events'};
 const adapter=createIndexedDBStorage(driverOpts), oldAdapter=createOldStorage(driverOpts);
 const oldBefore=await old({import:fixture,expectedToken:null,confirmed:true});
 check(oldBefore.ok,'Old V3 import before activation '+JSON.stringify(oldBefore));
 const baseline=await adapter.read(1), baselineToken=baseline.token;
 const held=await old({transactionLease:true,primeTransaction:true});
 check(held.ok&&held.transactionRetained&&same(held.record.token,baselineToken),'Old worker did not hold original lease');
 const outdatedReview=await reviewOld({reviewImport:fixture});
 check(outdatedReview.ok,'Old pre-P29 import review failed');
 // Freeze an actual old adapter write after it read the original native head,
 // but before its CAS begins. The new Worker has its own SubtleCrypto object.
 let enter, resume;
 const reachedHash=new Promise(r=>{enter=r;});
 const hold=new Promise(r=>{resume=r;});
 const digest=crypto.subtle.digest.bind(crypto.subtle);
 crypto.subtle.digest=async (...args)=>{enter();await hold;return digest(...args);};
 const racingWrite=attempt(()=>oldAdapter.write(1,baseline.payload,baselineToken));
 try{
  await Promise.race([reachedHash,racingWrite.then(r=>{throw Error('Old write never reached the staged native CAS: '+JSON.stringify(r));}),
    new Promise((_,reject)=>setTimeout(()=>reject(Error('Old writer did not reach hash barrier')),20000))]);
  const roll=studentAppearanceRequest(baseline.payload.world,'p29-reserve');
  const published=await fresh({request:roll,expectedToken:baselineToken,transactionLease:true});
  check(published.ok,'Current worker could not record legitimate reserve '+JSON.stringify(published));
  crypto.subtle.digest=digest;
  const after=await adapter.read(1), active=studentAppearanceState(after.payload.world).current;
  const readMeta=await adapter.inspect(1,{readView:true,verifyPages:true});
  check(active.phase==='reserved'&&readMeta.authority[0]==='materialized-v5-p29-v1','P29 writer/readback not marked');
  check(same(after.payload.world.position,baseline.payload.world.position)&&same(after.payload.world.random,baseline.payload.world.random)&&same(after.payload.world.numeric,baseline.payload.world.numeric),'Private-time operation changed authoritative world/RNG');
  crypto.subtle.digest=digest;resume();
  const interleave=await racingWrite;
  check(interleave?.code==='CORRUPT','Old CAS accepted new head or failed for a different reason '+JSON.stringify(interleave));
  const oldLease=await old({request:ordinaryAdvance,expectedToken:baselineToken,transactionLease:true});
  const oldSummary=await freshOld({summary:true});
  const oldDelete=await freshOld({delete:true,confirmed:true,expectedToken:after.token});
  const oldRecovery=await reviewOld({reviewedImport:{id:outdatedReview.review.reviewId,sha256:outdatedReview.review.sourceSha256},expectedToken:baselineToken,confirmed:true});
  const oldRead=await freshOld({});
  for(const [label,attempted] of Object.entries({oldLease,oldSummary,oldDelete,oldRecovery,oldRead}))
   check(!attempted.ok&&attempted.code==='CORRUPT',label+' bypassed old version barrier '+JSON.stringify(attempted));
  check(same(await adapter.read(1),after),'Old writer changed native token or V3 payload');
  const strictLegacy=createIndexedDBStorage({...driverOpts,legacyPages:true});
  const legacyInspect=await attempt(()=>strictLegacy.inspect(1));
  const legacyWrite=await attempt(()=>strictLegacy.write(1,baseline.payload,after.token));
  check(legacyInspect?.code==='VERSION'&&legacyWrite?.code==='VERSION','Legacy page adapter bypassed protected writes');
  await strictLegacy.close();
  const persistedText=JSON.stringify(after.payload);
  const oldV3Review=await freshOld({slot:2,reviewImport:persistedText});
  check(!oldV3Review.ok,'Old worker accepted P29 logical payload for import');
  const slotB=await fresh({slot:2,import:persistedText,expectedToken:null,confirmed:true});
  const slotC=await fresh({slot:3,import:fixture,expectedToken:null,confirmed:true});
  check(slotB.ok&&slotC.ok,'New worker import into unused slots failed');
  const sameRollSlot=await adapter.read(2), untouchedSlot=await adapter.read(3);
  check(same(sameRollSlot.payload,after.payload)&&same(untouchedSlot.payload,baseline.payload),'V3 logical payload changed or slots are not independent');
  check((await adapter.inspect(2,{readView:true})).authority[0]==='materialized-v5-p29-v1'&&(await adapter.inspect(3,{readView:true})).authority[0]===5,'Layout migration not slot-scoped');
  const newAdvance=await fresh({request:{...ordinaryAdvance,expectedRevision:after.token.revision},expectedToken:after.token});
  check(!newAdvance.ok&&newAdvance.code==='STUDENT_APPEARANCE_PENDING','New worker advanced out of pending appearance');
  const resumed=await fresh({});
  check(resumed.ok&&resumed.record.payload.world.extensions['teacher-hell/world'].studentAppearance.version===1,'Native fresh worker cannot reopen saved reservation');
  const duplicate=await fresh({request:roll,expectedToken:baselineToken});
  check(duplicate.ok&&same(duplicate.record.token,after.token)&&same(await adapter.read(1),after),'Lost reply retry redrew or rewrote generation');
  const displayed=await fresh({request:studentAppearanceRequest(after.payload.world,'p29-displayed'),expectedToken:after.token,transactionLease:true});
  check(displayed.ok,'Worker failed displayed phase '+JSON.stringify(displayed));
  const shown=await adapter.read(1);
  check(studentAppearanceState(shown.payload.world).current.phase==='displayed','Displayed phase missing');
  const nextCommand=studentAppearanceRequest(shown.payload.world,'p29-complete');
  const race=await Promise.all([fresh({request:nextCommand,expectedToken:shown.token,transactionLease:true}),peer({request:nextCommand,expectedToken:shown.token,transactionLease:true})]);
  check(race.some(result=>result.ok)&&race.every(result=>result.ok||result.code==='STALE'),'Unexpected competing-completion outcome '+JSON.stringify(race));

  const done=await adapter.read(1), state=studentAppearanceState(done.payload.world);
  check(state.current.phase==='completed'&&state.counts[active.actorId]===1,'Completion counted incorrectly');
  check(same(done.payload.world.numeric,baseline.payload.world.numeric)&&same(done.payload.world.random,baseline.payload.world.random),'Completion changed formal authority');
  return {seed,opening:baselineToken,marked:after.token,active,interleave:interleave.code,oldLease:oldLease.code,oldSummary:oldSummary.code,oldDelete:oldDelete.code,oldImportCommit:oldRecovery.code,oldImportP29OnEmptySlot:{ok:oldV3Review.ok,code:oldV3Review.code??null,error:oldV3Review.error??oldV3Review.message??null},oldRead:oldRead.code,legacyPageGuard:legacyWrite.code,duplicateGeneration:duplicate.record.token.generation,slotIsolation:true,newAdvance:newAdvance.code,unchanged:true,displayed:true,completed:true,completionRace:race.map(r=>({ok:r.ok,code:r.code??null})),count:state.counts[active.actorId]};
 }finally{
  crypto.subtle.digest=digest;resume();
  await Promise.allSettled([racingWrite,adapter.close(),oldAdapter.close()]);
  starts.forEach(w=>w.terminate());
 }
 }""")
 print(json.dumps({'browser':engine,'version':b.version,**result},ensure_ascii=False),flush=True)
 b.close()
