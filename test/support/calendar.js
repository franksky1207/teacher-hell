/** Explicit synthetic school catalogue and late-date baselines. No lifecycle/gameplay claim. */
import { foundationScenario } from './scenarios.js';
import { startCalendarWorld,prepareWorldOperation,startThreeYearSchoolCareer } from '../../src/runtime/transactions.js';
import { runtimeOf,restoreWorldState } from '../../src/runtime/model.js';
import { createRandom } from '../../src/numeric/random.js';
import { startEvolution } from '../../src/evolution/time.js';
import { startSettlement } from '../../src/changes/settlement.js';
import { calendarDay,gradeAt,positionFor,cursorFor,teachingTerm,latestPreparedSemester,yearData } from '../../src/calendar/calendar.js';
import { request } from './runtime.js';
export function calendarWorld(seed=31){const f=foundationScenario(seed);f.events=[];return startCalendarWorld(f,{startYear:2026,subject:'國文',seed});}
export function advanceRequest(w,tag='advance'){const p=runtimeOf(w).plan,day=calendarDay(w.position.date,gradeAt(w.position.date,p.startYear)),slot=day.slots.find(s=>s.id===w.position.slotId);return request(w,tag,[{type:'finish-slot',completedActivityIds:slot.activityIds},{type:'advance-time',planId:p.id,steps:1}]);}
export function atDate(date,slotId=null){
 const w=calendarWorld(),p=runtimeOf(w).plan;const day=calendarDay(date,gradeAt(date,2026)),position=positionFor(date,slotId??day.slots[0].id,2026);w.position=position;p.cursor=cursorFor(date,position.slotId,2026);
 const evolution=startEvolution(w.numeric.evolution.world,{seed:44,date,schoolYearId:position.schoolYearId,openingId:position.openingId});evolution.world.player.year=position.serviceYear;
 w.numeric=startSettlement(evolution,{seed:45,attemptId:w.identity.attemptId});return restoreWorldState(w);
}
export const advance=(w,tag)=>prepareWorldOperation(w,advanceRequest(w,tag)).world;

/** Actual T2 product opening; no invented runtime history or old students. */
export function experiencedOpening(difficulty='easy',seed=75){const f=foundationScenario(74);f.events=[];f.enrollments=[];return startThreeYearSchoolCareer(f,{taipeiDate:'2026-11-05',difficulty,subject:'國文',seed});}
