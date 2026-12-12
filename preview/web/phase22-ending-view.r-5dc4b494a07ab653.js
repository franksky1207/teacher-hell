import {EIGHT_CAMPUS_POLICY,competitionLabel} from "../src/runtime/academics.r-5dc4b494a07ab653.js";
/** Playback presents an already validated archive; navigation is UI state only. */
import {BACKGROUND_ENTRIES} from './background-scenes.js';
import {renderPhase20RatingCard} from "./phase20-career-view.r-5dc4b494a07ab653.js";
import {PHASE20_RATING_WEIGHTS} from "../src/runtime/phase20-rating.r-5dc4b494a07ab653.js";
import {readStudentSummerDestination} from "./summer-admissions-view.r-5dc4b494a07ab653.js";
import {seatNameMarkup} from './seat-label.js';
import {renderStoryView} from "./story-view.r-5dc4b494a07ab653.js";
const byFile=new Map(BACKGROUND_ENTRIES.map(e=>[e.scene+'-'+e.variant+'.webp',e]));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function savedEndingView(sequence,index,context=null){
 const {pages}=sequence,page=pages[index];
 if(!page)throw new RangeError('Unknown ending page');
 const entry=byFile.get(page.background??'school-classroom-day.webp');
 if(!entry)throw new RangeError('Unknown ending scene');
 const last=index===pages.length-1;
 if(page.act==='destinations'||page.act==='rating'){
  if(!context?.completion||!(context.summer?.stage==='sealed'||context.summer?.next?.id==='seal'))throw new RangeError('Final student outcomes are not yet available');
  const {completion,summer,programmeName}=context;
  const rating=completion.rating;
  const terminal={date:completion.at.date,...rating,ending:'',breakdown:completion.ratingBreakdown?Object.entries(PHASE20_RATING_WEIGHTS).map(([key,w],i)=>({
   label:['教師專業能力','教師身心狀態','班級經營成果','師生與親師關係'][i],
   score:completion.ratingBreakdown.components[key],weight:Math.round(w*100)})):null};
  // No extra ending text after the final narration. The original score card is reused.
  const content=page.act==='destinations'?renderEndingDestinations(endingDestinationRows(sequence,completion,summer),programmeName,{summary:true}):
   renderPhase20RatingCard(terminal);
  const previous='<button type="button" data-story-action="previous">上一頁</button>';
  const next=page.act==='destinations'?'<button type="button" data-story-action="next">下一頁</button>':
   summer.stage==='sealed'?'<button type="button" data-story-action="finish">返回任期成果</button>':
   '<button type="button" data-action="ending-seal">完成生涯</button>';
  return {entry,html:'<main class="game game--story game--active-dialogue phase22-ending phase20-completion" data-phase22-ending><header><h2>'+esc(page.title)+'</h2><button type="button" data-action="ending-close">返回任期成果</button></header><article class="story phase22-ending-sheet">'+content+'<nav aria-label="結局翻頁">'+previous+next+'</nav></article></main>'};
 }
 const story=renderStoryView({page:{text:page.paragraphs.join('\n\n'),paragraphs:page.paragraphs,speaker:null,presentation:'narration'},
  pageIndex:index,pageCount:pages.length,canPrevious:index>0,canNext:!last,canFinish:last,nextOnSurface:false,
  sceneView:{label:entry.sceneLabel,speaker:'旁白',cast:page.cast??[]}});
 return {entry,html:'<main class="game game--story game--active-dialogue phase22-ending" data-phase22-ending aria-label="任期回憶與謝幕"><header><h2>'+esc(page.title)+'</h2><button type="button" data-action="ending-close">返回任期成果</button></header>'+((page.act==='july'&&last)?story.replace('>結束</button>','>查看暑期升學紀錄</button>'):story)+'</main>'};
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

const routeLabels={stars:'繁星推薦',stars8:'繁星推薦第八學群',application:'一般申請',technical:'四技申請',special:'特殊選才',vacancy:'缺額補錄','final-score':'最後成績分發','final-score-one-seat':'最後分發單席補強','ordinary-final':'普通校系末段管道'};
/** This UI joins already-validated June and summer results; never allocates
 * or confirms a seat. A listed student may not be in the graduating class. */
export function endingDestinationRows(sequence,completion,summer){
 const june=new Map((completion.postCareerPlacements??[]).map(x=>[x.personId,x]));
 const qualified=new Set((completion.postCareerEligibility??[]).map(x=>x.personId));
 return (sequence.students??[]).map(({id,name,seat})=>{
  const prior=june.get(id),result=readStudentSummerDestination(summer,id);
  const row={id,name,seat,status:'pending'};
  if(!qualified.has(id))return {...row,status:'outside-class'};
  if(prior?.flow==='employment'||result?.status==='employment')return {...row,status:'employment'};
  if(prior?.flow==='education'&&prior.placement?.source==='confirmed-offer'&&prior.placement?.programmeId)
   return {...row,status:'confirmed',programmeId:prior.placement.programmeId,programmeBinding:prior.placement.programmeBinding,...(summer?.campusCompetitionPolicy===EIGHT_CAMPUS_POLICY?{programmeDisplayLabel:competitionLabel(prior.placement.programmeBinding)}:{}),route:prior.placement.route};
  if(result?.status==='confirmed')return {...row,...result,route:result.route??'distribution'};
  if(result?.status==='published'||result?.status==='not-enrolled')return {...row,...result};
  return row;
 });
}
export function renderEndingDestinations(rows,programmeName,{summary=false}={}){
 const label=row=>{
  if(row.status==='confirmed')return (routeLabels[row.route]??(row.route==='distribution'?'分發入學':'正式升學管道'))+'・'+(row.programmeDisplayLabel??programmeName(row.programmeId,row.programmeBinding,row.route))+'（已確認）';
  if(row.status==='published')return (row.programmeDisplayLabel??programmeName(row.programmeId,row.programmeBinding,row.route))+'（已放榜，待確認）';
  if(row.status==='employment')return '直接就業';
  if(row.status==='not-enrolled')return '就業流向（未取得合法升學結果，非自主就業）';
  if(row.status==='outside-class')return '未列於本班結屆紀錄';
  return '尚待正式升學結果';
 };
 const list='<ul>'+rows.map(row=>'<li>'+seatNameMarkup(row.seat,row.name)+'：'+esc(label(row))+'</li>').join('')+'</ul>';
 const count=status=>rows.filter(row=>row.status===status).length;
 return summary?'<section aria-label="學生最終去向"><p>本班結屆 '+(rows.length-count('outside-class'))+' 人；升學 '+count('confirmed')+' 人、就業 '+(count('employment')+count('not-enrolled'))+' 人'+
  (count('pending')||count('published')?'、尚待正式結果 '+(count('pending')+count('published'))+' 人':'')+'。</p>'+list+'</section>':
  '<details data-ending-destinations open><summary>學生去向紀錄</summary>'+list+'</details>';
}
