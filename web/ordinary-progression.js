import {p5TransitionCounts,p5TransitionMarker} from './p5-transition.js';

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
