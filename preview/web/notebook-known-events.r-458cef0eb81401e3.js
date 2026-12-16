import {storySubject,renderStoryText} from '../src/runtime/story-text.js';
import {TG_INTERACTION_FACT} from "../src/runtime/student-exposure.r-2e067b9b1711157f.js";
import {tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import {pCareerHistory,pCareerStoryMetadata} from "../src/runtime/p-career-state.r-2e067b9b1711157f.js";
import {playerPanelChanges} from './phase20-panel-format.js';
import {P_PRESENTED_ROLES} from "./notebook-p-presented-roles.generated.r-458cef0eb81401e3.js";

const safeDate=(date,now)=>typeof date==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(date)&&date<=now;
const dayKey=(date,slot,story)=>JSON.stringify([date,slot,story]);
export const compareNotebookKnownEvents=(a,b)=>b.date.localeCompare(a.date)||
 (b.order??-1)-(a.order??-1)||String(a.eventKey??a.id??'').localeCompare(String(b.eventKey??b.id??''));

function knownAt(fact,playerId,disclosed,now){
 return safeDate(fact?.occurredAt?.date,now)&&(
  fact.witnessIds?.includes(playerId)||safeDate(disclosed.get(fact.id)?.learnedAt?.date,now)
 );
}

/** The caller owns a strict read or a durably validated Worker snapshot.
 * Returns a display-only index, never an event, source, fact or save record. */
export function projectNotebookKnownEvents(world,known){
 const runtime=world.extensions['teacher-hell/world'],player=world.identity.playerId,now=world.position.date;
 const profiles=world.numeric.evolution.world.registry?.profiles??{};
 const subject=storySubject(world);
 const text=x=>typeof x==='string'&&x?renderStoryText(x,subject):null;
 const permitsActor=id=>typeof id==='string'&&id!==player&&Object.hasOwn(profiles,id)&&!!profiles[id].displayName;
 const facts=new Map(),byEvent=new Map(),disclosed=new Map(known.facts.map(f=>[f.id,f]));
 const rows=[],seen=new Set(),formalEventIds=new Set();
 for(const f of runtime.facts){
  facts.set(f.id,f);
  // Only the authoritative presented-page fact supplies person evidence.
  // Neither the outcome nor a general disclosure's subjects prove identity.
  if(!f.eventId||f.data?.type!==TG_INTERACTION_FACT||!f.witnessIds?.includes(player))continue;
  const group=byEvent.get(f.eventId)??[];
  group.push(f);byEvent.set(f.eventId,group);
 }
 const locks=new Map(),confirms=new Map(),completedP=new Map();
 for(const h of runtime.history){
  if(h.type==='tg-career-draw')for(const reservation of h.data.selected)
   locks.set(dayKey(h.data.date,reservation.slotId,reservation.storyId),reservation);
  if(['tg-career-start','tg-career-confirm','tg-career-finish'].includes(h.type))formalEventIds.add(h.eventId);
  if(h.type==='tg-career-confirm')confirms.set(h.eventId,h);
  if(h.type==='p-career-complete')completedP.set(h.data.occurrenceKey,h);
 }
 const choices=new Map(known.choices.map(x=>[x.eventId,x]));
 const append=(eventKey,kind,title,date,order,ids,other)=>{
  if(seen.has(eventKey)||!safeDate(date,now)||!title)return;
  seen.add(eventKey);
  const people=[...new Set(ids)].filter(permitsActor).map(id=>({id,name:profiles[id].displayName}));
  rows.push({eventKey,kind,title:text(title),date,order,people,choice:null,result:null,changes:[],...other});
 };
 for(const h of runtime.history){
  if(h.type!=='tg-career-finish')continue;
  const c=confirms.get(h.eventId),story=tgCareerStory(h.data.storyId);
  const reservation=locks.get(dayKey(h.at.date,h.at.slotId,h.data.storyId));
  if(!story||!c||!reservation||c.attemptId!==h.attemptId||c.stageId!==h.stageId||c.order>=h.order||
   c.data.storyId!==h.data.storyId||c.data.resultId!==h.data.resultId||c.data.sourceSha256!==h.data.sourceSha256||
   reservation.sourceSha256!==h.data.sourceSha256||!safeDate(h.at.date,now))continue;
  const bound=new Set(Object.values(reservation.bindings)),ids=new Set();
  for(const f of byEvent.get(h.eventId)??[]){
   if(f.stageId!==h.stageId||f.order>h.order||!knownAt(f,player,disclosed,now))continue;
   if(f.data.storyId!==h.data.storyId||f.data.sourceSha256!==h.data.sourceSha256)continue;
   for(const id of (f.data.students??[]))if(bound.has(id)&&f.subjectIds.includes(id))ids.add(id);
  }
  const outcome=c.factIds.map(id=>facts.get(id)).find(f=>f?.eventId===h.eventId&&f.stageId===h.stageId&&
   f.data?.type==='tg-formal-outcome'&&f.data.storyId===h.data.storyId&&f.data.resultId===h.data.resultId&&
   f.data.sourceSha256===h.data.sourceSha256&&f.order<=c.order&&knownAt(f,player,disclosed,now));
  const choice=choices.get(h.eventId);
  append('tg:'+h.eventId,story.type,story.title,h.at.date,h.order,ids,{
   choice:choice?.stageId===h.stageId&&safeDate(choice.at?.date,now)?text(choice.optionText??choice.text):null,
   result:text(outcome?.description),changes:outcome?playerPanelChanges(h.data.before,h.data.after):[]
  });
 }
 if(completedP.size){
  const receipts=new Map([...runtime.numericArchives.flatMap(a=>a.receipts),...world.numeric.receipts].map(x=>[x.id,x]));
  for(const event of pCareerHistory(world)){
   const h=completedP.get(event.occurrenceKey),meta=pCareerStoryMetadata(event.storyId);
   if(!h||!meta||event.status!=='selected'||!event.completed||event.page!==event.pageCount-1||
    event.storySha256!==meta.sha256||h.data.storyId!==event.storyId||!safeDate(h.at.date,now))continue;
   const proven=Object.hasOwn(P_PRESENTED_ROLES,meta.sha256)?P_PRESENTED_ROLES[meta.sha256]:[];
   const ids=proven.flatMap(role=>Object.hasOwn(event.bindings,role)?[event.bindings[role]]:[]);
   const receipt=receipts.get(h.data.receiptId)?.pTeacherState;
   append('p:'+event.occurrenceKey,'P',event.title,event.date,h.order,ids,
    {changes:receipt?playerPanelChanges(receipt.before,receipt.after):[]});
  }
 }
 rows.sort(compareNotebookKnownEvents);
 const byActor=new Map();
 for(const row of rows)for(const {id} of row.people){
  const entries=byActor.get(id)??[];entries.push(row);byActor.set(id,entries);
 }
 return {rows,byActor,formalEventIds};
}
