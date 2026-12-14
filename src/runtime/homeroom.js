import {firstJournalRow,lastJournalRow,journalRows} from './history-query.js';
import {pendingPhase20Avg} from './phase20-avg-state.js';
import {isIntegratedDirectCareer} from './phase20-rules.js';
import {gradeAt} from '../calendar/calendar.js';
import { validateOpeningSnapshot } from './schedule.js';
/** Objective homeroom interruption and annual failure; the existing journal is authority.
 * Crisis memory is an event-qualification observation, never a second teacher stat. */
import { canonicalData } from '../changes/settlement.js';
import { assertShape,ABILITY_NAMES,STATE_NAMES } from '../player/panel.js';
import { worldCrisisStates,crisisFromStates } from '../assessment/crisis.js';
import { deriveWorldPanel } from '../social/reputation.js';
import { createId } from '../contracts/foundation.js';
import { planMode,positionFor } from '../calendar/calendar.js';
import { dayNumber } from '../calendar/civil.js';
import { clamp } from '../numeric/math.js';
export const HOMEROOM_KEY='teacher-hell/homeroom-continuity';
const r=w=>w.extensions['teacher-hell/world'],same=(a,b)=>canonicalData(a)===canonicalData(b);
const need=(v,m)=>{if(!v){const e=new RangeError(`HOMEROOM: ${m}`);e.code='RETRY_UNAUTHORIZED';throw e;}};
export const DUTY_RESULTS=Object.freeze(['pressure','relief','thought','resignation-pending','temporary','notice','resigned','replaced','unable','restored']);
const ending=new Set(['resigned','replaced','unable']);
export function initializeHomeroom(w){
 validateOpeningSnapshot(w);need(w.extensions['teacher-hell/annual-observations'],'annual lifecycle required');
 const s=r(w),n=w.numeric.evolution.world;need(!w.extensions[HOMEROOM_KEY]&&s.revision===1&&s.history.length===1&&w.position.serviceYear===1,'enable only at untouched annual opening');
 const assignment=n.registry.assignments.find(a=>a.personId===w.identity.playerId&&a.roleId===9&&a.classId===n.registry.homeClassId&&a.until===null);need(assignment,'original homeroom assignment required');
 w.extensions[HOMEROOM_KEY]={version:1,playerId:w.identity.playerId,classId:assignment.classId,assignmentId:assignment.id,schoolYearId:w.position.schoolYearId,openingId:w.position.openingId};return w;
}
const hasPriorResultForCurrentPeriod=w=>firstJournalRow(w,'annual-success',h=>h.data.year===w.position.serviceYear)&&
 !(isIntegratedDirectCareer(w)&&gradeAt(w.position.date,r(w).plan.startYear)>w.position.serviceYear);
export const failureResult=w=>firstJournalRow(w,'annual-failure',h=>h.data.year===w.position.serviceYear)??null;
export function crisisObservation(w){
 const date=w.position.date,last=lastJournalRow(w,'crisis-observation'),states=worldCrisisStates(w.numeric.evolution.world),risk=crisisFromStates(states);
 const elapsed=last?Math.max(0,dayNumber(date)-dayNumber(last.at.date)):0;
 // Two-week half life; recovery reduces current risk immediately, retained exposure gradually.
 const memory=(last?.data.memory??0)*2**(-elapsed/14)+(risk.compositeDepth+Object.values(risk.single).reduce((a,x)=>Math.max(a,x.depth),0))*Math.max(1,elapsed);
 return {version:1,states,risk,memory};
}
export function crisisContext(w){const observation=crisisObservation(w);return {...observation,ordinary:r(w).history.filter(h=>h.type==='homeroom-result'&&h.data.kind==='pressure').length};}
export function homeroomBaseline(w){
 const entries=r(w).history.filter(h=>h.type==='academic-opening');
 return entries.find(h=>h.data.homeroom?.schoolYearId===w.position.schoolYearId)?.data.homeroom??entries[0]?.data.previousHomeroom??w.extensions[HOMEROOM_KEY];
}
export function homeroomOperation(w,eventId,basisFactId,kind){
 need(DUTY_RESULTS.includes(kind),'unknown consequence');let b=homeroomBaseline(w);need(b,'continuity lifecycle not initialized');
 const admitted=r(w).history.find(h=>h.type==='event-selection'&&h.data.selected.some(s=>s.eventId===eventId));
 const original=admitted?homeroomBaseline({...w,position:positionFor(admitted.at.date,admitted.at.slotId,r(w).plan.startYear,planMode(r(w).plan),r(w).plan.calendarVersion)}):b;
 const concluded=original.classId!==b.classId&&r(w).history.some(h=>h.type==='cohort-completion'&&h.data.classId===original.classId);
 if(concluded){b=original;kind='notice';}
 const assignment=w.numeric.evolution.world.registry.assignments.find(a=>a.personId===b.playerId&&a.roleId===9&&a.classId===b.classId&&a.until===null);
 const effective=ending.has(kind),description=concluded?'原班已正常完成三年帶班與學籍結算；舊撤換安排保留為爭議紀錄，不得終止新屆導師任職。':({resigned:'教師在事件累積後確定離職，已停止擔任原班導師。',replaced:'校方已實際撤換原班導師；教師仍任課，並對撤換提出異議；合法性仍有爭議，不能據此認定處分合法。',unable:'教師已確定無法繼續履行本學年原班導師職務。',temporary:'短期請假由代理協助，原班導師職務並未終止。',notice:'校方提出撤換安排，尚未實際執行。',thought:'教師出現離職念頭，尚未形成離職結果。','resignation-pending':'已提出辭職，但尚未生效。',pressure:'又一項普通工作衝突留下疲憊與壓力。',relief:'教師獲得具體支持，暫時繼續帶班。',restored:'執行前的異議使原撤換安排撤回，原導師職務保留。'})[kind];
 need(!effective||assignment,'effective interruption requires a current original assignment');
 const causeHistoryIds=r(w).history.filter(h=>h.type==='homeroom-result'&&(h.data.schoolYearId===w.position.schoolYearId||h.eventId===eventId)&&['pressure','thought','notice','resignation-pending'].includes(h.data.kind)).map(h=>h.id);
 const data={version:1,kind,causeHistoryIds,playerId:b.playerId,classId:b.classId,schoolYearId:w.position.schoolYearId,attemptId:w.identity.attemptId,effectiveAt:effective?{date:w.position.date,slotId:w.position.slotId}:null,legality:kind==='replaced'?'disputed':'not-a-disciplinary-finding',assignmentId:assignment?.id??b.assignmentId,description};
 return {type:'homeroom-result',eventId,basisFactId,data};
}
export const zeroTeacherStates=panel=>STATE_NAMES.filter(name=>panel[name]===0);
export function compileFailure(w,{directHeadless=false,panel:precomputedPanel=null}={}){
 const b=w.extensions[HOMEROOM_KEY];if(!b||failureResult(w)||hasPriorResultForCurrentPeriod(w))return null;
 const sources=journalRows(w,'homeroom-result').filter(h=>ending.has(h.data.kind)&&h.attemptId===w.identity.attemptId&&h.data.schoolYearId===w.position.schoolYearId);
 const n=w.numeric.evolution.world;
 // An already checked direct numeric session keeps raw states authoritative.
 // If anything can end the career, keep the full existing evidence path.
 if(directHeadless&&!sources.length&&n.player.abilities&&n.teacherStates){
  const states=n.pTeacherState?Object.fromEntries(STATE_NAMES.map(name=>[name,clamp(n.teacherStates[name]+n.pTeacherState.offset[name])])):n.teacherStates;
  if(!zeroTeacherStates(states).length)return null;
 }
 const panel=precomputedPanel??deriveWorldPanel(n),base=w.extensions['teacher-hell/annual-observations'].start;
 const zero=n.formalStoryValues?zeroTeacherStates(panel):[];
 if(!sources.length&&!zero.length)return null;
 if(sources.length)need(!n.registry.assignments.some(a=>a.personId===b.playerId&&a.classId===b.classId&&a.roleId===9&&a.until===null),'original duty is still active');
 const zeroOnly=!sources.length;
 const boundary=r(w).history.at(-1);
 return {version:1,year:w.position.serviceYear,schoolYearId:w.position.schoolYearId,openingId:w.position.openingId,attemptId:w.identity.attemptId,playerId:b.playerId,classId:b.classId,status:'failure',at:{date:w.position.date,slotId:w.position.slotId},
  sourceHistoryIds:zeroOnly?(boundary?[boundary.id]:[]):[...new Set(sources.flatMap(h=>[h.id,...h.data.causeHistoryIds]))],
  factIds:zeroOnly?[]:[...new Set(sources.flatMap(h=>[h.factIds[0],...h.data.causeHistoryIds.map(id=>r(w).history.find(x=>x.id===id).factIds[0])]))],
  kinds:zeroOnly?['state-zero']:[...new Set(sources.map(h=>h.data.kind))],grade:null,score:null,
  comparison:Object.fromEntries([...ABILITY_NAMES,...STATE_NAMES].map(k=>[k,{start:base.abilities[k]??base.states[k],end:panel[k],delta:panel[k]-(base.abilities[k]??base.states[k])}])),
  summary:zeroOnly?'教師的'+zero.join('、')+'已降至 0，本次學期無法繼續。':sources.map(h=>h.data.description).join('\n')};
}
export function authorizeRetry(w,options){
 const h=failureResult(w);need(h&&!pendingPhase20Avg(w)&&!hasPriorResultForCurrentPeriod(w),'current year has no verified failure');
 need(options.failureId===h.id&&options.failedAttemptId===w.identity.attemptId&&options.schoolYearId===w.position.schoolYearId&&options.expectedRevision===r(w).revision,'failure/year/attempt/revision mismatch');
 return {failureId:h.id,failedAttemptId:w.identity.attemptId,schoolYearId:w.position.schoolYearId,expectedRevision:r(w).revision};
}
export function validateHomeroom(w){
 const b=w.extensions[HOMEROOM_KEY],history=r(w).history,results=history.filter(h=>h.type==='homeroom-result'),failures=history.filter(h=>h.type==='annual-failure');
 if(!b){need(!results.length&&!failures.length&&!history.some(h=>h.type==='crisis-observation'),'missing continuity lifecycle');return;}
 assertShape(b,['version','playerId','classId','assignmentId','schoolYearId','openingId']);need(b.version===1&&b.playerId===w.identity.playerId&&(b.classId===w.numeric.evolution.world.registry.homeClassId||history.some(h=>h.type==='annual-success'&&h.data.year===w.position.serviceYear))&&b.schoolYearId===w.position.schoolYearId&&b.openingId===w.position.openingId,'continuity baseline mismatch');
 const latest=history.findLast(h=>h.type==='academic-opening');if(latest)need(same(latest.data.homeroom,b),'continuity differs from actual opening');
 const opening=w.numeric.evolution.world.registry.assignments.find(a=>a.id===b.assignmentId);need(opening&&opening.personId===b.playerId&&opening.classId===b.classId&&opening.roleId===9,'original duty missing');
 for(const h of results){const owner=history.find(s=>s.type==='story'&&s.operationId===h.operationId&&s.eventId===h.eventId&&s.data.operations.some(o=>o.type==='homeroom-result'&&same(o.data,h.data)&&o.basisFactId===h.factIds[0]));need(owner,'objective duty result lacks compiled story source');
  const at={...w,position:positionFor(h.at.date,h.at.slotId,r(w).plan.startYear,planMode(r(w).plan),r(w).plan.calendarVersion),extensions:{...w.extensions,[HOMEROOM_KEY]:homeroomBaseline({...w,position:positionFor(h.at.date,h.at.slotId,r(w).plan.startYear,planMode(r(w).plan),r(w).plan.calendarVersion)}),'teacher-hell/world':{...r(w),history:history.slice(0,h.order-1)}}};need(same(h.data,homeroomOperation({...at,numeric:{...w.numeric,evolution:{...w.numeric.evolution,world:{...w.numeric.evolution.world,registry:{...w.numeric.evolution.world.registry,assignments:w.numeric.evolution.world.registry.assignments.map(a=>a.id===h.data.assignmentId?{...a,until:null}:a)}}}}},h.eventId,h.factIds[0],h.data.kind).data),'duty result changed');
  if(ending.has(h.data.kind)){const changed=history.find(s=>s.type==='school'&&s.operationId===h.operationId&&s.data.change.id===createId('operation',[h.factIds[0],'duty-ended']));need(changed&&changed.data.change.endsId===h.data.assignmentId&&changed.data.change.classId===null,'interruption was never executed');}
 }
 let previous=null;for(const h of history.filter(h=>h.type==='crisis-observation')){assertShape(h.data,['version','states','risk','memory']);need(h.data.version===1&&same(crisisFromStates(h.data.states),h.data.risk),'crisis observation changed');const elapsed=previous?Math.max(0,dayNumber(h.at.date)-dayNumber(previous.at.date)):0,expected=(previous?.data.memory??0)*2**(-elapsed/14)+(h.data.risk.compositeDepth+Object.values(h.data.risk.single).reduce((a,x)=>Math.max(a,x.depth),0))*Math.max(1,elapsed);need((!previous||elapsed>0)&&h.data.memory===expected,'crisis memory changed or sampled twice');previous=h;}
 need(failures.length<=1&&(!failures.length||!hasPriorResultForCurrentPeriod(w)),'success/failure or duplicate terminal');
 const terminal=history.find(h=>h.type==='career-completion'&&h.data.mode==='three-year'),archive=terminal&&history.find(h=>h.type==='cohort-completion'&&h.data.classId===b.classId&&h.operationId===terminal.operationId&&h.order<terminal.order);
 const normalEnd=archive&&opening.until===terminal.at.date&&history.some(h=>h.type==='school'&&h.operationId===terminal.operationId&&h.data.change.type==='school-end-homeroom'&&h.data.change.classId===b.classId&&h.data.basisFactId===archive.factIds[0]&&h.order<archive.order);
 const effective=results.filter(h=>ending.has(h.data.kind));need((opening.until===null)===!effective.length||history.some(h=>h.type==='year-transition'&&h.data.previousClassId===b.classId&&h.data.classId!==b.classId)||normalEnd,'assignment changed without an objective interruption or completion source');const zeroFailure=failures[0]?.data.kinds.includes('state-zero')===true;
 need(zeroFailure?!effective.length:!!failures.length===!!effective.length,'missing or forged failure terminal');
 if(failures.length){const h=failures[0],before={...w,extensions:{...w.extensions,'teacher-hell/world':{...r(w),history:history.slice(0,h.order-1)}}};need(same(compileFailure(before),h.data),'failure evidence/comparison changed');need(history.slice(h.order).every(row=>['panel-settlement-read','phase20-avg-page','phase20-avg-finish'].includes(row.type)),'actions after terminal');
  if(!zeroFailure)need(h.operationId===effective[0].operationId,'failure was not settled with interruption');
  else need(history[h.order-2]?.operationId===h.operationId,'zero state failure must be owned by the operation that reached zero');}
}
export function readFailure(w){const h=failureResult(w);if(!h)return null;return {id:h.id,year:h.data.year,status:'failure',at:structuredClone(h.data.at),grade:null,score:null,summary:h.data.summary,comparison:structuredClone(h.data.comparison)};}
