/** Selection policy for already-legal T/G casts; never creates people or writes history. */
import {assessmentCalendar,semester,yearData} from "../calendar/calendar.r-2e067b9b1711157f.js";

const summer=yearData(2028).summerCamp;
const autumnEnd=semester('2028:autumn').end;
const winter=yearData(2029).winterCamp;
const graduation=assessmentCalendar('2029:spring',3).ceremonyDate;

/** A priority tier cannot make a non-T/G day eligible. */
export function tgZeroExposureChance(date){
 if(date>=summer&&date<=autumnEnd)return .5;
 if(date>=winter&&date<graduation)return 1;
 return 0;
}

export function tgExposureFactor(maximum,count){
 if(!Number.isSafeInteger(maximum)||!Number.isSafeInteger(count)||count<0||count>maximum)
  throw new RangeError('Invalid formal T/G exposure counts');
 return 1+Math.min(1,(maximum-count)/10);
}

export function tgDirectionScore(values,reverse,direction){
 if(values.length!==4||reverse.length!==4||reverse.some(v=>typeof v!=='boolean')||
   values.some(x=>!Number.isFinite(x)||x<0||x>100)||![-1,1].includes(direction))
  throw new RangeError('Invalid formal T/G four-code cast input');
 const mean=values.reduce((sum,x,i)=>sum+(reverse[i]?100-x:x),0)/4;
 return direction===1?mean:100-mean;
}

export function tgStudentCastWeight(directionScore,exposureFactor){
 if(!Number.isFinite(directionScore)||directionScore<0||directionScore>100||
   !Number.isFinite(exposureFactor)||exposureFactor<1||exposureFactor>2)
  throw new RangeError('Invalid formal T/G student cast weight');
 return (10+directionScore)*exposureFactor;
}

export function tgStoryExposureWeight(casts,studentSlots,exposureFactor){
 let weight=1;
 for(const cast of casts)for(const key of studentSlots)
  if(Object.hasOwn(cast,key))weight=Math.max(weight,exposureFactor(cast[key]));
 return weight;
}

/** Project full legal tuples onto one role at a time so a candidate person
 * never gets extra tickets from the number of compatible remaining tuples. */
export function tgCastOptions(casts,slot){
 return [...new Set(casts.map(cast=>cast[slot]))].sort();
}

export function tgZeroExposureCandidates(stories,excludedIds,getExposureCount){
 const available=new Map();
 for(const story of stories){
  const seen=new Set();
  for(const cast of story.casts)for(const key of story.studentSlots){
   const id=cast[key];
   if(typeof id!=='string'||excludedIds.has(id)||seen.has(id)||getExposureCount(id)!==0)continue;
   seen.add(id);
   if(!available.has(id))available.set(id,[]);
   available.get(id).push(story);
  }
 }
 return available;
}

/** Replayable compact receipt; stores the chosen interval, not the full
 * candidate list or anyone's hidden four-code values. */
export function tgDrawWeighted(rng,options,weightFor,receipts){
 if(!options.length)throw new RangeError('No formal T/G options for a weighted draw');
 if(options.length===1)return {value:options[0],index:0};
 const weights=options.map(weightFor);
 if(weights.some(w=>!Number.isFinite(w)||w<=0))throw new RangeError('Invalid formal T/G exposure weight');
 const total=weights.reduce((sum,w)=>sum+w,0);
 if(!Number.isFinite(total))throw new RangeError('Overflowing formal T/G exposure weight');
 const needle=rng.next()*total;
 let lower=0;
 for(const [index,weight] of weights.entries()){
  const upper=lower+weight;
  if(needle<upper&&(upper>lower)){
   receipts.push({total,lower,upper});
   return {value:options[index],index};
  }
  lower=upper;
 }
 throw new RangeError('Formal T/G draw outside the recorded interval');
}

export function tgVerifyWeighted(rng,{total,lower,upper}){
 if(![total,lower,upper].every(Number.isFinite)||!(0<=lower&&lower<upper&&upper<=total))return false;
 const needle=rng.next()*total;
 return lower<=needle&&needle<upper;
}
