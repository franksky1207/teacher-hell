import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {prepareWorldOperation} from '../../src/runtime/transactions.js';
import {tgCurrentCareerReservation,tgDrawRecord} from '../../src/runtime/tg-career-state.js';
import {drawTgCareerResult,loadTgCareerResultSource} from '../../src/runtime/tg-career-result.js';
import {rescueCardSupplyOpportunity} from '../../src/runtime/rescue-card-window.js';
import {rescueCardInventory} from '../../src/runtime/rescue-card-state.js';
import {formalSlot} from '../../src/runtime/schedule.js';
import {currentPCareerOccurrence} from '../../src/runtime/p-career-state.js';
import {academicAt} from './senior-academic.js';
import {ack,apply,op,opened,lowFixture,lowValues,readUse,use} from './rescue-cards.js';

export async function fiveEventDay({spend=true,limit=5,careerKey='21-b-supply-41',mentalStart=8.96}={}){
 const {opening,w:from}=opened(careerKey);
 let w=lowFixture(from,lowValues(mentalStart));
 if(spend){
  w=apply(academicAt(w,'2026-07-25'),[{type:'p-draw'}],'formal-event');
  assert.equal(currentPCareerOccurrence(w).status,'zero');
  w=ack(apply(academicAt(w,'2026-07-25','evening'),[{type:'school-action',activity:'rest'}]));
  assert.equal(w.position.date,'2026-07-25');
  w=readUse(prepareWorldOperation(w,use(w)).world);
 }
 w=academicAt(w,'2026-09-01');
 const lock=tgDrawRecord(w);
 assert.equal(lock.target,5);assert.equal(lock.selected.length,5);
 w=apply(w,[{type:'tg-career-draw'}],'formal-event');
 // Day-lock selection order is not the calendar order. Keep the saved lock
 // untouched and visit its carriers chronologically in this isolated fixture.
 const slotOrder=new Map(formalSlot(w).day.slots.map((slot,index)=>[slot.id,index]));
 assert.ok(lock.selected.every(row=>slotOrder.has(row.slotId)));
 const chronological=[...lock.selected].sort((a,b)=>slotOrder.get(a.slotId)-slotOrder.get(b.slotId));
 for(const slot of chronological.slice(0,limit)){
  w=academicAt(w,w.position.date,slot.slotId);
  const row=tgCurrentCareerReservation(w);
  const source=await loadTgCareerResultSource(row,p=>readFile(new URL('../../'+p,import.meta.url)));
  const go=(w,o)=>prepareWorldOperation(w,op(w,[o],'formal-event'),{tgSource:source}).world;
  w=go(w,{type:'tg-career-start',storyId:row.storyId});
  const best=['A','B','C','D'].map(optionId=>[optionId,drawTgCareerResult(source,optionId,w.random.events).input.states.精神]).sort((a,b)=>b[1]-a[1])[0][0];
  w=go(w,{type:'tg-career-confirm',storyId:row.storyId,optionId:best,pages:[]});
  w=ack(go(w,{type:'tg-career-finish',storyId:row.storyId,pages:[]}));
 }
 assert.equal(rescueCardSupplyOpportunity(w),null);
 if(limit!==5)return {opening,early:w};
 const early=w;
 w=academicAt(w,w.position.date,formalSlot(w).day.slots.at(-1).id);
 const beforeClose=w;
 // Isolate slots but close through the real formal whole-slot transaction.
 w=ack(apply(w,[{type:'campus',activity:'rest'},{type:'finish-slot',completedActivityIds:formalSlot(w).slot.activityIds}]));
 assert.equal(rescueCardInventory(w).count,spend?19:20);
 return {opening,early,beforeClose,closed:w};
}

export const supplyRequest=w=>op(w,[{type:'rescue-supply-draw'}]);
export const ackSupply=w=>apply(w,[{type:'rescue-supply-ack',resultId:rescueCardInventory(w).supply.pending.resultId}]);
