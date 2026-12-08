// Formal 19-B selection. The legacy event-selection and K weights are intentionally not used.
export const TG_DAILY_WEIGHTS=Object.freeze([10,15,25,30,15,5]);
export function drawTgTarget(rng){
 let n=rng.integer(1,100);
 return TG_DAILY_WEIGHTS.findIndex(weight=>(n-=weight)<=0);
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
export function planTgDraw(rng,{hasTWindow,candidates,slots}){
 slots=tgSlotOrder(slots);
 const target=drawTgTarget(rng),categories=drawTgCategories(rng,target,hasTWindow);
 const ordered=[...candidates].sort((a,b)=>a.storyId<b.storyId?-1:a.storyId>b.storyId?1:0);
 if(new Set(ordered.map(c=>c.storyId)).size!==ordered.length)throw new RangeError('Duplicate formal T/G candidate');
 const selected=[],used=new Set();
 let next=0,nightUsed=false;
 for(const [position,type] of categories.entries()){
  const findSlot=c=>slots.findIndex((s,i)=>i>=next&&c.slotIds.includes(s.id)&&!(nightUsed&&s.nightStudy));
  const pool=ordered.filter(c=>c.type===type&&!used.has(c.storyId)&&findSlot(c)>=0);
  if(!pool.length)continue;
  const storyIndex=rng.integer(0,pool.length-1),picked=pool[storyIndex],index=findSlot(picked),slot=slots[index];
  const bindings=picked.bindingsBySlot?.[slot.id]??[picked.bindings];
  const bindingIndex=bindings.length===1?0:rng.integer(0,bindings.length-1);
  selected.push({position,type,storyId:picked.storyId,slotId:slot.id,
   poolSize:pool.length,storyIndex,bindingCount:bindings.length,bindingIndex,bindings:structuredClone(bindings[bindingIndex])});
  used.add(picked.storyId);
  next=index+1;
  nightUsed||=!!slot.nightStudy;
 }
 return {target,categories,selected};
}
