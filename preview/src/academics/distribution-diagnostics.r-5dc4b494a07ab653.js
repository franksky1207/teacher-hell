import {distributionCandidateScore} from "./distribution-score.r-5dc4b494a07ab653.js";

/** Diagnostic projection; never adds seats or changes the settlement. */
export function distributionCapacityAudit({candidates,publication,preferences,outcomes,seats}){
 if(!publication||!preferences||!outcomes||!seats)return null;
 const totalOpen=Object.values(seats).reduce((a,b)=>a+b,0);
 const filled=new Map();
 for(const o of outcomes)if(o.status==='offered')filled.set(o.programmeId,(filled.get(o.programmeId)??0)+1);
 const candidatesById=new Map(candidates.map(p=>[p.personId,p]));
 const submitted=new Map(preferences.map(p=>[p.personId,p.preferences]));
 const cases={occupiedChoices:0,unlistedVacancies:0,noEligibleProgramme:0};
 for(const o of outcomes){
  if(o.status==='offered')continue;
  const p=candidatesById.get(o.personId);
  const valid=Object.keys(seats).filter(id=>distributionCandidateScore(id,{...p,ast:publication[o.personId]}));
  if(!valid.length){cases.noEligibleProgramme++;continue;}
  const choices=submitted.get(o.personId)??[];
  if(valid.some(id=>!choices.includes(id)&&seats[id]>(filled.get(id)??0)))cases.unlistedVacancies++;
  else if(valid.every(id=>seats[id]<=(filled.get(id)??0)))cases.occupiedChoices++;
 }
 const offered=outcomes.filter(o=>o.status==='offered').length;
 return {registeredCandidates:candidates.length,submitted:preferences.length,totalOpen,offered,vacant:totalOpen-offered,...cases};
}
