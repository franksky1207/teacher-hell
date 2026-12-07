/** P presentation only. The existing T/G core and its formal index are unchanged. */
const PAGE_SIZE = 50;
const STATES = ['精神', '熱忱', '情緒', '掌控'];
const signed = n => n>0?'+'+n:String(n);
export function pReaderDeltaTotal(delta){
 const total=delta.reduce((sum,[,n])=>sum+n,0);
 return Math.abs(total-8)<=1e-12?8:total;
}
const CHANNELS = {phone:'通話', chat:'訊息', email:'電子郵件', monologue:'獨白'};
const normalize = value => String(value ?? '').normalize('NFKC').trim().toLocaleLowerCase('zh-Hant');

export function pReaderFilters(release, filters={}) {
 const {category = '', group = '', topic = '', query = ''} = filters;
 const kind = release.groups.find(entry=>entry.category===category);
 const groups = kind?.groups ?? [];
 const selectedGroup = groups.find(entry=>entry.id===group);
 const topics = selectedGroup?.topics ?? [];
 const selectedTopic = topics.find(entry=>entry.id===topic);
 const q = normalize(query);
 const rows = release.stories.filter(row=>
  (!kind || row.category===kind.category) &&
  (!selectedGroup || row.groupId===selectedGroup.id) &&
  (!selectedTopic || row.topicId===selectedTopic.id) &&
  (!q || [row.id,row.title].some(x=>normalize(x).includes(q))));
 return {rows, groups, topics};
}

export function pReaderPage(rows, page) {
 const count = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
 const actual = Number.isSafeInteger(page) ? Math.min(count-1, Math.max(0,page)) : 0;
 return {page:actual, count, rows:rows.slice(actual * PAGE_SIZE, (actual + 1) * PAGE_SIZE)};
}

export function pNeighbors(rows, id) {
 const n=rows.findIndex(row=>row.id===id);
 return [n>0?rows[n-1]:null,n>=0?rows[n+1]??null:null];
}

export function projectPReader(story, renderText = text=>text) {
 const pages = story.pages.map(page=>{
  const speaker = page.speaker==='teacher' ? '導師' : story.participants?.[page.speaker]?.label;
  const channel = Object.hasOwn(CHANNELS, page.presentation) ? CHANNELS[page.presentation] : null;
  return {voice:[channel,speaker].filter(Boolean).join('・'), text:renderText(page.text)};
 });
 const delta = ['P3','P4','P5'].includes(story.category) && story.teacherDelta
  ? STATES.map(name=>[name,story.teacherDelta[name]]) : null;
 return {title:renderText(story.title), pages, delta};
}

function runtimeOptions(select, items, first, value, key = 'id') {
 select.replaceChildren(new Option(first,''));
 for(const item of items)select.add(new Option(item.label,item[key]));
 select.value=items.some(x=>x[key]===value)?value:'';
}

export async function bootPReader({renderText, mobileClose, currentTGId, initialHash=location.hash}) {
 const $=id=>document.getElementById(id);
 const loader = new URL('./p-story-library-p-63078490c5e7fc75ce69.js',import.meta.url);
 loader.search=new URL(import.meta.url).search;
 const {loadPRelease,loadPStory,allowSyntheticP}=await import(loader.href);
 const release=await loadPRelease(new URL('./p-data/',import.meta.url),{allowSynthetic:allowSyntheticP()});
 if(!release)return;
 if(release.mode==='production'){
  const tag=name=>document.querySelector('meta[name="'+name+'"]')?.content;
  if(release.sourceCommit!==tag('teacher-hell-p-source')||release.releaseId!==tag('teacher-hell-p-release'))
   throw new Error('故事閱讀頁與 P 索引版本尚未同步，請重新整理後再試。');
 }
 const $status=$('p-reader-status'), $article=$('p-story-content');
 const filters={category:'',group:'',topic:'',query:''};
 const cache=new Map();
 let rows=[],selected=null,current=null,page=0,revision=0;
 const readingP=()=>document.body.dataset.readerMode==='p';
 const inputSubject=$('preview-subject');
 const make=(tag,text,cls)=>{
  const el=document.createElement(tag);
  if(cls)el.className=cls;
  if(text!==undefined)el.textContent=text;
  return el;
 };
 function setStatus(text=''){
  $status.textContent=text;
 }
 function drawNeighbors(){
  const [previous,next]=pNeighbors(rows,selected?.id);
  for(const id of ['p-previous','p-previous-bottom'])$(id).disabled=!previous;
  for(const id of ['p-next','p-next-bottom'])$(id).disabled=!next;
 }
 function draw(){
  const list=pReaderFilters(release,filters);
  rows=list.rows;
  const result=pReaderPage(rows,page);
  page=result.page;
  runtimeOptions($('p-category'),release.groups,'全部 P 類別',filters.category,'category');
  runtimeOptions($('p-group'),list.groups,'全部大類',filters.group);
  runtimeOptions($('p-topic'),list.topics,'全部小主題／活動',filters.topic);
  $('p-group').disabled=!list.groups.length;
  $('p-topic').disabled=!list.topics.length;
  $('p-story-count').textContent=release.stories.length+' 篇';
  $('p-list-meta').textContent=(release.mode==='synthetic-test'?'合成測試 · ':'')+'符合條件 '+rows.length+' 篇';
  $('p-page-prev').disabled=page===0;
  $('p-page-next').disabled=page>=result.count-1;
  $('p-page-count').textContent=(page+1)+'／'+result.count;
  const frag=document.createDocumentFragment();
  for(const row of result.rows){
   const item=make('button',undefined,'story-item');
   item.type='button';
   item.dataset.storyId=row.id;
   item.setAttribute('aria-current',String(row===selected));
   item.append(make('span',renderText(row.title),'item-name'),make('span',row.id+' · '+row.category,'item-sub'));
   item.addEventListener('click',()=>open(row));
   const rowWrapper=make('div');
   rowWrapper.setAttribute('role','listitem');
   rowWrapper.append(item);
   frag.append(rowWrapper);
  }
  $('p-story-list').replaceChildren(frag);
  drawNeighbors();
 }
 function display(story,row){
  const kind=release.groups.find(entry=>entry.category===row.category);
  const group=kind?.groups.find(entry=>entry.id===row.groupId);
  const topic=group?.topics.find(entry=>entry.id===row.topicId);
  const content=projectPReader(story,renderText);
  $('p-story-meta').textContent=[kind?.label??row.category,group?.label,topic?.label].filter(Boolean).join(' · ');
  $('p-story-title').textContent=content.title;
  $('p-story-subtitle').textContent=[row.id,release.mode==='synthetic-test'?'合成測試':null].filter(Boolean).join(' · ');
  const prose=$('p-story-prose');
  prose.replaceChildren();
  for(const entry of content.pages){
   const paragraph=make('p');
   if(entry.voice)paragraph.append(make('strong',entry.voice+'：','p-voice'));
   paragraph.append(document.createTextNode(entry.text));
   prose.append(paragraph);
  }
  const delta=$('p-teacher-delta'), values=$('p-delta-values');
  delta.open=false;
  delta.hidden=!content.delta;
  values.replaceChildren();
  for(const [label,n] of content.delta??[]){
   values.append(make('dt',label),make('dd',signed(n),n>0?'delta-positive':n<0?'delta-negative':'delta-neutral'));
  }
  if(content.delta) values.append(make('dt','合計（僅展示）'),make('dd',signed(pReaderDeltaTotal(content.delta))));
  $article.hidden=false;
 }
 function setHash(id){
  history.replaceState(null,'',location.pathname+location.search+(id?'#'+encodeURIComponent(id):''));
 }
 async function open(row,{scroll=true}={}){
  const request=++revision;
  selected=row;
  current=null;
  const position=rows.indexOf(row);
  if(position!==-1)page=Math.floor(position/PAGE_SIZE);
  draw();
  $article.hidden=true;
  setStatus('正在讀取「'+row.title+'」…');
  try{
   let story=cache.get(row.sha256);
   if(!story){
    story=await loadPStory(release,row);
    if(cache.size>=8)cache.delete(cache.keys().next().value);
    cache.set(row.sha256,story);
   }
   if(request!==revision||!readingP())return;
   current=story;
   display(story,row);
   setHash(row.id);
   setStatus();
   mobileClose();
   if(scroll)window.scrollTo({top:0,behavior:'instant'});
  }catch(error){
   if(request!==revision||!readingP())return;
   setStatus('讀取 P 故事失敗：'+error.message);
  }
 }
 function changeFilters(edit){
  Object.assign(filters,edit);
  page=0;
  draw();
 }
 function changeMode(p, initial){
  ++revision;
  document.body.dataset.readerMode=p?'p':'tg';
  $('reader-mode-p').setAttribute('aria-pressed',String(p));
  $('reader-mode-tg').setAttribute('aria-pressed',String(!p));
  for(const item of document.querySelectorAll('[data-p-reader]'))item.hidden=!p;
  $article.hidden=true;
  if(p){
   draw();
   if(initial||selected)void open(initial??selected,{scroll:false});
   else setStatus('請從目錄選擇一篇 P 事件。');
  } else setHash(currentTGId());
 }
 for(const [id,direction] of [['p-previous',0],['p-previous-bottom',0],['p-next',1],['p-next-bottom',1]])
  $(id).addEventListener('click',()=>{const row=pNeighbors(rows,selected?.id)[direction];if(row)void open(row);});
 $('p-category').addEventListener('change',e=>changeFilters({category:e.target.value,group:'',topic:''}));
 $('p-group').addEventListener('change',e=>changeFilters({group:e.target.value,topic:''}));
 $('p-topic').addEventListener('change',e=>changeFilters({topic:e.target.value}));
 $('p-search').addEventListener('input',e=>changeFilters({query:e.target.value}));
 $('p-clear').addEventListener('click',()=>{$('p-search').value='';changeFilters({category:'',group:'',topic:'',query:''});});
 $('p-page-prev').addEventListener('click',()=>{page--;draw();});
 $('p-page-next').addEventListener('click',()=>{page++;draw();});
 $('reader-mode-p').addEventListener('click',()=>{if(!readingP())changeMode(true);});
 $('reader-mode-tg').addEventListener('click',()=>{if(readingP())changeMode(false);});
 inputSubject.addEventListener('change',()=>{if(readingP()){draw();if(current&&selected)display(current,selected);}});
 $('reader-mode').hidden=false;
 function fromHash(hash){
  try {
   const id=decodeURIComponent(hash.slice(1));
   return release.stories.find(row=>row.id===id);
  } catch {return undefined;}
 }
 const direct=fromHash(initialHash);
 if(direct)changeMode(true,direct);
 window.addEventListener('hashchange',()=>{
  const row=fromHash(location.hash);
  if(row){
   if(readingP())void open(row,{scroll:false});
   else changeMode(true,row);
  }
 });
}
