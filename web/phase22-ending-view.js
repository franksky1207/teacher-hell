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
