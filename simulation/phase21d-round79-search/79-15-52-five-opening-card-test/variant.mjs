import assert from 'node:assert/strict';
import {copyFileSync,readFileSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {sha} from '../engine.mjs';
export function experimentModel(model){
 const original=readFileSync(model.path,'utf8');
 assert.equal(sha(original),'81bbe9b6a73d53245206bad91bec3e8d324a0bfb0691b9adf2893a4927c532ac');
 let code=original;
 const replace=(from,to)=>{assert.equal(code.split(from).length,2,from);code=code.replace(from,to);};
 replace('const covered=coverage.reduce',`export const saturdaySchedule=buildSchedule(dates,yearData(2028,SENIOR_CALENDAR_VERSION).summerCamp,yearData(2029,SENIOR_CALENDAR_VERSION).winterFinal);
 const cardDates=new Map(saturdaySchedule.planned.filter(d=>d.active).map(d=>[d.date,d.term]));
 const covered=coverage.reduce`);
 replace('let processedDays=0',`const saturdayIssued=new Set();
 const saturday={reached:0,granted:0,blockedAtCap:0,byTerm:{},usedAllAttempts:0,usedSeniorAutumnAllAttempts:0,failuresInventory:Array(21).fill(0)};
 let processedDays=0`);
 replace('cards:structuredClone(cards)\n });','cards:structuredClone(cards),saturdayIssued:[...saturdayIssued]\n });');
 replace('failedDates.push({date,semester:checkpoint.label,attempt:retryCount,phase,zeroStates});',`if(checkpoint.label===cardTerm)saturday.failuresInventory[cards.count]++;
  failedDates.push({date,semester:checkpoint.label,attempt:retryCount,phase,zeroStates});`);
 replace('Object.assign(cards,structuredClone(checkpoint.cards));','Object.assign(cards,structuredClone(checkpoint.cards));\n  saturdayIssued.clear();for(const date of checkpoint.saturdayIssued)saturdayIssued.add(date);');
 replace('  if(d.eligible){\n   const daily=',`  // Before any T/G/P action of the first morning slot; no RNG or state recovery.
  const award=grant(cards,saturdayIssued,d.date,checkpoint.label,cardDates);
  if(award!==null){
   saturday.reached++;
   saturday.granted+=award;
   saturday.blockedAtCap+=cardsPerVisit-award;
   const termStats=saturday.byTerm[checkpoint.label]??={reached:0,granted:0,blockedAtCap:0};
   termStats.reached++;termStats.granted+=award;termStats.blockedAtCap+=cardsPerVisit-award;
  }
  if(d.eligible){
   const daily=`);
 replace('  chooseRescue(cards,states,{dayLegal:cardDayLegal,strategy});',`  const beforeCardUse=cards.used;
  chooseRescue(cards,states,{dayLegal:cardDayLegal,strategy});
  saturday.usedAllAttempts+=cards.used-beforeCardUse;
  if(checkpoint.label===cardTerm)saturday.usedSeniorAutumnAllAttempts+=cards.used-beforeCardUse;`);
 replace('  counts,flags,actorEffects:',`  saturday:{...saturday,usedRetainedTimeline:cards.used,scheduledVisitsRetained:saturdayIssued.size},
  counts,flags,actorEffects:`);
 code="import {buildSchedule,grant,cardsPerVisit,term as cardTerm} from './saturday-policy.mjs';\n"+code;
 copyFileSync(new URL('./policy.mjs',import.meta.url),join(model.temp,'simulation','saturday-policy.mjs'));
 const path=join(model.temp,'simulation','saturday-numeric-model.mjs');
 writeFileSync(path,code);
 return {...model,path,experimentSha:sha(code)};
}
