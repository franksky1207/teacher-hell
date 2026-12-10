/** 21-A inventory contract. Later phases own supply RNG, rotation and presentation. */
import {createId} from '../contracts/foundation.js';
import {assertShape,STATE_NAMES} from '../player/panel.js';
import {isIntegratedDirectCareer} from './phase20-rules.js';
import {aftercareWindow,runtimeCalendarDay} from './aftercare-calendar.js';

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

export function validateRescueCardInventory(world,uses){
 const data=rescueCardInventory(world);
 if(!Object.hasOwn(world.extensions,RESCUE_CARD_KEY)){
  if(uses)throw new RangeError('Rescue card history requires an inventory');
  return;
 }
 assertShape(data,['version','count','supply','pendingUse']);
 assertShape(data.supply,['attempts','random','pending']);
 if(!isIntegratedDirectCareer(world)||data.version!==1||!Number.isInteger(data.count)||
  data.count<0||data.count>RESCUE_CARD_LIMIT||data.count!==RESCUE_CARD_LIMIT-uses||
  data.supply.attempts!==0||data.supply.random!==null||data.supply.pending!==null||data.pendingUse!==null)
  throw new RangeError('Invalid rescue card inventory or history balance');
}
