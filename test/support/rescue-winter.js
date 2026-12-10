import assert from 'node:assert/strict';
import {prepareWorldOperation} from '../../src/runtime/transactions.js';
import {pendingPhase20Avg} from '../../src/runtime/phase20-avg-state.js';
import {pendingSemesterReview} from '../../src/runtime/reviews.js';
import {currentPCareerOccurrence} from '../../src/runtime/p-career-state.js';
import {examSchedule,assessmentCalendar} from '../../src/calendar/calendar.js';
import {createSave} from '../../src/storage/format.js';
import {createStoredSession} from '../../src/storage/session.js';
import {rescueCardSupplyOpportunity,rescueCardOptions} from '../../src/runtime/rescue-card-window.js';
import {academicAt} from './senior-academic.js';
import {ack,apply,memory,op,use} from './rescue-cards.js';
import {supplyRequest} from './rescue-supply.js';

export async function winterCheckpoint(w,opening){
 const termId='2026:autumn',policy=assessmentCalendar(termId,1);
 // Pass only the intervening school calendar locations; actual marks are
 // produced by official transactions, including the last exam's movement.
 for(const exam of [...examSchedule(termId,1),{round:0,dates:policy.ordinaryAssessmentDates}]
   .filter(x=>x.dates.at(-1)<'2027-01-22'&&x.dates.at(-1)>w.position.date)
   .sort((a,b)=>a.dates.at(-1).localeCompare(b.dates.at(-1)))){
  w=academicAt(w,exam.dates.at(-1),'private');
  w=apply(w,[{type:'academic',action:'assess',termId,round:exam.round}]);
 }
 w=apply(academicAt(w,'2027-01-22','early'),[{type:'p-draw'}],'formal-event');
 const p=currentPCareerOccurrence(w);
 if(p.status==='selected'){
  w=academicAt(w,w.position.date,p.startSlot);
  assert.deepEqual(rescueCardOptions(w),[]);
  assert.throws(()=>prepareWorldOperation(w,supplyRequest(w)));
  for(let i=1;i<p.pageCount;i++)w=apply(w,[{type:'p-page',direction:'next',occurrenceKey:p.occurrenceKey}],'formal-event');
  w=ack(apply(w,[{type:'p-complete',occurrenceKey:p.occurrenceKey}],'formal-event'));
 }
 w=ack(apply(academicAt(w,'2027-01-22','private'),[{type:'school-action',activity:'rest'}]));
 const review=pendingSemesterReview(w);
 assert.ok(review);assert.equal(rescueCardSupplyOpportunity(w),null);
 assert.throws(()=>prepareWorldOperation(w,use(w)),{code:'RESCUE_CARD'});
 const session=await createStoredSession(memory(createSave(w,opening)),1);
 await session.execute(op(w,[{type:'read-semester-review',reviewId:review.id}]));
 w=session.snapshot().payload.world;
 let institutionalPages=0;
 while(pendingPhase20Avg(w)){
  const a=pendingPhase20Avg(w);
  assert.equal(rescueCardSupplyOpportunity(w),null);
  assert.deepEqual(rescueCardOptions(w),[]);
  const denial=()=>prepareWorldOperation(w,supplyRequest(w));
  assert.throws(denial,{code:'PHASE20_AVG_PENDING'});
  await session.execute(op(w,[a.page===9?{type:'phase20-avg-finish',sourceId:a.id}:{type:'phase20-avg-page',sourceId:a.id,direction:'next'}]));
  institutionalPages++;w=session.snapshot().payload.world;
 }
 return {w,checkpoint:session.snapshot().payload.opening,institutionalPages};
}
