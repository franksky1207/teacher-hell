/** Display-only projections; never alter or round persisted world values. */
import {yearData} from "../src/calendar/calendar.r-2e067b9b1711157f.js";
import {dayNumber} from '../src/calendar/civil.js';
export {comparePanelValues,displayPanelValue,visiblePanelChanges} from '../src/player/panel-display.js';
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
