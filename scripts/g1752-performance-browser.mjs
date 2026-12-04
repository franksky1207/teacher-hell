/** Local-only Chromium rendering regression; uses unchanged real story sources. */
import {spawn} from 'node:child_process';
import {mkdtemp,rm,readFile,writeFile,mkdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve,extname} from 'node:path';
import {once} from 'node:events';
import {setTimeout as sleep} from 'node:timers/promises';
import {createServer} from 'node:http';
import {readStoryCatalog} from './story-catalog.js';
import {parseReaderStory} from './export-story-reader.mjs';
const ids=['T1-001','T1-018','T4-049','G0836','G0565','G0721','G0773','G1108','G1441','G1457','G1708','G1750','G1752'];
const entries=(await readStoryCatalog('content/events-v1')).filter(e=>ids.includes(e.storyId));
const fixtures=entries.map(e=>parseReaderStory(e.markdown,e));
// Temporary context-role variants only; originals above are rendered unchanged as well.
for(const [id,label,kind]of [['G1708','朋友','staff'],['G1750','同桌友人','staff'],['G1752','本班學生','student']]){
 const detail=structuredClone(fixtures.find(d=>d.storyId===id));
 const avg=JSON.parse(detail.sourceMarkdown.match(/```avg\n([\s\S]*?)\n```/)[1]);
 avg.visualActors={context_person:{label,kind}};
 const cue=avg.opening[id==='G1752'?'P03':'P01'];cue.enter=[...(cue.enter??[]),'context_person'];
 detail.sourceMarkdown=detail.sourceMarkdown.replace(/```avg\n[\s\S]*?\n```/,()=> '```avg\n'+JSON.stringify(avg)+'\n```');
 detail.testVariant='context-only';fixtures.push(detail);
}
const server=createServer(async(req,res)=>{
 try{
  const path=new URL(req.url,'http://localhost').pathname;
  if(path==='/favicon.ico'){res.statusCode=204;res.end();return;}
  if(path==='/fixtures'){res.setHeader('Content-Type','application/json');res.end(JSON.stringify(fixtures));return;}
  if(path==='/harness'){res.setHeader('Content-Type','text/html');res.end('<html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/web/game.css"><link rel="stylesheet" href="/web/story-view.css"></head><body><div id="root"></div></body></html>');return;}
  const file=resolve('.','.'+path);if(!file.startsWith(resolve('.')+'/'))throw Error('path');
  res.setHeader('Content-Type',({'.js':'text/javascript','.json':'application/json','.png':'image/png','.css':'text/css'})[extname(file)]||'application/octet-stream');res.end(await readFile(file));
 }catch{res.statusCode=404;res.end('missing');}
});
await new Promise(r=>server.listen(0,'127.0.0.1',r));
const base='http://127.0.0.1:'+server.address().port+'/harness';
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
 const result=await evaluate(`(async()=>{
 const {preparePreview,renderStoryPerformancePreview,storyPreviewProjection}=await import('/web/story-performance-preview.js');
 const {mountStoryPortraits}=await import('/web/story-portraits.js');
 const details=await(await fetch('/fixtures')).json(),root=document.querySelector('#root'),checks=[];
 for(const detail of details){
 const preview=preparePreview(detail);let selected=0;
 const groups=[['opening',preview.pages],...preview.resultPages.map((p,i)=>['R'+(i+1),p])];
 for(const [group,pages]of groups)for(let i=0;i<pages.length;i++){
 const page=pages[i];
 // Render every page to check DOM/state; mount PNGs once per visual form per story.
 const state={preview,page:group==='opening'?i:preview.pages.length-1,showingResult:group!=='opening',resultId:group,resultPage:i,selected:null,indexError:'',error:''};
 const projection=storyPreviewProjection(preview,state);
 root.innerHTML=renderStoryPerformancePreview(state).html;
 const actual=root.querySelectorAll('.story-actor').length;
 for(const actor of root.querySelectorAll('.story-actor')){const b=actor.getBoundingClientRect();if(b.width<=0||b.height<=0||b.right<=0||b.left>=innerWidth||b.top>=innerHeight||b.bottom<=0)throw Error(detail.storyId+' actor outside viewport');}
 if(actual!==projection.view.sceneView.cast.length)throw Error(detail.storyId+' cast mismatch');
 if(page.presentation==='phone'&&actual)throw Error('phone has portrait');
 if(page.presentation==='chat'&&!root.querySelector('.story-chat'))throw Error('missing chat');
 const signature=page.presentation+':'+actual;
 if(!checks.some(c=>c.id===detail.storyId&&c.variant===(detail.testVariant??'original')&&c.signature===signature)){
 await mountStoryPortraits(root);
 const canvases=[...root.querySelectorAll('canvas')];
 for(const c of canvases){if(!c.closest('.story-actor--art-ready'))throw Error(detail.storyId+' art unavailable');
 const pixels=c.getContext('2d').getImageData(0,0,c.width,c.height).data;if(!pixels.some((v,n)=>n%4===3&&v>0))throw Error('blank canvas');}
 checks.push({id:detail.storyId,variant:detail.testVariant??'original',group,page:i+1,signature,portraits:canvases.length,roles:page.cast.map(a=>a.role)});
 selected++;
 }
 }
 if(!selected)throw Error('no rendered pages');
 }
 return checks;
 })()`);
 if(result.filter(c=>c.variant==='context-only'&&c.portraits>0).length<3)throw Error('missing context portraits');
 if(!result.some(c=>c.id==='T1-018'&&c.portraits===2))throw Error('dual NPC not exercised');
 if(!result.some(c=>c.signature==='phone:0')||!result.some(c=>c.signature==='chat:0')||!result.some(c=>c.signature==='narration:0'))throw Error('missing rendering forms');
 await mkdir('work/g1752-performance',{recursive:true});
 await writeFile('work/g1752-performance/browser.json',JSON.stringify({base,checks:result,diagnostic},null,2));
 for(const [name,id,presentation,count]of [['single','T1-001','dialogue',1],['dual','T1-018','dialogue',2],['chat','T4-049','chat',0],['phone','G1441','phone',0],['background','G0836','narration',0]]){
  await evaluate(`(async()=>{const {preparePreview,renderStoryPerformancePreview,storyPreviewProjection}=await import('/web/story-performance-preview.js');const {mountStoryPortraits}=await import('/web/story-portraits.js');const detail=(await(await fetch('/fixtures')).json()).find(d=>d.storyId===${JSON.stringify(id)});const preview=preparePreview(detail);let found=false;for(const [group,pages]of [['opening',preview.pages],...preview.resultPages.map((p,i)=>['R'+(i+1),p])]){for(let i=0;i<pages.length;i++){const state={preview,page:group==='opening'?i:preview.pages.length-1,showingResult:group!=='opening',resultId:group,resultPage:i,selected:null,indexError:'',error:''};if(pages[i].presentation===${JSON.stringify(presentation)}&&storyPreviewProjection(preview,state).view.sceneView.cast.length===${count}){document.querySelector('#root').innerHTML=renderStoryPerformancePreview(state).html;await mountStoryPortraits(document.querySelector('#root'));found=true;break;}}if(found)break;}if(!found)throw Error('missing screenshot case');})()`);
  const shot=await call('Page.captureScreenshot',{format:'png'},sessionId);await writeFile('work/g1752-performance/'+name+'.png',Buffer.from(shot.data,'base64'));
 }

 console.log(JSON.stringify({checks:result.length,stories:ids.length,diagnostic},null,2));
}catch(error){console.error(error);process.exitCode=1;}
finally{for(const p of pending.values())clearTimeout(p.timer);socket?.close();if(browser?.pid&&browser.exitCode===null)browser.kill('SIGKILL');await rm(temp,{recursive:true,force:true,maxRetries:3,retryDelay:100});server.close();}
