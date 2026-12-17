// Keep the existing verified studio runtime and its four views intact.
import {mountPrivateTimeGallery} from './private-time-gallery.js';
const nav=document.querySelector('.studio-tabs');
const original=document.querySelector('#studio-panel');
const tab=document.createElement('button');
tab.id='studio-tab-animations';
tab.textContent='2D 動畫展示';
tab.type='button';
tab.dataset.studioTab='animations';
tab.setAttribute('role','tab');
tab.setAttribute('aria-controls','animation-gallery');
tab.setAttribute('aria-selected','false');
tab.tabIndex=-1;
const privateTab=tab.cloneNode(false);
privateTab.id='studio-tab-private-time';
privateTab.textContent='私人時間動畫';
privateTab.dataset.studioTab='private-time';
privateTab.setAttribute('aria-controls','private-time-gallery');
const privatePanel=document.createElement('section');
privatePanel.id='private-time-gallery';
privatePanel.hidden=true;
privatePanel.setAttribute('role','tabpanel');
privatePanel.setAttribute('aria-labelledby',privateTab.id);
let privateView=null;
const panel=document.createElement('section');
panel.id='animation-gallery';
panel.hidden=true;
panel.setAttribute('role','tabpanel');
panel.setAttribute('aria-labelledby',tab.id);
panel.innerHTML=`
 <div class="film-screen">
  <div class="film-player"></div>
  <div class="film-info">
   <div class="film-caption">
    <strong>2D 動畫展示</strong>
   </div>
   <p role="status">正在開啟播放器…</p>
   <details><summary>分鏡與素材</summary><ol></ol></details>
  </div>
 </div>
 <aside class="film-browser" aria-label="動畫目錄">
  <div class="film-tools">

   <input type="search" placeholder="搜尋名稱、編號或版本" aria-label="搜尋動畫">
   <small></small>
  </div>
  <div class="film-list"></div>
 </aside>`;
const $=s=>panel.querySelector(s);
const query=$('input'),list=$('.film-list'),summary=$('p');
// Keep the canvas styles and classic scripts isolated, without a second page URL.
const playerDocument=`<!doctype html>
<html lang="zh-Hant">
<meta charset="utf-8">
<base href="${new URL('./player/',import.meta.url).href}">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>三年光景｜今天也要當導師</title>
<link rel="icon" href="data:,">
<link rel="stylesheet" href="style.css">
<main>
<header>
<strong>今天也要當導師 <small>三年光景</small></strong>
<select id="scene" aria-label="動畫類型"></select>
<select id="variant" aria-label="場合或展示版本"></select>
<button id="sound">開啟音樂</button>
<small id="gallery-audio-status" role="status" hidden></small>
<nav class="gallery-step" aria-label="切換動畫">
 <button id="scene-prev" type="button" disabled>上一個動畫</button>
 <button id="scene-next" type="button" disabled>下一個動畫</button>
</nav>
</header>
<section><canvas aria-label="校園重要時刻動畫"></canvas>
<button id="status" disabled>載入中…</button></section>
<fieldset disabled>
<button id="wide">橫式</button><button id="tall">直式</button>
<input type="range" aria-label="播放位置（秒）" min="0" step=".01" value="0">
<output></output>
<button id="play">播放</button><button id="again">重播</button><button id="skip">略過</button>
</fieldset>
</main>
<script src="program.js"></script>
<script src="scene.js"></script>
<script src="encounters.js"></script>
<script src="cues.js"></script>
<script src="moments.js"></script>
<script src="player.js"></script>
</html>
`;
const style=document.createElement('link');
style.rel='stylesheet';style.href=new URL('gallery.css',import.meta.url);
document.head.append(style);
let frame,entries=[],selected,restoreMusic=false,timeout,galleryMuted;
const codes=n=>String(n).padStart(3,'0');
const clothes={'uniform-summer':'夏季制服','uniform-winter':'冬季制服','sports-summer':'夏季運動服','sports-winter':'冬季運動服',casual:'便服'};
function matches(entry){
 const keyword=query.value.trim().toLowerCase();
 return [entry.number,entry.code,entry.title,...entry.versions.map(v=>v.name)].some(name=>name.toLowerCase().includes(keyword));
}
function renderList(){
 const rows=entries.filter(matches);
 $('small').textContent=rows.length+' 種動畫　／　'+rows.reduce((sum,e)=>sum+e.versions.length,0)+' 個版本';
 list.replaceChildren();

 for(const entry of rows){
  const button=document.createElement('button');
  button.type='button';button.dataset.code=entry.code;
  const code=document.createElement('span'),name=document.createElement('b'),length=document.createElement('small');
  code.textContent=entry.number;name.textContent=entry.title;length.textContent=entry.seconds+' 秒';
  button.append(code,name,length);
  button.setAttribute('aria-pressed',String(entry.code===selected));
  list.append(button);
 }
 if(!rows.length)list.textContent='沒有相符的動畫，請更換批次或關鍵字。';
}
function update({detail}){
 clearTimeout(timeout);
 const first=!entries.length;
 entries=detail.entries;
 const entry=entries[detail.scene],version=entry.versions[detail.version];
 selected=entry.code;
 if(!matches(entry))query.value='';
 $('.film-caption strong').textContent=entry.number+'　'+entry.title+' · '+version.name;
 const people=[...new Set(version.shots.flatMap(s=>s.students))].map(codes);
 const wear=[...new Set(version.shots.map(s=>clothes[s.wear]??s.wear))];
 summary.textContent=[version.date,entry.seconds+' 秒','♫ '+entry.music,wear.join('、'),'立繪 '+people.join('、')].join('　·　');
 const shots=new Map();
 for(const shot of version.shots){
  const cell=shot.wear==='casual'?' '+['冬 A','冬 B','夏 A','夏 B','夏 C','夏 D'][shot.cell]:'';
  const key=[shot.caption,shot.bg,shot.wear+cell].filter(Boolean).join(' ／ ');
  shots.set(key,[...(shots.get(key)||[]),...shot.students]);
 }
 $('ol').replaceChildren(...Array.from(shots,([key,ids])=>{
  const li=document.createElement('li');li.textContent=key+' ／ '+ids.map(codes).join('、');return li;
 }));
 if(first||!list.querySelector('[data-code="'+selected+'"]')){
  renderList();
 }else{
  for(const b of list.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.code===selected));
 }
 const active=list.querySelector('[aria-pressed=true]');
 if(active)list.scrollTop=active.offsetTop-list.clientHeight/2;
 const url=new URL(location.href);
 url.hash='animations/'+selected+'/'+(detail.version+1);
 history.replaceState(null,'',url);
}
function choose(code,version=0){
 frame?.contentWindow.dispatchEvent(new CustomEvent('gallery-select',{detail:{code,version}}));
}
list.onclick=e=>{
 const row=e.target.closest('[data-code]');
 if(row){
  choose(row.dataset.code);
  if(matchMedia('(max-width:860px)').matches)window.scrollTo(0,0);
 }
};
query.oninput=renderList;
function route(){
 const [,code,version]=location.hash.split('/');
 return {code,version:Math.max(0,Number(version||1)-1)};
}
function openGallery(){
 const {code,version}=route();
 if(frame){if(code)choose(code,version);return;}
 const dock=document.querySelector('.music-dock');
 const toggle=dock.querySelector('[data-music-toggle]');
 restoreMusic=toggle.getAttribute('aria-pressed')==='true';
 if(restoreMusic)toggle.click();
 dock.hidden=true;
 for(const button of nav.querySelectorAll('button')){
  button.tabIndex=button===tab?0:-1;
  button.setAttribute('aria-selected',String(button===tab));
 }
 document.body.dataset.studioTab='animations';
 original.hidden=true;panel.hidden=false;
 tab.scrollIntoView({block:'nearest',inline:'nearest'});
 summary.textContent='正在開啟播放器…';
 frame=document.createElement('iframe');
 frame.title='2D 動畫播放器';
 frame.allow='autoplay; fullscreen';
 frame.dataset.scene=code||selected||'';
 frame.galleryAnimationOptions={version,muted:galleryMuted??!restoreMusic,read:document.studioAnimationAsset,
  onMuteChange:value=>{galleryMuted=value;}};
 frame.srcdoc=playerDocument;
 const current=frame;
 const fail=()=>{
  if(frame!==current)return;
  summary.textContent='動畫目錄載入失敗。請重新整理工作坊。';
 };
 timeout=setTimeout(fail,20000);
 frame.onload=()=>{
  if(frame!==current)return;
  const win=frame.contentWindow;
  const bridge=frame.contentDocument.createElement('script');
  bridge.src=new URL('catalog.js',import.meta.url);
  bridge.onerror=fail;
  win.addEventListener('gallery-selection',update);
  frame.contentDocument.body.append(bridge);
 };
 $('.film-player').replaceChildren(frame);
}
function closeGallery(){
 if(!frame)return;
 clearTimeout(timeout);
 frame.contentWindow.dispatchEvent(new Event('gallery-close'));
 frame.remove();frame=null;entries=[];
 original.hidden=false;panel.hidden=true;
 $('details').open=false;query.value='';list.replaceChildren();$('ol').replaceChildren();
 const dock=document.querySelector('.music-dock');
 dock.hidden=false;
 if(restoreMusic)dock.querySelector('[data-music-toggle]').click();
 if(location.hash.startsWith('#animations'))history.replaceState(null,'',location.pathname+location.search);
}
function privateRoute(){
 const [section,id,orientation]=location.hash.split('/');
 return section==='#private-time'?{id,orientation}:undefined;
}
function openPrivateTime(trusted=false){
 const initial=privateRoute();
 if(privateView){if(initial)privateView.follow(initial);return;}
 closeGallery();
 for(const button of nav.querySelectorAll('button')){
  button.tabIndex=button===privateTab?0:-1;
  button.setAttribute('aria-selected',String(button===privateTab));
 }
 // Unlike the existing 2D gallery, do not hide or toggle the music dock.
 document.body.dataset.studioTab='private-time';
 original.hidden=true;privatePanel.hidden=false;
 privateTab.scrollIntoView({block:'nearest',inline:'nearest'});
 try{
  privateView=mountPrivateTimeGallery(privatePanel,{initial,trusted,
   isActive:()=>!privatePanel.hidden&&document.body.dataset.studioTab==='private-time',
   onSelection({id,orientation}){
    const url=new URL(location.href);
    url.hash='private-time/'+id+'/'+orientation;
    history.replaceState(null,'',url);
   }});
 }catch{
  privatePanel.textContent='無法開啟私人時間動畫播放器，請稍後再試。';
 }
}
function closePrivateTime(){
 if(privatePanel.hidden)return;
 privateView?.dispose();privateView=null;
 privatePanel.hidden=true;original.hidden=false;
 if(privateRoute())history.replaceState(null,'',location.pathname+location.search);
}
function followHash(){
 if(location.hash.split('/')[0]==='#animations'){closePrivateTime();openGallery();}
 else if(privateRoute())openPrivateTime();
 else if(frame||!privatePanel.hidden)document.querySelector('#studio-tab-avg').click();
}
function attach(){
 nav.querySelector('#studio-tab-avg').after(tab,privateTab);
 original.after(panel,privatePanel);
 nav.addEventListener('click',event=>{
  const button=event.target.closest('[data-studio-tab]');
  if(button===tab){
   event.stopPropagation();closePrivateTime();
   if(!frame)openGallery();
  }else if(button===privateTab){
   event.stopPropagation();openPrivateTime(event.isTrusted);
  }else if(button){
   closePrivateTime();closeGallery();
  }
 },true);
 nav.addEventListener('keydown',event=>{
  const buttons=[...nav.querySelectorAll('[role=tab]')];
  const i=buttons.indexOf(event.target);
  const target={ArrowRight:(i+1)%buttons.length,ArrowLeft:(i+buttons.length-1)%buttons.length,Home:0,End:buttons.length-1}[event.key];
  if(i<0||target===undefined)return;
  event.preventDefault();event.stopImmediatePropagation();
  if(buttons[target]===privateTab)openPrivateTime(event.isTrusted);
  else buttons[target].click();
  buttons[target].focus();
 },true);
 window.addEventListener('hashchange',followHash);
 followHash();
}
// The published release loader verifies the three common indexes asynchronously.
if(document.body.dataset.studioTab)attach();
else{
 const observer=new MutationObserver(()=>{
  if(document.body.dataset.studioTab){observer.disconnect();attach();}
 });
 observer.observe(document.body,{attributes:true,attributeFilter:['data-studio-tab']});
}
