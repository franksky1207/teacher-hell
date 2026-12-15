/** The career viewport shares the P page replay and V1 rendering, but takes
 * identities and page progress from the stored transaction, not test art. */
import {P6_WARDROBE_CELLS} from '../src/runtime/p6-career.js';
import {createId} from "../src/contracts/foundation.r-3167398ef2bdbf6b.js";
import {projectPStoryView} from "./p-story-avg.r-3167398ef2bdbf6b.js";
import {storyCostume, stableAdultArt} from "./story-art-context.r-3167398ef2bdbf6b.js";
import {studentArtForActor} from "./story-scene.r-3167398ef2bdbf6b.js";

const validId=/^(?:P[1-5]-\d{3}|P6-0(?:0[1-9]|1[0-2]))$/;
const p6CasualCells=new Set(P6_WARDROBE_CELLS);
const p6NarrativeLabel={morning:'上午',afternoon:'下午',evening:'晚間'};
const validHash=/^[a-f0-9]{64}$/;
const sha256=async bytes=>Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),n=>n.toString(16).padStart(2,'0')).join('');

/** Cache callers by checked immutable hash only. The one formal JSON source
 * is preserved byte-for-byte by the build; public test indexes aren't used. */
export async function loadPCareerStory(base,entry,{fetcher=globalThis.fetch}={}){
 const id=entry?.id, digest=entry?.sha256;
 if(!validId.test(id)||!validHash.test(digest))throw new RangeError('P 正式故事目錄不合契約');
 const url=new URL(`content/events-v1/P/${id.slice(0,2)}/${id}.json`,base);
 url.searchParams.set('sha256',digest);
 const response=await fetcher(url,{mode:'same-origin',redirect:'error'});
 if(!response.ok)throw new Error('無法讀取 P 正式故事（'+response.status+'）');
 const bytes=await response.arrayBuffer();
 if(await sha256(bytes)!==digest)throw new Error('P 正式故事版本與存檔目錄不符');
 const story=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
 if(story.kind!=='teacher-hell-p-story'||story.version!==1||story.id!==id||story.category!==id.slice(0,2)||
  !Array.isArray(story.pages)||!story.pages.length||story.pages.length!==entry.pageCount)
  throw new Error('P 正式故事資料不合契約');
 return story;
}

export function projectPCareerStory(world,story,record){
 const registry=world.numeric.evolution.world.registry;
 const {bindings,page}=record;
 const p6=story.category==='P6';
 const slotId=p6?record.narrativeSlot:record.startSlot??record.slotId;
 if(p6&&(!Object.hasOwn(p6NarrativeLabel,slotId)||!story.trigger?.slots?.includes(slotId)||
    record.date!==world.position.date||!story.trigger?.dates?.includes(record.date)||world.position.slotId!=='vacation-day'))
  throw new RangeError('P6 存檔日期或演出時段不合契約');
 const p6Onsite=p6?new Set(story.pages.flatMap(p=>p.enter??[])):null;
 if(record.storyId!==story.id||!bindings||Object.values(bindings).length!==new Set(Object.values(bindings)).size||story.pages.length!==record.pageCount)
  throw new RangeError('P 存檔故事或角色綁定不合契約');
 const options={
  slotId:!story.trigger?.slots?.length||story.trigger.slots.includes(slotId)?slotId:undefined,
  resolveParticipant(role,authored){
   if(authored.art.kind!=='student')return null;
   const id=bindings[role], profile=registry.profiles[id];
   if(!id||!profile||typeof profile.displayName!=='string'||!profile.displayName.trim()) throw new RangeError('P 學生角色缺少有效的存檔身分：'+role);
   if(p6){
    if(!p6Onsite.has(role))return {id,name:profile.displayName};
    const cell=record.wardrobe?.[role],artId=studentArtForActor(registry,id);
    if(!artId||!p6CasualCells.has(cell))throw new RangeError('P6 畢業生缺少正式立繪或已存便服：'+role);
    return {id,name:profile.displayName,artId,wear:'casual',cell};
   }
   // P4/P5 participants carry preview outfits. In a career the calendar
   // determines the school outfit or one of the six activity-specific cells.
   const costume=storyCostume(world);
   const schoolEvent=story.category==='P4'||story.category==='P5';
   const useCalendar=schoolEvent&&costume.reason!=='legacy';
   const {wear,cell=null}=useCalendar||!authored.art.wear?costume:authored.art;
   return {id,name:profile.displayName,artId:studentArtForActor(registry,id)??stableAdultArt(id,profile,'young'),wear,cell};
  }
 };
 const projected=projectPStoryView(story,{page,ended:record.completed===true},options);
 if(p6)return {...projected,metadata:'<span class="p-day-label" data-p6-narrative-slot="'+slotId+'">'+p6NarrativeLabel[slotId]+'・六月善後</span>'+projected.metadata};
 return record.interlude?{...projected,metadata:'<span class="p-day-label" data-p-interlude="lunch">午餐・上午自習後</span>'+projected.metadata}:projected;
}

export function makePCareerStoryRequest(world,record,action){
 if(!record||record.completed===true||!Number.isInteger(record.page)||record.page<0||record.page>=record.pageCount)throw new RangeError('沒有可操作的 P 劇情');
 const {occurrenceKey,page,pageCount}=record;
 let operation;
 if(action==='finish'&&page===pageCount-1) operation={type:'p-complete',occurrenceKey};
 if((action==='previous'&&page>0)||(action==='next'&&page+1<pageCount))
  operation={type:'p-page',direction:action,occurrenceKey};
 if(!operation)throw new RangeError('目前頁面不能執行這個 P 劇情操作');
 const revision=world.extensions['teacher-hell/world'].revision;
 return {id:createId('operation',[world.identity.attemptId,'web-p-story',String(revision),occurrenceKey,action]),
  attemptId:world.identity.attemptId,expectedRevision:revision,actorId:world.identity.playerId,preconditions:[],calendarContext:{kind:'formal-event'},operations:[operation]};
}

const festivalLabels=['除夕','初一','初二','初三','初四','初五'];
const teacherKeys=['精神','熱忱','情緒','掌控'];
const signed=n=>(n>0?'+':'')+n.toFixed(1);
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

/** Read-only P3 recap: actual selected stories from the effective save, never
 * a candidate or guessed event, and no new operation or bonus. */
export function pFestivalRecap(summary,{readOnlySample=false}={}){
 if(!summary)return '';
 const delta=record=>teacherKeys.map(k=>k+' '+signed(record[k])).join('、');
 const cards=summary.days.map((row,i)=>
  `<li><strong>${festivalLabels[i]}｜${esc(row.title)}</strong><p>${esc(row.summary??'')}</p>
   <p>${readOnlySample?'未載入正式結算紀錄。':'實際變動：'+delta(row.actual)}</p></li>`
 ).join('');
 return `<details class="p-festival-recap" open><summary>春節六日回顧</summary><ol>${cards}</ol>
  <p>${readOnlySample?'此處只展示各日可選的正式故事，不代表讀過或結算。':'六日故事實際變動：'+delta(summary.actual)+'。此處不另結算。'}</p></details>`;
}
