import {EIGHT_CAMPUS_POLICY,campusCompetition,eightTarget,eightFitDistance} from "./campus-competition.r-5dc4b494a07ab653.js";
import {campusPreferenceKey,CAMPUS_TIER_FIT_POLICY,academicTargetTier,tierFitDistance} from "./campus-preferences.r-5dc4b494a07ab653.js";
/** NPC decisions, not admission determinations. Only existing approved
 * programmes and already-published qualifications can inform a choice. */
import {AST_SUBJECTS} from "./ast-score.r-5dc4b494a07ab653.js";
import {DISTRIBUTION_PROGRAMMES} from "./distribution-programmes.generated.r-5dc4b494a07ab653.js";
import {campusOffersForIntent,programmeById,distributionTemplateFor} from "./campus-admissions.r-5dc4b494a07ab653.js";
import {distributionCandidateScore,distributionPrequalification} from "./distribution-score.r-5dc4b494a07ab653.js";
export const SUMMER_STUDENT_CHOICE='mandatory-education-submission-v1';
const groupOf=id=>programmeById(id)?.group;
function options(student,exams,named=false,preferenceSeed=null,campusCompetitionPolicy=null){
 const preference=id=>groupOf(id)===student.group?0:groupOf(id)===student.secondaryGroup?1:2;
 const ids=named?campusOffersForIntent('university',student.group,student.secondaryGroup)
  .filter(p=>p.capacityByRoute.distribution>0).map(p=>p.id):Object.keys(DISTRIBUTION_PROGRAMMES);
 const legal=ids.filter(id=>distributionPrequalification(id,exams));
 const individual=named&&typeof preferenceSeed==='string';
 const key=new Map(individual?legal.map(id=>[id,campusPreferenceKey(preferenceSeed,student.personId,programmeById(id))]):[]);
 return legal.sort((a,b)=>preference(a)-preference(b)||(named?(campusCompetitionPolicy===EIGHT_CAMPUS_POLICY?campusCompetition(b).index-campusCompetition(a).index:programmeById(b).tier-programmeById(a).tier):0)||
  (individual?key.get(a)-key.get(b):0)||a.localeCompare(b,'en'));
}
export function chooseJuneSubjects(student,named=false,preferenceSeed=null,campusCompetitionPolicy=null){
 const gsat=student.gsat;
 if(student.confirmed||student.graduationFlow!=='education'||!gsat?.registered||!gsat?.published)return null;
 const programmeIds=options(student,{gsat:{published:true,subjects:gsat.results},listening:student.listening},named,preferenceSeed,campusCompetitionPolicy);
 const preferred=programmeIds.filter(id=>[student.group,student.secondaryGroup].includes(groupOf(id)));
 const intended=preferred.length?preferred:programmeIds;
 const subjects=new Set(intended.flatMap(id=>distributionTemplateFor(id).subjects.filter(x=>x.exam==='subject').map(x=>x.name)));
 return {programmeIds:intended,subjects:Object.keys(AST_SUBJECTS).filter(subject=>subjects.has(subject))};
}
export function chooseAugustPreferences(student,ast,named=false,preferenceSeed=null,tierFitPolicy=null,campusCompetitionPolicy=null){
 const eight=named&&campusCompetitionPolicy===EIGHT_CAMPUS_POLICY;
 const exams={gsat:student.gsat,listening:student.listening,ast,campusCompetitionPolicy};
 const sorted=options(student,exams,named,preferenceSeed,campusCompetitionPolicy);
 const eligible=sorted.flatMap((id,index)=>{
  const actual=distributionCandidateScore(id,exams);
  if(!actual)return [];
  const percent=100*actual.score/actual.vector.reduce((n,part)=>n+60*part.weight,0);
  return [{id,index,percent,distance:eight?eightFitDistance(campusCompetition(id).index,eightTarget(percent)):
   tierFitDistance(programmeById(id)?.tier,academicTargetTier(percent))}];
 });
 if(eight||named&&tierFitPolicy===CAMPUS_TIER_FIT_POLICY)
  eligible.sort((a,b)=>a.distance-b.distance||Number(groupOf(a.id)!==student.group)-Number(groupOf(b.id)!==student.group)||b.percent-a.percent||a.index-b.index);
 return eligible.map(row=>row.id);
}
