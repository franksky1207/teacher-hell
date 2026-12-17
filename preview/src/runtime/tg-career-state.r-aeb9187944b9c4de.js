import {allocationPlan} from "./tg-slot-allocation.r-765fbbb31b9ab45a.js";
import {compilerJournalProjection,forkJournalMap,forkJournalSet,firstJournalRow,lastJournalRow} from "./history-query.r-3167398ef2bdbf6b.js";
import {BALANCE_21D,hasBalance21D} from "../player/phase21d-balance.r-5dc4b494a07ab653.js";
import {storyAbilityAverage} from "../player/p-state.r-5dc4b494a07ab653.js";
import {isDirectCareer} from './phase20-rules.js';
import {createId} from "../contracts/foundation.r-3167398ef2bdbf6b.js";
/** Formal T/G day locks use the existing atomic world journal and v3 save.
 * Selection has its own deterministic stream, isolated from P and legacy work.
 * Nothing in this module plays an AVG outcome or settles an effect. */
import {assertShape,ABILITY_NAMES,STATE_NAMES} from '../player/panel.js';
import {createRandom,restoreRandom} from '../numeric/random.js';
import {canonicalData} from "../changes/settlement.r-3167398ef2bdbf6b.js";
import {TG_CAREER_CATALOG,TG_CAREER_CATALOG_VERSION,tgCareerStory} from './tg-career-catalog.js';
import {buildTgCareerEligibility,tgCareerDay,validateTgCareerReservation,TG_ACTIVE_QUALIFICATIONS,tgHasTWindow,tgLegalCarrierIds} from "./tg-eligibility.r-aeb9187944b9c4de.js";
import {P_ZERO_POOLS} from './p-career-catalog.generated.js';
import {drawTgTarget,drawTgCategories,planTgDrawFullDay,tgSlotOrder} from "./tg-draw.r-8865a87d3cef0033.js";
import {tgCastingContext,tgFormalExposureCounts} from "./tg-career-casting.r-aeb9187944b9c4de.js";
import {tgVerifyWeighted,tgZeroExposureChance} from "./tg-exposure-selection.r-8865a87d3cef0033.js";

const get=w=>w.extensions['teacher-hell/world'];
const entryType='tg-career-draw';
// Qualification policy changes the candidates of new draws, not the save
// format, journal RNG facts, used IDs or originally pinned binding strings.
const legacyDrawVersion=5,qualificationDrawVersion=6;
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
const ownedIndexes=new WeakMap();
const lifecycleTypes=new Set(['tg-career-start','tg-career-confirm','tg-career-finish']);
const emptyIndex=rows=>({rows,cursor:0,dates:new Map(),used:new Set(),latest:null,zeroIndex:0,lifecycle:new Map()});
/** Opt in only for an engine-owned draft whose existing journal rows are immutable.
 * Public worlds and save validation never need to trust this index. */
export function enableTgCareerHistoryIndex(w){
 ownedIndexes.set(w,null);
}
function acceptDraw(index,h){
 index.dates.set(h.at.date,h.data);index.latest=h;
 for(const s of h.data.selected)index.used.add(s.storyId);
 if(h.data.zero!==null)index.zeroIndex=(index.zeroIndex+1)%zeroPool.lineCount;
}
const drawReducer=Object.freeze({create:()=>emptyIndex(null),accept:h=>h.type===entryType,apply:acceptDraw,
 fork:s=>({...s,dates:forkJournalMap(s.dates),used:forkJournalSet(s.used)})});
function journal(w,fresh=false){
 if(!fresh&&!ownedIndexes.has(w)){const projection=compilerJournalProjection(w,drawReducer);if(projection)return projection;}
 const rows=get(w).history,owned=!fresh&&ownedIndexes.has(w);
 let index=owned?ownedIndexes.get(w):null;
 if(index?.rows!==rows||index.cursor>rows.length)index=emptyIndex(rows);
 for(;index.cursor<rows.length;index.cursor++){
  const h=rows[index.cursor];
  if(h.type===entryType){
   acceptDraw(index,h);
  }else if(owned&&lifecycleTypes.has(h.type)){
   let entries=index.lifecycle.get(h.eventId);
   if(!entries)index.lifecycle.set(h.eventId,entries=new Map());
   // The unindexed accessor uses find: retain the first row of each type.
   if(!entries.has(h.type))entries.set(h.type,h);
  }
 }
 if(owned)ownedIndexes.set(w,index);
 return index;
}
export function tgDrawRecord(w){
 const state=journal(w),date=w.position.date;
 need(!state.dates.has(date),'今日正式事件已抽定，不重新抽選');
 const {day,hasTWindow,candidates}=buildTgCareerEligibility(w,TG_CAREER_CATALOG,{usedStoryIds:[...state.used],allowGInstructionalCamps:true});
 need(day.eligible,'非正式 T/G 日期');
 const randomBefore=state.latest?.attemptId===w.identity.attemptId?state.latest.data.randomAfter:initialRandom(w.identity.attemptId);
 const rng=restoreRandom(randomBefore),plan=planTgDrawFullDay(rng,{hasTWindow,candidates,slots:day.slots,casting:tgCastingContext(w),balanced:hasBalance21D(w)});
 return {version:qualificationDrawVersion,catalogueVersion:TG_CAREER_CATALOG_VERSION,date,hasTWindow,randomBefore,randomAfter:rng.snapshot(),...plan,
  provisional:plan.provisional.map(s=>({...s,sourceSha256:tgCareerStory(s.storyId).sha256})),
  selected:plan.selected.map(s=>({...s,sourceSha256:tgCareerStory(s.storyId).sha256})),
  zero:plan.selected.length===0?state.zeroIndex:null};
}
// UI and other read-only clients need only the newest lock on this day.
// The draw compiler still builds the career-wide used-ID/RNG projection.
function currentDraw(w){
 if(ownedIndexes.has(w))return journal(w).dates.get(w.position.date);
 return lastJournalRow(w,w.position.date,h=>h.type===entryType,'date')?.data;
}
/** 19-C can read a pinned, still-eligible current reservation; never a trial or result. */
export function tgCurrentCareerReservation(w,lock=currentDraw(w)){
 const row=lock?.selected.find(s=>s.slotId===w.position.slotId);
 if(!row)return null;
 const {storyId,sourceSha256,slotId,bindings,type}=row,story=tgCareerStory(storyId);
 const reservation={date:lock.date,slotId,storyId,type,sourceSha256,bindings};
 if(story?.sha256!==sourceSha256)return null;
 const reservations=lock.selected.filter(s=>s!==row).map(s=>({...s,date:lock.date}));
 if(!validateTgCareerReservation(w,TG_CAREER_CATALOG,reservation,{reservations,allowGInstructionalCamps:lock.version===qualificationDrawVersion}))return null;
 if(w.identity?.attemptId&&tgCareerStatus(w,reservation).finished)return null;
 return structuredClone({...reservation,catalogueVersion:lock.catalogueVersion});
}
/** Only the current slot can reveal a reservation. Future reservations stay journal-only. */
export function tgCareerProgress(w,enabled){
 if(!enabled)return {action:null,blocked:false,zeroLine:null};
 const day=tgCareerDay(w);
 if(!day.eligible)return {action:null,blocked:false,zeroLine:null};
 const lock=currentDraw(w);
 if(!lock)return {action:{type:'tg-career-draw'},blocked:false,zeroLine:null};
 const current=lock.selected.find(s=>s.slotId===w.position.slotId);
 const finished=current?tgCareerStatus(w,{...current,date:lock.date}).finished:false;
 return {action:null,blocked:!!current&&!finished,
  consumed:finished,
  zeroLine:lock.zero!==null&&day.slots.at(-1)?.id===w.position.slotId?zeroPool.lines[lock.zero]:null};
}
export function guardTgCareerTime(w){
 if(!(ownedIndexes.has(w)?journal(w).latest:firstJournalRow(w,entryType)))return;
 const p=tgCareerProgress(w,true);
 need(!p.action,'須先透過交易鎖定今日正式事件');
 need(!p.blocked,'此時段有已保存但未完成的正式事件，不得略過或代結算','TG_PRESENTATION_PENDING');
}
// Single ordered pass: only occupancy already in the ledger at draw time
// can narrow the carriers. Later slot completions never change an earlier lock.
function indexDrawOccupancy({reservations,completed,inactive},h){
 if(h.type==='event-admission-rejection')inactive.add(h.data.eventId);
 else if(h.type==='aftercare-adoption')for(const id of h.data.retiredReservationIds??[])inactive.add(id);
 else if(h.type==='event-selection')for(const row of h.data.selected){
  const rows=reservations.get(row.date)??[];
  rows.push(row);reservations.set(row.date,rows);
 }else if(h.type==='slot-complete'){
  const slots=completed.get(h.at.date)??new Set();
  slots.add(h.at.slotId);completed.set(h.at.date,slots);
 }
}
function occupiedAtDraw({reservations,completed,inactive},date){
 const slots=new Set(completed.get(date));
 for(const row of reservations.get(date)??[])if(!inactive.has(row.eventId))slots.add(row.slotId);
 return slots;
}
export function validateTgCareerHistory(w,commits){
 const state=get(w),used=new Set(),dates=new Set();
 let latest=null,zeroIndex=0;
 const owners=new Set(),occupancy={reservations:new Map(),completed:new Map(),inactive:new Set()};
 for(const h of state.history){
  if(h.type!==entryType){indexDrawOccupancy(occupancy,h);continue;}
  const d=h.data,fullDay=d.version===qualificationDrawVersion;
  assertShape(d,['version','catalogueVersion','date','hasTWindow','randomBefore','randomAfter','target','categories','selected','zero',...(fullDay?['provisional','allocation','unfilled']:[])]);
  const owner=commits.get(JSON.stringify([h.attemptId,h.operationId]));
  need(owner,'T/G 日鎖缺少交易擁有者');
  const request=JSON.parse(owner.request);
  need(h.eventId===null&&h.stageId===null&&h.factIds.length===0&&owner.numericReceiptIds.length===0&&owner.draws.length===0,'T/G 日鎖不得帶入故事結算或其他亂數');
  need(compare(request.operations,[{type:entryType}])&&request.calendarContext?.kind==='formal-event'&&request.actorId===w.identity.playerId&&!owners.has(h.operationId),'未受交易擁有的 T/G 抽選');
  owners.add(h.operationId);
  need((fullDay||d.version===legacyDrawVersion)&&typeof d.hasTWindow==='boolean'&&/^[0-9a-f]{64}$/.test(d.catalogueVersion)&&d.date===h.at.date&&!dates.has(d.date),'T/G 日鎖格式錯誤或重複');
  dates.add(d.date);
  const day=tgCareerDay({...w,position:{...w.position,...h.at}},fullDay?{cursor:h.cursor,order:h.order}:undefined);
  need(day.eligible,'T/G 抽選日期不合法');
  if(fullDay)need(d.catalogueVersion===TG_CAREER_CATALOG_VERSION&&d.hasTWindow===tgHasTWindow(day,TG_CAREER_CATALOG),'T/G 日鎖原稿版本或 T 窗口不合法');
  const before=latest?.attemptId===h.attemptId?latest.data.randomAfter:initialRandom(h.attemptId);
  need(compare(d.randomBefore,before),'T/G 亂數鏈不一致');
  const rng=restoreRandom(before),target=drawTgTarget(rng,hasBalance21D(w)),categories=drawTgCategories(rng,target,d.hasTWindow);
  need(d.target===target&&compare(d.categories,categories)&&Array.isArray(d.selected),'T/G 件數或分類與固定亂數不符');
  const slots=tgSlotOrder(day.slots);let order=-1,next=slots.findIndex(s=>s.id===h.at.slotId),night=false;
  need(next>=0,'T/G 日鎖所在時段不合法');
  if(fullDay)need(Array.isArray(d.provisional)&&d.provisional.length<=target&&d.selected.length<=d.provisional.length,'T/G 暫選超出件數');
  const provisionalIds=new Set(),rows=fullDay?d.provisional:d.selected;
  const blocked=fullDay?occupiedAtDraw(occupancy,d.date):null;
  for(const s of rows){
   assertShape(s,['position','type','storyId',fullDay?'legalSlotIds':'slotId','priorityChecked','priorityStudent','weightedReceipts','bindings','sourceSha256']);
   const index=fullDay?-1:slots.findIndex(x=>x.id===s.slotId);
   need(Number.isInteger(s.position)&&s.position>order&&categories[s.position]===s.type&&
      (fullDay||index>=next&&!slots[index].protected&&!(night&&slots[index].nightStudy)),'T/G 排程與時段額度不符');
   if(fullDay){
    const story=tgCareerStory(s.storyId),rule=TG_ACTIVE_QUALIFICATIONS[s.storyId];
    need(story?.type===s.type&&story.sha256===s.sourceSha256&&!provisionalIds.has(s.storyId),'T/G 暫選故事來源或一次性額度不符');
    const eligible=tgLegalCarrierIds(day,h.at.slotId,story,rule,blocked,{allowGInstructionalCamps:true});
    need(eligible.length>0&&Array.isArray(s.legalSlotIds)&&s.legalSlotIds.length===eligible.length&&s.legalSlotIds.every((id,i)=>id===eligible[i]),'T/G 暫選合法時段不符');
    provisionalIds.add(s.storyId);
   }
   need((s.type==='T'?/^T[1-6]-\d{3}$/:/^G\d{4}$/).test(s.storyId)&&!used.has(s.storyId)&&/^[0-9a-f]{64}$/.test(s.sourceSha256),'T/G 故事 ID 或來源不合法');
   need(s.bindings&&Object.getPrototypeOf(s.bindings)===Object.prototype&&
    Object.values(s.bindings).every(id=>typeof id==='string'&&id.length>0)&&
    new Set(Object.values(s.bindings)).size===Object.keys(s.bindings).length,'T/G 綁定格式不符');
   const chance=tgZeroExposureChance(d.date);
   need(typeof s.priorityChecked==='boolean'&&(!s.priorityChecked||chance>0)&&
    Array.isArray(s.weightedReceipts)&&s.weightedReceipts.length<=2+Object.keys(s.bindings).length,
    'T/G 曝光抽選收據不合法');
   const priority=s.priorityChecked&&rng.chance(chance);
   const roles=TG_ACTIVE_QUALIFICATIONS[s.storyId]?.roles??[];
   const people=w.numeric.evolution.world.people;
   need(roles.length===Object.keys(s.bindings).length&&roles.every(r=>{
    const id=s.bindings[r.key];
    if(r.kind==='npc')return id===`tg-local:${s.storyId}:${r.key}`;
    if(r.kind==='player')return id===w.identity.playerId;
    return people[id]?.kind===r.kind;
   }),'T/G 日鎖角色不符正式身分');
   need(priority?(typeof s.priorityStudent==='string'&&roles.some(r=>r.kind==='student'&&r.mode!=='story-participant'&&s.bindings[r.key]===s.priorityStudent)):s.priorityStudent===null,
    'T/G 優先學生沒有鎖入合法角色');
   for(const receipt of s.weightedReceipts){
    assertShape(receipt,['total','lower','upper']);
    need(tgVerifyWeighted(rng,receipt),'T/G 加權亂數區間不一致');
   }
   if(d.catalogueVersion===TG_CAREER_CATALOG_VERSION)need(tgCareerStory(s.storyId)?.sha256===s.sourceSha256,'T/G 正式原稿版本與日鎖不符');
   order=s.position;
   if(!fullDay){used.add(s.storyId);next=index+1;night||=!!slots[index].nightStudy;}
  }
  if(fullDay){
   assertShape(d.allocation,['rank','total']);
   const plan=allocationPlan(d.provisional,slots),rank=plan.total===1?0:rng.integer(0,plan.total-1);
   need(d.allocation.rank===rank&&d.allocation.total===plan.total,'T/G 配置收據與固定亂數不符');
   const selected=plan.at(rank).map(({pickIndex,slotId})=>{
    const {legalSlotIds,...row}=d.provisional[pickIndex];return {...row,slotId};
   });
   need(compare(d.selected,selected),'T/G 配置與最大合法件數不符');
   const chosen=new Set(selected.map(s=>s.position)),picked=new Set(d.provisional.map(s=>s.position));
   const unfilled=categories.flatMap((type,position)=>chosen.has(position)?[]:[{position,type,reason:picked.has(position)?'maximal-allocation-capacity':'no-candidate'}]);
   need(compare(d.unfilled,unfilled),'T/G 未填位置收據不一致');
   for(const row of selected)used.add(row.storyId);
  }
  need(compare(rng.snapshot(),d.randomAfter),'T/G 抽選後亂數狀態不一致');
  need(d.zero===(d.selected.length?null:zeroIndex),'T/G 零件旁白序號不一致');
  if(d.zero!==null)zeroIndex=(zeroIndex+1)%zeroPool.lineCount;
  latest=h;
 } validateTgLifecycle(w,commits);tgFormalExposureCounts(w); // Also rejects invalid substantive exposure evidence on reload.
}

export function tgCareerEventIdentity(w,reservation){
 const parts=[w.identity.attemptId,'formal-tg',reservation.date,reservation.slotId,reservation.storyId];
 return {eventId:createId('event',parts),stageId:createId('stage',parts)};
}
export function tgCareerStatus(w,reservation){
 if(!reservation)return null;
 const {eventId,stageId}=tgCareerEventIdentity(w,reservation);
 const owned=ownedIndexes.has(w),entries=owned?journal(w).lifecycle.get(eventId):null;
 const find=owned?type=>entries?.get(type):type=>firstJournalRow(w,eventId,h=>h.type===type,'event');
 const started=find('tg-career-start'),confirmed=find('tg-career-confirm'),finished=find('tg-career-finish');
 return {eventId,stageId,started:!!started,finished:!!finished,confirmed:confirmed?.data??null};
}

function validateTgLifecycle(w,commits){
 const states=new Map(),locks=journal(w,true).dates,state=get(w),direct=isDirectCareer(w);
 const receipts=[...state.numericArchives.flatMap(a=>a.receipts),...w.numeric.receipts];
 const numericReceipts=new Map(receipts.map(r=>[r.id,r]));
 const abilityReceipts=new Map(receipts.filter(r=>r.tgTeacherAbilities).map(r=>[r.id,r]));
 const events=new Map();
 for(const event of w.events)if(!events.has(event.id))events.set(event.id,event);
 for(const h of state.history){
  if(!['tg-career-start','tg-career-confirm','tg-career-finish'].includes(h.type))continue;
  const lock=locks.get(h.at.date),row=lock?.selected.find(s=>s.slotId===h.at.slotId&&s.storyId===h.data.storyId);
  const owner=commits.get(JSON.stringify([h.attemptId,h.operationId])),request=owner&&JSON.parse(owner.request),op=request?.operations?.[0];
  const at={identity:{...w.identity,attemptId:h.attemptId}};
  const ids=row?tgCareerEventIdentity(at,{...row,date:h.at.date}):null;
  const event=events.get(h.eventId),prior=states.get(h.eventId);
  const expectIds=row?[...new Set([w.identity.playerId,...Object.values(row.bindings).filter(id=>!id.startsWith('tg-local:'))])]:[];
  need(row&&h.stageId===ids.stageId&&h.eventId===ids.eventId&&event?.definitionId===`formal-tg:${row.storyId}`&&
   event.contentVersion===row.sourceSha256&&h.data.sourceSha256===row.sourceSha256&&
   compare([...event.participantIds].sort(),expectIds.sort())&&
   request.operations.length===1&&op.type===h.type&&op.storyId===row.storyId&&request.actorId===w.identity.playerId&&request.calendarContext?.kind==='formal-event',
   '正式故事生命週期遺失可信任的日鎖、交易或正式人物');
  if(h.type==='tg-career-start'){
   assertShape(h.data,['storyId','sourceSha256']);
   need(!prior&&event.choice?.options.map(x=>x.id).join('')==='ABCD'&&!owner.numericReceiptIds.length,'正式故事開始重複或格式錯誤');
   states.set(h.eventId,{started:true});
  }else if(h.type==='tg-career-confirm'){
   assertShape(h.data,['storyId','sourceSha256','optionId','resultId','beforeRandom','afterRandom','weights','panelBefore','panelAfter']);
   need(prior?.started&&!prior.confirmed&&event.choice.confirmedOptionId===op.optionId&&h.data.optionId===op.optionId&&
    event.results.length===1&&event.results[0].facet===h.data.resultId&&compare(owner.numericReceiptIds,event.results[0].effectIds),'正式選項或結算收據不符');
   for(const panel of [h.data.panelBefore,h.data.panelAfter]){
    assertShape(panel,[...ABILITY_NAMES,...STATE_NAMES]);
    need(Object.values(panel).every(n=>Number.isFinite(n)&&n>=0&&n<=100),'正式結算面板只允許合法的十個顯示值');
   }
   const abilityId=createId('effect',[h.eventId,'formal-abilities']),receipt=abilityReceipts.get(abilityId);
   if(direct){
    need(receipt&&owner.numericReceiptIds.includes(abilityId)&&receipt.date===h.at.date&&
     ABILITY_NAMES.every(k=>receipt.tgTeacherAbilities.before[k]===h.data.panelBefore[k]&&
      receipt.tgTeacherAbilities.after[k]===h.data.panelAfter[k]),'C 能力數值與正式收據或面板不符');
    const stateId=createId('effect',[h.eventId,'formal-states']),stateReceipt=numericReceipts.get(stateId);
    need(stateReceipt?.tgTeacherState&&owner.numericReceiptIds.includes(stateId),'缺少正式四狀態收據');
    const effect=stateReceipt.tgTeacherState;
    if(effect.version===3)need(JSON.parse(stateReceipt.request).operation.balance===(hasBalance21D(w)?BALANCE_21D:undefined)&&stateReceipt.sequence<receipt.sequence&&
     effect.abilityAverage===storyAbilityAverage(receipt.tgTeacherAbilities.before)&&
     STATE_NAMES.every(k=>effect.before[k]===h.data.panelBefore[k]&&effect.after[k]===h.data.panelAfter[k]),
     '四狀態倍率與同一結果前六能力不符');
    abilityReceipts.delete(abilityId);
   }
   const rng=restoreRandom(h.data.beforeRandom);
   const weights=h.data.weights;
   need(row.type==='G'?weights===null:Array.isArray(weights)&&weights.length===8&&weights.every(x=>[0,1,2,4].includes(x))&&weights.some(x=>x>0),'正式結果權重格式不符');
   const index=row.type==='G'?'ABCD'.indexOf(op.optionId):rng.weightedIndex(weights);
   need(h.data.resultId==='R'+(index+1)&&compare(h.data.afterRandom,rng.snapshot()),'正式結果與保存的亂數不符');
   prior.confirmed=h.data.resultId;prior.panelBefore=h.data.panelBefore;prior.panelAfter=h.data.panelAfter;
  }else{
   assertShape(h.data,['storyId','sourceSha256','resultId','receiptId','before','after']);
   need(prior?.confirmed===h.data.resultId&&!prior.finished&&!owner.numericReceiptIds.length&&
    h.data.receiptId===createId('settlement',[h.eventId,'visible-panel'])&&compare(h.data.before,prior.panelBefore)&&compare(h.data.after,prior.panelAfter),'正式結果完成與已確認狀態不符');
   prior.finished=true;
  }
 }
 need(abilityReceipts.size===0,'C 能力收據沒有正式選項交易');
 for(const event of w.events)if(event.definitionId.startsWith('formal-tg:'))need(states.has(event.id),'正式事件未經授權開始');
}
