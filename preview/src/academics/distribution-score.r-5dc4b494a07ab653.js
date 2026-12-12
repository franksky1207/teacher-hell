import {EIGHT_CAMPUS_POLICY,campusCompetition,eightCompetitionRules} from "./campus-competition.r-5dc4b494a07ab653.js";
/** Approved 21-E course weights and qualification thresholds. No offer or
 * preference is synthesized here; the admission adapter owns evidence and seats. */
import {distributionTemplateFor,programmeById} from "./campus-admissions.r-5dc4b494a07ab653.js";
const integer=(n,max)=>Number.isInteger(n)&&n>=0&&n<=max;
const within=(n,max)=>Number.isFinite(n)&&n>=0&&n<=max;
const passGrade=(results,subject,min)=>{
 const value=results[subject]?.grade15;
 return integer(value,15)&&value>=min;
};
export function distributionPrequalification(programmeId,{gsat,listening}={}){
 const p=distributionTemplateFor(programmeId);
 if(!p||p.route!=='general-distribution'||p.requiresPractical!==false||!gsat?.published)return null;
 const r=p.requirements,parts=gsat.subjects;
 if(!parts)return null;
 if(!Object.entries(r.gsat15All??{}).every(([s,n])=>passGrade(parts,s,n))||
  r.gsat15Any&&!Object.entries(r.gsat15Any).some(([s,n])=>passGrade(parts,s,n)))return null;
 // Original medical English listening qualification remains in force.
 const listeningLevels=programmeById(programmeId)?.group===8?['A','B']:r.listeningLevels;
 if(listeningLevels&&(!listening?.published||!listeningLevels.includes(listening.level)))return null;
 if(!p.subjects.filter(s=>s.exam==='gsat').every(({name})=>{
  const mark=parts[name];
  return mark&&['present','absent'].includes(mark.status)&&integer(mark.grade60,60)&&within(mark.raw,mark.rawMax)&&
   (mark.status!=='absent'||mark.grade60===0&&mark.raw===0);
 }))return null;
 return p;
}
export function distributionCandidateScore(programmeId,{gsat,ast,listening,campusCompetitionPolicy}={}){
 const p=distributionPrequalification(programmeId,{gsat,listening});
 if(!p||!ast?.published||!ast.subjects)return null;
 const parts=gsat.subjects,vector=[];
 for(const {exam,name,weight} of p.subjects){
  const mark=(exam==='gsat'?parts:ast.subjects)[name],grade=exam==='gsat'?mark?.grade60:mark?.grade;
  if(!mark||!['present','absent'].includes(mark.status)||!integer(grade,60)||
   !within(mark.raw,exam==='gsat'?mark.rawMax:100)||mark.status==='absent'&&(grade!==0||mark.raw!==0))return null;
  vector.push({exam,name,weight,grade,raw:mark.raw});
 }
 const unweighted=vector.reduce((n,x)=>n+x.grade,0);
 if(unweighted<=p.minimumRegistration.minimum)return null;
 const score=vector.reduce((n,x)=>n+x.weight*x.grade,0);
 const campus=campusCompetitionPolicy===EIGHT_CAMPUS_POLICY?campusCompetition(programmeId):null;
 if(campus&&score*100<vector.reduce((n,x)=>n+x.weight*60,0)*eightCompetitionRules(campus.level).distributionFloor)return null;
 return {programmeId,unweighted,score,vector};
}
