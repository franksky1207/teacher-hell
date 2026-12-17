/** Research probe: an isolated entrance reducer check plus strictly validated
 * played V3 publication boundaries. No gameplay modification or save writes. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {calendarDay,SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {admissionCalendar} from '../src/calendar/admissions.js';
import {applyEntrance,publicEntrance,GENERAL_ENTRANCE_POLICY,STUDENT_FLOW_POLICY} from '../src/academics/admissions.js';
import {GSAT_JOURNAL_POLICY} from '../src/academics/gsat-journal.js';
import {GENERAL_HIGH_SCHOOL_PATHS,emptyAcademics,createLearner} from '../src/academics/learning.js';
import {createRandom} from '../src/numeric/random.js';
import {restoreSave,encodeSave} from '../src/storage/format.js';
import {readGrades,readRankings,academicState} from '../src/runtime/academics.js';
import {runtimeOf} from '../src/runtime/model.js';
import {projectClassSummary} from '../src/runtime/notebook-class-summary.js';

const nodes=admissionCalendar(2026,SENIOR_CALENDAR_VERSION);
const apply=(a,n,order)=>applyEntrance(a,{node:n.kind,nodeId:n.id,date:n.date,sourceOrder:order+1});
const a=emptyAcademics(2),rng=createRandom(45),id='research-student';
a.paths=GENERAL_HIGH_SCHOOL_PATHS;
a.students[id]=createLearner(rng,2,a.paths);
applyEntrance(a,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,
 people:[id],continuousIds:[id],seed:'p27-p28-audit',gsatPolicy:GSAT_JOURNAL_POLICY,studentFlowPolicy:STUDENT_FLOW_POLICY});
let secondListening;
for(const [index,n] of nodes.entries()){
 const before=structuredClone(a.entrance.students[id].listening);
 const r=apply(a,n,index);
 if(n.kind==='listening-exam'){
  assert.ok(Number.isFinite(a.entrance.students[id].listening.sealedScore));
  assert.equal(publicEntrance(a.entrance).students[id].listening.sealedScore,undefined);
 }
 if(n.kind==='listening-release'){
  assert.ok(['A','B','C','F'].includes(publicEntrance(a.entrance).students[id].listening.level));
 }
 if(n.kind==='listening-exam-second'){
  assert.deepEqual(a.entrance.students[id].listening,before);
  assert.ok(a.entrance.completed.some(c=>c.id===n.id));
  assert.throws(()=>apply(a,n,index),/duplicate/);
  secondListening={date:n.date,milestoneRecorded:true,visibleFirstExamStillSame:true,absenceAllocationInRuntime:true,
   newPaperSlots:calendarDay(n.date,3).activities.filter(x=>x.id===n.id).length,newScoreProduced:false};
  break;
 }
}
assert.ok(secondListening);
console.log(JSON.stringify({level:'isolated entrance reducer, not a V3/career',secondListening}));
const files=process.argv.slice(2),receipts=[];
for(const [position,path] of files.entries()){
 const raw=readFileSync(path,'utf8'),save=restoreSave(raw),world=save.world;
 assert.equal(encodeSave(save),raw);
 const state=academicState(world),term='2026:autumn';
 const record=state.terms[term].assessments.find(x=>x.round===1);
 assert.ok(record);
 const history=runtimeOf(world).history.filter(h=>h.type==='academic'&&h.data.input.action==='assess'&&h.data.input.termId===term&&h.data.input.round===1);
 assert.equal(history.length,1);
 const person=state.terms[term].rows[0].id,expected=position===0?0:1;
 const summary=projectClassSummary({world,academic:state,students:[],summer:null}).find(r=>r.key===term+':1');
 assert.equal(summary.published,Boolean(expected));
 assert.equal(readRankings(world,term,1).length,expected?400:0);
 assert.equal(readGrades(world,person,term).assessments.filter(a=>a.round===1).length,expected);
 const receipt=JSON.stringify(history[0]);receipts.push(createHash('sha256').update(receipt).digest('hex'));
 console.log(JSON.stringify({level:'strict original V3',date:world.position.date,slot:world.position.slotId,firstExamPublished:summary.published,
  internalFirstExamExists:true,publicRows:summary.rows.length,firstExamReceiptSha256:receipts.at(-1),publicRowsSecond:projectClassSummary({world,academic:state,students:[],summer:null}).find(r=>r.key===term+':2').rows.length,sameBytes:true}));
}
if(files.length>1)assert.equal(new Set(receipts).size,1,'the original paper receipt is identical across before/after publication and later game progression');
