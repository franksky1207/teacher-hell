/** Isolated Chromium + real worker + native IndexedDB, no product fault code.
 * An ephemeral worker wrapper changes only browser storage primitives or the
 * worker response. Game, v3 validation and CAS are the production modules. */
import assert from 'node:assert/strict';
import {once} from 'node:events';
import {spawn} from 'node:child_process';
import {mkdir,mkdtemp,rm,writeFile} from 'node:fs/promises';
import {resolve,join,basename} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {createPreviewServer} from './preview.js';
import {createCandidate} from '../src/player/creation.js';
import {createCareerOpening} from '../src/runtime/opening.js';
import {tgCurrentCareerReservation} from '../src/runtime/tg-career-state.js';
import {nextProgression} from '../src/runtime/progression.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {createSave,encodeSave} from '../src/storage/format.js';

const opening=createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),
 seed:75,taipeiDate:'2026-11-06',difficulty:'normal',subject:'國文',careerKey:'19B-fixed-4'});
let due=opening;
for(let step=0;step<5&&!tgCurrentCareerReservation(due);step++)
 due=prepareWorldOperation(due,nextProgression(due,{enableTGCareer:true}).request).world;
const held=tgCurrentCareerReservation(due);
assert.ok(held);
await mkdir('work',{recursive:true});
const build=resolve('dist'),sandbox=await mkdtemp(join(build,'cas-qa-')),profile=await mkdtemp(resolve('work','cas-profile-'));
const fixtures=basename(sandbox),recordPath=fixtures+'/fixture.json';
await writeFile(join(sandbox,'fixture.json'),encodeSave(createSave(due,opening)));
await writeFile(join(sandbox,'worker.mjs'),String.raw`
await import('../web/progress-worker.js');
const real=self.onmessage;
const mode=new URL(self.location.href).searchParams.get('fault');
self.onmessage=event=>{
 const op=event.data.request?.operations?.[0];
 if(op?.type!=='tg-career-confirm')return real(event);
 const put=IDBObjectStore.prototype.put;
 IDBObjectStore.prototype.put=function(value,key){
   if(this.name==='state'&&key==='save'){
    if(mode==='abort'){
     const queued=put.call(this,value,key);this.transaction.abort();return queued;
    }
    throw new DOMException('19-F native IndexedDB '+mode,mode==='quota'?'QuotaExceededError':'NotAllowedError');
   }
   return put.call(this,value,key);
 };
 return real(event);
};
`);
let server,chrome,socket;
const results=[];
const width=process.env.CAS_VIEWPORT?Number(process.env.CAS_VIEWPORT):null;
if(width!==null)assert.ok(Number.isInteger(width)&&width>=320&&width<=1800);
try{
 server=await createPreviewServer(build);server.listen(0,'127.0.0.1');await once(server,'listening');
 const origin='http://127.0.0.1:'+server.address().port+'/';
 chrome=spawn(process.env.CHROMIUM_BIN??'chromium',['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage',
  '--user-data-dir='+profile,'--remote-debugging-port=0','about:blank'],{stdio:['ignore','ignore','pipe']});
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
 async function tab(){
  const {targetId}=await call('Target.createTarget',{url:'about:blank'}),{sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
  const cmd=(method,p)=>call(method,p,sessionId);
  await cmd('Page.enable',{});await cmd('Runtime.enable',{});
  if(width!==null)await cmd('Emulation.setDeviceMetricsOverride',{width,height:width<650?844:768,mobile:width<650,deviceScaleFactor:1});
  await cmd('Page.addScriptToEvaluateOnNewDocument',{source:`
   window.alert=x=>{window.qaAlert=x;};window.confirm=()=>true;
   const Native=window.Worker;
   window.Worker=class extends Native{
    constructor(source,options){
     const fault=window.qaFault;
     const progress=String(source).includes('/web/progress-worker.js');
     super(fault&&fault!=='lost-response'&&progress?new URL(${JSON.stringify(fixtures+'/worker.mjs?fault=') }+fault,document.baseURI):source,options);
     if(progress&&fault==='lost-response'){
      const post=this.postMessage.bind(this);
      let confirm=false;
      this.postMessage=(msg,...rest)=>{confirm=msg.request?.operations?.[0]?.type==='tg-career-confirm';return post(msg,...rest);};
      this.addEventListener('message',event=>{
       if(confirm&&event.data?.ok){window.qaDropped=true;event.stopImmediatePropagation();}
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
  const until=async(expr)=>{for(let i=0;i<500;i++){if(await run(expr))return;await sleep(60);}
   throw Error(expr+': '+await run('JSON.stringify([document.body.innerText.slice(-350),window.qaAlert])'));};
  const click=async sel=>{
   await until('!!document.querySelector('+JSON.stringify(sel)+')&&!document.querySelector('+JSON.stringify(sel)+').disabled&&!document.querySelector(".operation-status")');
   await run('document.querySelector('+JSON.stringify(sel)+').click()');
  };
  const home=async()=>{await cmd('Page.navigate',{url:origin+'?cas='+Date.now()});await until('!!document.querySelector(\'[data-action="slots"]\')');};
  const load=async()=>{await home();await click('[data-action="slots"]');await click('[data-action="load:1"]');await until('!!document.querySelector("main[data-revision]")');};
  const pageStamp='(document.querySelector(".story-page-number")?.textContent??"choice")+"|"+document.querySelector(".story-reader").textContent';
  const turn=async()=>{const old=await run(pageStamp);
   for(let n=0;n<6;n++){
    const changed=await run(`(()=>{if((${pageStamp})!==${JSON.stringify(old)})return true;
     const next=document.querySelector('[data-story-action="next"]');
     if(next&&!next.disabled&&!document.querySelector('.operation-status'))next.click();
     return false;})()`);
    if(changed)return;await sleep(350);
   }
   await until(pageStamp+'!=='+JSON.stringify(old));};
  const goLast=async()=>{while(await run('!!document.querySelector(\'[data-story-action="next"]\')'))await turn();};
  const result=()=>until('/^R[1-8]$/.test(document.querySelector("[data-tg-branch]")?.dataset.tgBranch??"")');
  const store=async expression=>run(`(async()=>{const {createIndexedDBStorage}=await import('./src/storage/indexeddb.js');
   const db=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
   try{const old=await db.read(1);${expression}}finally{await db.close();}
  })()`);
  const state=()=>store(`
   const w=old.payload.world, journal=w.extensions['teacher-hell/world'].history;
   const before=journal.findLast(h=>h.type==='tg-career-confirm'),finish=journal.findLast(h=>h.type==='tg-career-finish');
   const {tgFormalExposureCounts}=await import('./src/runtime/tg-career-casting.js');
   const digest=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(JSON.stringify(w))))).map(n=>n.toString(16).padStart(2,'0')).join('');
   return {token:old.token,digest,position:w.position,numeric:w.numeric.receipts.length,random:w.random.events,
    confirm:journal.filter(h=>h.type==='tg-career-confirm').length,finish:journal.filter(h=>h.type==='tg-career-finish').length,
    option:before?.data.optionId??null,branch:before?.data.resultId??null,exposure:[...tgFormalExposureCounts(w)],closed:!!finish};
  `);
  const seed=()=>store(`await db.write(1,await fetch(${JSON.stringify(recordPath)}).then(r=>r.json()),old.token);`);
  return {run,until,click,home,load,goLast,result,state,seed};
 }
 const layoutOnly=process.env.CAS_LAYOUT_ONLY==='1';
 const a=await tab(),b=layoutOnly?null:await tab();
 const start=async()=>{
  await a.home();await a.seed();await a.load();
  for(let n=0;n<4&&!await a.run('!!document.querySelector("[data-tg-career]")');n++){
   await a.run(`(()=>{const start=document.querySelector('[data-action="tg-career-start"]');if(start&&!start.disabled&&!document.querySelector('.operation-status'))start.click();})()`);
   await sleep(650);
  }
  await a.until('!!document.querySelector("[data-tg-career]")');
 };
 await start();
 if(width!==null){
  assert.equal(await a.run('innerWidth'),width);
  assert.ok(await a.run('document.querySelector(".story-reader").getBoundingClientRect().right<=innerWidth+1'));
 }
 if(layoutOnly){
  await a.goLast();await a.click('[data-option-id="A"]');
  await a.click('[data-story-action="confirm"]');await a.result();
  await a.goLast();await a.click('[data-story-action="finish"]');
  await a.until('!document.querySelector("[data-tg-career]")');
  const saved=await a.state();
  assert.equal(saved.confirm,1);assert.equal(saved.finish,1);
  results.push({case:'viewport confirmed and completed actual outcome',passed:true,branch:saved.branch,numeric:saved.numeric});
 }else{
 await b.load();await b.until('!!document.querySelector("[data-tg-career]")');
 await a.goLast();await b.goLast();
 await a.click('[data-option-id="A"]');await b.click('[data-option-id="B"]');
 const before=await a.state();assert.equal(before.confirm,0);
 await Promise.all([a.click('[data-story-action="confirm"]'),b.click('[data-story-action="confirm"]')]);
 await a.result();await b.result();
 const chosen=await a.state();assert.equal(chosen.confirm,1);assert.ok(['A','B'].includes(chosen.option));
 assert.ok(chosen.numeric>before.numeric);assert.deepEqual(chosen.position,before.position);assert.deepEqual(await b.state(),chosen);
 await a.goLast();await b.goLast();
 await Promise.all([a.click('[data-story-action="finish"]'),b.click('[data-story-action="finish"]')]);
 await a.until('!document.querySelector("[data-tg-career]")');
 await b.until('!document.querySelector("[data-tg-career]")');
 const finished=await a.state();assert.equal(finished.finish,1);assert.equal(finished.confirm,1);
 assert.equal(finished.numeric,chosen.numeric);assert.deepEqual(finished.random,chosen.random);assert.deepEqual(finished.position,chosen.position);
 assert.ok(finished.exposure.every(([,count])=>count===1));
 results.push({case:'two tabs competing confirmation and equivalent completion',passed:true,winner:chosen.option,branch:chosen.branch,
  staleTab:!!await a.run('window.qaAlert')||!!await b.run('window.qaAlert'),numeric:finished.numeric,exposure:finished.exposure});

 console.log(JSON.stringify(results.at(-1)));
 for(const fault of process.env.CAS_RACE_ONLY==='1'?[]:['quota','denied','abort','lost-response']){
  await start();await a.goLast();await a.click('[data-option-id="A"]');
  const initial=await a.state();
  await a.run(`window.qaFault=${JSON.stringify(fault)}`);
  await a.click('[data-story-action="confirm"]');
  if(fault==='lost-response'){
   for(let tries=0;tries<80&&!(await b.state()).confirm;tries++) {
    if(await a.run('!!window.qaAlert'))throw Error(await a.run('window.qaAlert'));
    if(tries%5===0&&!await a.run("!!document.querySelector('.operation-status')"))await a.click('[data-story-action=confirm]');
    await sleep(350);
   }
   const saved=await b.state();
   assert.equal(saved.confirm,1);
   await a.until('window.qaDropped===true&&!!document.querySelector(".operation-status")');
   await a.load();await a.result();assert.deepEqual(await a.state(),saved);
  }else{
   await a.until('!!window.qaAlert&&!document.querySelector(".operation-status")');
   assert.deepEqual(await a.state(),initial,'failed browser write mutated the stored world');
   assert.equal(await a.run('document.querySelector("[data-tg-branch]")?.dataset.tgBranch'),'opening');
   await a.run('window.qaFault=null;window.qaAlert=null;');
   await a.goLast();if(!await a.run("!!document.querySelector('[data-story-action=confirm]')"))await a.click('[data-option-id="A"]');await a.click('[data-story-action="confirm"]');
   await a.result();const saved=await a.state();assert.equal(saved.confirm,1);assert.ok(saved.numeric>initial.numeric);
  }
  results.push({case:fault,passed:true});console.log(JSON.stringify(results.at(-1)));
 }
 }
 const evidence=resolve(process.env.CAS_EVIDENCE??'work/19f-browser-cas.json');
 await mkdir(resolve(evidence,'..'),{recursive:true});
 await writeFile(evidence,JSON.stringify({engine:'Chromium native IndexedDB',story:held.storyId,...(width===null?{}:{width}),results},null,2)+'\n');
 console.log(JSON.stringify({browserCases:results}));
}finally{
 socket?.close();if(chrome){chrome.kill();await Promise.race([once(chrome,'exit'),sleep(1000)]);}
 if(server)await new Promise(ok=>server.close(ok));
 await rm(sandbox,{recursive:true,force:true});await rm(profile,{recursive:true,force:true});
}
