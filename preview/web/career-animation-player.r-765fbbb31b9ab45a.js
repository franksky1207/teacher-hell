import {grantCareerAnimationFrame} from "./player-download-ui.r-3167398ef2bdbf6b.js";

/** Open the same canvas renderer used by the workshop, but without its demo
 * catalog or state. The frame receives presentation-only evidence; it never
 * receives a world, save command, scorecard, or transaction callback. */
const renderer = new URL('../releases/765fbbb31b9ab45a6378d716781282dc6e0e7fc7be30cf5ad78f745e05e051fa/animation-player/',import.meta.url).href;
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
<main><header><strong>三年光景</strong><select id="scene" hidden></select><select id="variant" hidden></select>
<button id="sound" type="button" hidden>開啟音樂</button>
<p id="career-audio-status" role="status" style="flex:0 0 100%;margin:0;letter-spacing:normal" hidden></p>
<button type="button" id="career-watch-silent" hidden>無聲觀看這一段</button></header>
<section><canvas aria-label="校園重要時刻動畫"></canvas><button type="button" id="status" disabled>載入中…</button></section>
<fieldset disabled><button type="button" id="wide" hidden>橫式</button><button type="button" id="tall" hidden>直式</button>
<input type="range" aria-label="播放位置（秒）" min="0" step=".01" value="0"><output></output>
<button type="button" id="play">播放</button><button type="button" id="again">重播</button>
<button type="button" id="skip">略過</button><button type="button" id="continue" hidden>繼續遊戲</button></fieldset></main>
${scriptFiles.map(file=>'<script src="'+file+suffix+'"><'+'/script>').join('')}</html>`;
};

export function mountCareerAnimation(app,selection,{music,device,allowed,onFinish}){
 const doc=app.ownerDocument,previousFocus=doc.activeElement;
 const layer=doc.createElement('div'), frame=doc.createElement('iframe'),skip=doc.createElement('button');
 const siblings=[...app.children].map(element=>[element,element.inert]);
 layer.className='overlay career-animation-layer';
 layer.setAttribute('role','dialog');layer.setAttribute('aria-modal','true');layer.setAttribute('aria-label','校園動畫');
 Object.assign(layer.style,{display:'grid',gridTemplateRows:'minmax(0,1fr) auto',padding:'0',zIndex:'10900',background:'#102423',overflow:'hidden'});
 frame.title='三年光景｜校園動畫';frame.allow='autoplay';
 Object.assign(frame.style,{width:'100%',height:'100%',border:'0',minHeight:'0',position:'relative',zIndex:'1'});
 const musicWasInert=music.dock.inert;music.dock.inert=true;
 const release=music.suspend();
 const audio=getAnimationAudio(doc);
 let closed=false;
 const close=()=>{
  if(closed)return;
  closed=true;
  observer.disconnect();
  try{frame.contentWindow?.dispatchEvent(new Event('gallery-close'));}catch{}
  audio.pause();
  if(audio.hasAttribute('src')){audio.removeAttribute('src');audio.load();}
  layer.remove();
  for(const [el,was] of siblings)if(el.isConnected)el.inert=was;
  music.dock.inert=musicWasInert;release();
  if(previousFocus?.isConnected)previousFocus.focus({preventScroll:true});
 };
 const finish=()=>{
  if(closed||!allowed())return;
  close();onFinish();
 };
 const observer=new MutationObserver(()=>{
  if(!layer.isConnected){close();return;}
  try{frame.contentWindow?.dispatchEvent(new Event('career-direction'));}catch{}
 });
 observer.observe(app,{childList:true});
 observer.observe(doc.documentElement,{attributes:true,attributeFilter:['data-game-direction-blocked']});
 // WebKit may give even an adjacent srcdoc browsing context hit-test
 // priority. Give the host escape control its own higher stacking layer.
 Object.assign(skip.style,{position:'relative',zIndex:'2',minHeight:'2.5rem',margin:'0'});
 skip.type='button';skip.textContent='略過動畫';skip.onclick=finish;
 layer.append(frame,skip);
 frame.careerAnimationOptions=Object.freeze({...selection,mode:device.background,assetWeb,
  audio,volume:music.settings.volume,muted:!music.settings.enabled||music.settings.volume===0,allowed,onFinish:finish});
 frame.dataset.scene=selection.code;
 void grantCareerAnimationFrame().then(token=>{
  if(!closed)frame.srcdoc=frameDocument(token);
 }).catch(()=>{
  if(closed)return;
  frame.hidden=true;skip.textContent='動畫資源暫時無法載入，略過以繼續';
 });
 for(const [el] of siblings)el.inert=true;
 app.append(layer);
 skip.focus({preventScroll:true});
 return close;
}
