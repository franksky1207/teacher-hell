/** Read-only formal career adapter. It never chooses a result or writes a save. */
import {loadTGCareerManuscript,tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import {readStoryMetadata,parseReaderStory} from '../src/runtime/story-manuscript.js';
import {compileStoryPreview} from '../src/runtime/story-preview-content.js';
import {TG_ACTIVE_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';
import {TG_INTERACTION_FACT} from '../src/runtime/student-exposure.js';
import {runtimeCalendarDay} from '../src/runtime/aftercare-calendar.js';
import {selectScene} from './scene-context.js';
import {projectStoryScene} from './story-scene.js';
import {stableAdultArt} from './story-art-context.js';
import {contextMusic,eventMusic,slotActivityKinds} from './music-context.js';

const need=(x,m)=>{if(!x)throw new RangeError(m);};
const sha256=async bytes=>Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');
export function compileTGCareerAvg(source,meta){
 const entry=readStoryMetadata(source,meta.id,meta.sourcePath);
 need(entry.declaredId===meta.id&&entry.type===meta.type&&entry.seedId===meta.seedId,'正式故事基本資料不符');
 const detail=parseReaderStory(source,entry);
 const acting=compileStoryPreview(detail);
 need(detail.fourCodes.join('|')===meta.fourCodes.join('|'),'正式故事四碼與版本目錄不符');
 need(acting.pages.length&&acting.resultPages.every(group=>group.length),'正式故事 AVG 不完整');
 return {detail,...acting,sourceSha256:meta.sha256};
}
export async function loadTGCareerAvg(base,reservation,{fetcher=globalThis.fetch}={}){
 const meta=tgCareerStory(reservation?.storyId);
 need(meta&&meta.sha256===reservation.sourceSha256&&meta.type===reservation.type,'未找到已鎖版本的正式故事');
 const source=await loadTGCareerManuscript(meta.id,{
  sha256,async readBytes(path){
   const url=new URL(path,base);
   url.searchParams.set('sha256',meta.sha256);
   const response=await fetcher(url,{mode:'same-origin',redirect:'error'});
   if(!response.ok)throw new Error('無法讀取 T/G 正式原稿（'+response.status+'）');
   return new Uint8Array(await response.arrayBuffer());
  }
 });
 return compileTGCareerAvg(source,meta);
}
const defaultLabels={student:'學生',guardian:'家長',staff:'校內外人員'};
const caregiverLabels={father:'父親',mother:'母親',grandfather:'祖父',grandmother:'祖母',guardian:'照顧者'};
const formalLabel=/^(?:本班|同年級|本校|正式|合法|現任|當次|當時|該|由|任課)*(?:(數學|國文|英文|生物|物理|化學|歷史|地理|公民)(?:科)?(?:任課|科任)?教師|(科任教師|校護|主任|組長|行政人員|教官|教師|老師|家長|祖父|祖母|兄長|姊姊|學生|同學|監護人))/;
function localLabel(meta,role,acting,kind){
 const actor=acting.visualActors[role];
 if(actor)return actor.label;
 const qualification=meta.roleSlots.find(s=>s.key===role)?.qualification??'';
 const found=qualification.match(formalLabel);
 if(found)return found[1]?found[1]+'教師':found[2];
 if(role.startsWith('subject_teacher')||qualification.includes('任課教師'))return '任課教師';
 const staff=qualification.match(/(?:教務|學務|總務)處|輔導室|校護|主任|組長|承辦人/);
 return staff?.[0]??defaultLabels[kind]??'對話人物';
}
export function tgCareerPresentationKey(world,reservation){
 return JSON.stringify([world.identity.attemptId,reservation.date,reservation.slotId,reservation.storyId,reservation.sourceSha256,reservation.bindings]);
}

function bindActors(world,acting,reservation){
 const meta=tgCareerStory(reservation.storyId),n=world.numeric.evolution.world;
 const rule=TG_ACTIVE_QUALIFICATIONS[meta.id];
 need(meta.sha256===acting.sourceSha256&&meta.sha256===reservation.sourceSha256&&
  world.position.date===reservation.date&&world.position.slotId===reservation.slotId&&meta.type===reservation.type,'正式 AVG 與目前預約不符');
 need(rule.roles.length===Object.keys(reservation.bindings).length&&
  new Set(Object.values(reservation.bindings)).size===rule.roles.length,'正式場景角色綁定缺漏或重複');
 const actors=new Map([['teacher',{id:world.identity.playerId,name:'老師',kind:'teacher'}]]);
 for(const r of rule.roles){
  const id=reservation.bindings[r.key],profile=n.registry.profiles[id];
  if(r.kind==='npc'){
   need(id===`tg-local:${meta.id}:${r.key}`,'情境角色槽位不符');
   const kind=acting.slots.get(r.key),name=localLabel(meta,r.key,acting,kind);
   actors.set(r.key,{id,name,kind:'local',youth:kind==='student'});
  }else if(r.kind==='player'){
   need(id===world.identity.playerId,'不能更換已鎖的導師');
   actors.set(r.key,actors.get('teacher'));
  }else{
   need(n.people[id]?.kind===r.kind&&profile?.displayName,'正式故事角色不是已鎖的本班人物');
   const family=caregiverLabels[profile.familyRole];
   const name=r.kind==='caregiver'&&family?`${profile.displayName}（${family}）`:profile.displayName;
   actors.set(r.key,{id,name,kind:r.kind});
  }
 }
 for(const [role,actor] of Object.entries(acting.visualActors)){
  actors.set(role,{id:`tg-local:${meta.id}:${role}`,name:actor.label,kind:'local',youth:actor.kind==='student'});
 }
 need([...acting.slots.keys()].every(key=>actors.has(key)),'正式演出存在未宣告角色');
 return actors;
}

export function projectTGCareerAvg(world,acting,reservation,state={},confirmed=null){
 const actors=bindActors(world,acting,reservation);
 const detail=acting.detail;
 let group=acting.pages,branch='opening';
 if(confirmed){
  const oi=detail.options.findIndex(x=>x.id===confirmed.optionId),ri=detail.results.findIndex(x=>x.id===confirmed.resultId);
  need(confirmed.reservationKey===tgCareerPresentationKey(world,reservation)&&oi>=0&&ri>=0&&
   (reservation.type==='G'?ri===oi:detail.matrix[confirmed.optionId][ri]>0),'已確認的故事結果不合契約');
  branch=confirmed.resultId;group=acting.resultPages[ri];
 }
 const index=state.page??0;
 need(Number.isInteger(index)&&index>=0&&index<group.length,'正式 AVG 頁碼不合契約');
 const page=group[index],last=index===group.length-1;
 const subject=world.extensions['teacher-hell/world'].plan.subject;
 const display=text=>text.replace(/\{\{\s*([a-z][a-z0-9_]*)\.name\s*\}\}/g,(token,role)=>actors.get(role)?.name??token)
  .replace(/\{\{\s*teacher\.subject\s*\}\}/g,()=>subject??'本科');
 const bound={...page,text:display(page.text),speaker:actors.get(page.speaker)?.id??null,
  cast:page.cast.map(entry=>({...entry,actorId:actors.get(entry.role)?.id}))};
 need(bound.cast.length<=2&&bound.cast.every(a=>a.actorId),'正式 AVG 人物鏡頭不合契約');
 // Add names only in a detached visual projection. No NPC is added to the world model.
 const scene=projectStoryScene(world,{page:bound});
 for(const a of scene.cast){
  const role=bound.cast.find(x=>x.actorId===a.id).role,actor=actors.get(role);
  a.name=actor.name;
  if(actor.kind==='local'){
   a.kind=actor.youth?'student':'adult';
   const female=/^(?:女|媽媽|母親|外?祖母|阿嬤|姊姊)/.test(actor.name);
   const male=/^(?:男|爸爸|父親|外?祖父|阿公|哥哥)/.test(actor.name);
   const senior=/^(?:外?祖[父母]|阿公|阿嬤)/.test(actor.name);
   a.artId=stableAdultArt(actor.id,{gender:female?'female':male?'male':null},actor.youth?'young':senior?'senior':'adult');
  }
 }
 scene.speaker=actors.get(page.speaker)?.name??(page.label&&!confirmed?display(page.label):'旁白');
 const day=runtimeCalendarDay(world),{slotId}=world.position;
 const context={slotId,dayKind:day.kind,grade:day.grade,termId:day.term?.id??day.courseSemesterId,activityKinds:slotActivityKinds(day,slotId)};
 let chatMessages;
 if(page.presentation==='chat'){
  let first=index;
  while(first>0&&group[first-1].presentation==='chat')first--;
  chatMessages=group.slice(first,index+1).map(p=>({speaker:actors.get(p.speaker)?.name??'訊息',text:display(p.text),own:p.speaker==='teacher'}));
 }
 const choice=!confirmed&&last?detail.options.find(o=>o.id===state.selection):null;
 const evidence=interactionAt(page,actors,reservation,branch,index);
 return {entry:selectScene({...context,sceneTag:page.scene,presentation:page.presentation}),music:eventMusic(acting.music,contextMusic(context)),evidence,
  view:{page:bound,sceneView:scene,chatMessages,pageIndex:index,pageCount:group.length,
   canPrevious:index>0&&!choice,canNext:!last,canFinish:!!confirmed&&last,
   choices:!confirmed&&last&&!choice?detail.options.map(o=>({...o,text:display(o.text)})):[],
   confirmation:choice?{optionId:choice.id,text:display(choice.text)}:null}};
}

// A real, attributed student line, not a cast appearance or name interpolation.
// Unattributed narration never creates a witness or claims a student's interaction.
function interactionAt(page,actors,reservation,branch,index){
 const who=actors.get(page.speaker);
 if(who?.kind!=='student'||!page.annotated||!page.text.trim()||(!page.cast.some(a=>a.role===page.speaker)&&
   !['phone','chat','email'].includes(page.presentation)))return null;
 return Object.freeze({type:TG_INTERACTION_FACT,storyId:reservation.storyId,sourceSha256:reservation.sourceSha256,
  date:reservation.date,slotId:reservation.slotId,role:page.speaker,id:who.id,branch,page:index});
}
export function tgCareerAvgAction(state,action,view,optionId){
 const current={...state};
 if(action==='next'&&view.canNext)current.page=view.pageIndex+1;
 else if(action==='previous'&&view.canPrevious)current.page=view.pageIndex-1;
 else if(action==='select'&&view.choices.some(o=>o.id===optionId))current.selection=optionId;
 else if(action==='cancel'&&view.confirmation){current.selection=null;current.pending=false;}
 else if(action==='confirm'&&view.confirmation){current.pending=true;} // 19-E owns the authoritative result and save.
 return current;
}

/** Internal handoff for 19-E. Recompile every presented-page claim rather than
 * trusting DOM events, student IDs or counts supplied by a caller. No save. */
export function tgCareerInteractionHandoff(world,acting,reservation,presented,{confirmed=null}={}){
 const students=new Map();
 for(const candidate of presented){
  if(!candidate||candidate.branch!==(confirmed?.resultId??'opening')||!Number.isInteger(candidate.page))continue;
  const match=projectTGCareerAvg(world,acting,reservation,{page:candidate.page},confirmed).evidence;
  if(!match||!Object.keys(match).every(key=>match[key]===candidate[key])||students.has(match.id))continue;
  students.set(match.id,match);
 }
 return {reservationKey:tgCareerPresentationKey(world,reservation),teacherWitnessId:world.identity.playerId,
  storyId:reservation.storyId,sourceSha256:reservation.sourceSha256,date:reservation.date,slotId:reservation.slotId,
  pages:[...students.values()]};
}
