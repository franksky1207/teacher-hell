import {usesFormalStoryPersonValue,missingFormalStoryRelationshipCode} from '../world/formal-story-values.js';
import {directedKey} from '../world/relationships.js';
import {castingDirections} from './tg-cast-directions.generated.js';
import {tgCareerStory} from './tg-career-catalog.js';
import {TG_ACTIVE_QUALIFICATIONS} from "./tg-eligibility.r-8865a87d3cef0033.js";
import {indexedExposureFacts,indexedReference,lastJournalRow} from "./history-query.r-3167398ef2bdbf6b.js";
import {TG_INTERACTION_FACT,tgExposureFromFact} from "./student-exposure.r-8865a87d3cef0033.js";
import {tgDirectionScore,tgExposureFactor,tgStudentCastWeight,tgZeroExposureChance} from "./tg-exposure-selection.r-8865a87d3cef0033.js";

// Only current V1 explicit polarity (01) and the already documented
// teacher-facing panel polarity in 02. Undeclared polarity is not inferred
// from the earlier dictionary or results. No numeric holder is initialized.
const polarity=new Map([
 ['4-4',-1],['8-4',1],['9-4',1],
 ['1-2',-1],['2-1',-1],['2-2',-1],['2-3',-1],
 ['5-1',1],['5-3',1],['5-4',-1],['8-1',1],['8-2',-1],
]);
const runtime=w=>w.extensions['teacher-hell/world'];
export function tgFormalExposureCounts(world){
 const started=performance.now(),counts=new Map(),seen=new Set(),rt=runtime(world),journal=new Map();
 const relevant=indexedExposureFacts(world);
 const events=relevant===null?new Map():null;
 if(events){
  for(const h of rt.history)if(h.type==='tg-career-draw')journal.set(h.at.date,h);
  for(const event of world.events)if(!events.has(event.id))events.set(event.id,event);
 }
 for(const fact of relevant??rt.facts){
  if(fact.data?.type!==TG_INTERACTION_FACT)continue;
  const date=fact.occurredAt.date;
  if(relevant!==null&&!journal.has(date))journal.set(date,lastJournalRow(world,date,h=>h.type==='tg-career-draw','date'));
  const lock=journal.get(date);
  if(!lock||lock.order>=fact.order)throw new RangeError('Substantive interaction precedes formal draw');
  const slots=TG_ACTIVE_QUALIFICATIONS[fact.data.storyId]?.roles.filter(r=>r.kind==='student').map(r=>r.key)??[];
  const event=events?events.get(fact.eventId):indexedReference(world,'events',fact.eventId);
  const data=tgExposureFromFact(world,fact,lock.data,slots,{event});
  for(const id of data.students){
   const key=JSON.stringify([data.occurrence,id]);
   if(seen.has(key))continue;
   seen.add(key);
   counts.set(id,(counts.get(id)??0)+1);
  }
 }
 globalThis.phase26gPerf?.('refine-tg-exposure',started,{indexed:relevant!==null,rows:(relevant??rt.facts).length});
 return counts;
}

export function tgFormalDirection(world,story,personId){
 const direction=castingDirections.get(story.id);
 if(!direction)return 50;
 const n=world.numeric.evolution.world,person=n.people[personId];
 if(!person||!['student','caregiver'].includes(person.kind))throw new RangeError('No formal numeric cast holder');
 const edge=directedKey(personId,world.identity.playerId);
 const relation=n.relationships[edge]?.values;
 const value=code=>{
  if(!polarity.has(code))return 50;
  const record=/^5-/.test(code)?relation:missingFormalStoryRelationshipCode(code)?n.formalStoryValues?.towardTeacher[personId]:
   usesFormalStoryPersonValue(person.kind,code)?n.formalStoryValues?.people[personId]:person.values;
  const x=record?.[code];
  if(x==null)return 50; // User-approved selection-only neutral projection.
  return x;
 };
 return tgDirectionScore(story.fourCodes.map(value),story.fourCodes.map(code=>polarity.get(code)===-1),direction);
}

export function tgCastingContext(world){
 const n=world.numeric.evolution.world,ids=new Set(n.classroom.studentIds),counts=tgFormalExposureCounts(world);
 const count=id=>counts.get(id)??0,maximum=Math.max(0,...Array.from(ids,count));
 const factor=id=>tgExposureFactor(maximum,count(id));
 const cache=new Map();
 return {
  priorityChance:tgZeroExposureChance(world.position.date),
  reservedStudentIds:[], // The day planner adds all bound students before its next position.
  count,factor,roleWeight(candidate,key,id){
   if(id===world.identity.playerId||id.startsWith('tg-local:'))return 1;
   const person=n.people[id];
   if(!person||!['student','caregiver'].includes(person.kind))throw new RangeError('Non-formal numeric cast holder');
   const token=JSON.stringify([candidate.storyId,id]);
   if(!cache.has(token))cache.set(token,tgFormalDirection(world,tgCareerStory(candidate.storyId),id));
   const direction=cache.get(token);
   return person.kind==='student'?tgStudentCastWeight(direction,factor(id)):10+direction;
  }
 };
}
