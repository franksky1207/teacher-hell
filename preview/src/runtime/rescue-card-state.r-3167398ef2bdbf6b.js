import {hasBalance21D} from "../player/phase21d-balance.r-5dc4b494a07ab653.js";
/** One versioned inventory for use, supply, and presentation. */
import {createId} from "../contracts/foundation.r-3167398ef2bdbf6b.js";
import {STATE_NAMES} from '../player/panel.js';
import {createRandom,restoreRandom} from '../numeric/random.js';
import {isIntegratedDirectCareer} from './phase20-rules.js';
import {aftercareWindow,runtimeCalendarDay} from "./aftercare-calendar.r-3167398ef2bdbf6b.js";

export const RESCUE_CARD_KEY='teacher-hell/rescue-cards';
export const RESCUE_CARD_LIMIT=20;
export const rescueCardInventory=world=>world.extensions[RESCUE_CARD_KEY]??null;
export const openingRescueCards=()=>({version:1,count:RESCUE_CARD_LIMIT,supply:{attempts:0,random:null,pending:null},pendingUse:null});
export const rescueCardReceiptId=(attempt,command)=>createId('effect',[attempt,command,'rescue-card-use']);
export const rescueCardEligibleStates=states=>states&&STATE_NAMES.every(k=>Number.isFinite(states[k])&&states[k]>0)?
 STATE_NAMES.filter(k=>states[k]<10):[];

// No own calendar: categorically exclude dates handled by a weekly driver.
export function rescueCardFinalSlot(world,{date,slotId}=world.position,cursor=null,order=null){
 if(!isIntegratedDirectCareer(world))return false;
 const day=runtimeCalendarDay(world,date,cursor,order),h4=aftercareWindow(world,date);
 return day.kind!=='long-vacation'&&day.kind!=='aftercare'&&
  !(h4&&date>=h4.startDate&&date<=h4.endDate)&&day.slots.at(-1)?.id===slotId;
}

const ANNUAL_RESCUE_DAYS=Object.freeze({'2027-07-19':2,'2028-07-24':3});
export function annualRescueDay(world,at=world.position,cursor=null,order=null){
 if(!hasBalance21D(world)||!Object.hasOwn(ANNUAL_RESCUE_DAYS,at.date)||!isIntegratedDirectCareer(world))return false;
 const day=runtimeCalendarDay(world,at.date,cursor,order);
 return day.kind==='summer-camp'&&day.grade===ANNUAL_RESCUE_DAYS[at.date]&&day.slots[0]?.id===at.slotId;
}
export function annualRescueAward(beforeCount){
 if(!Number.isInteger(beforeCount)||beforeCount<0||beforeCount>RESCUE_CARD_LIMIT)throw new RangeError('Invalid rescue balance');
 const granted=Number(beforeCount<RESCUE_CARD_LIMIT);
 return {beforeCount,afterCount:beforeCount+granted,granted};
}
export function lowestRescueState(states){
 return rescueCardEligibleStates(states).reduce((lowest,k)=>lowest===null||states[k]<states[lowest]?k:lowest,null);
}

export function rescueSupplyRoll(careerId,before,attempts){
 let seed=0x811c9dc5;
 for(const ch of 'rescue-supply-v1:'+careerId)seed=Math.imul(seed^ch.codePointAt(0),0x01000193);
 const rng=before===null?createRandom(seed>>>0):restoreRandom(before);
 const randomBefore=rng.snapshot(),success=rng.chance(0.2);
 return {randomBefore,randomAfter:rng.snapshot(),success,rotation:attempts%10+1};
}
