/** Batch 5 Chromium UI acceptance: isolated index, search, playback, routes, art and audio.
 * Tests are mechanical browser assertions, not formal semantic approval.
 * PREVIEW_URL selects a local candidate; default is the public Pages preview.
 * STORY_IDS optionally narrows the batch. No player saves or persistent profiles. */
import { spawn } from 'node:child_process';
import { mkdtemp, rm, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as sleep } from 'node:timers/promises';

const base=process.env.PREVIEW_URL||'https://franksky1207.github.io/teacher-hell/g1752-batch5-test/preview/';
const chrome=process.env.CHROMIUM_BIN||'chromium';
const temp=await mkdtemp(join(tmpdir(),'teacher-hell-live-'));
let browser=null,socket=null,resolveDebugger,rejectDebugger;
const debuggerUrl=new Promise((resolve,reject)=>{resolveDebugger=resolve;rejectDebugger=reject;});
const diagnostic=[],pending=new Map();
let sequence=0;
const add=(kind,details)=>{if(diagnostic.length<30)diagnostic.push({kind,details});};
try {
 browser=spawn(chrome,['--headless','--no-sandbox','--disable-gpu','--disable-dev-shm-usage','--disable-extensions','--disable-background-networking','--no-first-run','--no-default-browser-check','--disable-sync',`--user-data-dir=${temp}`,'--remote-debugging-port=0','about:blank'],{stdio:['ignore','ignore','pipe']});
 browser.once('error',rejectDebugger);
 browser.once('exit',code=>rejectDebugger(new Error('Chrome exited '+code)));
 browser.stderr.on('data',chunk=>{
  const line=String(chunk),m=line.match(/DevTools listening on (ws:\/\/[^\s]+)/);
  if(m)resolveDebugger(m[1]);
 });
 const wsUrl=await Promise.race([debuggerUrl,sleep(15000).then(()=>{throw Error('Chrome debugger startup timed out');})]);
 socket=new WebSocket(wsUrl);await once(socket,'open');
 socket.addEventListener('message',event=>{
  let m;try{m=JSON.parse(event.data);}catch{return;}
  if(m.id!=null){
   const p=pending.get(m.id);if(!p)return;
   pending.delete(m.id);clearTimeout(p.timer);
   if(m.error)p.reject(new Error(JSON.stringify(m.error)));
   else p.resolve(m.result);
  }else if(m.method==='Runtime.exceptionThrown')add('exception',m.params.exceptionDetails?.exception?.description||m.params.exceptionDetails?.text);
  else if(m.method==='Runtime.consoleAPICalled'&&m.params.type==='error')add('console',m.params.args?.map(x=>x.value||x.description).join(' '));
  else if(m.method==='Log.entryAdded'&&m.params.entry?.level==='error')add('log',m.params.entry?.text);
  else if(m.method==='Network.loadingFailed')add('request-failed',m.params.errorText+' '+(m.params.blockedReason||''));
  else if(m.method==='Network.responseReceived'&&m.params.response?.status>=400)add('http',m.params.response.status+' '+m.params.response.url);
 });
 const call=(method,params={},sessionId)=>new Promise((resolve,reject)=>{
  const id=++sequence,timer=setTimeout(()=>{pending.delete(id);reject(new Error(method+' timed out'));},12000);
  pending.set(id,{resolve,reject,timer});socket.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));
 });
 const {targetId}=await call('Target.createTarget',{url:'about:blank'});
 const {sessionId}=await call('Target.attachToTarget',{targetId,flatten:true});
 for(const method of ['Page.enable','Runtime.enable','Log.enable','Network.enable'])await call(method,{},sessionId);
 await call('Emulation.setDeviceMetricsOverride',{width:Number(process.env.VIEWPORT_WIDTH||1280),height:Number(process.env.VIEWPORT_HEIGHT||800),deviceScaleFactor:1,mobile:process.env.VIEWPORT_WIDTH==='390'},sessionId);
 await call('Page.addScriptToEvaluateOnNewDocument',{source:`window.__testAudio=[];const OriginalAudio=window.Audio;window.Audio=class extends OriginalAudio{constructor(...args){super(...args);window.__testAudio.push(this);}};`},sessionId);
 await call('Page.navigate',{url:base},sessionId);
 const evaluate=async expression=>{const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true},sessionId);if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value;};
 const wait=async selector=>{for(let n=0;n<150;n++){if(await evaluate(`!!document.querySelector(${JSON.stringify(selector)})`))return;await sleep(100);}throw Error('Missing '+selector+' '+await evaluate('document.body.innerText'));};
 const click=async selector=>{await wait(selector);await evaluate(`document.querySelector(${JSON.stringify(selector)}).click()`);};
 await click('[data-action="dev-center"]');await click('[data-action="avg-preview"]');
 await click('[data-action="avg-settings"]');await wait('[data-avg-search]');
 const results=[];
 const versions=await evaluate(`(async()=>{const release=await(await fetch('../stories/release.json')).json();const index=await(await fetch('../stories/data/index.json')).json();if(release.sourceCommit!==index.sourceCommit)throw Error('release/index mismatch');return {sourceCommit:index.sourceCommit,sourceBranch:index.sourceBranch,ids:index.stories.map(s=>s.storyId),scripts:[...document.scripts].map(s=>s.src)}})()`);
 const ids=process.env.STORY_IDS?.split(',')??['G1441','G1442','G1453','G1466','G1596','G1607','G1647','G1708','G1725','G1750','G1752'];
 if(process.env.SOURCE_SHA&&versions.sourceCommit!==process.env.SOURCE_SHA)throw Error('Unexpected source '+versions.sourceCommit);
 const allG=versions.ids.filter(id=>/^G/.test(id));
 const audit={viewport:{width:Number(process.env.VIEWPORT_WIDTH||1280),height:Number(process.env.VIEWPORT_HEIGHT||800)},optionRoutes:[],costumes:[],reader:[],art:[],specialCast:[]};
 const previewRelease=await evaluate(`(async()=>await(await fetch('./preview-release.json')).json())()`);
 if(previewRelease.sourceCommit!==versions.sourceCommit)throw Error('AVG/reader source mismatch');
 if(versions.ids.length!==960||allG.join()!==Array.from({length:312},(_,i)=>'G'+(1441+i)).join())throw Error('Wrong isolated index');
 await click('[data-action="avg-kind:G"]');
 audit.avgSearch=await evaluate(`(()=>{const missing=[];for(let n=1441;n<=1752;n++){const id='G'+n,x=document.querySelector('[data-avg-search]');x.value=id;x.dispatchEvent(new Event('input',{bubbles:true}));if(!document.querySelector('[data-action="avg-select-story:'+id+'"]'))missing.push(id);}return {total:312,missing};})()`);
 if(audit.avgSearch.missing.length)throw Error('AVG search missing');
 delete versions.ids;
 const inspectSpecial=async(id,phase,page)=>{if(!['G1708','G1750','G1752'].includes(id))return;const actors=await evaluate(`({students:document.querySelectorAll('canvas[data-story-portrait]').length,adults:document.querySelectorAll('canvas[data-story-adult]').length})`);if(actors.students||((id!=='G1752'||phase==='result'||page>2)&&actors.adults))throw Error('Illegal special-case portrait '+id+' '+phase+' '+page);audit.specialCast.push({id,phase,page,...actors});};
 const capture=async(id,phase)=>{if(!process.env.SCREENSHOT_DIR||!process.env.SCREENSHOT_IDS?.split(',').includes(id))return;await mkdir(process.env.SCREENSHOT_DIR,{recursive:true});const shot=await call('Page.captureScreenshot',{format:'png'},sessionId);await writeFile(join(process.env.SCREENSHOT_DIR,id+'-'+phase+'.png'),Buffer.from(shot.data,'base64'));};

 for(const id of ids){
 if(results.length)await click('[data-action="avg-settings"]');
 await click('[data-action="avg-kind:'+id[0]+'"]');
 await evaluate(`{const input=document.querySelector('[data-avg-search]');input.value=${JSON.stringify(id)};input.dispatchEvent(new Event('input',{bubbles:true}));}`);
 await click('[data-action="avg-select-story:'+id+'"]');
 for(let n=0;n<100;n++){if(await evaluate(`!document.querySelector('[data-action="avg-start"]')?.disabled`))break;await sleep(100);}
 await wait('[data-action="avg-start"]');
 const enabled=await evaluate(`!document.querySelector('[data-action="avg-start"]')?.disabled`);
 if(!enabled){results.push({id,error:await evaluate('document.querySelector(".overlay").innerText')});await click('[data-action="close"]');continue;}
 await click('[data-action="avg-start"]');await wait('.story-view');await capture(id,'opening');await inspectSpecial(id,'opening',1);
 let opening=1;while(await evaluate(`!!document.querySelector('[data-story-action="next"]')`)){await click('[data-story-action="next"]');opening++;await inspectSpecial(id,'opening',opening);if(opening>50)throw Error('Too many pages');}
 await capture(id,'choices');await wait('[data-story-action="select"]');const options=await evaluate(`document.querySelectorAll('[data-story-action="select"]').length`);
 await click('[data-story-action="select"]');await click('[data-story-action="confirm"]');await wait('[data-avg-result]');
 let resultPages=0;const resultCount=await evaluate(`document.querySelector('[data-avg-result]').options.length`);for(let n=1;n<=resultCount;n++){
 await evaluate(`{const select=document.querySelector('[data-avg-result]');select.value='R${n}';select.dispatchEvent(new Event('change',{bubbles:true}));}`);
 if(n===1)await capture(id,'result');await inspectSpecial(id,'result',n);resultPages++;while(await evaluate(`!!document.querySelector('[data-story-action="next"]')`)){await click('[data-story-action="next"]');resultPages++;await inspectSpecial(id,'result',resultPages);if(resultPages>200)throw Error('Too many R pages');}
 }
 results.push({id,opening,options,resultCount,resultPages});
 }

 const choose=async id=>{await click('[data-action="avg-settings"]');await click('[data-action="avg-kind:G"]');await evaluate(`{const x=document.querySelector('[data-avg-search]');x.value=${JSON.stringify(id)};x.dispatchEvent(new Event('input',{bubbles:true}));}`);await click('[data-action="avg-select-story:'+id+'"]');for(let n=0;n<100;n++){if(await evaluate(`!document.querySelector('[data-action="avg-start"]')?.disabled`))break;await sleep(100);}await click('[data-action="avg-start"]');};
 for(const id of ['G1442','G1708','G1750','G1752']){
  await choose(id);
  for(let k=0;k<4;k++){
   await click('[data-action="avg-settings"]');if(await evaluate(`!!document.querySelector('[data-action="avg-back-opening"]')`))await click('[data-action="avg-back-opening"]');else await click('[data-action="avg-start"]');
   let count=0;while(await evaluate(`!!document.querySelector('[data-story-action="next"]')`)){await click('[data-story-action="next"]');if(++count>50)throw Error('opening loop');}
   await wait('[data-story-action="select"]');
   await evaluate(`document.querySelectorAll('[data-story-action="select"]')[${k}].click()`);
   await click('[data-story-action="confirm"]');await wait('[data-avg-result]');
   const result=await evaluate(`document.querySelector('[data-avg-result]').value`);
   if(result!=='R'+(k+1))throw Error('Wrong option route '+id);
   let pages=1;while(await evaluate(`!!document.querySelector('[data-story-action="next"]')`)){await click('[data-story-action="next"]');if(++pages>100)throw Error('result loop');}
   audit.optionRoutes.push({id,option:'ABCD'[k],result,pages});
  }
 }
 await choose('G1442');await click('[data-action="avg-settings"]');if(await evaluate(`!!document.querySelector('[data-action="avg-back-opening"]')`))await click('[data-action="avg-back-opening"]');else await click('[data-action="avg-start"]');
 const originalText=await evaluate(`document.querySelector('.story-text')?.innerText`);
 for(const art of ['student-015','student-021'])for(const [season,dayType,wear]of [['summer','uniform','uniform-summer'],['summer','sports','sports-summer'],['winter','uniform','uniform-winter'],['winter','sports','sports-winter']]){
  await click('[data-action="avg-settings"]');
  for(const [selector,value]of [['[data-avg-cast-role="student_a"]',art],['[data-avg-g-season]',season],['[data-avg-g-daytype]',dayType]])await evaluate(`{const x=document.querySelector(${JSON.stringify(selector)});if(!x)throw Error('missing costume control');x.value=${JSON.stringify(value)};x.dispatchEvent(new Event('change',{bubbles:true}));}`);
  await click('[data-action="avg-start"]');
  for(let n=0;n<100;n++){if(await evaluate(`!!document.querySelector('.story-actor--art-ready canvas[data-story-portrait]')`))break;await sleep(100);}
  const check=await evaluate(`(()=>{const x=document.querySelector('canvas[data-story-portrait]');return {art:x?.dataset.storyPortrait,wear:x?.dataset.storyWear,expression:x?.dataset.expression,width:x?.width,ready:!!x?.closest('.story-actor--art-ready'),text:document.querySelector('.story-text')?.innerText}})()`);
  if(check.art!==art||check.wear!==wear||!check.ready||check.width!==1152||check.text!==originalText)throw Error('Costume mismatch '+JSON.stringify(check));delete check.text;audit.costumes.push(check);
 }
 // User input through DevTools Input enables legitimate browser audio playback.
 await call('Input.dispatchMouseEvent',{type:'mousePressed',x:150,y:140,button:'left',clickCount:1},sessionId);await call('Input.dispatchMouseEvent',{type:'mouseReleased',x:150,y:140,button:'left',clickCount:1},sessionId);await sleep(1200);
 audit.media=await evaluate(`({audio:(window.__testAudio??[]).filter(x=>x.currentSrc&&x.getAttribute('src')).map(x=>({src:x.currentSrc,readyState:x.readyState,currentTime:x.currentTime,error:x.error?.message??null})),background:document.querySelector('[data-avg-background-status]')?.innerText,backgroundImages:[...document.images].map(x=>({src:x.currentSrc,complete:x.complete,width:x.naturalWidth}))})`);
 const moduleUrl=await evaluate(`new URL('./story-portraits.js',document.querySelector('script[type=module]').src).href`);
 audit.art=await evaluate(`(async()=>{const {mountStoryPortraits}=await import(${JSON.stringify(moduleUrl)});const root=document.createElement('div');root.style.cssText='position:absolute;left:-9999px';document.body.append(root);const results=[];for(const expression of ['calm','happy','angry','sad','surprised','embarrassed']){root.innerHTML='<div class="story-actor"><canvas data-story-portrait="student-015" data-story-wear="uniform-summer" data-expression="'+expression+'"></canvas></div>';await mountStoryPortraits(root);const c=root.querySelector('canvas');results.push({expression,ready:!!root.querySelector('.story-actor--art-ready'),width:c.width});}for(const pose of ['neutral','side','hand-on-hip','arms-open','gesture','weight-shift']){root.innerHTML='<div class="story-actor"><canvas data-story-adult="adult-male-01" data-adult-pose="'+pose+'"></canvas></div>';await mountStoryPortraits(root);results.push({pose,ready:!!root.querySelector('.story-actor--art-ready'),width:root.querySelector('canvas').width});}root.remove();return results;})()`);
 if(audit.art.some(x=>!x.ready||x.width!==1152))throw Error('Art render failed');
 if(!audit.media.audio.some(x=>x.readyState===4&&x.currentTime>0&&!x.error))throw Error('Audio did not advance after user gesture '+JSON.stringify(audit.media));
 await capture('G1442','costume');
 await call('Page.navigate',{url:new URL('../stories/',base).href},sessionId);await wait('#story-list .story-item');
 audit.readerSearch=await evaluate(`(()=>{const missing=[];for(let n=1441;n<=1752;n++){const id='G'+n,x=document.querySelector('#search');x.value=id;x.dispatchEvent(new Event('input',{bubbles:true}));if(!document.querySelector('#story-list')?.innerText.includes(id))missing.push(id);}return {total:312,missing,count:document.querySelector('#story-count')?.innerText};})()`);
 if(audit.readerSearch.missing.length)throw Error('Reader search missing');
 for(const id of ['G1441','G1596','G1708','G1750','G1752']){
  await evaluate(`{const x=document.querySelector('#search');x.value=${JSON.stringify(id)};x.dispatchEvent(new Event('input',{bubbles:true}));document.querySelector('#story-list .story-item').click();}`);
  for(let n=0;n<100;n++){if(await evaluate(`location.hash==='#${id}'&&!document.querySelector('#story-content').hidden`))break;await sleep(100);}
  const check=await evaluate(`({id:${JSON.stringify(id)},options:document.querySelector('#options-content')?.innerText,results:document.querySelectorAll('.result-block').length,title:document.querySelector('#story-title')?.innerText})`);
  if(check.results!==4||!check.options.includes('A')||!check.options.includes('D'))throw Error('Incomplete reader '+id);audit.reader.push(check);
 }
 await capture('G1752','reader');
 console.log(JSON.stringify({base,versions,results,audit,diagnostic},null,2));

 for(const r of results)if(!r.error&&(r.options!==4||r.resultPages<r.resultCount))throw Error('Incomplete playback '+r.id);
 if(results.some(r=>r.error)||diagnostic.some(d=>d.kind==='exception'))process.exitCode=1;

} catch(error){console.error(error);console.error('DIAGNOSTICS:',JSON.stringify(diagnostic,null,2));process.exitCode=1;}
finally{
 for(const p of pending.values()){clearTimeout(p.timer);p.reject(new Error('Closing browser'));}
 pending.clear();
 try{socket?.close();}catch{}
 if(browser?.pid&&browser.exitCode===null)browser.kill('SIGKILL');
 await rm(temp,{recursive:true,force:true,maxRetries:3,retryDelay:100});
}
