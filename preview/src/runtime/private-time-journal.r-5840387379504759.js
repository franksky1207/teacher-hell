/** P-23 receipt / replay rules. No dependencies on a renderer or mutable RNG. */
import {createId} from "../contracts/foundation.r-3167398ef2bdbf6b.js";
import {canonicalData} from "../changes/settlement.r-3167398ef2bdbf6b.js";
import {createRandom,restoreRandom} from '../numeric/random.js';
import {calendarDay,gradeAt,nextPosition,planMode} from "../calendar/calendar.r-2e067b9b1711157f.js";
import {addDays} from '../calendar/civil.js';
import {seasonForDate} from '../calendar/season.js';
import {pDay} from "./p-career.r-2e067b9b1711157f.js";
import {journalRows} from "./history-query.r-3167398ef2bdbf6b.js";
import {isIntegratedDirectCareer} from './phase20-rules.js';

export const PRIVATE_TIME_HISTORY='private-time-v1';
export const PRIVATE_TIME_VERSION=1;
export const PRIVATE_TIME_OPS=Object.freeze(['p23-roll','p23-dice-finish','p23-confirm','p23-scene-finish','p23-replay','p23-replay-finish','p23-return']);
export const isPrivateTimeOperation=op=>PRIVATE_TIME_OPS.includes(op?.type);
const K='teacher-hell/world';
const pad=n=>String(n).padStart(2,'0');
export const PRIVATE_TIME_SCENES=Object.freeze(Array.from({length:150},(_,i)=>`P23-${pad((i/10|0)+1)}-${pad(i%10+1)}`));
const theme=id=>id.slice(4,6);
const need=(ok,message)=>{
 if(ok)return;
 const error=new Error(message);error.code='PRIVATE_TIME';throw error;
};
export const privateTimeClosed=phase=>phase==='failed-home'||phase==='returned';
const equal=(a,b)=>canonicalData(a)===canonicalData(b);
const initial=()=>({rng:null,active:null,counts:Object.create(null),last:null});

/** The last normal home slot is proved by the official P-day and calendar,
 * independently of whatever backdrop the browser happened to render. */
export function privateTimeWindow(plan,position){
 if(plan?.validation!=='fixed-calendar-v2'||!['private','evening'].includes(position?.slotId))return false;
 const {date,slotId}=position;
 const p=pDay(date);
 if(!['TG','P1','P3','P4'].includes(p.category)||p.poolRef==='spring-festival')return false;
 const day=calendarDay(date,gradeAt(date,plan.startYear),plan.calendarVersion),slot=day.slots.at(-1);
 if(slot?.id!==slotId||slot.protected||slot.activityIds.length||plan.vacation)return false;
 return nextPosition(position,plan.startYear,planMode(plan),plan.calendarVersion).date>date;
}
export function privateTimeTeacherDayOff(plan,date){
 const tomorrow=addDays(date,1),day=calendarDay(tomorrow,gradeAt(tomorrow,plan.startYear),plan.calendarVersion);
 // A regular school/camp day requires attendance even if this teacher does
 // not teach an individual period. Then account for fixed teacher duties on
 // nominal days off (formal P4/P5 assessments, activities and aftercare).
 if(!['weekend','holiday','long-vacation','spring-festival'].includes(day.kind)||day.activities.length||day.exam)return false;
 const p=pDay(tomorrow);
 return !['P4','P5','H4'].includes(p.category);
}
export function privateTimePool(plan,date,counts,last=null){
 const summer=seasonForDate(date)==='summer';
 const eligible=PRIVATE_TIME_SCENES.filter(id=>{
  if(id==='P23-01-09'||id==='P23-02-01')return summer;
  if(id==='P23-02-04')return !summer;
  if(id==='P23-02-05')return privateTimeTeacherDayOff(plan,date);
  return true;
 });
 const min=Math.min(...eligible.map(id=>counts[id]??0));
 let pool=eligible.filter(id=>(counts[id]??0)===min);
 if(last&&pool.some(id=>theme(id)!==theme(last)))pool=pool.filter(id=>theme(id)!==theme(last));
 else if(last&&pool.some(id=>id!==last))pool=pool.filter(id=>id!==last);
 return pool;
}
export function privateTimeDice(dice){
 need(Array.isArray(dice)&&dice.length===3&&dice.every(d=>Number.isInteger(d)&&d>=1&&d<=6),'Invalid dice');
 const total=dice.reduce((a,b)=>a+b,0);
 return {dice:[...dice],total,success:total>=13};
}
function seed(world){
 const input=`teacher-hell:private-time:v1:${world.identity.careerId}:${world.extensions[K].plan.career.backgroundSeed}`;
 let h=2166136261;
 for(const char of input)h=Math.imul(h^char.codePointAt(0),16777619)>>>0;
 return h;
}
export const privateTimeNightId=(attemptId,date,slotId)=>createId('operation',[attemptId,'p23-night',date,slotId]);
export function privateTimeOperationId(attemptId,type,nightId,revision){
 return createId('operation',[attemptId,type,nightId,String(revision)]);
}
function transition(world,state,type,at,attemptId){
 const nightId=privateTimeNightId(attemptId,at.date,at.slotId);
 const current=state.active;
 if(type==='p23-roll'){
  need(!current||privateTimeClosed(current.phase)&&current.date<at.date,'Already rolled or unresolved private time');
  const rng=state.rng===null?createRandom(seed(world)):restoreRandom(state.rng);
  const result=privateTimeDice(Array.from({length:3},()=>rng.integer(1,6)));
  const pool=result.success?privateTimePool(world.extensions[K].plan,at.date,state.counts,state.last):null;
  const sceneId=pool?.[rng.integer(0,pool.length-1)]??null;
  const rngAfter=rng.snapshot();
  state.active={nightId,date:at.date,slotId:at.slotId,phase:'dice',...result,sceneId};
  state.rng=rngAfter;
  return {version:PRIVATE_TIME_VERSION,nightId,phase:'dice',...result,sceneId,rngAfter};
 }
 need(current?.nightId===nightId,'Private time does not belong to this night');
 let phase;
 switch(type){
  case 'p23-dice-finish':
   need(current.phase==='dice','Dice not playing');phase=current.success?'awaiting-confirm':'failed-home';break;
  case 'p23-confirm':
   need(current.phase==='awaiting-confirm','Scene not awaiting confirmation');phase='scene';break;
  case 'p23-scene-finish':{
   need(current.phase==='scene','Scene not playing');
   const count=(state.counts[current.sceneId]??0)+1;
   need(Number.isSafeInteger(count),'Viewing count overflow');
   state.counts[current.sceneId]=count;state.last=current.sceneId;phase='finished';break;}
  case 'p23-replay':
   need(current.phase==='finished','Scene not available for replay');phase='replay';break;
  case 'p23-replay-finish':
   need(current.phase==='replay','Replay not playing');phase='finished';break;
  case 'p23-return':
   need(current.phase==='finished','Scene not finished');phase='returned';break;
  default:need(false,'Unknown private time operation');
 }
 current.phase=phase;
 return {version:PRIVATE_TIME_VERSION,nightId,phase,
  ...(type==='p23-scene-finish'?{count:state.counts[current.sceneId]}:{})};
}
const publicState=state=>state.active?{...state.active,dice:[...state.active.dice]}:null;
export function privateTimeState(world){
 const state=initial();
 if(world.extensions[K].privateTime)for(const h of journalRows(world,PRIVATE_TIME_HISTORY))transition(world,state,h.data.operation,h.at,h.attemptId);
 return {current:publicState(state),counts:state.counts,last:state.last};
}
export function proposePrivateTime(world,command){
 const r=world.extensions[K],state=initial();
 if(r.privateTime)for(const h of journalRows(world,PRIVATE_TIME_HISTORY))transition(world,state,h.data.operation,h.at,h.attemptId);
 const [op]=command.operations;
 const nightId=privateTimeNightId(world.identity.attemptId,world.position.date,world.position.slotId);
 need(command.actorId===world.identity.playerId&&command.operations.length===1&&
  equal(Object.keys(op).sort(),['nightId','type'])&&op.nightId===nightId&&
  equal(command.preconditions,[])&&equal(command.calendarContext,{kind:'routine'})&&
  command.id===privateTimeOperationId(command.attemptId,op.type,nightId,r.revision),
 'Invalid private time command');
 return {operation:op.type,...transition(world,state,op.type,world.position,command.attemptId)};
}

/** Re-derive all P23 states from the ordered ledger, rejecting copied outcomes,
 * point tampering, missing/batched receipts and movement past a pending phase. */
export function validatePrivateTimeHistory(world,commitOwners){
 const r=world.extensions[K],all=r.history,rows=all.filter(h=>h.type===PRIVATE_TIME_HISTORY);
 const tagged=r.commits.filter(c=>c.request.includes('"type":"p23-'));
 need(rows.length===tagged.length,'Unowned private time command or receipt');
 if(!rows.length){need(!Object.hasOwn(r,'privateTime'),'Unexpected private time marker');return;}
 need(isIntegratedDirectCareer(world)&&equal(r.privateTime,{version:PRIVATE_TIME_VERSION}),'Private time requires a recognized writer marker');
 const state=initial(),operations=new Set(tagged.map(c=>c.id));
 let finishCursor=-1,from=0,latest=0;
 for(const h of rows){
  for(let i=from;i<h.order-1;i++)if(all[i].type==='slot-complete')finishCursor=all[i].cursor;
  from=h.order;
  const c=commitOwners.get(JSON.stringify([h.attemptId,h.operationId]));
  const req=c&&JSON.parse(c.request),op=req?.operations?.[0],nightId=privateTimeNightId(h.attemptId,h.at.date,h.at.slotId);
  need(c&&operations.delete(c.id)&&req.operations.length===1&&isPrivateTimeOperation(op)&&
   equal(op,{type:op.type,nightId})&&req.actorId===world.identity.playerId&&equal(req.preconditions,[])&&
   equal(req.calendarContext,{kind:'routine'})&&c.historyIds.length===1&&c.historyIds[0]===h.id&&
   !c.numericReceiptIds.length&&!c.draws.length&&h.eventId===null&&h.stageId===null&&!h.factIds.length&&
   c.id===privateTimeOperationId(h.attemptId,op.type,nightId,c.revision-1),
   'Private time receipt does not match its exclusive transaction');
  need(c.revision>latest&&(!state.active||privateTimeClosed(state.active.phase)||c.revision===latest+1),'Interrupted private time sequence');
  need(finishCursor===h.cursor&&privateTimeWindow({...r.plan,vacation:null},h.at),'Private time was not at a completed eligible night');
  const data={operation:op.type,...transition(world,state,op.type,h.at,h.attemptId)};
  need(equal(h.data,data),'Private time result differs from deterministic ledger');
  latest=c.revision;
 }
 need(!operations.size&&(!state.active||privateTimeClosed(state.active.phase)||latest===r.revision),'Advanced before completing private time');
}
