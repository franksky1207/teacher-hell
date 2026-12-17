import {journalRows,firstJournalRow,lastJournalRow,indexedReference,pendingReferenceEvents} from "./history-query.r-3167398ef2bdbf6b.js";
import {isDirectCareer} from './phase20-rules.js';
import {issueFollowupAllowed} from "./event-candidates.r-aeb9187944b9c4de.js";
import {rejectedIssueReservation} from "./issue-candidates.r-3167398ef2bdbf6b.js";
import { graduationSummary } from "./graduation.r-aeb9187944b9c4de.js";
import { aftercareActive,aftercareOwnsSlot,retiredAftercareReservation } from "./aftercare-calendar.r-8865a87d3cef0033.js";
import { mockPhaseSummary,gradeAt } from "../calendar/calendar.r-8865a87d3cef0033.js";
import { permitsStoryFollowup } from "./story-content.r-aeb9187944b9c4de.js";
import { directedKey } from '../world/relationships.js';
/** Slot actions compile to existing objective facts/results and N6; no event draws. */
import { createId } from "../contracts/foundation.r-3167398ef2bdbf6b.js";
import { restoreRandom } from '../numeric/random.js';
import { canonicalData } from "../changes/settlement.r-3167398ef2bdbf6b.js";
import { assertShape } from '../player/panel.js';
import { formalSlot,isFormal } from "./schedule.r-aeb9187944b9c4de.js";
const r=w=>w.extensions['teacher-hell/world'];
const need=(ok,message)=>{if(!ok)throw new RangeError(`CAMPUS: ${message}`);};
export function schoolEnabled(w){return !!firstJournalRow(w,'academic');}
export function pendingSchoolEvent(w){
 const stories=new Map(journalRows(w,'story').map(h=>[h.eventId,h.data.state]));
 if(firstJournalRow(w,w.position.date,h=>h.type==='event-selection'&&h.data.selected.some(s=>s.date===w.position.date&&
  s.slotId===w.position.slotId&&!retiredAftercareReservation(w,s.eventId)&&!rejectedIssueReservation(w,s.eventId)&&
  !indexedReference(w,'events',s.eventId)),'date'))return true;
 const unended=[...stories].filter(([,state])=>state?.mode!=='ended').map(([id])=>id);
 const candidates=pendingReferenceEvents(w,unended)??w.events;
 return candidates.some(e=>{const story=stories.get(e.id);return e.choice&&e.choice.confirmedOptionId===null||
  story&&story.mode!=='ended'&&(story.mode!=='waiting'||story.dueDate<=w.position.date&&permitsStoryFollowup(w,e)&&issueFollowupAllowed(w,e.id));});
}
export function readSchoolTodos(w){return w.events.filter(e=>e.type==='cumulative').map(e=>{const state=lastJournalRow(w,e.id,h=>h.type==='story','event')?.data.state,life=lastJournalRow(w,e.id,h=>h.type==='event-lifecycle','event')?.data.status;return {eventId:e.id,state:state?.mode==='ended'||life==='ended'?'completed':state?.mode==='waiting'&&state.dueDate>w.position.date?'deferred':'pending',eligible:!!state&&state.mode==='waiting'&&state.dueDate<=w.position.date&&issueFollowupAllowed(w,e.id)&&!formalSlot(w).slot.protected,dueDate:state?.dueDate??null};});}
export function schoolEventOccupied(w){return !!firstJournalRow(w,r(w).plan.cursor,h=>h.eventId&&w.events.some(e=>e.id===h.eventId&&!/^(procedure:|activity:)/.test(e.definitionId)),'cursor');}
export function schoolActions(w){
 need(isFormal(r(w).plan),'formal calendar required');const {day,slot}=formalSlot(w),id=w.position.slotId;
 if(aftercareActive(w))return pendingSchoolEvent(w)?[]:['aftercare-admin','rest','private-life','todo'];
 const pending=!slot.protected&&pendingSchoolEvent(w);
 if(!slot.protected&&(pending||schoolEventOccupied(w)))return [];
 if(slot.protected||['exam','assembly','class-meeting'].includes(slot.kind)||['lunch','noon','dinner'].includes(id))return ['automatic'];
 if(pending)return [];
 if(id==='early')return ['routine','classwork','class-talk'];
 if(slot.kind==='period')return ['automatic'];
 if(id.startsWith('study')||day.kind==='grade3-saturday'&&id!=='private')return ['supervise','todo'];
 if(id==='vacation-day'||id==='festival-day')return ['rest','private-life'];
 return ['rest','private-life','todo'];
}
export function compileCampus(w,activity){
 const {day,slot}=formalSlot(w),state=r(w);need(slot.kind!=='period','ordinary calendar period does not generate a campus result');need(!firstJournalRow(w,state.plan.cursor,h=>h.type==='campus','cursor'),'slot already has a school outcome');
 need(schoolActions(w).includes(activity)&&activity!=='todo','choose a legal free action; real todos use their story continuation');
 // Fixed activity still occurs when a formal event occupies this slot; no free benefit.
 if(pendingSchoolEvent(w))need(activity==='automatic','formal event has priority');
 const graduation=graduationSummary(w);
 const mock=mockPhaseSummary(w.position.date,day.grade,w.position.slotId,state.plan.calendarVersion);
 const n=w.numeric.evolution.world,teacher=n.player.current.person,cohesion=n.classroom.values['6-3'];
 // Direct profiles have no legacy personal meters; read the corresponding
 // current capability and state for the existing NPC activity projection.
 const direct=isDirectCareer(w);
 const inputs={communication:direct?n.player.abilities.溝通協調:teacher['3-1'],
  fatigue:direct?100-n.teacherStates.精神:teacher['2-3'],cohesion};
 const favorable=Math.max(.2,Math.min(.85,.5+inputs.communication/500+inputs.cohesion/600-inputs.fatigue/800));
 const randomBefore=structuredClone(w.random.campus??w.random.events),rng=restoreRandom(randomBefore),sign=rng.next()<favorable?1:rng.next()<.5?0:-1;
 const make=(kind,...parts)=>createId(kind,[w.identity.attemptId,'campus',String(state.plan.cursor),...parts]);
 const eventId=make('event'),stageId=make('stage'),factId=make('fact'),subjects=[w.identity.playerId],operations=[];
 const protectedActivity=slot.activityIds.length>0,students=n.classroom.studentIds,participant=(protectedActivity&&!day.activities.every(a=>a.kind==='parents')||activity==='class-talk')?students[state.plan.cursor%students.length]:null;
 if(participant)subjects.push(participant);
 if(graduation)for(const p of graduation.representatives)if(!subjects.includes(p.personId))subjects.push(p.personId);
 const event={schemaVersion:1,id:eventId,definitionId:'procedure:campus',contentVersion:'school-v1',type:'direct',participantIds:subjects,stageId,facts:[],knowledge:[],results:[],choice:null};
 operations.push({type:'open-event',event},{type:'fact',id:factId,eventId,stageId,subjectIds:subjects,witnessIds:subjects,description:graduation?graduation.description:mock?`${mock.family==='gsat'?'學測':'分科'}模考${w.position.slotId==='morning'?'上午':'下午'}階段已完成；本次模考不計入校內學期成績。`:protectedActivity?'校園活動依當日進展留下正常成果。':activity==='aftercare-admin'?'依既有紀錄整理班級資料、行政交接與個別學生待辦。':'依當前合法時段完成日常活動。',data:{type:'campus-outcome',activity,activityIds:slot.activityIds,...(mock?{mockSummary:mock}:{}),...(graduation?{graduationSummary:graduation}:{})},categoryCodes:[],causeIds:[]});
 let operation;
 if(['rest','private-life'].includes(activity)){
  operation={type:'direct',changes:[]};
 }else{
  const work=activity==='prepare'||activity==='classwork'||activity==='supervise'||activity==='aftercare-admin'||protectedActivity;
  const changes=[{target:{kind:'player-person',id:w.identity.playerId},code:'2-3',delta:work?(protectedActivity?(day.activities.some(a=>a.kind.includes('trip'))?.6:day.activities.some(a=>a.kind==='sports')?.8:.2):activity==='prepare'?.2:.3):-.05},{target:{kind:'player-person',id:w.identity.playerId},code:'2-4',delta:sign*.15}];
  if(work)changes.push({target:{kind:'player-work',id:w.identity.playerId},code:'11-1',delta:activity==='prepare'?-sign*.1:.05});
  if(graduation)for(const p of graduation.representatives){const edge=directedKey(w.identity.playerId,p.personId);if(n.relationships[edge])changes.push({target:{kind:'relationship',id:edge},code:'5-1',delta:p.trust>=60?.1:p.trust<40?-.05:0});}
  if(participant&&!graduation){changes.push({target:{kind:'person',id:participant},code:'2-4',delta:sign*.15});const edge=directedKey(w.identity.playerId,participant);if(n.relationships[edge])changes.push({target:{kind:'relationship',id:edge},code:'5-1',delta:sign*.1});}
  if(protectedActivity){changes.push({target:{kind:'player-person',id:w.identity.playerId},code:'3-1',delta:sign*.025},{target:{kind:'classroom',id:w.numeric.evolution.world.classroom.id},code:'6-3',delta:sign*.15});}
  operation={type:'direct',changes:direct?changes.filter(row=>!['player-person','player-work'].includes(row.target.kind)):changes};
 }
 operations.push({type:'result',id:make('result'),eventId,stageId,factId,subjectId:w.identity.playerId,facet:'campus-slot',effects:[{id:make('effect'),operation}]});
 return {version:1,inputs,activity,day:day.date,slot:structuredClone(slot),randomBefore,randomAfter:rng.snapshot(),operations};
}
export function validateCampusHistory(w,academicProof){
 const state=r(w),seen=new Set(),commits=new Map(state.commits.map(c=>[JSON.stringify([c.attemptId,c.id]),c])),facts=new Map(state.facts.map(f=>[f.id,f])),effects=new Set(state.effects.map(e=>e.id)),receipts=new Map(),results=new Map();
 // Ephemeral indexes preserve the original first-match receipt and any-match
 // result semantics. Full histories remain stored and independently checked.
 for(const receipt of [...w.numeric.receipts,...state.numericArchives.flatMap(a=>a.receipts)])if(!receipts.has(receipt.id))receipts.set(receipt.id,receipt);
 for(const e of w.events)for(const result of e.results){const rows=results.get(result.id)??[];rows.push(result);results.set(result.id,rows);}
 let random=null,previousAttempt=null;
 for(const h of state.history)if(h.type==='campus'){
  const d=h.data;assertShape(d,['version','inputs','activity','day','slot','randomBefore','randomAfter','operations']);need(d.version===1&&d.day===h.at.date&&!seen.has(h.cursor),'campus version/date/duplicate');seen.add(h.cursor);
  if(random&&previousAttempt===h.attemptId)need(canonicalData(random)===canonicalData(d.randomBefore),'campus random chain');const rng=restoreRandom(d.randomBefore);rng.next();
  if(canonicalData(rng.snapshot())!==canonicalData(d.randomAfter))rng.next();need(canonicalData(rng.snapshot())===canonicalData(d.randomAfter),'campus random witness');random=d.randomAfter;previousAttempt=h.attemptId;
  const commit=commits.get(JSON.stringify([h.attemptId,h.operationId])),operations=JSON.parse(commit.request).operations;
  // Only a weekly command can own an automatic aftercare child. Avoid the
  // whole-ledger search for every ordinary campus receipt.
  const weekly=operations.length===1&&operations[0].type==='aftercare-week';
  need((weekly&&aftercareOwnsSlot(w,h))||operations.some(op=>['campus','school-action','finish-slot'].includes(op.type)),'campus transaction ownership');
  for(const op of d.operations){
   if(op.type==='fact'){const f=facts.get(op.id);if(op.data.type==='campus-outcome'){const summary=mockPhaseSummary(h.at.date,gradeAt(h.at.date,state.plan.startYear),h.at.slotId,state.plan.calendarVersion);need(canonicalData(op.data.mockSummary??null)===canonicalData(summary),'mock summary differs from frozen calendar phase');if(op.data.graduationSummary){
       const before={...w,position:{...w.position,...h.at},extensions:{...w.extensions,'teacher-hell/world':{...state,plan:{...state.plan,cursor:h.cursor},history:state.history.slice(0,h.order-1),facts:state.facts.filter(f=>f.order<h.order)}}};
       const expected=graduationSummary(before,academicProof),saved=op.data.graduationSummary;
       need(expected,'graduation outside ceremony');
       for(const key of ['version','termId','reviewDate','sourceOrders','admissionsNodes','count','students','description'])need(canonicalData(saved[key])===canonicalData(expected[key]),'graduation differs from known H2/H3 sources');
       need(saved.representatives.length<=3&&new Set(saved.representatives.map(p=>p.personId)).size===saved.representatives.length,'graduation representative count');
       for(const p of saved.representatives)need(saved.students.some(row=>row.personId===p.personId&&canonicalData(row)===canonicalData(Object.fromEntries(Object.keys(row).map(k=>[k,p[k]])))),'representative differs from qualification');
      }}need(f&&f.description===op.description&&canonicalData(f.data)===canonicalData(op.data),'missing campus fact');}
   if(op.type==='result'){
    need((results.get(op.id)??[]).some(x=>x.effectIds.every(id=>effects.has(id))),'missing campus result');
    for(const effect of op.effects){const numeric=receipts.get(effect.id);need(numeric&&canonicalData(JSON.parse(numeric.request).operation)===canonicalData(effect.operation),'campus N6 receipt differs');}
   }
  }
 }
 if(random&&state.history.findLast(h=>h.type==='campus')?.attemptId===w.identity.attemptId)need(canonicalData(random)===canonicalData(w.random.campus),'campus RNG head');
}
