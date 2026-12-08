/** Display-only projections; never alter or round persisted world values. */
import {yearData} from '../src/calendar/calendar.js';
import {dayNumber} from '../src/calendar/civil.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
const precision=name=>ABILITY_NAMES.includes(name)?1:0;
const units=(value,places)=>Math.round(value*10**places);
const formatUnits=(value,places)=>(value/10**places).toFixed(places);
export const displayPanelValue=(value,name)=>Number.isFinite(value)?formatUnits(units(value,precision(name)),precision(name)):'—';

export function comparePanelValues(name,before,after){
 const places=precision(name),start=displayPanelValue(before,name),end=displayPanelValue(after,name);
 if(!Number.isFinite(before)||!Number.isFinite(after))return {start,end,delta:'—',changed:false};
 const difference=units(after,places)-units(before,places);
 return {start,end,delta:(difference>0?'+':'')+formatUnits(difference,places),changed:difference!==0};
}

/** Only player-facing fields are projected; any hidden values stay in the world. */
export function visiblePanelChanges(before,after){
 return [...ABILITY_NAMES,...STATE_NAMES].flatMap(name=>{
  const {changed,...values}=comparePanelValues(name,before[name],after[name]);
  return changed?[{name,...values}]:[];
 });
}
export function periodLabel(date,day){
 if(day.term?.camp==='summer')return `暑輔第 ${Math.floor((dayNumber(date)-dayNumber(yearData(Number(date.slice(0,4))).summerCamp))/7)+1} 週`;
 if(day.term?.camp==='winter')return '寒輔第 1 週';
 if(day.week!==null&&day.term)return `${day.term.id.endsWith('autumn')?'上學期':'下學期'}・第 ${day.week} 週`;
 return day.kind==='spring-festival'?'春節':day.kind==='long-vacation'?'長假':day.holiday.length?day.holiday.map(h=>h.name).join('、'):'假期';
}
/** Current saved-calendar phase only; contains no marks or route guesses. */
export function scheduledPhase(day,slotId){
 const slot=day.slots.find(s=>s.id===slotId);if(!slot)return null;
 if(slot.kind==='exam')return slot.examKind==='graduation-exam'?'畢業考':`第${['一','二','三'][slot.examRound-1]}次段考`;
 const mock=day.activities.find(a=>a.kind.startsWith('mock-')&&slot.activityIds.includes(a.id));
 return mock?`${mock.family==='gsat'?'學測':'分科'}模考・${slotId==='morning'?'上午':'下午'}（不計入學期成績）`:null;
}
