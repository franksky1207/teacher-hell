// Keep the existing verified studio runtime and its four views intact.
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
    <a target="_blank" rel="noopener">獨立觀看 ↗</a>
   </div>
   <p role="status">正在開啟播放器…</p>
   <details><summary>分鏡與素材</summary><ol></ol></details>
  </div>
 </div>
 <aside class="film-browser" aria-label="動畫目錄">
  <div class="film-tools">
   <select aria-label="篩選批次"></select>
   <input type="search" placeholder="搜尋名稱、編號或版本" aria-label="搜尋動畫">
   <small></small>
  </div>
  <div class="film-list"></div>
 </aside>`;
const $=s=>panel.querySelector(s);
const batches=$('select'),query=$('input'),list=$('.film-list'),summary=$('p');
const source=new URL('../animation-preview/first-classroom/',document.baseURI);
const style=document.createElement('link');
style.rel='stylesheet';style.href=new URL('gallery.css',import.meta.url);
document.head.append(style);
let frame,entries=[],selected,restoreMusic=false,timeout;
const codes=n=>String(n).padStart(3,'0');
const clothes={'uniform-summer':'夏季制服','uniform-winter':'冬季制服','sports-summer':'夏季運動服','sports-winter':'冬季運動服',casual:'便服'};
function matches(entry){
 const keyword=query.value.trim().toLowerCase();
 return (!batches.value||entry.batch===batches.value)&&
  [entry.code,entry.title,...entry.versions.map(v=>v.name)].some(name=>name.toLowerCase().includes(keyword));
}
function renderList(){
 const rows=entries.filter(matches);
 $('small').textContent=rows.length+' 種動畫　／　'+rows.reduce((sum,e)=>sum+e.versions.length,0)+' 個版本';
 list.replaceChildren();
 let group;
 for(const entry of rows){
  if(group!==entry.batch){
   group=entry.batch;
   const heading=document.createElement('h3');heading.textContent=group;list.append(heading);
  }
  const button=document.createElement('button');
  button.type='button';button.dataset.code=entry.code;
  const code=document.createElement('span'),name=document.createElement('b'),length=document.createElement('small');
  code.textContent=entry.code;name.textContent=entry.title;length.textContent=entry.seconds+' 秒';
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
 if(first){
  batches.replaceChildren(new Option('全部批次',''),...Array.from(new Set(entries.map(e=>e.batch)),b=>new Option(b,b)));
 }
 if(!matches(entry)){
  if(batches.value!==entry.batch)batches.value='';
  query.value='';
 }
 $('.film-caption strong').textContent=entry.code+'　'+entry.title+' · '+version.name;
 $('a').href=source.href+'#'+selected;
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
batches.onchange=()=>{
 renderList();
 const first=entries.find(matches);
 if(first&&batches.value)choose(first.code);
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
 $('a').href=source.href;
 frame=document.createElement('iframe');
 frame.title='2D 動畫播放器';
 frame.allow='autoplay; fullscreen';
 frame.src=source.href+'#'+(code||selected||'');
 const current=frame;
 const fail=()=>{
  if(frame!==current)return;
  summary.textContent='動畫目錄載入失敗。請重新整理，或選「獨立觀看」。';
 };
 timeout=setTimeout(fail,20000);
 frame.onload=()=>{
  if(frame!==current)return;
  const win=frame.contentWindow;
  const bridge=frame.contentDocument.createElement('script');
  bridge.src=new URL('catalog.js',import.meta.url);
  bridge.onerror=fail;
  win.addEventListener('gallery-selection',update);
  bridge.onload=()=>{
   if(frame!==current)return;
   const sound=current.contentDocument.querySelector('#sound');
   if(!restoreMusic&&sound.getAttribute('aria-pressed')==='true')sound.click();
   if(code&&version)choose(code,version);
  };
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
function followHash(){
 if(location.hash.split('/')[0]==='#animations')openGallery();
 else if(frame)document.querySelector('#studio-tab-avg').click();
}
function attach(){
 nav.querySelector('#studio-tab-avg').after(tab);
 original.after(panel);
 nav.addEventListener('click',event=>{
  const button=event.target.closest('[data-studio-tab]');
  if(button===tab){
   event.stopPropagation();
   if(!frame)openGallery();
  }else if(button)closeGallery();
 },true);
 nav.addEventListener('keydown',event=>{
  const buttons=[...nav.querySelectorAll('[role=tab]')];
  const i=buttons.indexOf(event.target);
  const target={ArrowRight:(i+1)%buttons.length,ArrowLeft:(i+buttons.length-1)%buttons.length,Home:0,End:buttons.length-1}[event.key];
  if(i<0||target===undefined)return;
  event.preventDefault();event.stopImmediatePropagation();
  buttons[target].click();buttons[target].focus();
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
