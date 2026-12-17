import {grantCareerAnimationFrame} from "./player-download-ui.r-5840387379504759.js";

/** Open the same canvas renderer used by the workshop, but without its demo
 * catalog or state. The frame receives presentation-only evidence; it never
 * receives a world, save command, scorecard, or transaction callback. */
const renderer = new URL('../releases/8865a87d3cef0033673def25f7b67237ecddf217ecd2b1dd481e996775007451/animation-player/',import.meta.url).href;
const assetWeb = new URL('./',import.meta.url).href;
const scriptFiles=['program.js','scene.js','encounters.js','cues.js','moments.js','player.js'];
export const careerAnimationRendererFiles=Object.freeze([...scriptFiles,'style.css']);
// Keep one media element in the top-level document; a new iframe must not
// discard any browser permission already granted to this element.
const animationAudioByDocument=new WeakMap();
const getAnimationAudio=doc=>{
 let audio=animationAudioByDocument.get(doc);
 if(!audio){audio=doc.createElement('audio');audio.dataset.careerAnimationAudio='';animationAudioByDocument.set(doc,audio);}
 return audio;
};
const frameDocument=(token)=>{
 const suffix=token?'?career-frame='+encodeURIComponent(token):'';
 return `<!doctype html><html lang="zh-Hant" data-career-animation><meta charset="utf-8">
<base href="${renderer}"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>三年光景</title><link rel="icon" href="data:,"><link rel="stylesheet" href="style.css${suffix}">
<main><select id="scene" hidden></select><select id="variant" hidden></select>
<section><canvas aria-label="校園動畫"></canvas><p id="status" role="status">載入中…</p></section>
<fieldset disabled hidden aria-label="動畫操作">
<p id="career-audio-status" role="status" hidden></p>
<button type="button" id="play" hidden>開始有聲動畫</button>
<button type="button" id="career-watch-silent" hidden>無聲觀看這一段</button>
<button type="button" id="again" hidden>重播</button>
<button type="button" id="continue" hidden>繼續遊戲</button></fieldset></main>
${scriptFiles.map(file=>'<script src="'+file+suffix+'"><'+'/script>').join('')}</html>`;
};

export function mountCareerAnimation(app,selection,{music,device,allowed,onFinish}){
 const doc=app.ownerDocument,previousFocus=doc.activeElement;
 const layer=doc.createElement('div'),recovery=doc.createElement('div');
 const note=doc.createElement('p'),retry=doc.createElement('button'),back=doc.createElement('button');
 const siblings=[...app.children].map(element=>[element,element.inert]);
 layer.className='overlay career-animation-layer';layer.tabIndex=-1;
 layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');layer.setAttribute('aria-label','校園動畫');
 Object.assign(layer.style,{display:'grid',gridTemplateRows:'minmax(0,1fr) auto',padding:'0',zIndex:'10900',background:'#102423',overflow:'hidden'});
 recovery.hidden=true;recovery.dataset.careerAnimationRecovery='';
 Object.assign(recovery.style,{position:'relative',zIndex:'2',textAlign:'center',padding:'1rem',alignSelf:'center'});
 note.setAttribute('role','status');
 retry.type=back.type='button';retry.textContent='重新嘗試';back.textContent='返回遊戲';
 recovery.append(note,retry,back);
 const musicWasInert=music.dock.inert;music.dock.inert=true;
 const release=music.suspend(),audio=getAnimationAudio(doc);
 let closed=false,frame,watchdog,generation=0,loading=false,retried=false;
 const stopFrame=()=>{
  clearTimeout(watchdog);
  try{frame?.contentWindow?.dispatchEvent(new Event('gallery-close'));}catch{}
  frame?.remove();frame=null;
  audio.pause();
  if(audio.hasAttribute('src')){audio.removeAttribute('src');audio.load();}
 };
 const close=()=>{
  if(closed)return;
  closed=true;++generation;
  observer.disconnect();doc.removeEventListener('visibilitychange',armWatchdog);
  doc.defaultView?.removeEventListener('blur',syncFocus);doc.defaultView?.removeEventListener('focus',syncFocus);
  stopFrame();layer.remove();
  for(const [el,was] of siblings)if(el.isConnected)el.inert=was;
  music.dock.inert=musicWasInert;release();
  if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
 };
 const active=()=>!closed&&layer.isConnected&&allowed();
 const finish=()=>{
  if(!active())return;
  close();onFinish();
 };
 const fail=(id)=>{
  if(closed||generation!==id||!layer.isConnected)return;
  ++generation;loading=false;stopFrame();
  note.textContent='動畫資源暫時無法載入或播放。';
  retry.hidden=retried;recovery.hidden=false;
  (retried?back:retry).focus({preventScroll:true});
 };
 function armWatchdog(){
  clearTimeout(watchdog);
  if(loading&&!doc.hidden){const id=generation;watchdog=setTimeout(()=>fail(id),45000);}
 }
 function syncFocus(){
  queueMicrotask(()=>{try{frame?.contentWindow?.dispatchEvent(new Event('career-direction'));}catch{}});
 }
 const observer=new MutationObserver(()=>{
  if(!layer.isConnected){close();return;}
  syncFocus();
 });
 observer.observe(app,{childList:true});
 observer.observe(doc.documentElement,{attributes:true,attributeFilter:['data-game-direction-blocked']});
 doc.addEventListener('visibilitychange',armWatchdog);
 doc.defaultView?.addEventListener('blur',syncFocus);doc.defaultView?.addEventListener('focus',syncFocus);
 const open=()=>{
  const id=++generation;
  loading=true;recovery.hidden=true;
  const next=doc.createElement('iframe');frame=next;
  next.title='三年光景｜校園動畫';next.allow='autoplay';next.dataset.scene=selection.code;
  Object.assign(next.style,{width:'100%',height:'100%',border:'0',minHeight:'0',position:'relative',zIndex:'1'});
  next.careerAnimationOptions=Object.freeze({...selection,mode:device.background,assetWeb,
   audio,volume:music.settings.volume,muted:!music.settings.enabled||music.settings.volume===0,
   allowed:()=>generation===id&&active()&&!doc.hidden&&doc.hasFocus(),
   onReady(){if(generation===id){loading=false;clearTimeout(watchdog);}},
   onError:()=>fail(id),
   onFinish(){if(generation===id)finish();}});
  layer.prepend(next);armWatchdog();
  void grantCareerAnimationFrame().then(token=>{
   if(generation===id&&layer.isConnected)next.srcdoc=frameDocument(token);
  }).catch(()=>fail(id));
 };
 retry.onclick=()=>{if(active()&&!retried&&!recovery.hidden){retried=true;layer.focus({preventScroll:true});open();}};
 back.onclick=()=>{if(!recovery.hidden)finish();};
 for(const [el] of siblings)el.inert=true;
 layer.append(recovery);app.append(layer);layer.focus({preventScroll:true});open();
 return close;
}
