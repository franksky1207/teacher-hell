import {loadPinnedStoryDetail,loadPinnedStoryIndex} from './pinned-tg-story.js';
import {contextMusic,eventMusic,slotActivityKinds} from "./music-context.r-8865a87d3cef0033.js";
import {AVG_DEMO_DETAIL,AVG_DEMO_ID} from './story-performance-demo.js';
export {AVG_DEMO_ID};
import {compileStoryPreview,storySlotRows,storyPreviewYouthRoles} from '../src/runtime/story-preview-content.js';
import {calendarDay,CALENDAR_VERSION,gradeAt} from "../src/calendar/calendar.r-8865a87d3cef0033.js";
import {selectScene} from './scene-context.js';
import {projectStoryScene} from "./story-scene.r-8865a87d3cef0033.js";
import {renderStoryView} from "./story-view.r-8865a87d3cef0033.js";
import {previewCastWorld,overridePreviewAdultArt,applyPreviewYouthArt} from "./story-preview-cast.r-8865a87d3cef0033.js";

const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const officialGId=/^G(?:000[1-9]|00[1-9]\d|0[1-9]\d{2}|1[0-6]\d{2}|17[0-4]\d|175[0-2])$/;
const validId=id=>typeof id==='string'&&(officialGId.test(id)||/^(?:T[1-6]-\d+|P[1-6]-\d+)$/.test(id));
const isGStory=detail=>detail?.type==='G'||officialGId.test(detail?.storyId??'');
const expectedResultIds=detail=>Array.from({length:isGStory(detail)?4:8},(_,i)=>'R'+(i+1));
const hasIds=(items,ids)=>Array.isArray(items)&&items.length===ids.length&&ids.every(id=>items.some(item=>item?.id===id&&typeof item.text==='string'));

export const AVG_G_COSTUME_DATES=Object.freeze({
 'summer:uniform':'2026-11-09',
 'summer:sports':'2026-11-10',
 'winter:uniform':'2026-12-16',
 'winter:sports':'2026-12-17'
});
export const DEFAULT_G_COSTUME_CONTEXT=Object.freeze({season:'summer',dayType:'uniform'});
export function resolveGCostumeTrigger(context={}){
 const season=context?.season==='winter'?'winter':'summer';
 const dayType=context?.dayType==='sports'?'sports':'uniform';
 const date=AVG_G_COSTUME_DATES[`${season}:${dayType}`];
 const label=(season==='winter'?'冬季':'夏季')+'／'+(dayType==='sports'?'運動服日':'制服日');
 return {season,dayType,date,slotId:'p2',label};
}
export function withGPreviewCostumeContext(preview,context={}){
 if(!preview||!isGStory(preview.detail))return preview;
 const trigger=resolveGCostumeTrigger(context);
 return {...preview,costumeContext:trigger,sample:sampleWorld(preview,trigger)};
}

export async function loadStoryIndex(base){
 const index=base.pathname.endsWith('/formal-data/')?await loadPinnedStoryIndex(base):await readJson(new URL('index.json',base));
 if(index?.schemaVersion!==1||!Array.isArray(index.stories)||index.count!==index.stories.length)throw Error('故事索引格式不符');
 if(typeof index.sourceCommit!=='string'||!index.sourceCommit||typeof index.sourceBranch!=='string'||!index.sourceBranch)throw Error('故事索引缺少來源發布版本');
 const ids=new Set();
 for(const item of index.stories){
  if(!validId(item.storyId)||ids.has(item.storyId)||item.detail!=='stories/'+item.storyId+'.json')throw Error('故事索引格式不符');
  ids.add(item.storyId);
 }
 return index.stories.map(item=>({...item,sourceCommit:index.sourceCommit,sourceBranch:index.sourceBranch,sourceMode:index.sourceMode}));
}

export async function loadStoryPreview(base,summary,trigger=null){
 if(!validId(summary.storyId))throw Error('故事編號不符');
 // Pages may serve the new index before a detail (or vice versa).
 // Retry by re-reading the *whole version pair*; never silently show an old R.
 let detail,expected=summary;
 if(summary.sourceMode==='sha256-pinned-markdown')detail=await loadPinnedStoryDetail(summary,new URL('../../preview/',base));
 else for(let attempt=0;attempt<3;attempt++){
  if(attempt>0){
   const fresh=await loadStoryIndex(base);
   expected=fresh.find(item=>item.storyId===summary.storyId);
   if(!expected)throw Error('最新版故事清單已移除這篇故事');
  }
  detail=await readJson(new URL('stories/'+summary.storyId+'.json',base));
  if(detail?.sourceCommit===expected.sourceCommit&&detail?.sourceBranch===expected.sourceBranch)break;
  if(attempt===2)throw Error('故事版本仍未同步（索引 '+expected.sourceCommit?.slice(0,8)+'、故事 '+(detail?.sourceCommit?.slice(0,8)??'未知')+'），拒絕顯示舊劇情');
 }
 const expectedResults=expectedResultIds(detail);
 if(detail?.storyId!==summary.storyId||typeof detail.opening!=='string'||
  !hasIds(detail.options,[...'ABCD'])||!hasIds(detail.results,expectedResults))throw Error('這篇故事的開場、四個選項或'+(expectedResults.length===4?'四':'八')+'種結果不完整');
 return preparePreview(detail,trigger);
}

export function loadAvgDemo(){return preparePreview(AVG_DEMO_DETAIL);}

export function preparePreview(detail,trigger=null){
 const preview={detail,...compileStoryPreview(detail),youthSilhouetteRoles:storyPreviewYouthRoles(detail.sourceMarkdown??''),...(trigger?.label?{costumeContext:trigger}:{})};
 return {...preview,sample:sampleWorld(preview,trigger)};
}

async function readJson(url,fetchImpl=fetch){
 // Reader data is regenerated independently of the versioned preview runtime.
 // A fresh story must not reuse an old cached single-page script after publishing.
 const fresh=new URL(url.href);
 fresh.searchParams.set('preview_refresh',String(Date.now()));
 const response=await fetchImpl(fresh,{cache:'no-store'});
 if(!response.ok)throw Error('無法讀取故事資料（'+response.status+'）');
 return response.json();
}
export function currentPreviewAppVersion(moduleUrl=import.meta.url,doc=globalThis.document){
 const meta=doc?.querySelector?.('meta[name="preview-version"]')?.getAttribute?.('content')?.trim();
 if(meta)return meta;
 const match=String(moduleUrl??'').match(/\/assets\/([a-f0-9]{7,40})\/web\//i);
 return match?.[1]??null;
}
export function isIsolatedBatchPreview(baseUrl=globalThis.location?.href??globalThis.document?.baseURI,releaseInfo=null){
 if(String(releaseInfo?.previewMode??'').startsWith('unofficial-g1752-'))return true;
 return /\/g1752-batch\d+-test(?:\/|$)/.test(String(baseUrl??''));
}
export async function loadPreviewReleaseInfo(previewBaseUrl=globalThis.document?.baseURI,fetchImpl=fetch){
 try{return await readJson(new URL('./preview-release.json',previewBaseUrl),fetchImpl);}
 catch{return null;}
}
export async function loadStoryReleaseInfo(storiesBaseUrl,fetchImpl=fetch){
 try{return await readJson(new URL('./release.json',storiesBaseUrl),fetchImpl);}
 catch{return null;}
}
export function detectPreviewUpdate({appVersion=null,publishedPreview=null,storyRelease=null,loadedSourceCommit=null}={}){
 const nextApp=typeof publishedPreview?.previewVersion==='string'&&publishedPreview.previewVersion.trim()?publishedPreview.previewVersion.trim():null;
 if(appVersion&&nextApp&&nextApp!==appVersion){
  return {reason:'app',previewVersion:nextApp,sourceCommit:publishedPreview?.sourceCommit??storyRelease?.sourceCommit??null};
 }
 const nextStory=typeof storyRelease?.sourceCommit==='string'&&storyRelease.sourceCommit.trim()?storyRelease.sourceCommit.trim():null;
 if(loadedSourceCommit&&nextStory&&nextStory!==loadedSourceCommit){
  return {reason:'stories',previewVersion:nextApp,sourceCommit:nextStory};
 }
 return null;
}
export function classifyPreviewLoadError(error,{isolated=false,updateAvailable=false}={}){
 const prefix=isolated?'第一大批測試故事載入失敗：':'正式故事清單載入失敗：';
 const msg=String(error?.message??error??'');
 if(updateAvailable)return prefix+'偵測到新版 AVG 預覽，請先點選「載入最新版」後再試。';
 if(msg.includes('故事版本仍未同步'))return prefix+'故事索引與單篇故事版本不一致，請重新載入故事清單。';
 if(msg.includes('故事索引格式不符')||msg.includes('故事索引缺少來源發布版本')||error instanceof SyntaxError||/JSON/i.test(msg)){
  return prefix+'故事索引格式不正確，無法解析故事清單。';
 }
 return prefix+'網路連線暫時失敗或資料尚未就緒，請稍後再試。';
}

export function sampleWorld(preview,trigger=null){
 // The published reader has no player or saved cast. Bind declared slots to
 // isolated sample identities, then use the same identity-to-art projection.
 const {detail,slots}=preview;
 const date=trigger?.date??detail.quotaDate??null;
 const year=date?Number(date.slice(0,4)):null;
 const semester=Number(detail.topicId?.[1]);
 const explicitStartYear=trigger?.startYear??(trigger?.date?2026:null);
 const grade=trigger?.grade??(Number.isInteger(semester)&&semester>=1&&semester<=6?Math.ceil(semester/2):date&&explicitStartYear?gradeAt(date,explicitStartYear):1);
 const day=date?calendarDay(date,grade,CALENDAR_VERSION):null;
 const startYear=explicitStartYear??(day?year-grade+1-(gradeAt(date,year)===1?0:1):null);
 const slot=(trigger?.slotId?day?.slots.find(s=>s.id===trigger.slotId):null)??day?.slots.find(s=>s.id==='early')??day?.slots[0];
 const initial=Array.from({length:40},(_,i)=>'avg-preview-student-'+i);
 const actors=new Map([['teacher','avg-preview-teacher']]);
 const profiles={},people={};
 const names={student:'學生',guardian:'家長',staff:'教職員'};
 const counts={student:0,guardian:0,staff:0};
 let rosterStudentCount=0;
 const qualificationSection=detail.sourceMarkdown?.match(/^## 3｜[^\n]*\n([\s\S]*?)(?=^## 4｜)/m)?.[1]??'';
 const guardianQualifications=new Map(isGStory(detail)?storySlotRows(qualificationSection).map(([role,...cells])=>[role,cells]):[]);
 let start=0;
 for(const char of detail.storyId)start=(Math.imul(start,31)+char.charCodeAt(0))>>>0;
 for(const [role,kind] of slots){
  const number=counts[kind]++;
  const rosterIndex=kind==='student'&&!preview.youthSilhouetteRoles?.has(role)?rosterStudentCount++:null;
  const id=rosterIndex!==null&&rosterIndex<40?initial[(start+rosterIndex)%40]:'avg-preview-'+detail.storyId+'-'+role;
  actors.set(role,id);
  profiles[id]={displayName:preview.visualActors?.[role]?.label??('試演'+names[kind]+String.fromCharCode(65+number))};
  // Isolated sample art must respect an explicit grandparent qualification.
  // Do not infer age from mentions elsewhere, or alter saved/world identities.
  if(kind==='guardian'){
   const cells=guardianQualifications.get(role)??[];
   if(cells.some(cell=>/^(?:祖母|外祖母|阿嬤)(?:須|為|是|[，；])/.test(cell)))profiles[id].familyRole='grandmother';
   else if(cells.some(cell=>/^(?:祖父|外祖父|阿公)(?:須|為|是|[，；])/.test(cell)))profiles[id].familyRole='grandfather';
  }
  people[id]={kind};
 }
 const world={identity:{playerId:actors.get('teacher')},position:date&&slot?{date,slotId:slot.id}:null,
  extensions:{'teacher-hell/world':{plan:{startYear,calendarVersion:CALENDAR_VERSION}}},
  numeric:{evolution:{world:{people,registry:{homeClassId:'avg-preview-class',cohorts:[{classId:'avg-preview-class',initialStudentIds:initial}],profiles}}}}};
 return {world,actors,profiles,context:{slotId:slot?.id,dayKind:day?.kind,grade,termId:day?.term?.id??day?.courseSemesterId,
  activityKinds:slotActivityKinds(day,slot?.id)}};
}

export function storyPreviewProjection(preview,state){
 const {detail,pages,results}=preview;
 const resultIndex=state.showingResult?detail.results.findIndex(item=>item.id===state.resultId):-1;
 const group=resultIndex>=0?(preview.resultPages?.[resultIndex]??[results[resultIndex]]):null;
 const resultPage=Math.max(0,Math.min(group?.length-1??0,state.resultPage??0));
 const result=group?.[resultPage]??null;
 const page=result??pages[state.page];
 const last=state.page===pages.length-1;
 const chosen=detail.options.find(option=>option.id===state.selected);
 const {world,actors,profiles,context}=previewCastWorld(preview,state.castSelection)??sampleWorld(preview);
 const display=text=>text.replace(/\{\{\s*([a-z][a-z0-9_]*)\.name\s*\}\}/g,(token,role)=>{
  if(role==='teacher')return '老師';
  return profiles[actors.get(role)]?.displayName??token;
 }).replace(/\{\{\s*teacher\.subject\s*\}\}/g,'數學');
 const boundPage={...page,text:display(page.text),speaker:actors.get(page.speaker)??null,
  cast:page.cast.map(actor=>({...actor,actorId:actors.get(actor.role)}))};
 const sceneView=overridePreviewAdultArt(projectStoryScene(world,{page:boundPage}),actors,preview.slots,state.castSelection);
 applyPreviewYouthArt(sceneView,preview,actors,state.castSelection);
 if(!page.speaker&&page.label&&!result)sceneView.speaker=display(page.label);
 const entry=selectScene({...context,sceneTag:page.scene});
 let chatMessages;
 if(page.presentation==='chat'){
  let first=result?resultPage:state.page;
  const sequence=result?group:pages;
  while(first>0&&sequence[first-1].presentation==='chat')first--;
  chatMessages=sequence.slice(first,(result?resultPage:state.page)+1).map(message=>({
   speaker:message.speaker==='teacher'?'老師':profiles[actors.get(message.speaker)]?.displayName??'訊息',
   text:display(message.text),own:message.speaker==='teacher'
  }));
 }
 return {entry,page,view:{page:boundPage,sceneView,chatMessages,pageIndex:result?resultPage:state.page,pageCount:result?group.length:pages.length,
  canPrevious:result?resultPage>0:!chosen&&state.page>0,canNext:result?resultPage<group.length-1:!last,
  choices:!result&&last&&!chosen?detail.options.map(option=>({...option,text:display(option.text)})):[],
  confirmation:!result&&chosen?{optionId:chosen.id,text:display(chosen.text)}:null}};
}

export function adjacentAvgResultId(preview,currentId,direction){
 const ids=preview?.detail?.results?.map(item=>item.id)??[];
 const index=ids.indexOf(currentId);
 if(!ids.length||index<0||![-1,1].includes(direction))return currentId;
 return ids[(index+direction+ids.length)%ids.length];
}

export function renderStoryPerformancePreview(state){
 const projection=state.preview?storyPreviewProjection(state.preview,state):null;
 const isG=isGStory(state.preview?.detail);
 const resultCountLabel=isG?'四':'八';
 const resultRangeLabel=isG?'R1～R4':'R1～R8';
 const available=projection?.page.annotated?'本頁已套用演出標記。角色與時段採試演設定。':
  state.preview?.hasAnnotations?'本頁沒有新的演出標記。':'這篇尚未提供演出標記。可閱讀文字及測試四個選項與'+resultCountLabel+'種結果。';
 const resultControl=state.showingResult&&state.preview?`
  <button type="button" class="avg-result-step" data-action="avg-result-prev" aria-label="上一個結果" title="上一個結果">‹</button>
  <label class="avg-compact-results"><span>故事結果</span><select data-avg-result aria-label="切換 ${resultRangeLabel} 結果">${state.preview.detail.results.map(r=>
  `<option value="${r.id}"${state.resultId===r.id?' selected':''}>${esc(r.id+'｜'+r.title)}</option>`).join('')}</select></label>
  <button type="button" class="avg-result-step" data-action="avg-result-next" aria-label="下一個結果" title="下一個結果">›</button>`:'';
 const activeId=state.preview?.detail.storyId;
 const activeLabel=activeId===AVG_DEMO_ID?'完整演出示範':activeId;
 const sample=state.preview?.sample;
 const music=eventMusic(state.preview?.music,contextMusic(sample?.context));
 const costumeLabel=isG&&state.preview?.costumeContext?.label?'模擬情境：'+state.preview.costumeContext.label+'（測試用代表日，非正式遊戲日期）。':'';
 const updateBanner=state.updateAvailable?`<div class="avg-update-banner" role="status"><span>偵測到新版 AVG 預覽${state.preview?'（載入最新版將會重新整理頁面，目前的 AVG 演出進度會重新開始）':''}</span> <button type="button" data-action="avg-load-latest">載入最新版</button></div>`:'';
 return {music,entry:projection?.entry,html:`<main class="game game--story ui2-preview avg-story-preview">
  <nav class="ui2-preview-tools avg-compact-tools" aria-label="正式故事測試">
   <button type="button" data-action="avg-settings" aria-label="開啟 AVG 試演設定" title="選故事、選人與測試操作">⚙ 設定</button>
   ${resultControl}
  </nav>
  ${updateBanner}
  ${projection?renderStoryView(projection.view):'<section class="avg-preview-empty">請點左上角「設定」，選擇故事並開始試演。</section>'}
  <p class="ui2-preview-caption" role="status">${esc(state.error|| (state.loading?'正在載入故事…':activeLabel?activeLabel+'｜'+costumeLabel+available+(state.showingResult?' '+resultCountLabel+'種結果皆可手動試演。':'') : '試演不會改動玩家存檔。'))} ${esc(state.indexError)} <span data-avg-background-status></span></p>
 </main>`};
}
