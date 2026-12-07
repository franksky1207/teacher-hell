/** P AVG adapter: reuse V1 cast replay and presentation without opening a world. */
import {BACKGROUND_ENTRIES} from './background-scenes.js';
import {p2SeasonalVariant} from './p2-story-backgrounds-p5-a2779bc5a64a-38c1907b61c9.js';
import {p3SeasonalVariant} from './p3-story-backgrounds-p5-a2779bc5a64a-38c1907b61c9.js';
import {scopedPBackgroundEntries} from './p-story-background-scope-p5-a2779bc5a64a-38c1907b61c9.js';
import {STUDENT_ART_IDS, STUDENT_ART_OUTFITS, FULL_SHEET_CASUAL_SCENES} from './full-sheet-preview.js';
import {NPC_SILHOUETTE_IDS} from './npc-silhouette-preview.js';
import {adultPoseForExpression} from './story-art-context.js';
import {replayStoryPerformance} from '../src/runtime/story-performance.js';
import {renderStoryView} from './story-view-p5-a2779bc5a64a-38c1907b61c9.js';

const students = new Set(STUDENT_ART_IDS);
const silhouettes = new Set(NPC_SILHOUETTE_IDS.map(({id}) => id));
const wearIds = new Set(STUDENT_ART_OUTFITS.map(([id]) => id));
const casualIds = new Set(FULL_SHEET_CASUAL_SCENES.map(([id]) => id));
const remote = new Set(['phone','chat','email']);
const teacherStates = ['精神', '熱忱', '情緒', '掌控'];
const signed = n => n>0?'+'+n:String(n);
function pAvgTeacherDelta(story){
 if(!['P3','P4','P5'].includes(story.category)||!story.teacherDelta)return '';
 const values=teacherStates.map(name=>[name,story.teacherDelta[name]]);
 if(!values.every(([,n])=>Number.isFinite(n)))return '';
 const rawTotal=values.reduce((sum,[,n])=>sum+n,0);
 const total=Math.abs(rawTotal-8)<=1e-12?8:rawTotal;
 return '<span data-p-teacher-delta>｜教師四狀態（僅展示）：'+
  values.map(([name,n])=>name+' '+signed(n)).join('、')+'；合計 '+signed(total)+'</span>';
}
const cueKeys = ['enter','exit','expression','pose'];
const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

export function assertPPreviewAssetVersion(release,published) {
 if (release.mode!=='production') return;
 const main=published?.canonicalBackgroundRelease?.main??published?.backgroundRelease?.main;
 if (typeof main!=='string'||!/^[a-f0-9]{40}$/.test(main)||main!==release.backgroundCommit) {
  throw new RangeError('V1 預覽與 P 故事的正式背景版本無法對應，請重新同步來源後再試');
 }
}

export function validatePArt(art) {
 if (art?.kind==='student' && students.has(art.id)) {
  if (art.wear!==undefined && !wearIds.has(art.wear)) throw new RangeError('無效學生服裝：'+art.wear);
  if (art.wear==='casual' ? !casualIds.has(art.cell) : art.cell!==undefined) throw new RangeError('無效便服情境：'+art.cell);
  return;
 }
 if (art?.kind==='silhouette' && silhouettes.has(art.id) && art.wear===undefined && art.cell===undefined) return;
 throw new RangeError('未知或不相符的人物素材：'+art?.id);
}

const slotLight = slot => ({
 morning:'day', afternoon:'day', evening:'night', early:'day', lunch:'day', noon:'day',
 p1:'day', p2:'day', p3:'day', p4:'day', p5:'day', p6:'day', p7:'dusk', p8:'dusk', p9:'night',
 p10:'night', p11:'night', dinner:'night', study1:'night', study2:'night', study3:'night', private:'night'
})[slot] ?? null;

export function pSceneAt(story, index, {backgroundEntries=BACKGROUND_ENTRIES, slotId}={}) {
 if (!Number.isInteger(index) || index<0 || index>=story.pages.length) throw new RangeError('無效 P 頁碼');
 let background=null, authoredLight=null, authoredVariant=null, dayOffset=0;
 for (const page of story.pages.slice(0,index+1)) {
  if (page.dayOffset!==undefined && page.dayOffset!==dayOffset) {
   dayOffset=page.dayOffset;
   authoredLight=null;
   authoredVariant=null;
  }
  if (page.background!==undefined) {
   background=page.background;
   authoredLight=null;
   authoredVariant=null;
  }
  if (page.light!==undefined) { authoredLight=page.light; if(authoredVariant==='winter'&&authoredLight!=='day')authoredVariant=null; }
  if (page.variant!==undefined) {
   const christmas = page.variant==='christmas'&&page.background==='school-auditorium'&&story.category==='P5'&&story.classification?.groupId==='christmas';
   const winter = page.background&&page.variant==='winter'&&p2SeasonalVariant(story,page.background,authoredLight)==='winter';
   if(!christmas&&!winter)throw new RangeError(page.variant==='christmas'?'聖誕專用背景只能用於 P5 聖誕活動禮堂':'冬季專用背景只能用於 P2 冬季的三處白晝季節場景');
   authoredVariant=page.variant;
  }
 }
 const slots=story.trigger?.slots;
 const selectedSlot=slotId??(slots?.length===1 ? slots[0] : null);
 if (slotId!==undefined && slots?.length && !slots.includes(slotId)) throw new RangeError('試演時段不在故事資格中');
 const light=authoredLight??(dayOffset===0?slotLight(selectedSlot):null);
 if (background===null) return {dayOffset, background,light,variant:null,entry:null,label:'未指定場所',warning:''};
 const versions=scopedPBackgroundEntries(backgroundEntries,story).filter(entry=>entry.scene===background);
 if (!versions.length) throw new RangeError('未知正式背景場所：'+background);
 const variant=authoredVariant??p2SeasonalVariant(story,background,light)??p3SeasonalVariant(story,background,light);
 const entry=variant?versions.find(entry=>entry.variant===variant)??null:
  versions.find(entry=>entry.variant===light)??versions.find(entry=>entry.variant==='shared')??null;
 return {dayOffset, background,light,variant:entry?.variant??null,entry,label:versions[0].sceneLabel,
  warning:entry?'':variant?'此場所沒有指定版本的素材，以中性底色顯示。':light?'此場所沒有對應的 '+light+' 正式素材，保留場所並以中性底色顯示。':'未指定或無法判定時段，保留場所並以中性底色顯示。'};
}

const labelFor = (participants,role) => role==='teacher'?'老師':role===null?'旁白':participants[role]?.label??role;
const displayFormat = (page,speaker) => {
 const value=page.presentation??(speaker===null?'narration':'dialogue');
 // V1 displays monologue using its existing narrator/dialogue box, not a choice.
 return value==='monologue'?'narration':value;
};

export function projectPPage(story,index,options) {
 const scene=pSceneAt(story,index,options);
 const {dayOffset}=scene;
 const participants=story.participants??{};
 for (const participant of Object.values(participants)) validatePArt(participant.art);
 // Preview uses authored exhibition art. A career transaction supplies its
 // already-saved actor identities; it never mutates the authored record.
 const resolve=options?.resolveParticipant;
 const resolved=new Map(Object.entries(participants).map(([role,participant])=>
  [role, resolve?.(role,participant)??null]));
 const nameFor=role=>resolved.get(role)?.name??labelFor(participants,role);
 const roles=new Map(Object.entries(participants));
 const pages=story.pages.slice(0,index+1).map(item=>{
  const speaker=item.speaker??null;
  return {text:item.text,speaker,presentation:displayFormat(item,speaker),
   performance:Object.fromEntries(cueKeys.filter(key=>Object.hasOwn(item,key)).map(key=>[key,item[key]]))};
 });
 const {page,chatPages}=replayStoryPerformance(pages,index,roles);
 const cast=page.cast.map(actor=>{
  const {role,position,expression}=actor;
  const {ref,art}=participants[role];
  const student=art.kind==='student';
  if (student && actor.pose!==undefined) throw new RangeError('學生立繪不使用成人剪影姿勢：'+role);
  return {role,id:ref,kind:art.kind,artId:art.id,name:nameFor(role),position,expression,
   pose:student?null:actor.pose??adultPoseForExpression(expression), speaking:page.speaker===role,
   wear:student?art.wear??'uniform-summer':null,cell:student?art.cell??null:null,
   ...resolved.get(role)};
 });
 const speaker=story.pages[index].presentation==='monologue'?'老師（獨白）':nameFor(page.speaker);
 return {dayOffset,scene:{background:scene.background,light:scene.light,variant:scene.variant,entry:scene.entry,warning:scene.warning},
  page,sceneView:{label:scene.label,cast,speaker},
  chatMessages:chatPages.map(message=>({speaker:nameFor(message.speaker),text:message.text,own:message.speaker==='teacher'}))};
}

export function pAvgAction(state,action,count) {
 if (action==='replay') return {page:0,ended:false};
 if (state.ended) return state;
 if (action==='next'&&state.page+1<count) return {page:state.page+1,ended:false};
 if (action==='previous'&&state.page>0) return {page:state.page-1,ended:false};
 if (action==='finish'&&state.page===count-1) return {...state,ended:true};
 return state;
}

export function projectPStoryView(story,state,options) {
 const projected=projectPPage(story,state.page,options);
 const {page,sceneView,scene,dayOffset,chatMessages}=projected;
 const last=state.page===story.pages.length-1;
 const metadata=story.category==='P2'&&story.pages.some(item=>item.dayOffset!==undefined)
  ? '<span class="p-day-label" data-p-day-offset="'+dayOffset+'">故事內第 '+(dayOffset+1)+' 天</span>' : '';
 const view={page,sceneView,chatMessages,showSceneInSpecial:remote.has(page.presentation)&&sceneView.cast.length>0,
  pageIndex:state.page,pageCount:story.pages.length,canNext:!last&&!state.ended,
  canPrevious:state.page>0&&!state.ended,canFinish:last&&!state.ended,ended:state.ended};
 return {view,scene,metadata};
}

export function renderPStoryAvg(story,state,options) {
 const {view,scene,metadata}=projectPStoryView(story,state,options);
 const {sceneView}=view;
 return {entry:scene.entry,html:`<main class="game game--story ui2-preview avg-story-preview" data-p-avg="true">
  <nav class="ui2-preview-tools avg-compact-tools" aria-label="P 故事演出測試">
   <button type="button" data-action="avg-settings" aria-label="開啟 AVG 試演設定">⚙ 設定</button>
   <button type="button" data-action="p-avg-replay">重新播放</button>
   ${metadata}
  </nav>
  ${renderStoryView(view)}
  <p class="ui2-preview-caption" role="status">${esc(story.id)}｜${esc(story.title)}｜${esc(sceneView.label)}
   ${state.ended?'｜故事已結束。':''} ${esc(scene.warning)} <span data-avg-background-status></span>${pAvgTeacherDelta(story)}</p>
 </main>`};
}
