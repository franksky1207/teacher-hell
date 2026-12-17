import {createPrivateTimePlayer} from "../../preview/web/private-time-player.r-9c46c0e36a53e5cb.js";
import {loadPrivateTimeScene,PRIVATE_TIME_GALLERY} from "../../preview/web/private-time-assets.r-5840387379504759.js";

// The workshop owns only preview controls. It has no save/roll capability and
// deliberately leaves the studio's current track and music settings alone.
const categories=['擲骰','美食與飲品','居家休憩','數位娛樂','興趣與創作','城市夜遊','自然奇景','懷舊與回憶',
 '購物與開箱','遊樂與挑戰','幸運與收穫','工作陰魂不散','荒謬與意外','夜間狂歡','深夜怪談','奇幻與超現實'];
const category=id=>Number(id.split('-')[1]);
const entryById=new Map(PRIVATE_TIME_GALLERY.map(entry=>[entry.id,entry]));
const timeText=t=>Number(t||0).toFixed(2);
const validLayout=mode=>mode==='desktop'||mode==='mobile';
const hasDice=id=>category(id)===0;

export function mountPrivateTimeGallery(panel,{initial,trusted=false,onSelection,isActive=()=>!panel.hidden}={}){
 const doc=panel.ownerDocument,win=doc.defaultView,$=s=>panel.querySelector(s);
 const life=new AbortController(),{signal}=life;
 const listeners={signal};
 panel.innerHTML=`
  <div class="film-screen">
   <div class="film-player">
    <div class="private-time-preview">
     <header class="private-time-preview__header">
      <strong>今天也要當導師 <small>私人時間</small></strong>
      <select data-private-category aria-label="私人時間動畫類型"></select>
      <select data-private-scene aria-label="私人時間動畫情境"></select>
      <nav class="gallery-step" aria-label="切換私人時間動畫">
       <button type="button" data-private-prev>上一個動畫</button>
       <button type="button" data-private-next>下一個動畫</button>
      </nav>
      <div class="private-time-preview__dice" data-private-dice>
       <span>指定骰點</span>
       <select aria-label="第一顆骰子"></select><select aria-label="第二顆骰子"></select><select aria-label="第三顆骰子"></select>
      </div>
     </header>
     <div class="private-time-preview__stage">
      <canvas aria-label="私人時間動畫"></canvas>
      <div class="private-time-preview__status" hidden>
       <p role="status"></p>
       <div>
        <button type="button" data-private-retry hidden>重新嘗試</button>
        <button type="button" data-private-silent hidden>無聲觀看這一段</button>
       </div>
      </div>
     </div>
     <fieldset class="private-time-preview__controls" disabled aria-label="私人時間動畫操作">
      <button type="button" data-private-layout="desktop">橫式</button>
      <button type="button" data-private-layout="mobile">直式</button>
      <input type="range" aria-label="播放位置（秒）" min="0" max="0" step=".01" value="0">
      <output aria-live="off"></output>
      <button type="button" data-private-play>播放</button>
      <button type="button" data-private-replay>重播</button>
      <button type="button" data-private-end>略過</button>
     </fieldset>
    </div>
   </div>
   <div class="film-info">
    <div class="film-caption"><strong>私人時間動畫</strong></div>
    <p data-private-description>僅供演出預覽，不讀取或修改遊戲存檔。</p>
    <details><summary>分鏡與素材</summary><ol>
     <li data-private-layout-note></li>
     <li>橫式 1600 × 900／直式 900 × 1600；預覽不裁切畫面。</li>
    </ol></details>
   </div>
  </div>
  <aside class="film-browser" aria-label="私人時間動畫目錄">
   <div class="film-tools"><input type="search" placeholder="搜尋名稱、編號或類型" aria-label="搜尋私人時間動畫"><small></small></div>
   <div class="film-list"></div>
  </aside>`;
 const canvas=$('canvas'),stage=$('.private-time-preview__stage'),toolbar=$('fieldset');
 const status=$('.private-time-preview__status'),note=status.querySelector('p'),retry=$('[data-private-retry]');
 const soundless=$('[data-private-silent]'),playButton=$('[data-private-play]');
 const seek=$('input[type=range]'),output=$('output'),durationTitle=$('.film-caption strong');
 const help=$('[data-private-description]'),layoutNote=$('[data-private-layout-note]'),group=$('[data-private-category]'),scene=$('[data-private-scene]');
 const diceGroup=$('[data-private-dice]'),diceFields=Array.from(diceGroup.querySelectorAll('select'));
 const previous=$('[data-private-prev]'),next=$('[data-private-next]'),query=$('input[type=search]'),list=$('.film-list');
 const counter=$('.film-tools small'),layoutButtons=Array.from(panel.querySelectorAll('[data-private-layout]'));
 const reduced=win.matchMedia('(prefers-reduced-motion: reduce)');
 const measure=()=>stage.parentElement.getBoundingClientRect();
 let orientation=validLayout(initial?.orientation)?initial.orientation:(measure().width<measure().height?'mobile':'desktop');
 let selected=null,state={phase:'idle',time:0,seconds:0},errorKind=null,sequence=0,requestedPlay=false;
 let dice=[4,4,5],isSeeking=false;

 categories.forEach((name,i)=>group.append(new win.Option(name,i)));
 diceFields.forEach((field,i)=>{
  for(let n=1;n<=6;n++)field.append(new win.Option(n,n));
  field.value=String(dice[i]);
 });
 const updateText=(node,text)=>{if(node.textContent!==text)node.textContent=text;};
 const updateStatus=(text,{retryable=false,silent=false}={})=>{
  status.hidden=!text;updateText(note,text);retry.hidden=!retryable;soundless.hidden=!silent;
 };
 function prefs(){
  const dock=doc.querySelector('.music-dock');
  const volume=dock?.querySelector('[data-music-volume]')?.valueAsNumber;
  return {enabled:dock?.querySelector('[data-music-toggle]')?.getAttribute('aria-pressed')!=='false',
   volume:Number.isFinite(volume)?volume/100:.65};
 }
 function updateState(next){
  state=next;
  const {phase,time,seconds}=state;
  if(phase==='loading')updateStatus('正在載入動畫…');
  else if(phase!=='error')updateStatus('');
  const ready=phase!=='idle'&&phase!=='loading'&&phase!=='error'&&seconds>0;
  toolbar.disabled=phase==='idle';
  seek.disabled=playButton.disabled=$('[data-private-replay]').disabled=$('[data-private-end]').disabled=!ready;
  // Keep both layout selectors operable even when the selected variant failed.
  for(const button of layoutButtons)button.setAttribute('aria-pressed',String(button.dataset.privateLayout===orientation));
  updateText(playButton,phase==='playing'?'暫停':'播放');
  const max=String(seconds||0);
  if(seek.max!==max)seek.max=max;
  if(!isSeeking)seek.value=String(time||0);
  updateText(output,timeText(time)+' / '+timeText(seconds)+' 秒');
  updateText(layoutNote,'目前展示：'+(orientation==='desktop'?'橫式':'直式'));
 }
 const player=createPrivateTimePlayer({canvas,
  load:request=>loadPrivateTimeScene({...request,readAsset:(url,options)=>{
   // Published Studio loader must bind this reader to its sealed release. Do
   // not retry against any ordinary / current URL if that reader rejects.
   if(typeof doc.privateTimeAsset!=='function')throw Error('缺少已驗證的動畫資源讀取器');
   return doc.privateTimeAsset(url,options);
  }}),
  settings:prefs,allowed:()=>!signal.aborted&&isActive(),
  onState:updateState,
  onError({kind}){
   errorKind=kind;
   updateStatus(kind==='audio'?'內建音效無法播放，可以重試或選擇完整無聲觀看。':'無法載入本版本的動畫資源，請重試或選擇其他情境。',
    {retryable:true,silent:kind==='audio'});
  }});
 const settingsElement=doc.querySelector('.music-dock');
 if(settingsElement){
  const observer=new win.MutationObserver(()=>player.sync());
  observer.observe(settingsElement,{attributes:true,subtree:true,attributeFilter:['aria-pressed']});
  signal.addEventListener('abort',()=>observer.disconnect(),{once:true});
  // MusicPlayer intentionally handles its slider in the capture phase.
  doc.addEventListener('input',event=>{
   if(event.target.matches?.('[data-music-volume]'))queueMicrotask(()=>player.sync());
  },{capture:true,signal});
 }
 const matches=entry=>{
  const term=query.value.trim().toLowerCase();
  return [entry.id,entry.title,categories[category(entry.id)]].some(text=>text.toLowerCase().includes(term));
 };
 function renderList(){
  const found=PRIVATE_TIME_GALLERY.filter(matches);
  counter.textContent=found.length+' 組動畫　／　'+(found.length*2)+' 個橫直版本';
  list.replaceChildren();
  for(const entry of found){
   const row=doc.createElement('button');row.type='button';row.dataset.privateId=entry.id;
   row.setAttribute('aria-pressed',String(entry.id===selected?.id));
   const code=doc.createElement('span'),name=doc.createElement('b'),duration=doc.createElement('small');
   code.textContent=entry.id.replace(/^P23-/,'');name.textContent=entry.title;duration.textContent=hasDice(entry.id)?'3 秒':'5 秒';
   row.append(code,name,duration);list.append(row);
  }
  if(!found.length)list.textContent='沒有相符的動畫，請更換關鍵字。';
 }
 function showEntry(entry){
  selected=entry;
  const type=category(entry.id),i=PRIVATE_TIME_GALLERY.indexOf(entry);
  group.value=String(type);
  scene.replaceChildren(...PRIVATE_TIME_GALLERY.filter(row=>category(row.id)===type)
   .map(row=>new win.Option(row.id.replace(/^P23-/,'')+'　'+row.title,row.id)));
  scene.value=entry.id;diceGroup.hidden=!hasDice(entry.id);
  previous.disabled=i<=0;next.disabled=i>=PRIVATE_TIME_GALLERY.length-1;
  durationTitle.textContent=entry.id.replace(/^P23-/,'')+'　'+entry.title;
  updateText(help,categories[type]+'　·　'+(hasDice(entry.id)?'3':'5')+' 秒　·　僅供預覽，不讀取或修改存檔。');
  if(!matches(entry)){query.value='';renderList();}
  const active=list.querySelector('[data-private-id="'+entry.id+'"]');
  for(const row of list.querySelectorAll('[data-private-id]'))row.setAttribute('aria-pressed',String(row===active));
  if(active)list.scrollTop=active.offsetTop-list.offsetTop-(list.clientHeight-active.offsetHeight)/2;
 }
 function open({mode,at=null,resume=false}={}){
  const attempt=++sequence;
  errorKind=null;
  const choice={id:selected.id,dice:[...dice],orientation,mode};
  void player.open(choice).then(ok=>{
   if(!ok||signal.aborted||attempt!==sequence)return;
   if(at!==null)player.seek(Math.min(at,state.seconds));
   if(resume)player.play();
  }).catch(()=>{
   if(signal.aborted||attempt!==sequence)return;
   errorKind='resource';updateState({phase:'error',time:0,seconds:0});
   updateStatus('無法載入本版本的動畫資源，請重試。',{retryable:true});
  });
 }
 function choose(id,{trusted=false,mode,layout}={}){
  const entry=entryById.get(id);
  if(!entry)return;
  if(trusted)void player.unlock(); // synchronous with the trusted event
  if(validLayout(layout))orientation=layout;
  showEntry(entry);
  onSelection?.({id,orientation});
  requestedPlay=(mode??(reduced.matches?'paused':'play'))==='play';
  open({mode:requestedPlay?'play':'paused'});
 }
 function reorient(layout,trusted){
  if(!validLayout(layout)||layout===orientation)return;
  if(trusted)void player.unlock();
  const {time,phase}=state;
  const resume=phase==='playing'||((phase==='error'||phase==='loading')&&requestedPlay);
  orientation=layout;requestedPlay=resume;updateState(state);
  onSelection?.({id:selected.id,orientation});
  open({mode:phase==='ended'?'tail':'paused',at:phase==='ended'?null:time,resume});
 }
 function step(delta,trusted){
  const index=PRIVATE_TIME_GALLERY.indexOf(selected)+delta;
  const entry=PRIVATE_TIME_GALLERY[index];
  if(entry)choose(entry.id,{trusted});
 }
 group.addEventListener('change',event=>{
  const entry=PRIVATE_TIME_GALLERY.find(row=>category(row.id)===Number(group.value));
  if(entry)choose(entry.id,{trusted:event.isTrusted});
 },listeners);
 scene.addEventListener('change',event=>choose(scene.value,{trusted:event.isTrusted}),listeners);
 previous.addEventListener('click',event=>step(-1,event.isTrusted),listeners);
 next.addEventListener('click',event=>step(1,event.isTrusted),listeners);
 for(const field of diceFields)field.addEventListener('change',event=>{
  const nextDice=diceFields.map(d=>Number(d.value));
  if(!nextDice.every(n=>Number.isInteger(n)&&n>=1&&n<=6))return;
  dice=nextDice;choose(selected.id,{trusted:event.isTrusted,mode:'play'});
 },listeners);
 for(const button of layoutButtons)button.addEventListener('click',event=>reorient(button.dataset.privateLayout,event.isTrusted),listeners);
 query.addEventListener('input',renderList,listeners);
 list.addEventListener('click',event=>{
  const row=event.target.closest('[data-private-id]');
  if(!row)return;
  choose(row.dataset.privateId,{trusted:event.isTrusted});
  if(win.matchMedia('(max-width:860px)').matches)win.scrollTo(0,0);
 },listeners);
 playButton.addEventListener('click',event=>{
  if(state.phase==='playing'){requestedPlay=false;player.pause();return;}
  if(event.isTrusted)void player.unlock();
  requestedPlay=true;
  if(state.phase==='ended')player.seek(0);
  player.play();
 },listeners);
 $('[data-private-replay]').addEventListener('click',event=>{
  if(event.isTrusted)void player.unlock();
  requestedPlay=true;player.seek(0);player.play();
 },listeners);
 $('[data-private-end]').addEventListener('click',()=>{
  requestedPlay=false;player.pause();player.seek(state.seconds);
 },listeners);
 seek.addEventListener('input',()=>{
  isSeeking=true;
  try{player.seek(seek.valueAsNumber);}finally{isSeeking=false;}
 },listeners);
 retry.addEventListener('click',event=>{
  if(event.isTrusted)void player.unlock();
  if(errorKind==='audio'){requestedPlay=true;player.play();}
  else open({mode:requestedPlay?'play':'paused'});
 },listeners);
 soundless.addEventListener('click',()=>{
  requestedPlay=true;player.useSilent();player.play();
 },listeners);
 renderList();
 choose(entryById.has(initial?.id)?initial.id:PRIVATE_TIME_GALLERY[0].id,{trusted});
 return Object.freeze({
  follow({id,orientation:layout}){
   if(id!==selected.id&&entryById.has(id))choose(id,{layout});
   else if(validLayout(layout))reorient(layout,false);
  },
  dispose(){
   ++sequence;life.abort();player.destroy();panel.replaceChildren();
  },
 });
}
