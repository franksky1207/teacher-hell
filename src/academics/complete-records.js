/** New careers only. Historical receipts still replay their original rules. */
export const COMPLETE_RECORDS='complete-official-exam-records-v1';
export const COMPLETE_RECORDS_KEY='teacher-hell/complete-official-exam-records';
export const validMark=(value,max=100)=>Number.isFinite(value)&&value>=0&&value<=max;
export function completeSubjects(marks,subjects,valid=value=>validMark(value)){
 return !!marks&&Object.keys(marks).length===subjects.length&&
  new Set(subjects).size===subjects.length&&subjects.every(subject=>Object.hasOwn(marks,subject)&&valid(marks[subject],subject));
}
