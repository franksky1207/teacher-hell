/** Small formal calendar/teacher projection; no authority and no world copy. */
import {isDirectCareer,isIntegratedDirectCareer} from './phase20-rules.js';
import {teacherDisplayName} from './teacher-profile.js';
import {isFormal,teacherTenure} from './schedule.js';
import {careerResult} from './career.js';
import {runtimeOf} from './model.js';
import {gradeAt,careerYears,planMode} from '../calendar/calendar.js';

export function slotMenuWorld(w){
  const plan=runtimeOf(w).plan,p=w.position;
  if(!isFormal(plan))return undefined;
  return {prepared:isDirectCareer(w)&&!isIntegratedDirectCareer(w),completed:!!careerResult(w),
    maxYears:careerYears(planMode(plan)),subject:plan.subject??null,date:p.date,slotId:p.slotId,
    statisticsPeriodId:p.statisticsPeriodId,grade:gradeAt(p.date,plan.startYear),
    serviceYear:p.serviceYear,tenure:teacherTenure(w),teacherName:teacherDisplayName(w)};
}
