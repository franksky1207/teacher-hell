/** Read-only projections of player-facing values. Never store rounded values. */
import {ABILITY_NAMES,STATE_NAMES} from './panel.js';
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
