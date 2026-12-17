/** Bounded date-isolated proof. Only the clock is positioned by the existing
 * academic fixture; draws, options, results, card balance and receipts are
 * produced by the real runtime. Never imported into a player's save. */
import {readFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {addDays,weekday} from '../../src/calendar/civil.js';
import {pCareerConsumesSlot} from '../../src/runtime/p-career-state.js';
import {schoolActions} from '../../src/runtime/campus.js';
import {failureResult} from '../../src/runtime/homeroom.js';
import {formalSlot} from '../../src/runtime/schedule.js';
import {tgCareerDay} from '../../src/runtime/tg-eligibility.js';
import {tgCurrentCareerReservation,tgDrawRecord} from '../../src/runtime/tg-career-state.js';
import {drawTgCareerResult,loadTgCareerResultSource} from '../../src/runtime/tg-career-result.js';
import {prepareWorldOperation} from '../../src/runtime/transactions.js';
import {rescueCardInventory} from '../../src/runtime/rescue-card-state.js';
import {rescueCardOptions,rescueCardSupplyOpportunity} from '../../src/runtime/rescue-card-window.js';
import {scaledStoryStateTransition,storyAbilityAverage} from '../../src/player/p-state.js';
import {academicAt} from './senior-academic.js';
import {ack,apply,lowFixture,n,op,opened,readUse,use} from './rescue-cards.js';
import {ackSupply,supplyRequest} from './rescue-supply.js';

export async function playLocked(w,lock,{deplete=false,failState=null}={}){
 const slotOrder=new Map(formalSlot(w).day.slots.map((slot,index)=>[slot.id,index]));
 assert.ok(lock.selected.every(row=>slotOrder.has(row.slotId)));
 for(const slot of [...lock.selected].sort((a,b)=>slotOrder.get(a.slotId)-slotOrder.get(b.slotId))){
  w=academicAt(w,w.position.date,slot.slotId);
  const row=tgCurrentCareerReservation(w);
  const source=await loadTgCareerResultSource(row,p=>readFile(new URL('../../'+p,import.meta.url)));
  const go=(w,o)=>prepareWorldOperation(w,op(w,[o],'formal-event'),{tgSource:source}).world;
  w=go(w,{type:'tg-career-start',storyId:row.storyId});
  const before=n(w).teacherStates, average=storyAbilityAverage(n(w).player.abilities);
  const scores=['A','B','C','D'].map(k=>{
   const raw=drawTgCareerResult(source,k,w.random.events).input.states;
   const {after}=scaledStoryStateTransition(raw,before,average);
   const points=Object.values(after);
   const score=failState?-after[failState]:points.some(x=>x===0)?-1e6:deplete? -points.reduce((a,b)=>a+b,0)-points.reduce((risk,x)=>risk+Math.max(0,5-x)**2*3,0)
    :points.reduce((a,b)=>a+b,0)+Math.min(...points)*3;
   return {k,score};
  }).sort((a,b)=>b.score-a.score);
  assert.ok(scores[0].score>-1e6,'Seed cannot survive '+w.position.date+' '+row.storyId);
  w=go(w,{type:'tg-career-confirm',storyId:row.storyId,optionId:scores[0].k,pages:[]});
  w=go(w,{type:'tg-career-finish',storyId:row.storyId,pages:[]});
  if(failureResult(w))return w;
  w=ack(w);
 }
 return w;
}
export function closeDay(w){
 w=academicAt(w,w.position.date,formalSlot(w).day.slots.at(-1).id);
 const actions=schoolActions(w),activity=['rest','automatic','private-life','routine'].find(x=>actions.includes(x));
 return ack(apply(w,[...(activity&&!pCareerConsumesSlot(w)?[{type:'campus',activity}]:[]),{type:'finish-slot',completedActivityIds:formalSlot(w).slot.activityIds}]));
}
export async function drainAndFind({log=()=>{},beforeSupply=null,goal=false,careerKey=goal?'21-b-supply-20':'21-b-supply-3'}={}){
 const {w:base,opening}=opened(careerKey);
 const zero=[],trace=[];let fullDays=0;
 let w=lowFixture(base,{精神:.2,熱忱:.2,情緒:.2,掌控:.2});
 w=apply(academicAt(w,'2026-07-25'),[{type:'p-draw'}],'formal-event');
 w=closeDay(w);
 while(rescueCardOptions(w).length)w=readUse(prepareWorldOperation(w,use(w,rescueCardOptions(w)[0])).world);
 assert.equal(rescueCardInventory(w).count,12);
 for(let i=0;i<23;i++){
  const date=addDays('2026-09-01',i);
  if(weekday(date)>5)continue;
  let candidate=academicAt(w,date);
  if(!tgCareerDay(candidate).eligible)continue;
  let lock=tgDrawRecord(candidate);
  const count=rescueCardInventory(w).count;
  // The success branch exercises an ordinary candidate-shortage day before
  // depletion and conserves the formal draw stream by isolating its later slots.
  if(count>0&&lock.selected.length===5||count===0&&lock.selected.length>1&&lock.selected.length<5){
   const late=academicAt(w,date,count===0?'private':'p8');
   const narrower=tgDrawRecord(late);
   if(narrower.selected.length<5){candidate=late;lock=narrower;}
  }
  let picked=apply(candidate,[{type:'tg-career-draw'}],'formal-event');
  try{picked=await playLocked(picked,lock,{deplete:rescueCardInventory(w).count>0});}
  catch(error){if(!error.message.startsWith('Seed cannot survive'))throw error;log(error.message);continue;}
  w=picked;
  w=closeDay(w);
  if(rescueCardSupplyOpportunity(w)){
   const before=rescueCardInventory(w).count;
   const prepared=prepareWorldOperation(w,supplyRequest(w)).world;
   const award=rescueCardInventory(prepared).supply.pending;
   if(before===0){
    zero.push({w,prepared,award});await beforeSupply?.({w,prepared,award,opening});
    log('ZERO '+date+' '+award.success);
   }
   if(zero.some(r=>r.award.success===goal))return {opening,trace,zero};
   w=ackSupply(prepared);
   fullDays++;
  }
  for(let j=0;j<12;j++){
   const choices=rescueCardOptions(w);
   if(!choices.length)break;
   const lowest=choices.sort((a,b)=>n(w).teacherStates[a]-n(w).teacherStates[b])[0];
   w=readUse(prepareWorldOperation(w,use(w,lowest)).world);
  }
  const row={date,target:lock.target,played:lock.selected.length,count:rescueCardInventory(w).count,fullDays};
  trace.push(row);log(JSON.stringify({...row,states:n(w).teacherStates}));
 }
 throw Error('Bounded run exhausted without the target zero-card outcome: '+JSON.stringify(trace.at(-1)));
}
