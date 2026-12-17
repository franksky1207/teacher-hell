/** Scoped to the school's common written exams, not semester grades or external exams. */
export const MAIN_SUBJECT_EXAMS='main-subject-exams-v1';
export const NON_PAPER_COURSEWORK='non-paper-coursework-v1';
const paperSubjects=new Set(['國文','英文','數學','數學A','數學B','地理','歷史','公民','物理','化學','生物','地球科學']);
export const mainExamCourses=courses=>courses.filter(({subject})=>paperSubjects.has(subject));

// Official subject marks have one decimal place and credits are integers.
// Sum integer tenths before dividing; no display rounding enters the ranking.
export function mainExamAggregate(marks,courses){
 const credits=courses.reduce((n,c)=>n+c.credits,0);
 const weightedTenths=courses.reduce((n,c)=>n+Math.round(marks[c.subject]*10)*c.credits,0);
 return {average:credits?weightedTenths/(credits*10):null};
}
