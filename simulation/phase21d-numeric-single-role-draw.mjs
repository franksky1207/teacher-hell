/** Fast integer-index T/G selector for the verified one-onsite-student,
 * complete-roster subset ONLY. The general qualification engine is NOT
 * replaced by this planner. Input candidates must already be legally filtered.
 *
 * Numeric person indices replace formal bindings. In this subset all forty
 * roster members are legal for the single role, hence a story has one shared
 * max-exposure factor; casting still follows the formal weighted policy.
 */
import {drawTgTarget,drawTgCategories} from '../src/runtime/tg-draw.js';
import {tgExposureFactor} from '../src/runtime/tg-exposure-selection.js';

const choose=(rng,weights)=>{
 if(weights.length===1)return 0;
 let total=0;for(const w of weights)total+=w;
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
   if(candidate.fullRoster!==true)throw new RangeError('Numeric single-student planner needs complete eligible roster');
   let slotIndex=-1;
   for(const index of candidate.slotIndices){
    if(index<next||nightUsed&&slots[index].nightStudy)continue;
    slotIndex=index;break;
   }
   if(slotIndex>=0)pool.push({candidate,slotIndex});
  }
  if(!pool.length)continue;
  const zero=[];
  if(priorityChance>0)for(let i=0;i<rosterLength;i++)
   if(exposure[i]===0&&!pending.has(i))zero.push(i);
  const priorityStudent=zero.length&&rng.chance(priorityChance)?zero[choose(rng,zero.map(()=>1))]:null;
  const story=pool[choose(rng,pool.map(()=>storyFactor))];
  const studentIndex=priorityStudent!==null?priorityStudent:choose(rng,studentWeights);
  pending.add(studentIndex);
  selected.push({position,type,storyId:story.candidate.storyId,slotIndex:story.slotIndex,studentIndex,
   priorityChecked:zero.length>0,priorityStudent});
  usedStory.add(story.candidate.storyId);
  next=story.slotIndex+1;nightUsed||=slots[story.slotIndex].nightStudy;
 }
 return {target,categories,selected};
}
