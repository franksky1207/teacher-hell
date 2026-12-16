import {allocationPlan} from "./tg-slot-allocation.r-765fbbb31b9ab45a.js";
import {tgCastOptions,tgDrawWeighted,tgStoryExposureWeight,tgZeroExposureCandidates} from "./tg-exposure-selection.r-2e067b9b1711157f.js";
// Formal 19-B selection. The legacy event-selection and K weights are intentionally not used.
export const TG_DAILY_WEIGHTS=Object.freeze([10,15,25,30,15,5]);
export const TG_DAILY_WEIGHTS_21D=Object.freeze([9,15,25,31,15,5]);
export function drawTgTarget(rng,balanced=false){
 let n=rng.integer(1,100);
 return (balanced?TG_DAILY_WEIGHTS_21D:TG_DAILY_WEIGHTS).findIndex(weight=>(n-=weight)<=0);
}
export function drawTgCategories(rng,count,hasTWindow){
 return Array.from({length:count},(_,i)=>!hasTWindow?'G':i<2||rng.chance(.5)?'T':'G');
}
/**
 * Candidates are unique stories, not individual cast combinations or slots.
 * Sort once so stable input order/metadata enumeration cannot change a draw.
 * Schedule chronologically; an unfilled position is not rerolled as another class.
 */
export function tgSlotOrder(slots){return slots.map(s=>({...s,nightStudy:s.nightStudy??/^study[1-3]$/.test(s.id)}));}
/** Formal inputs are supplied from one read-only world snapshot. The date and
 * role prefilter remains the existing eligibility engine, not a second pool. */
export function planTgDraw(rng,{hasTWindow,candidates,slots,casting,balanced=false}){
 slots=tgSlotOrder(slots);
 const target=drawTgTarget(rng,balanced),categories=drawTgCategories(rng,target,hasTWindow);
 const ordered=[...candidates].sort((a,b)=>a.storyId.localeCompare(b.storyId));
 if(new Set(ordered.map(c=>c.storyId)).size!==ordered.length)throw new RangeError('Duplicate formal T/G candidate');
 const selected=[],used=new Set(),pending=new Set(casting.reservedStudentIds);
 let next=0,nightUsed=false;
 for(const [position,type] of categories.entries()){
  const pool=[];
  for(const candidate of ordered){
   if(candidate.type!==type||used.has(candidate.storyId))continue;
   const carriers=slots.flatMap((slot,index)=>{
    if(index<next||nightUsed&&slot.nightStudy||!candidate.slotIds.includes(slot.id))return [];
    const casts=candidate.bindingsBySlot[slot.id];
    return casts?.length?[{slot,index,casts}]:[];
   });
   if(!carriers.length)continue;
   // Formal eligibility shares one frozen tuple list across slots. Keep the
   // ordered union for callers supplying distinct lists per carrier.
   const first=carriers[0].casts;
   const casts=carriers.every(c=>c.casts===first)?first:[...new Set(carriers.map(c=>c.casts))].flat();
   pool.push({...candidate,carriers,casts});
  }
  if(!pool.length)continue;
  const receipts=[],priority=casting.priorityChance;
  const zero=priority===0?new Map():tgZeroExposureCandidates(pool,pending,casting.count);
  const priorityChecked=zero.size>0;
  const priorityStudent=priorityChecked&&rng.chance(priority)
   ?tgDrawWeighted(rng,[...zero.keys()].sort(),()=>1,receipts).value:null;
  const storyPool=priorityStudent===null?pool:zero.get(priorityStudent);
  const {value:picked}=tgDrawWeighted(rng,storyPool,
   candidate=>tgStoryExposureWeight(candidate.casts,candidate.studentSlots,casting.factor),receipts);
  const carrier=picked.carriers.find(({casts})=>priorityStudent===null||casts.some(
   row=>picked.studentSlots.some(key=>row[key]===priorityStudent)));
  let casts=carrier.casts;
  if(priorityStudent!==null)casts=casts.filter(row=>picked.studentSlots.some(key=>row[key]===priorityStudent));
  const bindings={};
  for(const key of Object.keys(casts[0]).sort((a,b)=>Number(picked.studentSlots.includes(b))-Number(picked.studentSlots.includes(a))||a.localeCompare(b))){
   const options=tgCastOptions(casts,key);
   const {value:id}=tgDrawWeighted(rng,options,value=>casting.roleWeight(picked,key,value),receipts);
   bindings[key]=id;
   casts=casts.filter(row=>row[key]===id);
  }
  for(const key of picked.studentSlots)pending.add(bindings[key]);
  selected.push({position,type,storyId:picked.storyId,slotId:carrier.slot.id,bindings,
   priorityChecked,priorityStudent,weightedReceipts:receipts});
  used.add(picked.storyId);
  next=carrier.index+1;
  nightUsed||=!!carrier.slot.nightStudy;
 }
 return {target,categories,selected};
}

export function planTgDrawFullDay(rng,{hasTWindow,candidates,slots,casting,balanced=false}){
 slots=tgSlotOrder(slots);
 const target=drawTgTarget(rng,balanced),categories=drawTgCategories(rng,target,hasTWindow);
 const ordered=[...candidates].sort((a,b)=>a.storyId.localeCompare(b.storyId));
 if(new Set(ordered.map(c=>c.storyId)).size!==ordered.length)throw new RangeError('Duplicate formal T/G candidate');
 const provisional=[],unfilled=[],used=new Set(),pending=new Set(casting.reservedStudentIds);

 for(const [position,type] of categories.entries()){
  const pool=[];
  for(const candidate of ordered){
   if(candidate.type!==type||used.has(candidate.storyId))continue;
   const carriers=slots.flatMap((slot,index)=>{
    if(slot.protected||!candidate.slotIds.includes(slot.id))return [];
    const casts=candidate.bindingsBySlot[slot.id];
    return casts?.length?[{slot,index,casts}]:[];
   });
   if(!carriers.length)continue;
   // Formal eligibility shares one frozen tuple list across slots. Keep the
   // ordered union for callers supplying distinct lists per carrier.
   const first=carriers[0].casts;
   const signature=r=>JSON.stringify(Object.keys(r).sort().map(k=>[k,r[k]]));
   const casts=carriers.every(c=>c.casts===first)?first:[...new Map(carriers.flatMap(c=>c.casts).map(row=>[signature(row),row])).values()];
   pool.push({...candidate,carriers,casts});
  }
  if(!pool.length){unfilled.push({position,type,reason:'no-candidate'});continue;}
  const receipts=[],priority=casting.priorityChance;
  const zero=priority===0?new Map():tgZeroExposureCandidates(pool,pending,casting.count);
  const priorityChecked=zero.size>0;
  const priorityStudent=priorityChecked&&rng.chance(priority)
   ?tgDrawWeighted(rng,[...zero.keys()].sort(),()=>1,receipts).value:null;
  const storyPool=priorityStudent===null?pool:zero.get(priorityStudent);
  const {value:picked}=tgDrawWeighted(rng,storyPool,
   candidate=>tgStoryExposureWeight(candidate.casts,candidate.studentSlots,casting.factor),receipts);
  let casts=picked.casts;
  if(priorityStudent!==null)casts=casts.filter(row=>picked.studentSlots.some(key=>row[key]===priorityStudent));
  const bindings={};
  for(const key of Object.keys(casts[0]).sort((a,b)=>Number(picked.studentSlots.includes(b))-Number(picked.studentSlots.includes(a))||a.localeCompare(b))){
   const options=tgCastOptions(casts,key);
   const {value:id}=tgDrawWeighted(rng,options,value=>casting.roleWeight(picked,key,value),receipts);
   bindings[key]=id;
   casts=casts.filter(row=>row[key]===id);
  }
  for(const key of picked.studentSlots)pending.add(bindings[key]);
  const legalSlotIds=picked.carriers.filter(c=>c.casts.some(row=>Object.keys(row).length===Object.keys(bindings).length&&Object.keys(bindings).every(k=>bindings[k]===row[k]))).map(c=>c.slot.id);
  if(!legalSlotIds.length)throw new RangeError('selected cast has no carrier');
  provisional.push({position,type,storyId:picked.storyId,legalSlotIds,bindings,
   priorityChecked,priorityStudent,weightedReceipts:receipts});
  used.add(picked.storyId);

 }
 const plan=allocationPlan(provisional,slots);
 const rank=plan.total===1?0:rng.integer(0,plan.total-1);
 const selected=plan.at(rank).map(({pickIndex,slotId})=>{
  const {legalSlotIds,...pick}=provisional[pickIndex];
  return {...pick,slotId};
 });
 const selectedPositions=new Set(selected.map(s=>s.position));
 for(const pick of provisional)if(!selectedPositions.has(pick.position))
  unfilled.push({position:pick.position,type:pick.type,reason:'maximal-allocation-capacity'});
 return {target,categories,provisional,selected,allocation:{rank,total:plan.total},unfilled:unfilled.sort((a,b)=>a.position-b.position)};
}
