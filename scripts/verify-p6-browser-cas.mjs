/** Isolated Chromium: production H4, AVG, worker and native v3 IndexedDB.
 * Default: date-isolated late H4 (6/27), with a real academic-open transaction.
 * --input supplies an untouched pre-draw H4 v3 JSON (or gzip) checkpoint.
 * Run after npm run build; no player profile, game saves or deploy are touched.
 * --layout-only runs the UI routes; --cas-only runs native races/faults.
 * --cas-only --draw-fault checks a failed real weekly write before the draw.
 * Optional --cas-only --fault-input imports an unchanged official last-page save
 * to rerun completion faults alone, without claiming a new draw or browser replay.
 * CHROMIUM_BIN=/path/to/chromium node scripts/verify-p6-browser-cas.mjs --out work/p6-browser-cas.json
 */
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {spawn, execFileSync} from 'node:child_process';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {resolve,join,basename} from 'node:path';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
import {setTimeout as sleep} from 'node:timers/promises';
import {createPreviewServer} from './preview.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {eventWorld} from '../test/support/event-fixtures.js';
import {academicAt,academicApply} from '../test/support/senior-academic.js';
import {calendarDay,SENIOR_CALENDAR_VERSION,THREE_YEAR} from '../src/calendar/calendar.js';
import {p6Week} from '../src/runtime/p6-career.js';
import {P6_CAREER_STORIES} from '../src/runtime/p6-career-catalog.generated.js';

const arg=name=>process.argv.includes(name)?process.argv[process.argv.indexOf(name)+1]:null;
const input=arg('--input'),evidence=resolve(arg('--out')??'work/p6-browser-cas.json');
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
let payload;
if(input){
 const bytes=await readFile(input);
 payload=restoreSave((input.endsWith('.gz')?gunzipSync(bytes):bytes).toString());
}else{
 const date='2029-06-27',slot=calendarDay(date,3,SENIOR_CALENDAR_VERSION).slots[0].id;
 const base=academicAt(eventWorld(74,date,slot,{version:1,mode:THREE_YEAR,difficulty:'hard'}),date);
 payload=createSave(academicApply(base,[{type:'academic',action:'open'}]));
}
const fixtureWeek=p6Week(payload.world.position.date);
assert.ok(fixtureWeek,'Use a pre-draw H4 checkpoint');
const weekNext=['2029-06-09','2029-06-16','2029-06-23','2029-06-29'][Number(fixtureWeek.at(-1))-1];
assert.ok(!payload.world.extensions['teacher-hell/world'].history.some(h=>h.type==='p-career-h4-draw'&&h.data.plan.occurrenceKey==='p6:'+fixtureWeek),'Fixture must precede official draw of its week');
const encoded=encodeSave(payload);
const initialDrawCount=payload.world.extensions['teacher-hell/world'].history.filter(h=>h.type==='p-career-h4-draw').length;
const initialFinishCount=payload.world.extensions['teacher-hell/world'].history.filter(h=>h.type==='p-career-complete'&&String(h.data.occurrenceKey).startsWith('p6:')).length;
const initialSummaryCount=payload.world.extensions['teacher-hell/world'].history.filter(h=>h.type==='aftercare-week-summary').length;

await mkdir('work',{recursive:true});
const build=resolve(arg('--build')??'dist'),buildManifestSha256=digest(await readFile(join(build,'manifest.json'))),sandbox=await mkdtemp(join(build,'p6-cas-')),profile=await mkdtemp(resolve('work','p6-cas-profile-'));
const fixtures=basename(sandbox),recordPath=fixtures+'/fixture.json';
await writeFile(join(sandbox,'fixture.json'),encoded);
let server,chrome,socket;
const results=[];
const sourceCommit=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();
const width=arg('--width')?Number(arg('--width')):null;
if(width!==null)assert.ok([390,1280].includes(width));
const onlyLayout=process.argv.includes('--layout-only'),onlyCas=process.argv.includes('--cas-only');
assert.ok(!onlyLayout||!onlyCas,'Select either a browser layout or a CAS-only run');
const casesToRun=arg('--fault')?[arg('--fault')]:['denied','quota','abort','lost-response'];
const record=async result=>{results.push(result);console.log(JSON.stringify(result));
 await writeFile(evidence,JSON.stringify({sourceCommit,buildManifestSha256,fixture:{sha256:digest(encoded),source:input?'supplied v3 import':'date-isolated late H4 from actual academic-open; seed 74; no full career or graduation claim',position:payload.world.position},engine:'Chromium native IndexedDB',results},null,2)+'\n');};
try{
 server=await createPreviewServer(build);server.listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port+'/';
 chrome=spawn(process.env.CHROMIUM_BIN??'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--user-data-dir='+profile,'--remote-debugging-port=0','about:blank'],{stdio:['ignore','ignore','pipe']});
 const ws=await new Promise((ok,no)=>{
  const timeout=setTimeout(()=>no(Error('Chromium debugger timeout')),20000);
  chrome.on('error',no);chrome.stderr.on('data',data=>{const m=String(data).match(/DevTools listening on (ws:\/\/\S+)/);if(m){clearTimeout(timeout);ok(m[1]);}});
 });
 socket=new WebSocket(ws);await once(socket,'open');let seq=0;const waiting=new Map();
 socket.addEventListener('message',({data})=>{const reply=JSON.parse(data),r=waiting.get(reply.id);if(!r)return;
  clearTimeout(r.timer);waiting.delete(reply.id);reply.error?r.no(Error(JSON.stringify(reply.error))):r.ok(reply.result);});
 const call=(method,params={},sessionId)=>new Promise((ok,no)=>{
  const id=++seq,timer=setTimeout(()=>{waiting.delete(id);no(Error(method+' timed out'));},120000);
  waiting.set(id,{ok,no,timer});socket.send(JSON.stringify({method,id,params,sessionId}));
 });
 async function tab(width){
  const {targetId}=await call('Target.createTarget',{url:'about:blank'}),{sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
  const cmd=(method,p)=>call(method,p,sessionId);
  await cmd('Page.enable',{});await cmd('Runtime.enable',{});
  await cmd('Emulation.setDeviceMetricsOverride',{width,height:width===390?844:800,mobile:width===390,deviceScaleFactor:1});
  await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`
   window.alert=x=>{window.qaAlert=x;};window.confirm=()=>true;
   const Native=window.Worker;
   window.Worker=class extends Native{
    constructor(source,options){
     const fault=window.qaFault, target=window.qaTarget;
     const progress=String(source).includes('/web/progress-worker.js');
     super(source,options);
     if(progress){
      const post=this.postMessage.bind(this);
      let request=null;
      this.postMessage=(msg,...rest)=>{request=msg.request??null;
       if(request)window.qaRequest=structuredClone(msg);
       return post(msg,...rest);};
      this.addEventListener('message',event=>{
       if(fault==='lost-response'&&request?.operations?.[0]?.type===target&&event.data?.ok){window.qaDropped=true;event.stopImmediatePropagation();}
      });
     }
    }
   };
  `});
  const run=async expression=>{
   const s=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
   if(s.exceptionDetails)throw Error(s.exceptionDetails.exception?.description??s.exceptionDetails.text);
   return s.result.value;
  };
  const until=async(expr)=>{for(let i=0;i<800;i++){if(await run(expr))return;await sleep(60);}
   throw Error(expr+': '+await run('JSON.stringify([document.body.innerText.slice(-600),window.qaAlert])'));};
  const select=sel=>'document.querySelector('+JSON.stringify(sel)+')';
  const click=async sel=>{
   const query=select(sel);await until(query+'&&!'+query+'.disabled&&!document.querySelector(".operation-status")');
   await run(query+'.click()');
  };
  const idle=()=>until('!document.querySelector(".operation-status")');
  const home=async()=>{
   await cmd('Page.navigate',{url:origin+'?p6-career=1&qa='+Date.now()});
   await until('!!document.querySelector(\'[data-action="slots"]\')');
  };
  const load=async()=>{await home();await click('[data-action="slots"]');await click('[data-action="load:1"]');await until('!!document.querySelector("main[data-revision]")');};
  const storage=expr=>run(`(async()=>{const {createIndexedDBStorage}=await import('./src/storage/indexeddb.js');
   const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
   try{const old=await db.read(1);${expr}}finally{await db.close();}
  })()`);
  const seed=(source=recordPath)=>storage(`await db.write(1,await fetch(${JSON.stringify(source)}).then(r=>r.json()),old.token);`);
  const exportText=()=>storage(`const {encodeSave}=await import('./src/storage/format.js');return encodeSave(old.payload);`);
  const state=()=>storage(`
   const w=old.payload.world,journal=w.extensions['teacher-hell/world'].history;
   const {currentPCareerStory}=await import('./src/runtime/p-career-state.js');
   const hash=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(value))))).map(n=>n.toString(16).padStart(2,'0')).join('');
   const draw=journal.findLast(h=>h.type==='p-career-h4-draw'),record=currentPCareerStory(w);
   const registry=w.numeric.evolution.world.registry;
   const {studentArtForActor}=await import('./web/story-scene.js');
   const boundStudents=Object.fromEntries(Object.entries(record?.bindings??{}).map(([role,id])=>[role,{
    id,name:registry.profiles[id].displayName,art:studentArtForActor(registry,id),cell:record.wardrobe?.[role]??null
   }]));
   return {token:old.token,digest:await hash(w),position:w.position,numericDigest:await hash(w.numeric),random:w.random,
    drawCount:journal.filter(h=>h.type==='p-career-h4-draw').length,
    finishCount:journal.filter(h=>h.type==='p-career-complete'&&String(h.data.occurrenceKey).startsWith('p6:')).length,
    summaryCount:journal.filter(h=>h.type==='aftercare-week-summary').length,
    annualCount:journal.filter(h=>h.type==='annual-success').length,
    careerCount:journal.filter(h=>h.type==='career-completion').length,
    lastDraw:draw?{data:draw.data,op:draw.operationId}:null,record,boundStudents};
  `);
  const faultedWrite=async(request,fault)=>run(`(async()=>{
   const {createIndexedDBStorage}=await import('./src/storage/indexeddb.js');
   const {createStoredSession}=await import('./src/storage/session.js');
   const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events',faults:{
    beforeCommit({transaction}){
     const fault=${JSON.stringify(fault)};
     if(fault==='abort'){transaction.abort();return;}
     throw new DOMException('P6 native IndexedDB '+fault,fault==='quota'?'QuotaExceededError':'NotAllowedError');
    }
   }});
   try{const {slot,request,expectedToken}=${JSON.stringify(request)};
    const session=await createStoredSession(db,slot);
    await session.execute(request,{expectedToken});return {ok:true};
   }catch(error){return {ok:false,code:error.code,name:error.name,message:error.message};}
   finally{await db.close();}
  })()`);
  const drawRequestAt=()=>storage(`
   const {nextAftercareOperation}=await import('./src/runtime/aftercare.js');
   const next=nextAftercareOperation(old.payload.world,{enableP6:true});
   if(next.status!=='advance')throw Error('Need an untouched H4 draw checkpoint');
   return {slot:1,request:next.request,expectedToken:old.token,storySourceBase:new URL('.',document.baseURI).href};
  `);
  const requestAt=action=>storage(`const w=old.payload.world;
   const {currentPCareerStory}=await import('./src/runtime/p-career-state.js');
   const {makePCareerStoryRequest}=await import('./web/p-career-view.js');
   return {slot:1,request:makePCareerStoryRequest(w,currentPCareerStory(w),${JSON.stringify(action)}),expectedToken:old.token,storySourceBase:new URL('.',document.baseURI).href};
  `);
  // Replay transport requests in the unchanged production worker, not a test store.
  const replay=request=>run(`(async()=>{const worker=new Worker(new URL('./web/progress-worker.js',document.baseURI),{type:'module'});
   try{return await new Promise((ok,no)=>{worker.onmessage=event=>ok({ok:event.data.ok,code:event.data.code,message:event.data.message});
    worker.onerror=no;worker.postMessage(${JSON.stringify(request)});});}finally{worker.terminate();}
  })()`);
  const close=()=>call('Target.closeTarget',{targetId});
  return {run,until,click,idle,home,load,seed,state,replay,requestAt,drawRequestAt,faultedWrite,exportText,close};
 }
 const progress='[data-action="progress"]';
 const active='!!document.querySelector("[data-p-career^=P6-]")';
 const pageStamp='document.querySelector(\'[aria-label="頁碼"]\')?.textContent';
 const step=async(a,action,n,total)=>{
  const previous=await a.run(pageStamp),target=n+'／'+total;
  if(previous===target)throw Error('Page turn already reached its destination');
  const selector='[data-story-action="'+action+'"]';
  for(let tries=0;tries<45;tries++){
   const observed=await a.run(pageStamp);
   if(observed===target){await a.idle();return;}
   assert.equal(observed,previous,'page turn skipped a page');
   await a.run(`(()=>{const button=document.querySelector(${JSON.stringify(selector)});
    if(button&&!button.disabled&&!document.querySelector('.operation-status,.overlay'))button.click();})()`);
   await sleep(350);
  }
  await a.until(pageStamp+'==='+JSON.stringify(target));await a.idle();
 };
 const weeklyStamp=`JSON.stringify([document.querySelector('main[data-revision]')?.dataset.revision,
   document.querySelector('.story-view')?.dataset.storyState,document.querySelector('.story-page-number')?.textContent,
   document.querySelector('.overlay')?.textContent??null])`;
 const weeklyControl=async a=>{
  await a.idle();
  const before=await a.run(weeklyStamp);
  const next=await a.run(`(()=>{
   const overlay=document.querySelector('.overlay');
   if(overlay){const review=overlay.querySelector('[data-action^="review-ack:"]'),close=overlay.querySelector('[data-action="close"]');
    return {overlay:review?.dataset.action??close?.dataset.action??'no-close'};
   }
   const select=document.querySelector('[data-story-action="select"]');
   if(select)return {choice:document.querySelector('[data-option-id="refer"]')?.dataset.optionId??select.dataset.optionId};
   for(const action of ['next','confirm','resume','finish'])
    if(document.querySelector('[data-story-action="'+action+'"]'))return {action};
   return {progress:!!document.querySelector('[data-action="progress"]')};
  })()`);
  if(next.overlay)await a.click('.overlay [data-action='+JSON.stringify(next.overlay)+']');
  else if(next.choice)await a.click('[data-option-id="'+next.choice+'"]');
  else if(next.action)await a.click('[data-story-action="'+next.action+'"]');
  else if(next.progress)await a.click(progress);
  else throw new Error('No real H4 control: '+await a.run('JSON.stringify([document.body.innerText.slice(-600),window.qaAlert])'));
  await a.until(weeklyStamp+'!=='+JSON.stringify(before));await a.idle();return next;
 };
 async function begin(a){
  await a.home();await a.seed();await a.load();
  console.error('Loaded untouched browser fixture at '+payload.world.position.date);
  const interruptions=[];
  for(let n=0;n<48&&!await a.run(active);n++){
   if(await a.run('!!document.querySelector("[data-p-career-loading]")')){await a.until(active);break;}
   const action=await weeklyControl(a);
   if(!action.progress)interruptions.push(action);
   console.error('H4 driver '+JSON.stringify(action));
  }
  await a.until(active);await a.idle();
  const s=await a.state();
  assert.equal(s.drawCount,initialDrawCount+1);
  assert.equal(s.finishCount,initialFinishCount);
  assert.equal(s.summaryCount,initialSummaryCount);
  assert.equal(s.record.storyId,s.lastDraw.data.plan.storyId);
  const meta=P6_CAREER_STORIES.find(row=>row.id===s.record.storyId);
  assert.ok(meta?.trigger.dates.includes(s.position.date));
  assert.equal(s.position.slotId,'vacation-day');
  assert.equal(meta.trigger.poolRef,fixtureWeek);
  if(fixtureWeek==='week-4')assert.equal(s.record.narrativeSlot,'afternoon');
  assert.ok(meta.trigger.slots.includes(s.record.narrativeSlot));
  assert.ok(s.lastDraw.data.candidateIds.includes(s.record.storyId));
  assert.equal(s.lastDraw.data.plan.sourceSha256,meta.sha256);
  console.error('Official browser draw '+meta.id+' / '+s.position.date);
  return {s,meta,interruptions,story:JSON.parse(await readFile(resolve('content/events-v1/P/P6',meta.id+'.json'),'utf8'))};
 }
 async function allPages(a,{story,s},current=0){
  let scene=null,light=null,cast=[], checked=[];
  for(let index=0;index<story.pages.length;index++){
   const authored=story.pages[index];
   if(authored.background){scene=authored.background;light=null;}
   if(authored.light)light=authored.light;
   cast=cast.filter(id=>!(authored.exit??[]).includes(id)).concat(authored.enter??[]);
   if(index<current)continue;
   const rendered={chat:'.story-chat-bubble',phone:'.story-phone-content',email:'.story-document-content'}[authored.presentation]??'.story-text';
   const text=await a.run('Array.from(document.querySelectorAll('+JSON.stringify(rendered)+')).at(-1)?.textContent');
   assert.equal(text,authored.text,'actual shared AVG text page '+(index+1));
   assert.equal(await a.run('document.querySelectorAll(".story-actor").length'),cast.length);
   assert.equal((await a.run('document.querySelector("#app").dataset.sceneName'))?.split('/').at(-1).startsWith(scene+'-'),true);
   await a.until('document.querySelector("#app").dataset.sceneAsset==="ready"');
   const actualAsset=await a.run('document.querySelector("#app").dataset.sceneName');
   assert.ok([scene+'-'+light+'.webp',scene+'-shared.webp'].includes(actualAsset));
   if(authored.presentation==='monologue')assert.equal(await a.run('document.querySelector(".story-speaker--floating")?.textContent'),'老師（獨白）');
   for(const role of cast){
    const actor=story.participants[role];
    assert.ok(actor?.art);
    const student=actor.art.kind==='student';
    const binding=student?s.boundStudents[role]:null;
    if(student){assert.ok(binding?.id&&binding?.name);assert.match(binding.cell,/^graduation-trip-[1-3]$/);assert.match(binding.art,/^student-\d{3}$/);}
    const pose=authored.pose?.[role];
    const query=student
     ?'.story-actor[aria-label='+JSON.stringify(binding.name)+'] canvas[data-story-portrait='+JSON.stringify(binding.art)+'][data-story-wear="casual"][data-story-cell='+JSON.stringify(binding.cell)+']'
     :'canvas[data-story-adult='+JSON.stringify(actor.art.id)+']';
    await a.until('!!document.querySelector('+JSON.stringify(query)+')&&document.querySelector('+JSON.stringify(query)+').closest(".story-actor").classList.contains("story-actor--art-ready")');
    if(!student&&pose)assert.equal(await a.run('document.querySelector('+JSON.stringify(query)+').dataset.adultPose'),pose);
   }
   checked.push({page:index+1,scene,light,cast:[...cast],speaker:authored.speaker??null});
   if(index+1<story.pages.length)await step(a,'next',index+2,s.record.pageCount);
  }
  return checked;
 }
 const finish='[data-story-action="finish"]';
 const afterFinish=async(a,start)=>{
  await a.until('!'+active);await a.idle();
  const done=await a.state();assert.equal(done.finishCount,initialFinishCount+1);
  assert.equal(done.drawCount,initialDrawCount+1);
  assert.equal(done.record.completed,true);
  assert.equal(done.record.storyId,start.record.storyId);
  assert.deepEqual(done.position,start.position);assert.equal(done.numericDigest,start.numericDigest);
  assert.deepEqual(done.random,start.random);
  return done;
 };
 async function faultCases(a,faultPath,opened){
  for(const fault of casesToRun){
   assert.ok(['denied','quota','abort','lost-response'].includes(fault));
   await a.home();await a.seed(faultPath);await a.load();await a.until(active);await a.idle();
   const before=await a.state();
   assert.equal(before.record.storyId,opened.record.storyId);
   assert.equal(before.record.page,before.record.pageCount-1);
   const request=await a.requestAt('finish');
   await a.run('window.qaFault='+JSON.stringify(fault)+';window.qaTarget="p-complete";window.qaAlert=null;');
   if(fault==='lost-response'){
    // Do not await the deliberately dropped response; a separate read is authoritative.
    await a.run(`(()=>{window.qaHeldWorker=new Worker(new URL('./web/progress-worker.js',document.baseURI),{type:'module'});
     window.qaHeldWorker.postMessage(${JSON.stringify(request)});})()`);
    await a.until('window.qaDropped===true');
    const saved=await a.state();assert.equal(saved.finishCount,initialFinishCount+1);
    await a.load();await a.idle();assert.deepEqual(await afterFinish(a,opened),saved);
    assert.ok((await a.replay(request)).ok);assert.deepEqual(await a.state(),saved);
   }else{
    const failure=await a.faultedWrite(request,fault);
    assert.equal(failure.ok,false);
    assert.match(failure.message,fault==='abort'?/abort/i:new RegExp('P6 native IndexedDB '+fault));
    assert.deepEqual(await a.state(),before,'atomic storage failure changed world, token or random state');
    await a.run('window.qaFault=null;window.qaAlert=null;');
    assert.ok((await a.replay(request)).ok);
    await a.load();await afterFinish(a,opened);
   }
   await record({case:'native IndexedDB '+fault,operation:'p-complete',id:opened.record.storyId,numericChanges:0,status:'pass'});
  }
 }
 const capturedFault=arg('--fault-input');
 if(process.argv.includes('--draw-fault')){
  assert.ok(onlyCas,'Use --cas-only with --draw-fault');
  const a=await tab(1280);await a.home();await a.seed();const pristine=await a.state();
  const request=await a.drawRequestAt();
  assert.deepEqual(request.request.operations,[{type:'aftercare-week',includeP6:true}]);
  const failure=await a.faultedWrite(request,'abort');
  assert.equal(failure.ok,false);assert.match(failure.message,/abort/i);
  assert.deepEqual(await a.state(),pristine,'aborted draw advanced world, token or RNG');
  assert.ok((await a.replay(request)).ok);
  const saved=await a.state();
  assert.equal(saved.drawCount,pristine.drawCount+1);
  assert.equal(saved.finishCount,pristine.finishCount);
  assert.ok(saved.lastDraw.data.plan.storyId?.startsWith('P6-'));
  assert.ok((await a.replay(request)).ok);assert.deepEqual(await a.state(),saved);
  await record({case:'native IDB abort before committing actual weekly draw; same request reproduces single draw',
   id:saved.lastDraw.data.plan.storyId,nonce:request.request.id,draw:saved.lastDraw,abortedWorldUnchanged:true,replaySafe:true,status:'pass'});
  await a.close();
 }
 if(capturedFault){
  assert.ok(onlyCas,'Use --cas-only with --fault-input');
  const lastPayload=restoreSave(await readFile(capturedFault,'utf8'));
  const {currentPCareerStory}=await import('../src/runtime/p-career-state.js');
  const held=currentPCareerStory(lastPayload.world);
  assert.ok(held?.storyId.startsWith('P6-')&&!held.completed&&held.page===held.pageCount-1,'Fault fixture must be a genuine P6 last page before finish');
  assert.equal(lastPayload.world.identity.attemptId,payload.world.identity.attemptId);
  const journal=lastPayload.world.extensions['teacher-hell/world'].history;
  assert.ok(journal.some(h=>h.type==='p-career-h4-draw'&&h.data.plan.storyId===held.storyId),'Fault fixture requires an official P6 draw receipt');
  const faultPath=fixtures+'/last-page.json';
  await writeFile(join(sandbox,'last-page.json'),encodeSave(lastPayload));
  const a=await tab(1280);
  await a.home();await a.seed(faultPath);const opened=await a.state();
  await faultCases(a,faultPath,opened);await a.close();
 }
 for(const size of onlyCas?[]:width===null?[1280,390]:[width]){
  const a=await tab(size),start=await begin(a),{s,meta}=start;
  assert.equal(await a.run('innerWidth'),size);
  assert.ok(await a.run('document.querySelector(".story-reader").getBoundingClientRect().right<=innerWidth+1'));
  await a.load();await a.until(active);assert.deepEqual(await a.state(),s);
  await step(a,'next',2,s.record.pageCount);
  await a.load();await a.until(active);assert.equal(await a.run(pageStamp),'2／'+s.record.pageCount);
  assert.equal((await a.state()).record.page,1);
  await step(a,'previous',1,s.record.pageCount);
  console.error('Replay all pages at '+size+'px');
  const actualPages=await allPages(a,start);
  await a.click(finish);const done=await afterFinish(a,s),request=await a.run('window.qaRequest');
  assert.equal(request.request.operations[0].type,'p-complete');
  assert.ok((await a.replay(request)).ok,'identical official completion safe to resend');
  assert.deepEqual(await a.state(),done,'duplicate completion touched native persistence');
  await a.load();await a.until('!!document.querySelector(\'[data-action="p-career-replay"]\')');
  assert.deepEqual(await a.state(),done);
  const continued=[];
  let resumed=await a.state();
  for(let n=0;n<48&&resumed.summaryCount===initialSummaryCount;n++){
   continued.push(await weeklyControl(a));resumed=await a.state();
  }
  assert.equal(resumed.position.date,weekNext);assert.equal(resumed.summaryCount,initialSummaryCount+1);
  assert.equal(resumed.finishCount,initialFinishCount+1);assert.equal(resumed.annualCount,done.annualCount);
  assert.equal(resumed.careerCount,done.careerCount);
  await record({case:'actual weekly draw, all AVG pages, two native reloads, previous, one completion and resumed week',width:size,id:meta.id,sha256:meta.sha256,date:s.position.date,draw:s.lastDraw,bindings:s.boundStudents,actualPages,completed:done.finishCount,weeklySummary:resumed.summaryCount,interruptionControls:start.interruptions,resumptionControls:continued,numericChanges:0,resendDuplicate:true,status:'pass'});
  await a.close();
 }
 if(!onlyLayout&&!capturedFault&&!process.argv.includes('--draw-fault')){
  // Two simultaneous page requests from the same position (one next, one previous):
  // the loser cannot advance from a stale revision or consume another occurrence.
  const a=await tab(1280),b=await tab(1280),start=await begin(a),{s}=start;
  await step(a,'next',2,s.record.pageCount);await b.load();await b.until(active);
  const before=await a.state();
  const [next,previous]=await Promise.all([a.requestAt('next'),b.requestAt('previous')]);
  const race=await Promise.all([a.replay(next),b.replay(previous)]);
  assert.equal(race.filter(result=>result.ok).length,1);
  assert.equal(race.find(result=>!result.ok)?.code,'STALE');
  const winner=await a.state();
  assert.equal(winner.token.revision,before.token.revision+1);
  assert.ok([0,2].includes(winner.record.page));
  assert.equal(winner.drawCount,before.drawCount);
  assert.equal(winner.finishCount,before.finishCount);
  const loser=winner.record.page===2?previous:next;
  assert.equal((await a.replay(loser)).code,'STALE');
  await record({case:'two native Worker tabs: same revision, opposite page directions, stale replay rejected',id:s.record.storyId,winnerPage:winner.record.page,revision:winner.token.revision,status:'pass'});
  await a.load();await a.until(active);await b.load();await b.until(active);
  await allPages(a,start,winner.record.page);
  const castReady=await a.exportText(), faultPath=fixtures+'/last-page.json';
  await writeFile(join(sandbox,'last-page.json'),castReady);
  await b.load();await b.until(active);
  const [finishA,finishB]=await Promise.all([a.requestAt('finish'),b.requestAt('finish')]);
  assert.deepEqual(finishA,finishB);
  const concurrent=await Promise.all([a.replay(finishA),b.replay(finishB)]);
  assert.ok(concurrent.some(result=>result.ok));
  for(const rejected of concurrent.filter(result=>!result.ok))assert.equal(rejected.code,'STALE');
  assert.ok((await a.replay(finishA)).ok);
  await a.load();await b.load();
  await afterFinish(a,s);await afterFinish(b,s);
  assert.deepEqual(await a.state(),await b.state());
  await record({case:'concurrent stale tabs and identical completion',id:s.record.storyId,staleRejected:true,firstPage:winner.record.page,numericChanges:0,status:'pass'});
  await b.close();
  await faultCases(a,faultPath,start.s);
  await a.close();
 }
 console.log(JSON.stringify({passed:results.length,evidence}));
}finally{
 socket?.close();if(chrome){chrome.kill();await Promise.race([once(chrome,'exit'),sleep(1000)]);}
 if(server)await new Promise(ok=>server.close(ok));
 await rm(sandbox,{recursive:true,force:true});await rm(profile,{recursive:true,force:true});
}
