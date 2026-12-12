/** NPC decisions, not admission determinations. Only existing approved
 * programmes and already-published qualifications can inform a choice. */
import {AST_SUBJECTS} from './ast-score.js';
import {DISTRIBUTION_PROGRAMMES} from './distribution-programmes.generated.js';
import {distributionCandidateScore,distributionPrequalification} from './distribution-score.js';
export const SUMMER_STUDENT_CHOICE='mandatory-education-submission-v1';
const groupOf=id=>Number(id.match(/^group([1-8])-/)?.[1]);
function options(student,exams){
 const preference=id=>groupOf(id)===student.group?0:groupOf(id)===student.secondaryGroup?1:2;
 return Object.keys(DISTRIBUTION_PROGRAMMES)
  .filter(id=>distributionPrequalification(id,exams))
  .sort((a,b)=>preference(a)-preference(b)||a.localeCompare(b,'en'));
}
export function chooseJuneSubjects(student){
 const gsat=student.gsat;
 if(student.confirmed||student.graduationFlow!=='education'||!gsat?.registered||!gsat?.published)return null;
 const programmeIds=options(student,{gsat:{published:true,subjects:gsat.results},listening:student.listening});
 const preferred=programmeIds.filter(id=>[student.group,student.secondaryGroup].includes(groupOf(id)));
 const intended=preferred.length?preferred:programmeIds;
 const subjects=new Set(intended.flatMap(id=>DISTRIBUTION_PROGRAMMES[id].subjects.filter(x=>x.exam==='subject').map(x=>x.name)));
 return {programmeIds:intended,subjects:Object.keys(AST_SUBJECTS).filter(subject=>subjects.has(subject))};
}
export function chooseAugustPreferences(student,ast){
 const exams={gsat:student.gsat,listening:student.listening,ast};
 return options(student,exams).filter(id=>distributionCandidateScore(id,exams));
}
