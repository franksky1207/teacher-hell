/** Formal T/G day locks use the existing atomic world journal and v3 save.
 * Selection has its own deterministic stream, isolated from P and legacy work.
 * Nothing in this module plays an AVG outcome or settles an effect. */
import {assertShape} from '../player/panel.js';
import {createRandom,restoreRandom} from '../numeric/random.js';
import {canonicalData} from '../changes/settlement.js';
import {TG_CAREER_CATALOG,TG_CAREER_CATALOG_VERSION,tgCareerStory} from './tg-career-catalog.js';
import {buildTgCareerEligibility,tgCareerDay,validateTgCareerReservation,TG_REVIEWED_QUALIFICATIONS} from './tg-eligibility.js';
import {P_ZERO_POOLS} from './p-career-catalog.generated.js';
import {drawTgTarget,drawTgCategories,planTgDraw,tgSlotOrder} from './tg-draw.js';

const get=w=>w.extensions['teacher-hell/world'];
const entryType='tg-career-draw';
// Qualification policy changes the candidates of new draws, not the save
// format, journal RNG facts, used IDs or originally pinned binding strings.
const qualificationDrawVersion=4;
const need=(value,msg,code='TG_CAREER')=>{
 if(!value)throw Object.assign(new RangeError(msg),{code});
};
const zeroPool=P_ZERO_POOLS.TG.find(p=>p.id==='general-school-day');
const compare=(a,b)=>canonicalData(a)===canonicalData(b);
function initialRandom(attempt){
 let seed=0x811c9dc5;
 for(const ch of 'TG-career-v1:'+attempt)seed=Math.imul(seed^ch.codePointAt(0),0x01000193);
 return createRandom(seed>>>0).snapshot();
}
function journal(w){
 const dates=new Map(),used=new Set();
 let latest=null,zeroIndex=0;
 for(const h of get(w).history){
  if(h.type!==entryType)continue;
  dates.set(h.at.date,h.data);latest=h;
  for(const s of h.data.selected)used.add(s.storyId);
  if(h.data.zero!==null)zeroIndex=(zeroIndex+1)%zeroPool.lineCount;
 }
 return {dates,used,latest,zeroIndex};
}
export function tgDrawRecord(w){
 const state=journal(w),date=w.position.date;
 need(!state.dates.has(date),'今日正式事件已抽定，不重新抽選');
 const {day,hasTWindow,candidates}=buildTgCareerEligibility(w,TG_CAREER_CATALOG,{usedStoryIds:[...state.used]});
 need(day.eligible,'非正式 T/G 日期');
 const randomBefore=state.latest?.attemptId===w.identity.attemptId?state.latest.data.randomAfter:initialRandom(w.identity.attemptId);
 const rng=restoreRandom(randomBefore),plan=planTgDraw(rng,{hasTWindow,candidates,slots:day.slots});
 return {version:qualificationDrawVersion,catalogueVersion:TG_CAREER_CATALOG_VERSION,date,hasTWindow,randomBefore,randomAfter:rng.snapshot(),...plan,
  selected:plan.selected.map(s=>({...s,sourceSha256:tgCareerStory(s.storyId).sha256})),
  zero:plan.selected.length===0?state.zeroIndex:null};
}
/** 19-C can read a pinned, still-eligible current reservation; never a trial or result. */
export function tgCurrentCareerReservation(w,lock=journal(w).dates.get(w.position.date)){
 const row=lock?.selected.find(s=>s.slotId===w.position.slotId);
 if(!row)return null;
 const {storyId,sourceSha256,slotId,bindings,type}=row,story=tgCareerStory(storyId);
 const reservation={date:lock.date,slotId,storyId,type,sourceSha256,bindings};
 if(story?.sha256!==sourceSha256)return null;
 // A corrected story can have a scene-local actor instead of the old named
 // registry actor. Honor a prior lock by its original qualification, without
 // allowing the historical rules to create any new corrected-story draws.
 const legacy={qualifications:TG_REVIEWED_QUALIFICATIONS};
 if(!validateTgCareerReservation(w,TG_CAREER_CATALOG,reservation)&&
    !(lock.version<=3&&validateTgCareerReservation(w,TG_CAREER_CATALOG,reservation,legacy)))return null;
 return structuredClone({...reservation,catalogueVersion:lock.catalogueVersion});
}
/** Only the current slot can reveal a reservation. Future reservations stay journal-only. */
export function tgCareerProgress(w,enabled){
 if(!enabled)return {action:null,blocked:false,zeroLine:null};
 const day=tgCareerDay(w);
 if(!day.eligible)return {action:null,blocked:false,zeroLine:null};
 const lock=journal(w).dates.get(w.position.date);
 if(!lock)return {action:{type:'tg-career-draw'},blocked:false,zeroLine:null};
 const current=lock.selected.find(s=>s.slotId===w.position.slotId);
 return {action:null,blocked:!!current&&(tgCareerStory(current.storyId)?.sha256!==current.sourceSha256||!!tgCurrentCareerReservation(w,lock)),
  zeroLine:lock.zero!==null&&day.slots.at(-1)?.id===w.position.slotId?zeroPool.lines[lock.zero]:null};
}
export function guardTgCareerTime(w){
 if(!get(w).history.some(h=>h.type===entryType))return;
 const p=tgCareerProgress(w,true);
 need(!p.action,'須先透過交易鎖定今日正式事件');
 need(!p.blocked,'此時段有已保存的正式事件；等待正式 AVG 接線，不得略過或代結算','TG_PRESENTATION_PENDING');
}
export function validateTgCareerHistory(w,commits){
 const state=get(w),used=new Set(),dates=new Set();
 let latest=null,zeroIndex=0;
 const owners=new Set();
 for(const h of state.history){
  if(h.type!==entryType)continue;
  const d=h.data;assertShape(d,['version','catalogueVersion','date','hasTWindow','randomBefore','randomAfter','target','categories','selected','zero']);
  const owner=commits.get(JSON.stringify([h.attemptId,h.operationId]));
  const request=JSON.parse(owner.request);
  need(h.eventId===null&&h.stageId===null&&h.factIds.length===0&&owner.numericReceiptIds.length===0&&owner.draws.length===0,'T/G 日鎖不得帶入故事結算或其他亂數');
  need(compare(request.operations,[{type:entryType}])&&request.calendarContext?.kind==='formal-event'&&request.actorId===w.identity.playerId&&!owners.has(h.operationId),'未受交易擁有的 T/G 抽選');
  owners.add(h.operationId);
  need([1,2,3,qualificationDrawVersion].includes(d.version)&&typeof d.hasTWindow==='boolean'&&/^[0-9a-f]{64}$/.test(d.catalogueVersion)&&d.date===h.at.date&&!dates.has(d.date),'T/G 日鎖格式錯誤或重複');
  dates.add(d.date);
  const day=tgCareerDay({...w,position:{...w.position,...h.at}});
  need(day.eligible,'T/G 抽選日期不合法');
  const before=latest?.attemptId===h.attemptId?latest.data.randomAfter:initialRandom(h.attemptId);
  need(compare(d.randomBefore,before),'T/G 亂數鏈不一致');
  const rng=restoreRandom(before),target=drawTgTarget(rng),categories=drawTgCategories(rng,target,d.hasTWindow);
  need(d.target===target&&compare(d.categories,categories)&&Array.isArray(d.selected),'T/G 件數或分類與固定亂數不符');
  const slots=tgSlotOrder(day.slots);let order=-1,next=slots.findIndex(s=>s.id===h.at.slotId),night=false;
  need(next>=0,'T/G 日鎖所在時段不合法');
  for(const s of d.selected){
   assertShape(s,['position','type','storyId','slotId','poolSize','storyIndex','bindingCount','bindingIndex','bindings','sourceSha256']);
   const index=slots.findIndex(x=>x.id===s.slotId);
   need(Number.isInteger(s.position)&&s.position>order&&categories[s.position]===s.type&&index>=next&&!slots[index].protected&&!(night&&slots[index].nightStudy),'T/G 排程與時段額度不符');
   need((s.type==='T'?/^T[1-6]-\d{3}$/:/^G\d{4}$/).test(s.storyId)&&!used.has(s.storyId)&&/^[0-9a-f]{64}$/.test(s.sourceSha256),'T/G 故事 ID 或來源不合法');
   need(Number.isSafeInteger(s.poolSize)&&s.poolSize>=1&&s.poolSize<=2400&&s.storyIndex===rng.integer(0,s.poolSize-1),'T/G 故事與等機率亂數不符');
   need(Number.isSafeInteger(s.bindingCount)&&s.bindingCount>=1&&s.bindingIndex===(s.bindingCount===1?0:rng.integer(0,s.bindingCount-1))&&s.bindings&&Object.getPrototypeOf(s.bindings)===Object.prototype&&Object.values(s.bindings).every(id=>typeof id==='string'&&id.length>0)&&new Set(Object.values(s.bindings)).size===Object.keys(s.bindings).length,'T/G 綁定格式或亂數不符');
   if(d.catalogueVersion===TG_CAREER_CATALOG_VERSION)need(tgCareerStory(s.storyId)?.sha256===s.sourceSha256,'T/G 正式原稿版本與日鎖不符');
   used.add(s.storyId);order=s.position;next=index+1;night||=!!slots[index].nightStudy;
  }
  need(compare(rng.snapshot(),d.randomAfter),'T/G 抽選後亂數狀態不一致');
  need(d.zero===(d.selected.length?null:zeroIndex),'T/G 零件旁白序號不一致');
  if(d.zero!==null)zeroIndex=(zeroIndex+1)%zeroPool.lineCount;
  latest=h;
 }
}
