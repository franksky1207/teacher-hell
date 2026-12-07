/** Engineering-only definitions: no official story coverage claim. */
import { foundationScenario } from './scenarios.js';
import { startSchoolCareer } from '../../src/runtime/transactions.js';
import { runtimeOf, restoreWorldState } from '../../src/runtime/model.js';
import { positionFor,cursorFor,latestPreparedSemester,THREE_YEAR } from '../../src/calendar/calendar.js';
import { startEvolution } from '../../src/evolution/time.js';
import { startSettlement } from '../../src/changes/settlement.js';
export function eventWorld(seed=74,date=null,slot=null,career=null){
 const f=foundationScenario(seed);f.events=[];f.enrollments=[];
 // Engineering fixtures from the retired v1 format are upgraded only in memory; production saves still reject v1.
 const validCareer=career?.version===1&&career.mode===THREE_YEAR?{version:2,mode:THREE_YEAR,difficulty:career.difficulty,backgroundSeed:(75^0x54325032)>>>0}:career??{version:2,mode:THREE_YEAR,difficulty:'normal',backgroundSeed:(75^0x54325032)>>>0};
 const w=startSchoolCareer(f,{startYear:2026,subject:'國文',seed:75,career:validCareer});
 if(date){
 const plan=runtimeOf(w).plan;
 const p=positionFor(date,slot??'early',2026,undefined,plan.calendarVersion);w.position=p;runtimeOf(w).plan.cursor=cursorFor(date,p.slotId,2026,plan.calendarVersion);
 const n=w.numeric.evolution.world;n.player.year=p.serviceYear;w.numeric=startSettlement(startEvolution(n,{seed:44,date,schoolYearId:p.schoolYearId,openingId:p.openingId}),{seed:45,attemptId:w.identity.attemptId});}
 return restoreWorldState(w);
}
export function definition(id='test:one',overrides={}){
 return {id,topicId:'E01-01',type:'direct',content:{status:'engineering-test',version:'engineering-v1',resourceId:'test-only:'+id},
 coreCodes:['1-2','1-3','1-4'],additionalCodes:['3-1','3-2','3-3'],weights:Array(6).fill(1/6),directions:Array(6).fill(1),
 eligibility:{people:['student'],dayKinds:[],slotIds:[],from:null,until:null,facts:[],history:[],numeric:[],enrollment:null},
 repetition:{cooldownDays:2,exclusionGroups:[],sameFact:true,reason:'Engineering-only two-day repeat spacing'},...overrides};
}
export const binding=d=>({definitionId:d.id,sources:Array(6).fill('participant'),valence:'neutral'});
export const draw=(definitions=[definition()])=>({type:'draw-events',definitions,bindings:definitions.map(binding),engineering:true});
