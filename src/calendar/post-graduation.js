/** Approved GAME dates only. Keep every post-career node off the ordinary
 * teacher schedule; use the independent 22-A / 22-D admission journal. */
import {freezeData} from './civil.js';
export const POST_GRADUATION_CALENDAR='tw-school-2029-post-graduation-v1';
export const FROZEN_TEACHER_END='2029-06-29';
export const AUGUST_PREFERENCE_WINDOW=freezeData({start:'2029-08-01',end:'2029-08-05'});
export const POST_GRADUATION_MILESTONES=freezeData([
 {id:'ast-sitting-1',kind:'exam',date:'2029-07-14',subjects:['物理','化學','數學甲','生物']},
 {id:'ast-sitting-2',kind:'exam',date:'2029-07-15',subjects:['歷史','地理','數學乙','公民與社會']},
 {id:'ast-score-release',kind:'publication',date:'2029-07-30'},
 {id:'distribution-preferences-close',kind:'preference',date:AUGUST_PREFERENCE_WINDOW.end,window:AUGUST_PREFERENCE_WINDOW},
 {id:'distribution-result-release',kind:'allocation',date:'2029-08-13'},
]);
export const AUGUST_RESULT_DAY=POST_GRADUATION_MILESTONES.at(-1).date;
export const inAugustPreferenceWindow=date=>typeof date==='string'&&/^2029-08-0[1-5]$/.test(date)&&
 date>=AUGUST_PREFERENCE_WINDOW.start&&date<=AUGUST_PREFERENCE_WINDOW.end;

export const VACANCY_PREFERENCE_WINDOW=freezeData({start:'2029-08-16',end:'2029-08-18'});
export const VACANCY_MILESTONES=freezeData([
 {id:'vacancy-preferences-close',kind:'backup',date:VACANCY_PREFERENCE_WINDOW.end,window:VACANCY_PREFERENCE_WINDOW},
 {id:'vacancy-result-release',kind:'backup',date:'2029-08-20'},
 {id:'vacancy-confirmation',kind:'backup',date:'2029-08-22'},
]);
export const inVacancyPreferenceWindow=date=>typeof date==='string'&&/^2029-08-1[6-8]$/.test(date);

export const FINAL_SCORE_MILESTONES=freezeData([
 {id:'final-score-release',kind:'allocation',date:VACANCY_MILESTONES.at(-1).date},
 {id:'final-score-confirmation',kind:'confirmation',date:VACANCY_MILESTONES.at(-1).date},
]);

export const FINAL_SCORE_ONE_SEAT_MILESTONES=freezeData([
 {id:'final-score-one-seat-release',kind:'allocation',date:FINAL_SCORE_MILESTONES.at(-1).date},
 {id:'final-score-one-seat-confirmation',kind:'confirmation',date:FINAL_SCORE_MILESTONES.at(-1).date},
]);

export const ORDINARY_FINAL_MILESTONES=freezeData([
 {id:'ordinary-final-preferences',kind:'preference',date:FINAL_SCORE_MILESTONES.at(-1).date},
 {id:'ordinary-final-release',kind:'allocation',date:FINAL_SCORE_MILESTONES.at(-1).date},
 {id:'ordinary-final-confirmation',kind:'confirmation',date:FINAL_SCORE_MILESTONES.at(-1).date},
]);
