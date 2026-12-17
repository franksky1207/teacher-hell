/** Playback presents an already validated archive; navigation is UI state only. */
import {BACKGROUND_ENTRIES} from './background-scenes.js';
import {projectCompletionRating,renderPhase20RatingCard} from "./phase20-career-view.r-5840387379504759.js";
import {careerDestinationLabel,readStudentCareerDestination,summarizeCareerDestinations} from "./summer-admissions-view.r-2e067b9b1711157f.js";
import {seatNameMarkup} from './seat-label.js';
import {renderStoryView} from "./story-view.r-2e067b9b1711157f.js";
const byFile=new Map(BACKGROUND_ENTRIES.map(e=>[e.scene+'-'+e.variant+'.webp',e]));
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function savedEndingView(sequence,index,context=null){
 const {pages}=sequence,page=pages[index];
 if(!page)throw new RangeError('Unknown ending page');
 const entry=byFile.get(page.background??'school-classroom-day.webp');
 if(!entry)throw new RangeError('Unknown ending scene');
 const last=index===pages.length-1;
 if(page.act==='destinations'||page.act==='rating'){
  if(!context?.preview&&(!context?.completion||!(context.summer?.stage==='sealed'||context.summer?.next?.id==='seal')))throw new RangeError('Final student outcomes are not yet available');
  const {completion,summer,programmeName,preview}=context;
  // No extra ending text after the final narration. The original score card is reused.
  const content=page.act==='destinations'?(preview&&context.previewDestinations===undefined?
   '<section aria-label="學生最終去向"><p>試演未載入正式存檔，不展示學生去向。</p></section>':
   renderEndingDestinations(preview?context.previewDestinations:endingDestinationRows(sequence,completion,summer),programmeName,{summary:true})):
   renderPhase20RatingCard(preview&&context.previewTerminal?{...context.previewTerminal,ending:''}:projectCompletionRating(completion,{withEnding:false}));
  const previous='<button type="button" data-story-action="previous">上一頁</button>';
  const next=page.act==='destinations'?'<button type="button" data-story-action="next">下一頁</button>':
   (preview||summer?.stage==='sealed')?'<button type="button" data-story-action="finish">返回任期成果</button>':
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

/** Exam eligibility is not roster membership: use the saved class archive,
 * not the set of students eligible for a particular summer route. */
export function endingDestinationRows(sequence,completion,summer){
 const enrolled=sequence.graduatingIds??completion.postCareerEligibility?.map(x=>x.personId)??[];
 const members=new Set(enrolled);
 return (sequence.students??[]).map(({id,name,seat})=>{
  const row={id,name,seat,status:'pending'};
  if(!members.has(id))return {...row,status:'outside-class'};
  return {...row,...readStudentCareerDestination(completion,summer,id)};
 });
}
export function renderEndingDestinations(rows,programmeName,{summary=false}={}){
 const label=row=>careerDestinationLabel(row,programmeName);
 const list='<ul>'+rows.map(row=>'<li>'+seatNameMarkup(row.seat,row.name)+'：'+esc(label(row))+'</li>').join('')+'</ul>';
 const totals=summarizeCareerDestinations(rows);
 const employmentDetail=totals.notEnrolled?'（直接就業 '+totals.directEmployment+' 人、未取得合法升學結果 '+totals.notEnrolled+' 人）':'';
 return summary?'<section aria-label="學生最終去向"><p>本班結屆 '+totals.roster+' 人；升學 '+totals.confirmed+' 人、就業 '+totals.employment+' 人'+employmentDetail+
  (totals.pending?'、尚待正式結果 '+totals.pending+' 人':'')+'。</p>'+list+'</section>':
  '<details data-ending-destinations open><summary>學生去向紀錄</summary>'+list+'</details>';
}
