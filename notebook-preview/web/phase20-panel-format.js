/** UI precision only; the older receipt visibility predicate is part of v3 validation. */
import {ABILITY_NAMES,STATE_NAMES} from "../../preview/src/player/panel.js";
export const panelPrecision=name=>ABILITY_NAMES.includes(name)?2:STATE_NAMES.includes(name)?1:0;
const units=(n,precision)=>Math.round(n*10**precision);
const formatted=(n,precision)=>(n/10**precision).toFixed(precision);
export function displayPlayerValue(n,name){
 const precision=panelPrecision(name);
 return Number.isFinite(n)?formatted(units(n,precision),precision):'—';
}
export function playerValueComparison(name,before,after){
 const precision=panelPrecision(name);
 const start=displayPlayerValue(before,name),end=displayPlayerValue(after,name);
 if(start==='—'||end==='—') return {start,end,delta:'—',changed:false};
 const d=units(after,precision)-units(before,precision);
 return {start,end,delta:(d>0?'+':'')+formatted(d,precision),changed:d!==0};
}
export function playerPanelChanges(before,after){
 return [...ABILITY_NAMES,...STATE_NAMES].flatMap(name=>{
  const {changed,...values}=playerValueComparison(name,before?.[name],after?.[name]);
  return changed?[{name,...values}]:[];
 });
}
