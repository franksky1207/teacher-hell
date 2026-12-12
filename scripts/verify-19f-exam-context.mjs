/** Lower-year published exam qualification, built from the academic owner. */
import {academicApply,academicAt} from '../test/support/senior-academic.js';
import {assessmentCalendar,semester} from '../src/calendar/calendar.js';
import {runtimeOf} from '../src/runtime/model.js';
import {addDays} from '../src/calendar/civil.js';

const termId='2026:autumn';
export function rankingQualificationWorld(root){
 const policy=assessmentCalendar(termId,1,runtimeOf(root).plan.calendarVersion);
 const exams=policy.exams.filter(x=>x.kind==='term-exam').slice(0,2);
 let w=academicApply(academicAt(root,semester(termId).start),[{type:'academic',action:'open',termId}],'19f-rank-open');
 for(const exam of exams)w=academicApply(academicAt(w,exam.dates.at(-1),'private'),[{type:'academic',action:'assess',termId,round:exam.round}],'19f-rank-real-assessment');
 const date=addDays(policy.examPublications.find(p=>p.round===exams.at(-1).round).date,1);
 return {w,date};
}
