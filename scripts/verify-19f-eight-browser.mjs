/** Real headless Chromium for the isolated 19-F eight-story candidate.
 * Uses the production build, reader exporter, and original game/reader entrypoints.
 * No deployment or user saves. The sourceCommit transport field is a local
 * candidate identity derived from the deterministic build manifest, not Git HEAD. */
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {createHash} from 'node:crypto';
import {once} from 'node:events';
import {createServer} from 'node:http';
import {mkdir,mkdtemp,readFile,rm,writeFile} from 'node:fs/promises';
import {extname,join,resolve,sep} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {exportReaderData} from './export-story-reader.mjs';
import {prepareV1P,writeV1PData} from './p-event-stage-a/v1-release.mjs';

const ids=['T6-013','T6-015','T6-035','T6-039','T6-101','T6-105','T6-144','G0904'];
const subset=process.env.EIGHT_IDS?process.env.EIGHT_IDS.split(','):ids;
assert.ok(subset.length&&subset.every(id=>ids.includes(id)));
const screens=new Set((process.env.EIGHT_ENTRIES??'preview,stories').split(','));
const branch='main';
const build=resolve('dist'),reader=resolve('story-reader');
const manifest=await readFile(join(build,'manifest.json'));
const sourceCommit=createHash('sha1').update(manifest).digest('hex');
const mime={'.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.json':'application/json; charset=utf-8','.md':'text/plain; charset=utf-8','.png':'image/png','.svg':'image/svg+xml','.webp':'image/webp','.ogg':'audio/ogg'};
const oldPath=process.env.EIGHT_OLD_G0904;
const oldDetail=oldPath?JSON.parse(await readFile(resolve(oldPath),'utf8')):null;
const rankOld=/(?:進步|提升|前進)(?:至少|達到|了)?(?:十|10)名/;
const rankNew=/(?:進步|提升|前進)(?:至少|達到|了)?(?:五|5)名/;
if(oldDetail){
 assert.equal(oldDetail.storyId,'G0904');
 assert.notEqual(oldDetail.sourceCommit,sourceCommit);
 assert.match(oldDetail.sourceMarkdown,rankOld);
}
const careerFixture=process.env.EIGHT_CAREER_FIXTURE?await readFile(resolve(process.env.EIGHT_CAREER_FIXTURE)):null;
const careerId=process.env.EIGHT_CAREER_STORY??'G0904';
const careerOnly=process.env.EIGHT_MODE==='career';
if(careerOnly)assert.ok(careerFixture,'A legitimate reservation save is required in career mode.');
await mkdir('work',{recursive:true});
const sandbox=await mkdtemp(resolve('work','eight-browser-'));
const profile=join(sandbox,'profile'),data=join(sandbox,'data');
let browser,server,socket,stale=false,oldRequests=0;
const requests=[],reports=[],errors=[];
const layouts=[{width:1280,height:800,mobile:false},{width:390,height:844,mobile:true}].filter(v=>!process.env.EIGHT_WIDTHS||process.env.EIGHT_WIDTHS.split(',').includes(String(v.width)));
const evidence=resolve(process.env.EIGHT_BROWSER_EVIDENCE??'work/19f-eight-browser-proof.json');
const readerFiles=new Set(['index.html','reader.js','reader.css','reader-core.js','p-reader.js']);
const delayFor=cap=>new Promise((ok,no)=>{const t=setTimeout(()=>no(Error('Chromium debugger timeout')),20000);cap.on('error',no);
 cap.stderr.on('data',d=>{const m=String(d).match(/DevTools listening on (ws:\/\/\S+)/);if(m){clearTimeout(t);ok(m[1]);}});});
async function exactFile(base,relative){
 const file=resolve(base,relative);
 if(!file.startsWith(base+sep))throw Error('outside local QA mount');
 return readFile(file);
}
try{
 const {count}=await exportReaderData({output:data,sourceCommit,sourceBranch:branch});
 assert.equal(count,2400);
 const p=await prepareV1P({sourceCommit});await writeV1PData(p,join(sandbox,'p-data'));
 const index=JSON.parse(await exactFile(data,'index.json')),loaded=new Map();
 const built=JSON.parse(manifest);
 for(const id of ids){
  const summary=index.stories.find(s=>s.storyId===id);
  assert.ok(summary,id);
  const core=JSON.parse(await exactFile(data,summary.detail));
  const originalPath=Object.keys(built).find(path=>path.startsWith('content/events-v1/')&&path.endsWith('/'+id+'.md'));
  assert.ok(originalPath,'Missing formal career source for '+id);
  const original=await exactFile(build,originalPath);
  assert.equal(core.storyId,id);assert.equal(core.sourceCommit,sourceCommit);
  assert.equal(createHash('sha256').update(original).digest('hex'),built[originalPath]);
  assert.equal(core.sourceMarkdown,original.toString('utf8'));
  loaded.set(id,core);
 }
 assert.match(loaded.get('G0904').sourceMarkdown,rankNew);
 assert.doesNotMatch(loaded.get('G0904').sourceMarkdown,rankOld);
 server=createServer(async (req,res)=>{
  const u=new URL(req.url,'http://127.0.0.1');
  const decoded=decodeURIComponent(u.pathname);
  const path=decoded.endsWith('/')?decoded+'index.html':decoded;
  try{
   let payload;
   if(path==='/preview/preview-release.json')payload=Buffer.from(JSON.stringify({sourceCommit,previewVersion:sourceCommit,canonicalBackgroundRelease:p.info}));
   else if(path==='/stories/release.json')payload=Buffer.from(JSON.stringify({sourceCommit,sourceBranch:branch,count}));
   else if(path==='/stories/p-story-library.js')payload=await exactFile(build,'web/p-story-library.js');
   else if(path.startsWith('/stories/')&&readerFiles.has(path.slice(9)))payload=await exactFile(reader,path.slice(9));
   else if(path.startsWith('/stories/data/')){
    const replacement=path.endsWith('/G0904.json')&&stale&&oldDetail;
    payload=replacement?Buffer.from(JSON.stringify(oldDetail)):await exactFile(data,path.slice(14));
    if(path.endsWith('/G0904.json')&&replacement)oldRequests++;
    if(/\/stories\/data\/stories\/(?:T6-|G0904)/.test(path))
     requests.push({id:path.match(/([^/]+)\.json$/)[1],stale:!!replacement,query:u.search,headersCache:req.headers['cache-control']??null});
   }
   else if(path.startsWith('/stories/p-data/'))payload=await exactFile(join(sandbox,'p-data'),path.slice(16));
   else if(path==='/studio/index.html')payload=await exactFile(build,'studio/index.html');
   else if(path.startsWith('/preview/'))payload=await exactFile(build,path.slice(9));
   else if(path.startsWith('/src/'))payload=await exactFile(build,path.slice(1));
   else if(path==='/fixture.json'&&careerFixture)payload=careerFixture;
   else throw Error('missing static route');
   res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream','X-Content-Type-Options':'nosniff',
    // The old artifact carries freshness headers; the UI still refuses it as mismatched.
    'Cache-Control':path.endsWith('/G0904.json')&&stale?'public, max-age=3600':'no-store'});
   res.end(req.method==='HEAD'?undefined:payload);
  }catch{res.writeHead(404).end('missing local candidate path '+path);}
 });
 server.listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port;
 browser=spawn(process.env.CHROMIUM_BIN??'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',
  '--disable-background-networking','--disable-background-timer-throttling','--disable-renderer-backgrounding','--mute-audio','--no-zygote','--single-process','--user-data-dir='+profile,'--remote-debugging-port=0','about:blank'],{stdio:['ignore','ignore','pipe']});
 const endpoint=await delayFor(browser);
 browser.stderr.on('data',text=>{if(process.env.EIGHT_BROWSER_DEBUG==='1')process.stderr.write(text);});
 socket=new WebSocket(endpoint);await once(socket,'open');
 let seq=0;const pending=new Map();
 socket.addEventListener('message',({data})=>{const r=JSON.parse(data),p=pending.get(r.id);
  if(p){pending.delete(r.id);clearTimeout(p.timer);return r.error?p.no(Error(JSON.stringify(r.error))):p.ok(r.result);}
  if(r.method==='Runtime.exceptionThrown')errors.push(r.params.exceptionDetails?.exception?.description??r.params.exceptionDetails?.text);
 });
 const call=(method,params={},sessionId)=>new Promise((ok,no)=>{const id=++seq;
  const timer=setTimeout(()=>{pending.delete(id);no(Error(method+' timed out: '+String(params.expression??'').slice(0,280)));},40000);
  pending.set(id,{ok,no,timer});socket.send(JSON.stringify({method,params,id,sessionId}));
 });
 async function tab(viewport){
  const {targetId}=await call('Target.createTarget',{url:'about:blank'});
  const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
  const cmd=(method,params)=>call(method,params,sessionId);
  await cmd('Runtime.enable',{});await cmd('Page.enable',{});await cmd('Network.enable',{});
  await cmd('Emulation.setDeviceMetricsOverride',{...viewport,deviceScaleFactor:1});
  await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`
   window.qaWrites=[];window.qaAlerts=[];window.alert=x=>qaAlerts.push(x);window.confirm=()=>true;
   for(const method of ['put','add','delete','clear']){
    const original=IDBObjectStore.prototype[method];
    IDBObjectStore.prototype[method]=function(...args){qaWrites.push({method,table:this.name});return original.apply(this,args);};
   }
  `});
  const js=async expression=>{const r=await cmd('Runtime.evaluate',{expression,awaitPromise:true,returnByValue:true,userGesture:true});
   if(r.exceptionDetails)throw Error(r.exceptionDetails.exception?.description??r.exceptionDetails.text);
   return r.result.value;};
  const until=async expression=>{for(let i=0;i<350;i++){
   try{const result=await js(expression);if(result)return result;}catch(error){if(!/navigat|context/i.test(error.message))throw error;}
   await sleep(70);
  }throw Error(expression+' :: '+await js('document.body?.innerText.slice(-750)'));};
  const query=s=>'document.querySelector('+JSON.stringify(s)+')';
  const click=async s=>{const e=query(s);await until('!!'+e+'&&!'+e+'.disabled');
   await js(e+'.click()');};
  const field=async(s,value,event='input')=>{const e=query(s);await until('!!'+e);
   await js('(()=>{const el='+e+';el.value='+JSON.stringify(value)+';el.dispatchEvent(new Event('+JSON.stringify(event)+',{bubbles:true}));})()');};
  const navigate=async url=>{await cmd('Page.navigate',{url:origin+url});await until('document.readyState!=="loading"&&location.href==='+JSON.stringify(origin+url));};
  const layout=async s=>{assert.equal(await js('innerWidth'),viewport.width);
   assert.ok(await js('!!'+query(s)+'&&'+query(s)+'.getBoundingClientRect().right<=innerWidth+1&&'+query(s)+'.getBoundingClientRect().left>=-1'),s+' layout');};
  const silent=async()=>{assert.deepEqual(await js('window.qaWrites'),[]);assert.deepEqual(await js('window.qaAlerts'),[]);};
  const act=async s=>click('[data-action='+JSON.stringify(s)+']');
  const storyAct=async s=>click('[data-story-action='+JSON.stringify(s)+']');
  const lastPage=async (selector,onPage)=>{
   let turns=0;const next='[data-story-action="next"]';
   const stamp='(document.querySelector(".story-page-number")?.textContent??"")+"|"+(document.querySelector(".story-reader")?.innerText??"")';
   await onPage?.();
   while(await js('!!'+query(next)+'&&!'+query(next)+'.disabled')){
    assert.ok(++turns<100,'AVG next loop '+selector);
    const before=await js(stamp);
    await until('!document.querySelector(".operation-status")');
    await js(query(next)+'.click()');
    await until('('+stamp+')!=='+JSON.stringify(before));
    await onPage?.();
   }
   return turns+1;
  };
  return {js,until,query,click,field,navigate,layout,silent,act,storyAct,lastPage,close:()=>call('Target.closeTarget',{targetId})};
 }
 async function avgHome(t){
  // The legacy ?dev=1 / dev-center game shortcut was retired. The formal
  // T/G/P AVG player now lives in the existing standalone studio.
  await t.navigate('/studio/');
  // The tab buttons are static HTML; wait for the module to mount.
  await t.until('!!document.querySelector(".studio-art .art-preview")');
  await t.click('[data-studio-tab="avg"]');
  await t.until('!!document.querySelector(".avg-settings-body")');
 }
 async function pick(t,id,ready=true){
  if(!await t.js('!!document.querySelector(".avg-settings-body")'))await t.act('avg-settings');
  await t.act('avg-kind:'+id[0]);await t.field('[data-avg-search]',id);
  await t.act('avg-select-story:'+id);
  if(ready)await t.act('avg-start');
 }
 if(!careerOnly)for(const viewport of layouts){
  const label=viewport.mobile?'mobile-390':'desktop-1280';
  if(screens.has('preview'))for(const id of subset){
   const avg=await tab(viewport);await avgHome(avg);
   console.error('CHECK '+id+' /studio/ '+label);
   await pick(avg,id);
   await avg.until('document.querySelector(".ui2-preview-caption")?.textContent.includes('+JSON.stringify(id)+')');
   await avg.layout('.story-reader');
   const core=loaded.get(id),rankExcerpts=[];
   // Verify the displayed opening in its original pass; the studio drawer
   // does not rebuild its controls as the performance changes branches.
   const captureRank=id==='G0904'?async()=>rankExcerpts.push(await avg.js('document.querySelector(".story-reader").innerText')):undefined;
   const openingPages=await avg.lastPage('.avg-story-preview',captureRank);
   if(captureRank)rankExcerpts.push(await avg.js('document.querySelector(".story-choice-grid").innerText'));
   assert.deepEqual(await avg.js('[...document.querySelectorAll("[data-story-action=select]")].map(b=>b.dataset.optionId)'),['A','B','C','D']);
   for(const option of ['B','C','D','A']){
    const selector='[data-option-id="'+option+'"]';
    const text=await avg.js(avg.query(selector)+'.textContent');
    await avg.click(selector);
    assert.equal(await avg.js('document.querySelector(".story-inline-selected strong")?.textContent'),text);
    if(option!=='A')await avg.storyAct('cancel');
   }
   await avg.storyAct('confirm');await avg.until('!!document.querySelector("[data-avg-result]")');
   assert.deepEqual(await avg.js('[...document.querySelector("[data-avg-result]").options].map(o=>o.value)'),core.results.map(r=>r.id));
   let outcomePages=0;
   for(const result of core.results){
    await avg.js('window.qaPriorReader=document.querySelector(".story-reader")');
    await avg.field('[data-avg-result]',result.id,'change');
    await avg.until('document.querySelector("[data-avg-result]")?.value==='+JSON.stringify(result.id)+'&&!!document.querySelector(".story-reader")&&document.querySelector(".story-reader")!==window.qaPriorReader');
    assert.ok(await avg.js('document.querySelector(".story-reader").innerText.trim().length>0'),id+' '+result.id+' rendered result');
    if(captureRank)outcomePages+=await avg.lastPage('G0904 '+result.id,captureRank);
   }
   if(captureRank){
    const text=rankExcerpts.join('\n');
    assert.doesNotMatch(text,rankOld);assert.match(text,rankNew);assert.match(text,/五圈/);
   }
   await avg.silent();
   reports.push({id,entry:'/studio/',viewport:label,openingPages,resultIds:core.results.map(r=>r.id),allResultPagesForG0904:id==='G0904'?outcomePages:undefined,readOnly:true,pass:true});
   console.error('PASS '+id+' /studio/ '+label);
   await avg.close();
  }
  if(screens.has('stories'))for(const id of subset){
   const t=await tab(viewport),core=loaded.get(id);await t.navigate('/stories/#'+id);
   await t.until('document.querySelector("#story-content")?.hidden===false&&document.querySelector("#story-title")?.textContent==='+JSON.stringify(core.title));
   await t.layout('#story-content');
   assert.equal(await t.js('document.querySelectorAll("#options-content .option-block").length'),4);
   assert.deepEqual(await t.js('[...document.querySelectorAll("#results-content .result-label > strong")].map(e=>e.textContent)'),core.results.map(r=>r.id));
   const qualification=await t.js('document.querySelector("#summary-content").textContent');
   if(id==='T6-015'){assert.match(qualification,/各科級分差距均不超過2/);assert.doesNotMatch(qualification,/六科完全相同/);}
   if(id==='T6-144'){assert.match(qualification,/不檢查個別升學進度/);assert.doesNotMatch(qualification,/升學未確定|未確定就讀/);}
   if(id.startsWith('T6-')&&id!=='T6-015')assert.doesNotMatch(qualification,/主要聯絡(?:人|照顧者)/);
   if(id==='G0904'){
    const text=await t.js('document.querySelector("#story-content").textContent');
    assert.doesNotMatch(text,rankOld);assert.match(text,rankNew);assert.match(text,/五圈/);
   }
   await t.silent();
   reports.push({id,entry:'/stories/',viewport:label,sourceCommit,resultIds:core.results.map(r=>r.id),readOnly:true,pass:true});
   console.error('PASS '+id+' /stories/ '+label);
   await t.close();
  }
 }
 if(!careerOnly&&oldDetail){
  stale=true;
  const a=await tab(layouts[0]);await avgHome(a);await pick(a,'G0904',false);
  await a.until('document.querySelector(".avg-settings-body")?.innerText.includes("拒絕顯示舊劇情")');
  assert.ok(await a.js('document.querySelector(\'[data-action="avg-start"]\').disabled'));
  assert.ok(oldRequests>=3);
  await a.silent();
  const b=await tab(layouts.at(-1));await b.navigate('/stories/#G0904');
  await b.until('document.body.innerText.includes("索引與單篇版本不一致")');
  assert.ok(await b.js('document.querySelector("#story-content").hidden'));
  await b.silent();
  stale=false;
  await a.act('avg-select-story:G0904');await a.act('avg-start');await a.layout('.story-reader');
  await b.navigate('/stories/?fresh=1#G0904');await b.until('document.querySelector("#story-content")?.hidden===false');
  assert.match(await b.js('document.querySelector("#story-content").textContent'),rankNew);
  assert.doesNotMatch(await b.js('document.querySelector("#story-content").textContent'),rankOld);
  await b.silent();await a.silent();
  reports.push({id:'G0904',entry:'both',case:'old detail rejected against new index; fresh no-store request recovers',oldRequests,pass:true});
  await a.close();await b.close();
 }
 if(careerFixture) for(const viewport of layouts){
  const t=await tab(viewport);
  console.error('CHECK '+careerId+' formal career '+viewport.width+'px');
  await t.navigate('/preview/?cas=19f-eight-browser');
  const storage=body=>t.js(`(async()=>{const {createIndexedDBStorage}=await import('/preview/src/storage/indexeddb.js');
   const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
   try{const old=await db.read(1);${body}}finally{await db.close();}})()`);
  await storage('await db.write(1,await fetch("/fixture.json").then(r=>r.json()),old.token);');
  const state='const w=old.payload.world, h=w.extensions["teacher-hell/world"].history;return {confirm:h.filter(x=>x.type==="tg-career-confirm").length,finish:h.filter(x=>x.type==="tg-career-finish").length,receipt:w.numeric.receipts.length,token:old.token};';
  const before=await storage(state);
  await t.act('slots');await t.act('load:1');
  for(let tries=0;tries<6&&!await t.js('!!document.querySelector("[data-tg-career]")');tries++){
   await t.until(`!!document.querySelector('[data-action="tg-career-start"]')||!!document.querySelector('[data-tg-career]')`);
   await t.js(`(()=>{const start=document.querySelector('[data-action="tg-career-start"]');if(start&&!start.disabled&&!document.querySelector('.operation-status'))start.click();})()`);
   await sleep(550);
  }
  await t.until('document.querySelector("[data-tg-career]")?.dataset.tgCareer==='+JSON.stringify(careerId));
  await t.layout('.story-reader');
  await t.lastPage('career');await t.click('[data-option-id="A"]');await t.storyAct('confirm');
  const result=await t.until('document.querySelector("[data-tg-branch]")?.dataset.tgBranch?.match(/^R[1-8]$/)?.[0]');
  await t.lastPage('career result');await t.storyAct('finish');
  await t.until('!document.querySelector("[data-tg-career]")');
  const saved=await storage(state);
  assert.equal(saved.confirm,before.confirm+1);assert.equal(saved.finish,before.finish+1);
  assert.ok(saved.receipt>before.receipt,'business settlement did not persist a numerical receipt');
  await t.navigate('/preview/?cas=19f-eight-reload');assert.deepEqual(await storage(state),saved);
  reports.push({id:careerId,entry:'/preview/ formal career',width:viewport.width,result,readback:true,receiptDelta:saved.receipt-before.receipt,pass:true});
  await t.close();
 }
 const expected=(careerOnly?0:layouts.length*subset.length*screens.size+(oldDetail?1:0))+(careerFixture?layouts.length:0);
 assert.equal(reports.length,expected);assert.deepEqual(errors,[]);
 console.log(JSON.stringify({sourceCommit,expected,reports,requests,errors},null,2));
}finally{
 await mkdir(resolve(evidence,'..'),{recursive:true});
 await writeFile(evidence,JSON.stringify({sourceCommit,candidateIdentity:'local build manifest, not a commit',reports,requests,errors},null,2)+'\n');
 socket?.close();browser?.kill('SIGTERM');server?.close();await sleep(150);
 await rm(sandbox,{recursive:true,force:true,maxRetries:5,retryDelay:100});
}
