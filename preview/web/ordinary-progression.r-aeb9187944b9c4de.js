import {p5TransitionCounts,p5TransitionMarker} from "./p5-transition.r-8865a87d3cef0033.js";

/** Present ordinary progress without exposing optional campus effects. */
const schoolKinds=new Set(['school','summer-camp','winter-camp']);
const holidayKinds=new Set(['weekend','holiday']);
const neutral=new Set(['routine','rest','automatic','supervise']);

export function ordinaryRoutineDay(day){
 return schoolKinds.has(day.kind)||holidayKinds.has(day.kind);
}

export function visibleRoutineChoices(day,choices){
 return ordinaryRoutineDay(day)?[]:choices.filter(([id])=>id!=='class-talk');
}

export function allowsRoutineButton(day,request){
 const op=request?.operations?.[0];
 return op?.type!=='school-action'||
  (op.activity!=='class-talk'&&(!ordinaryRoutineDay(day)||neutral.has(op.activity)));
}

/** The existing day lock owns the line. No new read flag or RNG draw. */
export function zeroDayEligible({day,position,zeroLine,rows}){
 if(!zeroLine||!schoolKinds.has(day.kind)||day.exam||day.activities.length||day.holiday.length||
  day.slots.at(-1)?.id!==position.slotId)return false;
 // A started/resumed formal story counts; a reservation alone, routine campus
 // records and procedure/knowledge events are not a story shown to the player.
 return !rows.some(h=>h.type==='tg-career-start'||h.type==='p-career-page'||h.type==='p-career-complete'||
  h.type==='story'||h.type.startsWith('phase20-avg-')||
  (h.type==='stage'&&h.data.calendarAdmission&&!/^(procedure:|activity:)/.test(h.data.definitionId)));
}
export function zeroDayCard(input){
 const {next,position,zeroLine}=input,op=next?.request?.operations?.[0];
 if(next?.status!=='action'||next.request.operations.length!==1||op?.type!=='advance-time'||op.steps!==1||
  !zeroDayEligible(input))return null;
 return {date:position.date,line:zeroLine,request:next.request};
}
// The original school-action normally finishes AND advances. On a zero day
// the UI asks the same Worker to finish only, using already legal operations.
export function beforeZeroDay(request,slot){
 const op=request.operations[0];
 if(request.operations.length!==1||op.type!=='school-action'||!neutral.has(op.activity))return request;
 const finish={type:'finish-slot',completedActivityIds:slot.activityIds};
 return {...request,operations:slot.kind==='period'?[finish]:[{type:'campus',activity:op.activity},finish]};
}

export const narrationCounts=Object.freeze({weekday:3600,'holiday-morning':300,'holiday-afternoon':300,'holiday-evening':300});
export const transitionNarrationCount=pool=>Object.hasOwn(narrationCounts,pool)?narrationCounts[pool]:
 Object.hasOwn(p5TransitionCounts,pool)?p5TransitionCounts[pool]:null;
export function narrationDuration(line){
 const length=(line.match(/\p{Script=Han}/gu)??[]).length;
 return length<12||length>30?null:length<=15?2000:length<=20?2500:length<=25?3000:3500;
}

export function ordinaryPool(day,slotId){
 const slot=day.slots?.find(s=>s.id===slotId);
 if(!slot||slot.protected||slot.activityIds.length||day.exam||day.annualBoundary||day.activities.length||
  ['exam','assembly','class-meeting'].includes(slot.kind))return null;
 if(schoolKinds.has(day.kind))return !day.holiday.length?'weekday':null;
 if(holidayKinds.has(day.kind)&&['morning','afternoon','evening'].includes(slotId))return 'holiday-'+slotId;
 return null;
}

export function narrationLine(pool,index,data){
 const count=transitionNarrationCount(pool);
 if(count===null||!Number.isSafeInteger(index)||index<0||data?.length!==count)
  throw new Error('旁白池或播放位置無效。');
 return data[index%count];
}

// Use only existing, strictly verified V3 operation IDs/receipts. No fields
// are added to the save, and only a completed slot can own a playback marker.
export const narrationRequestId=(attempt,revision,pool)=>'operation:'+JSON.stringify([attempt,'p03-transition',String(revision),pool]);
export function ordinaryJournal(w,prior=null){
 const {history,commits}=w.extensions['teacher-hell/world'];
 const {attemptId}=w.identity;
 const tail=prior?.attemptId===attemptId&&prior.h<=history.length&&prior.c<=commits.length&&
  (!prior.h||history[prior.h-1]?.id===prior.hId)&&(!prior.c||commits[prior.c-1]?.id===prior.cId)?prior:null;
 const state={attemptId,h:history.length,c:commits.length,hId:history.at(-1)?.id,cId:commits.at(-1)?.id,
  counts:{...(tail?.counts??Object.fromEntries(Object.keys(narrationCounts).map(id=>[id,0])))},
  cursor:tail?.cursor??null,pool:tail?.pool??null,index:tail?.index??null,
  p5:{counts:{...(tail?.p5?.counts??Object.fromEntries(Object.keys(p5TransitionCounts).map(id=>[id,0])))},
   used:new Set(tail?.p5?.used)}};
 const owners=new Map();
 for(let i=tail?.c??0;i<commits.length;i++){
  const record=commits[i];
  if(record.attemptId!==attemptId)continue;
  if(record.id.includes(',"p5-transition-v1",')){
   const p5=p5TransitionMarker(record,JSON.parse(record.request));
   if(p5)owners.set(record.id,{p5,ids:new Set(record.historyIds)});
   continue;
  }
  if(!record.id.includes(',"p03-transition",'))continue;
  const pool=Object.keys(narrationCounts).find(key=>record.id===narrationRequestId(attemptId,record.revision-1,key));
  if(!pool)continue;
  const request=JSON.parse(record.request);
  const op=request.operations[0];
  const ops=request.operations,finishOnly=ops.length===1&&op?.type==='finish-slot',
   finishRoutine=ops.length===2&&op?.type==='campus'&&neutral.has(op.activity)&&ops[1].type==='finish-slot',
   school=ops.length===1&&op?.type==='school-action'&&neutral.has(op.activity);
  if(request.expectedRevision===record.revision-1&&request.calendarContext?.kind==='routine'&&(school||finishOnly||finishRoutine))
   owners.set(record.id,{pool,ids:new Set(record.historyIds)});
 }
 for(let i=tail?.h??0;i<history.length;i++){
  const h=history[i];
  if(h.type!=='slot-complete'||h.attemptId!==attemptId||state.cursor===h.cursor)continue;
  const owner=owners.get(h.operationId);
  if(!owner?.ids.has(h.id))continue;
  if(owner.p5){
   const {activityId,date,pool,slotId}=owner.p5;
   if(h.at?.date!==date||h.at?.slotId!==slotId||state.p5.used.has(activityId))continue;
   state.p5.used.add(activityId);state.p5.counts[pool]++;
  }else{
   state.cursor=h.cursor;state.pool=owner.pool;state.index=state.counts[owner.pool]++;
  }
 }
 return state;
}

// Calendar admission is not progression authorization. Evaluate the actual
// verified slot; whole-day labels are never proof that an activity finished.
const ordinaryIds=new Set(['early','lunch','noon','dinner','study1','study2','study3','private',
 'morning','afternoon','evening','festival-day','vacation-day']);
const formalKinds=new Set(['activity','exam','assembly','class-meeting','travel-day']);
const formalActivities=new Set(['parents','mock-gsat','mock-subject','formal-gsat','teachers-day','halloween',
 'christmas','sports','japan-visit','anniversary','english-song','field-trip','clubs','fair','graduation-trip-1',
 'graduation-trip-2','graduation-trip-3','graduation','university-fair','class-song']);
// Calendar scope and exact planner shape are separate proofs. Unknown, disputed
// or multiple overlapping activity owners retain the existing manual path.
// The game controller separately owns ceremony interaction and acknowledgement.
function safeFormalCalendarSlot(day,slot){
 if(!slot.protected&&!slot.activityIds.length&&['exam','assembly','class-meeting'].includes(slot.kind))
  return /^p[1-8]$/.test(slot.id)&&(slot.kind!=='exam'||day.exam===true);
 return slot.protected&&['activity','travel-day'].includes(slot.kind)&&slot.activityIds.length===1&&
  day.activities?.some(a=>a.id===slot.activityIds[0]&&formalActivities.has(a.kind));
}
export function ordinaryCalendarAdmission({day,slotId,category,dayRows=[],attemptId,formalCommand=false}){
 const index=day.slots.findIndex(s=>s.id===slotId),s=day.slots[index];
 if(!s)return 'unknown-slot';
 if(['H4','P6'].includes(category)||day.kind==='aftercare')return 'owned-week';
 if(!['TG','P1','P2','P3','P4','P5'].includes(category))return 'unknown-day';
 const formal=s.protected||s.activityIds.length||formalKinds.has(s.kind);
 if(formal&&!(formalCommand&&['TG','P4','P5'].includes(category)&&safeFormalCalendarSlot(day,s)))return 'formal-slot';
 if(day.annualBoundary&&index===day.slots.length-1)return 'annual-boundary';
 if(!formal&&s.kind!=='period'&&(!ordinaryIds.has(s.id)||s.kind!==s.id))return 'unknown-slot';
 // Grant only where all earlier scheduled activities actually left their slot
 // receipt. Future activities do not occupy this slot and remain planner stops.
 for(const earlier of day.slots.slice(0,index))if(earlier.activityIds.length&&
    !dayRows.some(h=>h.type==='slot-complete'&&h.at.date===day.date&&h.at.slotId===earlier.id&&
     h.attemptId===attemptId&&earlier.activityIds.every(id=>h.data?.activityIds?.includes(id))))return 'activity-receipt';
 return null;
}
export function ordinarySpecialPool({day,slotId,category,poolRef,zeroLine}){
 if(zeroLine)return null; // retain the saved special zero text without a second line
 if(category==='P4'&&poolRef==='parents'&&day.kind==='weekend'&&['afternoon','evening'].includes(slotId))
  return 'holiday-'+slotId;
 if(category==='P4'&&['mock-gsat','mock-subject'].includes(poolRef)&&schoolKinds.has(day.kind)&&slotId==='private'&&!day.exam)
  return 'weekday';
 return null; // P2/P3/P5 outside approved dedicated windows use no pool.
}
export function ordinaryCommand({next,position,plan,day,boundary,slotComplete,consumed,sameDay}){
 const request=next?.request,ops=request?.operations,op=ops?.[0];
 if(next?.status!=='action'||next.automaticP||next.automaticTG||next.weekly||next.settlement||
    plan.validation!=='fixed-calendar-v2'||plan.vacation||request?.calendarContext?.kind!=='routine'||!ops)return null;
 const s=day.slots.find(s=>s.id===position.slotId);
 if(!s||!op)return null;
 if(s.protected||s.activityIds.length||formalKinds.has(s.kind)){
  // A completed P4/P5 story can share a protected slot. This does not
  // consume its still-required campus operation; the planner proves it.
  if(!safeFormalCalendarSlot(day,s))return null;
  if(ops.length===1&&Object.keys(op).length===2&&op.type==='school-action'&&op.activity==='automatic'&&
     next.activities?.length===1&&next.activities[0]==='automatic'&&!slotComplete&&(sameDay||boundary))
   return {kind:'formal',request};
  if(ops.length===1&&Object.keys(op).length===3&&op.type==='advance-time'&&op.steps===1&&
     op.planId===plan.id&&slotComplete&&sameDay&&!boundary)return {kind:'formal',request};
  return null;
 }
 if(op.type==='school-action'&&ops.length===1&&neutral.has(op.activity)&&!slotComplete&&
    (sameDay||boundary))return {kind:'routine',request};
 // The pre-camp calendar sometimes offers this exact finish-only sequence
 // before its separate, mandatory transition-school-year action.
 if(day.kind==='long-vacation'&&s.id==='vacation-day'&&!slotComplete&&boundary&&
    ops.length===2&&op.type==='campus'&&op.activity==='rest'&&
    ops[1].type==='finish-slot'&&ops[1].completedActivityIds?.length===0)return {kind:'finish',request};
 if(op.type==='finish-slot'&&ops.length===1&&consumed&&!slotComplete&&
    op.completedActivityIds?.length===0)return {kind:'finish',request};
 if(ops.length===1&&op.type==='advance-time'&&op.steps===1&&op.planId===plan.id&&
    slotComplete&&sameDay&&!boundary)return {kind:'advance',request};
 return null;
}
