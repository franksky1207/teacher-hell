/** Playback presents an already validated archive; navigation is UI state only. */
import {BACKGROUND_ENTRIES} from './background-scenes.js';
import {renderStoryView} from './story-view.js';
const byFile=new Map(BACKGROUND_ENTRIES.map(e=>[e.scene+'-'+e.variant+'.webp',e]));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function savedEndingView(sequence,index){
 const {pages}=sequence,page=pages[index];
 if(!page)throw new RangeError('Unknown ending page');
 const entry=byFile.get(page.background??'school-classroom-day.webp');
 if(!entry)throw new RangeError('Unknown ending scene');
 const last=index===pages.length-1;
 const story=renderStoryView({page:{text:page.paragraphs.join('\n\n'),paragraphs:page.paragraphs,speaker:null,presentation:'narration'},
  pageIndex:index,pageCount:pages.length,canPrevious:index>0,canNext:!last,canFinish:last,nextOnSurface:false,
  sceneView:{label:entry.sceneLabel,speaker:'旁白',cast:page.cast??[]}});
 return {entry,html:'<main class="game game--story game--active-dialogue phase22-ending" data-phase22-ending aria-label="任期回憶與謝幕"><header><h2>'+esc(page.title)+'</h2><button type="button" data-action="ending-close">返回任期成果</button></header>'+story+'</main>'};
}
export function savedEndingPageIndex(sequence,index,action){
 if(action==='finish'&&index===sequence.pages.length-1)return null;
 if(action==='next'&&index<sequence.pages.length-1)return index+1;
 if(action==='previous'&&index>0)return index-1;
 return index;
}

// A local reading bookmark isn't a career operation or part of the v3 save.
// Re-importing the same completion on this browser can reuse it safely.
const bookmarkKey=id=>'teacher-hell:ending-reading:v1:'+id;
export function readEndingBookmark(storage,id){
 try{
  const value=storage?.getItem(bookmarkKey(id));
  if(value==='read')return {read:true,page:0};
  if(typeof value==='string'&&/^\d{1,2}$/.test(value))return {read:false,page:Number(value)};
 }catch{/* Storage may be disabled. Playback still works. */}
 return {read:false,page:0};
}
export function storeEndingBookmark(storage,id,page){
 try{storage?.setItem(bookmarkKey(id),page===null?'read':String(page));}
 catch{/* Reading never requires access to local storage. */}
}

const routeLabels={stars:'繁星推薦',stars8:'繁星推薦第八學群',application:'一般申請',technical:'四技申請',special:'特殊選才'};
/** This UI joins already-validated June and summer results; never allocates
 * or confirms a seat. A listed student may not be in the graduating class. */
export function endingDestinationRows(sequence,completion,summer){
 const june=new Map((completion.postCareerPlacements??[]).map(x=>[x.personId,x]));
 const qualified=new Set((completion.postCareerEligibility??[]).map(x=>x.personId));
 const results=new Map((summer?.outcomes??[]).map(x=>[x.personId,x]));
 const confirms=new Map((summer?.confirmation??[]).map(x=>[x.personId,x]));
 const employment=new Set((summer?.excluded??[]).filter(x=>x.reason==='employment').map(x=>x.personId));
 return (sequence.students??[]).map(({id,name})=>{
  const prior=june.get(id),result=results.get(id),confirm=confirms.get(id);
  const row={id,name,status:'pending'};
  if(!qualified.has(id))return {...row,status:'outside-class'};
  if(prior?.flow==='employment'||employment.has(id))return {...row,status:'employment'};
  if(prior?.flow==='education'&&prior.placement?.source==='confirmed-offer'&&prior.placement?.programmeId)
   return {...row,status:'confirmed',programmeId:prior.placement.programmeId,route:prior.placement.route};
  if(result?.status==='offered'&&result.programmeId){
   if(confirm?.status==='confirmed'&&confirm.programmeId===result.programmeId&&confirm.evidenceId)
    return {...row,status:'confirmed',programmeId:result.programmeId,route:'distribution'};
   if(!confirm)return {...row,status:'published',programmeId:result.programmeId};
  }
  return row;
 });
}
export function renderEndingDestinations(rows,programmeName){
 const label=row=>{
  if(row.status==='confirmed')return (routeLabels[row.route]??(row.route==='distribution'?'分發入學':'正式升學管道'))+'・'+programmeName(row.programmeId)+'（已確認）';
  if(row.status==='published')return programmeName(row.programmeId)+'（已放榜，待確認）';
  if(row.status==='employment')return '直接就業';
  if(row.status==='outside-class')return '未列於本班結屆紀錄';
  return '尚待正式升學結果';
 };
 return '<details data-ending-destinations open><summary>學生去向紀錄</summary><ul>'+rows.map(row=>'<li>'+esc(row.name)+'：'+esc(label(row))+'</li>').join('')+'</ul></details>';
}
