/** Loopback Chromium only. Test saves and profiles are created and destroyed here. */
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {readFileSync} from 'node:fs';
import {resolve,join,basename} from 'node:path';
import {setTimeout as pause} from 'node:timers/promises';
import {createPreviewServer} from './preview.js';
import {createCandidate} from '../src/player/creation.js';
import {createCareerOpening} from '../src/runtime/opening.js';
import {createSave,encodeSave} from '../src/storage/format.js';
import {eventWorld} from '../test/support/event-fixtures.js';
import {academicAt} from '../test/support/senior-academic.js';
import {runtimeOf} from '../src/runtime/model.js';
import {createId} from '../src/contracts/foundation.js';
import {nextProgression} from '../src/runtime/progression.js';
import {prepareWorldOperation,forkWorldAttempt} from '../src/runtime/transactions.js';
import {tgCareerDay} from '../src/runtime/tg-eligibility.js';
import {tgDrawRecord,tgCurrentCareerReservation} from '../src/runtime/tg-career-state.js';
import {pDay} from '../src/runtime/p-career.js';
import {pCareerAction,pCareerHistory,currentPCareerStory} from '../src/runtime/p-career-state.js';

const build=resolve('dist'),files=await mkdtemp(join(build,'avg-qa-'));
await mkdir(resolve('work'),{recursive:true});
const browserProfile=await mkdtemp(resolve('work','avg-qa-browser-'));
const evidence=resolve(process.env.AVG_EVIDENCE_DIR??'work/19d-browser-evidence');
await mkdir(evidence,{recursive:true});
let browser,server,socket;
const opening=key=>createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),
 seed:75,taipeiDate:'2026-11-06',difficulty:'normal',subject:'國文',careerKey:key});
const apply=(w,op)=>prepareWorldOperation(w,{id:'operation:'+JSON.stringify(['19D-browser',String(runtimeOf(w).revision),op.type]),
 attemptId:w.identity.attemptId,expectedRevision:runtimeOf(w).revision,actorId:w.identity.playerId,
 preconditions:[],calendarContext:{kind:'formal-event'},operations:[op]}).world;
function prepareTG(name,key,date,accept){
 const later=date>='2028-07-24';
 const home=later?eventWorld(74):opening(key);
 const start=academicAt(home,date,'early');
 const record=tgDrawRecord(start),pick=record.selected.find(accept);
 if(!pick)return null;
 const drawn=apply(start,{type:'tg-career-draw'});
 const w=academicAt(drawn,date,pick.slotId),reservation=tgCurrentCareerReservation(w);
 assert.equal(reservation.storyId,pick.storyId);
 return {name,home:later?null:home,w,storyId:pick.storyId,priority:pick.priorityStudent};
}
function prepareP(category,date,predicate=()=>true){
 const later=date>='2027-01-20';
 const home=later?eventWorld(74):opening('19D-'+category);
 for(let i=0;i<12;i++){
  const o=i===0?home:later?eventWorld(74+i):opening('19D-'+category+'-'+i);
  const start=academicAt(o,date,pDay(date).firstSlot);
  const adopted=apply(start,pCareerAction(start));
  if(pCareerAction(adopted)?.type!=='p-draw')continue;
  const drawn=apply(adopted,pCareerAction(adopted)),selected=pCareerHistory(drawn).at(-1);
  if(selected.status!=='selected'||selected.startSlot==='lunch'&&pDay(date).interlude||!predicate(selected))continue;
  let w=academicAt(drawn,date,selected.startSlot);
  const record=currentPCareerStory(w);
  assert.equal(record.storyId,selected.storyId);
  if(category==='P2'){
   const source=JSON.parse(readFileSync('content/events-v1/P/P2/'+record.storyId+'.json','utf8'));
   const boundary=source.pages.findIndex((page,i)=>i>0&&page.dayOffset!==undefined&&page.dayOffset!==0);
   if(boundary<1)continue;
   for(let page=1;page<boundary;page++)w=apply(w,{type:'p-page',direction:'next',occurrenceKey:record.occurrenceKey});
  }
  return {name:category,home:later?null:o,w,storyId:selected.storyId};
 }
 throw Error('No legal isolated fixture for '+category);
}
function prepareP4(){
 const base=eventWorld(74);
 const o=forkWorldAttempt(base,{attemptId:createId('attempt',['p-lunch','97']),
  seeds:{settlement:3,streams:Object.fromEntries(Object.keys(base.random).map(k=>[k,3]))}});
 let w=academicAt(o,'2028-07-29','morning');
 w=apply(w,{type:'p-adopt'});
 w=apply(w,{type:'p-draw'});
 for(let step=0;!currentPCareerStory(w)&&step<6;step++)
  w=prepareWorldOperation(w,nextProgression(w).request).world;
 const record=currentPCareerStory(w);
 assert.equal(record?.storyId,'P4-071');
 return {name:'P4',home:null,w,storyId:record.storyId};
}
try{
 const wanted=new Set((process.env.AVG_CASES??'').split(',').filter(Boolean));
 const tests=Object.entries({
  T:()=>prepareTG('T','19B-fixed-4','2026-07-20',r=>r.type==='T'),
  G:()=>['2026-11-09','2026-11-16','2026-11-23'].filter(d=>tgCareerDay(academicAt(opening('19B-fixed-2'),d,'early')).eligible)
   .map(d=>prepareTG('G','19B-fixed-2',d,r=>r.type==='G')).find(Boolean),
  senior:()=>prepareTG('senior','canonical','2029-03-05',r=>!!r.priorityStudent),
  P1:()=>prepareP('P1','2026-07-25'),
  P2:()=>prepareP('P2','2026-08-17',s=>s.pageCount>=5),
  P3:()=>prepareP('P3','2027-02-05'),
  P4:prepareP4,
  P5:()=>prepareP('P5','2026-10-01')
 }).filter(([key])=>!wanted.size||wanted.has(key)).map(([key,prepare])=>{
  const test=prepare();assert.ok(test,'Missing legal fixture '+key);return test;
 });
 assert.equal(tests.length,wanted.size||8);
 console.log('Candidate cases:',tests.map(t=>t.name+':'+t.storyId).join(' '));
 for(const item of tests)await writeFile(join(files,item.name+'.json'),encodeSave(createSave(item.w,item.home)));
 server=await createPreviewServer(build);server.listen(0,'127.0.0.1');await once(server,'listening');
 const url='http://127.0.0.1:'+server.address().port+'/';
 browser=spawn(process.env.CHROMIUM_BIN??'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',
  '--disable-extensions','--disable-background-networking','--no-first-run','--no-default-browser-check',
  '--user-data-dir='+browserProfile,'--remote-debugging-port=0','about:blank'],{stdio:['ignore','ignore','pipe']});
 const endpoint=await new Promise((ok,no)=>{
  const timer=setTimeout(()=>no(Error('Chromium debugger startup timed out')),20000);
  browser.on('error',no);
  browser.stderr.on('data',chunk=>{const m=String(chunk).match(/DevTools listening on (ws:\/\/[^\s]+)/);if(m){clearTimeout(timer);ok(m[1]);}});
 });
 socket=new WebSocket(endpoint);await once(socket,'open');
 let seq=0;const pending=new Map(),diagnostics=[];
 socket.addEventListener('message',event=>{
  const data=JSON.parse(event.data),p=pending.get(data.id);
  if(p){pending.delete(data.id);clearTimeout(p.timer);data.error?p.reject(Error(JSON.stringify(data.error))):p.resolve(data.result);}
  if(data.method==='Runtime.exceptionThrown')diagnostics.push(data.params.exceptionDetails?.text+' '+data.params.exceptionDetails?.exception?.description);
  if(data.method==='Log.entryAdded'&&data.params.entry.level==='error')diagnostics.push(data.params.entry.text);
  if(data.method==='Network.loadingFailed'&&!data.params.canceled)diagnostics.push(data.params.errorText);
 });
 const call=(method,params={},sessionId)=>new Promise((resolve,reject)=>{
  const id=++seq,timer=setTimeout(()=>reject(Error('CDP timeout '+method)),60000);
  pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params,sessionId}));
 });
 const {targetId}=await call('Target.createTarget',{url:'about:blank'});
 const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
 const doCall=(method,params)=>call(method,params,sessionId);
 const run=async expression=>{
  const output=await doCall('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
  if(output.exceptionDetails)throw Error(output.exceptionDetails.exception?.description??output.exceptionDetails.text);
  return output.result.value;
 };
 const wait=async check=>{
  for(let n=0;n<320;n++){if(await run(check))return;await pause(75);}
  throw Error('Browser timed out: '+check+ ' '+await run('JSON.stringify({text:document.body.innerText.slice(-600),alert:window.testAlert,busy:!!document.querySelector(".operation-status"),overlay:!!document.querySelector(".overlay")})')+' '+diagnostics.slice(-6).join('; '));
 };
 const click=async selector=>{
  await wait('!!document.querySelector('+JSON.stringify(selector)+')&&!document.querySelector('+JSON.stringify(selector)+').disabled&&!document.querySelector(".operation-status")');
  await run('document.querySelector('+JSON.stringify(selector)+').click()');
 };
 await doCall('Page.enable',{});await doCall('Runtime.enable',{});await doCall('Log.enable',{});await doCall('Network.enable',{});
 await doCall('Page.addScriptToEvaluateOnNewDocument',{source:'window.alert=x=>{window.testAlert=x;};window.confirm=()=>true;'});
 let nav=0;
 const advance=async(selector,check)=>{
  // After a render the independent notebook reminders/worker may briefly
  // refuse a click; only retry if the saved/rendered cursor has not changed.
  for(let k=0;k<3;k++){
   if(await run(check))return;
   await click(selector);
   for(let i=0;i<20;i++){if(await run(check))return;await pause(100);}
  }
  await wait(check);
 };
 const results=[];
 const goHome=async()=>{await doCall('Page.navigate',{url:url+'?verify='+(++nav)});await wait('!!document.querySelector(\'[data-action="slots"]\')');};
 const widths=new Set((process.env.AVG_WIDTHS??'').split(',').filter(Boolean).map(Number));
 const chosen=tests.filter(item=>!wanted.size||wanted.has(item.name));
 assert.ok(chosen.length);
 const name=(wanted.size?[...wanted].join('-'):'all')+'-'+(widths.size?[...widths].join('-'):'both');
 for(const [width,height] of [[1366,768],[390,844]].filter(([w])=>!widths.size||widths.has(w))){
  await doCall('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:width<500});
  for(const item of chosen){
   console.log('Starting',width,item.name);
   await goHome();
   await run(`(async()=>{const {createIndexedDBStorage}=await import('./src/storage/indexeddb.js');
    const storage=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
    const old=await storage.read(1),payload=await fetch(${JSON.stringify(basename(files)+'/'+item.name+'.json')}).then(r=>r.json());
    await storage.write(1,payload,old.token);await storage.close();})()`);
   await click('[data-action="slots"]');await click('[data-action="load:1"]');
   const t=item.name[0]!=='P',attr=t?'data-tg-career':'data-p-career';
   if(t)await advance('[data-action="tg-career-start"]',`!!document.querySelector('[${attr}="${item.storyId}"] .story-view')`);
   await wait(`!!document.querySelector('[${attr}="${item.storyId}"] .story-view')`);
   const publicStatus=await run('document.querySelector(".p-career-view__status strong")?.textContent??""');
   assert.ok(publicStatus&&!publicStatus.includes(item.storyId),'Player scene reveals the internal story ID');
   const report={width,name:item.name,story:item.storyId,first:await run('document.querySelector(".story-reader").innerText'),priority:item.priority??null};
   const startRevision=await run('document.querySelector("main").dataset.revision');
   const saved=()=>run(`(async()=>{const {createIndexedDBStorage}=await import('./src/storage/indexeddb.js');const s=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});const entry=await s.read(1);await s.close();
    const world=entry.payload.world;
    return {date:world.position.date,digest:Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(world))))).join(',')};
   })()`);
   const before=t?await saved():null;
   const participants=new Set(),formats=new Set(),scenes=new Set(),visuals=new Set(),offsets=new Set();
   const collect=async()=>{
    await wait('![...document.querySelectorAll(\".story-actor canvas\")].some(c=>!c.closest(\".story-actor\").classList.contains(\"story-actor--art-ready\"))');
    const current=await run(`({names:[...document.querySelectorAll(".story-actor-name")].map(e=>e.textContent),
     actors:[...document.querySelectorAll(".story-actor canvas")].map(e=>e.dataset.storyPortrait??e.dataset.storyAdult),
     f:document.querySelector(".story-view").dataset.storyFormat,scene:document.querySelector("#app")?.dataset.sceneName,
     d:document.querySelector("[data-p-day-offset]")?.dataset.pDayOffset??null})`);
    assert.ok(current.names.length<=2);current.names.forEach(x=>participants.add(x));current.actors.forEach(x=>visuals.add(x));
    formats.add(current.f);scenes.add(current.scene);if(current.d!==null)offsets.add(current.d);
   };
   await collect();
   assert.ok(await run('document.documentElement.scrollWidth<=innerWidth+1'),'Unexpected horizontal story overflow');
   // Capture the actual shared renderer, not a handcrafted test screen.
   if(['T','G','P2','senior'].includes(item.name)){
    const screen=await doCall('Page.captureScreenshot',{format:'png',captureBeyondViewport:false});
    await writeFile(join(evidence,item.name+'-'+width+'.png'),Buffer.from(screen.data,'base64'));
   }
   const budget=t||process.env.AVG_CHECK_P_SETTLEMENT==='1'?120:item.name==='P1'?20:item.name==='P2'?1:0;
   for(let n=0;n<budget&&await run('!!document.querySelector(\'[data-story-action="next"]\')');n++){
    const old=await run('(document.querySelector(".story-page-number")?.textContent??"choice")+"|"+document.querySelector(".story-reader").textContent');
    await advance('[data-story-action="next"]',`(document.querySelector(".story-page-number")?.textContent??"choice")+"|"+document.querySelector(".story-reader").textContent!==${JSON.stringify(old)}`);
    await collect();
   }
   if(t){
    assert.equal(await run('document.querySelectorAll(\'[data-story-action="select"]\').length'),4);
    assert.equal(await run('document.querySelector("main").dataset.revision'),startRevision);
    await click('[data-story-action="select"]');
    await wait('!!document.querySelector(".story-inline-selected")');
    assert.deepEqual(await saved(),before,'Unconfirmed choice touched the save');
    report.resultPaths=await run(`(async()=>{
     const {createIndexedDBStorage}=await import('./src/storage/indexeddb.js');
     const {tgCurrentCareerReservation}=await import('./src/runtime/tg-career-state.js');
     const {loadTGCareerAvg,projectTGCareerAvg,tgCareerPresentationKey}=await import('./web/tg-career-view.js');
     const {renderStoryView}=await import('./web/story-view.js');
     const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
     const world=(await db.read(1)).payload.world;await db.close();
     const reservation=tgCurrentCareerReservation(world),program=await loadTGCareerAvg(document.baseURI,reservation);
     return program.detail.results.map((result,index)=>{
      const optionId=reservation.type==='G'?'ABCD'[index]:[...'ABCD'].find(o=>program.detail.matrix[o][index]>0);
      const confirmed={reservationKey:tgCareerPresentationKey(world,reservation),optionId,resultId:result.id};
      let pages=0;
      for(let page=0;page<program.resultPages[index].length;page++){
       const {view}=projectTGCareerAvg(world,program,reservation,{page},confirmed);
       const template=document.createElement('template');template.innerHTML=renderStoryView(view);
       if(!template.content.querySelector('.story-reader')||template.content.querySelector('[data-story-action="select"]'))
        throw Error('Invalid result view '+result.id);
       pages++;
      }
      return {result:result.id,pages};
     });
    })()`);
    assert.equal(report.resultPaths.length,item.name==='T'?8:4);
    if(item.name==='G'){
     report.caregiverRegression=await run(`(async()=>{
      const {createIndexedDBStorage}=await import('./src/storage/indexeddb.js');
      const {tgCareerStory}=await import('./src/runtime/tg-career-catalog.js');
      const {TG_ACTIVE_QUALIFICATIONS}=await import('./src/runtime/tg-eligibility.js');
      const {loadTGCareerAvg,projectTGCareerAvg}=await import('./web/tg-career-view.js');
      const {renderStoryView}=await import('./web/story-view.js');
      const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
      const world=(await db.read(1)).payload.world;await db.close();
      const n=world.numeric.evolution.world;
      const caregiver=Object.values(n.people).find(p=>p.kind==='caregiver'&&n.registry.profiles[p.id].familyRole==='mother');
      return Promise.all(['G0032','G0240','G1008','G1090','G1132','G1142','G1228'].map(async storyId=>{
       const meta=tgCareerStory(storyId),role=TG_ACTIVE_QUALIFICATIONS[storyId].roles.find(r=>r.kind==='caregiver').key;
       const reservation={...world.position,storyId,sourceSha256:meta.sha256,type:'G',bindings:{[role]:caregiver.id}};
       const program=await loadTGCareerAvg(document.baseURI,reservation);let adult=0,speech=0;
       for(let page=0;page<program.pages.length;page++){
        const {view}=projectTGCareerAvg(world,program,reservation,{page});
        const actor=view.sceneView.cast.find(a=>a.id===caregiver.id);
        if(actor){if(actor.kind!=='adult'||!actor.artId.startsWith('adult-'))throw Error('Caregiver rendered as student');adult++;}
        if(view.sceneView.speaker.includes(n.registry.profiles[caregiver.id].displayName))speech++;
        const template=document.createElement('template');template.innerHTML=renderStoryView(view);
        if(!template.content.querySelector('.story-reader'))throw Error('Missing shared AVG reader');
       }
       if(!adult&&!speech)throw Error('Missing caregiver binding '+storyId);
       return {storyId,adult,speech};
      }));
     })()`);
     assert.equal(report.caregiverRegression.length,7);
     assert.deepEqual(await saved(),before,'Isolated result or caregiver preview mutated save');
    }

    if(item.priority){
     const name=item.w.numeric.evolution.world.registry.profiles[item.priority].displayName;
     assert.ok(participants.has(name),'Priority binding did not render its actual saved student');
    }
    await goHome();await click('[data-action="slots"]');await click('[data-action="load:1"]');
    await wait(`!!document.querySelector('[${attr}="${item.storyId}"] .story-view')`);
    assert.deepEqual(await saved(),before,'Page reload changed the reservation');
    assert.equal(await run('document.querySelector(".story-reader").innerText'),report.first);
    if(process.env.AVG_CHECK_TG_SETTLEMENT==='1'){
     const pageStamp='(document.querySelector(".story-page-number")?.textContent??"choice")+"|"+document.querySelector(".story-reader").textContent';
     const turn=async()=>{const old=await run(pageStamp);await advance('[data-story-action="next"]',pageStamp+'!=='+JSON.stringify(old));};
     for(let i=0;i<120&&await run(`!!document.querySelector('[data-story-action="next"]')`);i++)await turn();
     const readResult=()=>run(`(async()=>{const {createIndexedDBStorage}=await import('./src/storage/indexeddb.js');
      const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
      const w=(await db.read(1)).payload.world;await db.close();
      const h=w.extensions['teacher-hell/world'].history;
      const {tgFormalExposureCounts}=await import('./src/runtime/tg-career-casting.js');
      return {position:w.position,branch:h.findLast(x=>x.type==='tg-career-confirm')?.data.resultId??null,
       choices:h.filter(x=>x.type==='tg-career-confirm').length,numeric:w.numeric.receipts.length,random:w.random.events,
       completed:h.filter(x=>x.type==='tg-career-finish').length,exposure:[...tgFormalExposureCounts(w)]};
     })()`);
     const pre=await readResult();assert.equal(pre.branch,null);
     await click('[data-option-id="A"]');
     await advance('[data-story-action="confirm"]','/^R[1-8]$/.test(document.querySelector("[data-tg-branch]")?.dataset.tgBranch??"")');
     const confirmation=await readResult();
     assert.equal(confirmation.choices,1);assert.ok(confirmation.numeric>pre.numeric);assert.deepEqual(confirmation.position,pre.position);
     assert.equal(await run('!!document.querySelector("[data-panel-settlement]")'),false);
     if(item.storyId.startsWith('G')){assert.equal(confirmation.branch,'R1');assert.deepEqual(confirmation.random,pre.random);}
     else assert.notDeepEqual(confirmation.random,pre.random);
     await goHome();await click('[data-action="slots"]');await click('[data-action="load:1"]');
     await wait('document.querySelector("[data-tg-branch]")?.dataset.tgBranch==='+JSON.stringify(confirmation.branch));
     assert.deepEqual(await readResult(),confirmation);
     for(let i=0;i<120&&await run(`!!document.querySelector('[data-story-action="next"]')`);i++)await turn();
     await advance('[data-story-action="finish"]','!document.querySelector("[data-tg-career]")');
     const end=await readResult();assert.equal(end.completed,1);
     if(item.priority){
      assert.equal(new Map(pre.exposure).get(item.priority)??0,0);
      assert.equal(new Map(end.exposure).get(item.priority),1);
     }assert.equal(end.numeric,confirmation.numeric);
     assert.deepEqual(end.position,confirmation.position);assert.deepEqual(end.random,confirmation.random);
     const notice=await run('document.querySelector("[data-panel-settlement]")?.innerText??null');
     if(notice){
      const shot=await doCall('Page.captureScreenshot',{format:'png'});
      await writeFile(join(evidence,item.name+'-settlement-'+width+'.png'),Buffer.from(shot.data,'base64'));
      await advance('[data-panel-settlement] button','!document.querySelector("[data-panel-settlement]")');
     }
     assert.deepEqual(await readResult(),end);
     report.liveResult={type:item.name,locked:confirmation.branch,saved:true,noRepeat:true,notice,exposure:end.exposure};
    }
   }else{
    assert.equal(await run('document.querySelectorAll(\'[data-story-action="select"]\').length'),0);
    if(item.name==='P2')assert.ok(offsets.size>1,'P2 fixture did not exercise a story-local day transition');
    const date=(await saved()).date;
    assert.equal(date,item.w.position.date);
    if(item.name==='P1'){
     await advance('[data-story-action="finish"]',`!!document.querySelector('[data-action="p-career-replay"]')`);
     const finished=await run(`(async()=>{const {createIndexedDBStorage}=await import('./src/storage/indexeddb.js');
       const {pCareerHistory}=await import('./src/runtime/p-career-state.js');
       const storage=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
       try{const {payload}=await storage.read(1);return pCareerHistory(payload.world).some(row=>row.storyId===${JSON.stringify(item.storyId)}&&row.completed);}
       finally{await storage.close();}
     })()`);
     assert.equal(finished,true);
     report.naturalEnd=true;
    }
    if(process.env.AVG_CHECK_P_SETTLEMENT==='1'){
     if(item.name!=='P1')await advance('[data-story-action="finish"]',`!!document.querySelector('[data-action="p-career-replay"]')||!!document.querySelector('[data-panel-settlement]')`);
     const hasNotice=await run('!!document.querySelector("[data-panel-settlement]")');
     if(item.name==='P1'||item.name==='P2'){
      assert.equal(hasNotice,false);report.pSettlement={changed:false};
     }else{
      assert.equal(hasNotice,true);
      const notice=await run('document.querySelector("[data-panel-settlement]").innerText');
      assert.match(notice,/→/);
      assert.ok(await run('document.documentElement.scrollWidth<=innerWidth+1'));
      const shot=await doCall('Page.captureScreenshot',{format:'png'});
      await writeFile(join(evidence,item.name+'-settlement-'+width+'.png'),Buffer.from(shot.data,'base64'));
      const completed=await saved();
      await goHome();await click('[data-action="slots"]');await click('[data-action="load:1"]');
      await wait('!!document.querySelector("[data-panel-settlement]")');
      assert.deepEqual(await saved(),completed);
      assert.equal(await run('document.querySelector("[data-panel-settlement]").innerText'),notice);
      const revision=await run('document.querySelector("main").dataset.revision');
      await advance('[data-panel-settlement] button','!document.querySelector("[data-panel-settlement]")');
      assert.equal(Number(await run('document.querySelector("main").dataset.revision')),Number(revision)+1);
      const read=await saved();
      await goHome();await click('[data-action="slots"]');await click('[data-action="load:1"]');
      await wait('!!document.querySelector("main[data-revision]")');
      assert.equal(await run('!!document.querySelector("[data-panel-settlement]")'),false);
      assert.deepEqual(await saved(),read);
      report.pSettlement={changed:true,notice,restoredUnread:true,restoredRead:true};
     }
    }
    assert.equal((await saved()).date,date,'P visual paging unexpectedly advanced the career date');
   }
   report.names=[...participants];report.formats=[...formats];report.scenes=[...scenes];report.art=[...visuals];report.offsets=[...offsets];results.push(report);
   await writeFile(join(evidence,'browser-'+name+'.json'),JSON.stringify(results,null,2)+'\n');
   console.log(item.name,width,item.storyId,report.art.join(','));
  }
 }

 console.log('PASS formal game entry, both layouts:',results.length,'cases.');
}finally{
 socket?.close();if(browser){browser.kill();await Promise.race([once(browser,'exit'),pause(1000)]);}
 if(server)await new Promise(ok=>server.close(ok));
 await rm(files,{recursive:true,force:true});await rm(browserProfile,{recursive:true,force:true});
}
