/** Integer-only T/G weighted selection for officially legal, single-role
 * student:onsite (all roster eligible), npc:onsite (local scene token), and
 * player:onsite candidates. Does not invent eligibility or character scores.
 * Four-code direction is neutral (50) ONLY in this restricted simulation.
 */
import {drawTgTarget,drawTgCategories} from '../src/runtime/tg-draw.js';
import {tgExposureFactor} from '../src/runtime/tg-exposure-selection.js';

const choose=(rng,weights)=>{
 if(weights.length===1)return 0;
 let total=0;for(const w of weights)total+=w;
 if(!(total>0&&Number.isFinite(total)))throw new RangeError('Invalid numeric weighted pool');
 const needle=rng.next()*total;let lower=0;
 for(let i=0;i<weights.length;i++){
  const upper=lower+weights[i];
  if(needle<upper&&upper>lower)return i;
  lower=upper;
 }
 throw new Error('Numeric weighted selection escaped interval');
};
export function planNumericSingleStudentTg(rng,{hasTWindow,candidates,slots,exposure,priorityChance,reservedStudentIndices=[]}){
 if(!(exposure instanceof Uint16Array)||exposure.length!==40)throw new RangeError('Expected forty numeric exposure counters');
 if(!Number.isFinite(priorityChance)||priorityChance<0||priorityChance>1)throw new RangeError('Invalid zero exposure chance');
 const target=drawTgTarget(rng),categories=drawTgCategories(rng,target,hasTWindow);
 const selected=[],usedStory=new Set(),pending=new Set(reservedStudentIndices);
 const rosterLength=exposure.length;
 let maximum=0;for(let i=0;i<rosterLength;i++)maximum=Math.max(maximum,exposure[i]);
 const factors=new Float64Array(rosterLength);
 let storyFactor=1;
 for(let i=0;i<rosterLength;i++){
  factors[i]=tgExposureFactor(maximum,exposure[i]);
  storyFactor=Math.max(storyFactor,factors[i]);
 }
 const studentWeights=Array.from(factors,x=>60*x);
 let next=0,nightUsed=false;
 for(const [position,type] of categories.entries()){
  const pool=[];
  for(const candidate of candidates){
   if(candidate.type!==type||usedStory.has(candidate.storyId))continue;
   const roleKind=candidate.roleKind??'student';
   if(!['student','npc','player'].includes(roleKind)||
      roleKind==='student'&&candidate.fullRoster!==true)throw new RangeError('Unsupported numeric role shape');
   let slotIndex=-1;
   for(const index of candidate.slotIndices){
    if(index<next||nightUsed&&slots[index].nightStudy)continue;
    slotIndex=index;break;
   }
   if(slotIndex>=0)pool.push({candidate,slotIndex,roleKind});
  }
  if(!pool.length)continue;
  // Formal zero-exposure priority only exists when a story in THIS pool can
  // actually bind one of the zero-exposure students.
  const studentPool=pool.filter(row=>row.roleKind==='student');
  const zero=[];
  if(studentPool.length&&priorityChance>0)for(let i=0;i<rosterLength;i++)
   if(exposure[i]===0&&!pending.has(i))zero.push(i);
  const priorityStudent=zero.length&&rng.chance(priorityChance)?zero[choose(rng,zero.map(()=>1))]:null;
  const storyPool=priorityStudent===null?pool:studentPool;
  const story=storyPool[choose(rng,storyPool.map(row=>row.roleKind==='student'?storyFactor:1))];
  const studentIndex=story.roleKind!=='student'?null:
   priorityStudent!==null?priorityStudent:choose(rng,studentWeights);
  if(studentIndex!==null)pending.add(studentIndex);
  selected.push({position,type,storyId:story.candidate.storyId,slotIndex:story.slotIndex,
   studentIndex,roleKind:story.roleKind,priorityChecked:zero.length>0,priorityStudent});
  usedStory.add(story.candidate.storyId);
  next=story.slotIndex+1;nightUsed||=slots[story.slotIndex].nightStudy;
 }
 return {target,categories,selected};
}
