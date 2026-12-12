import test from 'node:test';
import assert from 'node:assert/strict';
import {applyEntrance,graduationFlow,GENERAL_ENTRANCE_POLICY,postCareerPlacements,publicEntrance,PROGRAMMES} from '../src/academics/admissions.js';
import {createLearner,emptyAcademics,GENERAL_HIGH_SCHOOL_PATHS} from '../src/academics/learning.js';
import {createRandom} from '../src/numeric/random.js';
import {admissionCalendar} from '../src/calendar/admissions.js';
import {SENIOR_CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {academicState} from '../src/runtime/academics.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {createSave,restoreSave,encodeSave} from '../src/storage/format.js';
import {academicApply} from './support/senior-academic.js';
import {entranceInput} from '../src/runtime/entrance.js';
const nodes=admissionCalendar(2026,SENIOR_CALENDAR_VERSION);
test('21-E graduate flow targets 1% over independent seeded cohorts, with no class quota or seat rule',()=>{
 const counts=Array(40).fill(0), sizes=Array(5).fill(0);
 for(let s=0;s<2500;s++){let employed=0;for(let i=0;i<counts.length;i++)if(graduationFlow('flow-'+s,'student-'+i)==='employment'){counts[i]++;employed++;}sizes[Math.min(4,employed)]++;}
 const n=counts.reduce((a,b)=>a+b,0);
 assert(n>=880&&n<=1120,n);assert(sizes[0]>0&&sizes[2]>0&&counts.every(n=>n>0));
});
test('21-E opening stops assigning work as a study direction without changing marks or the academic RNG',()=>{
 const a=createRandom(197), b=createRandom(197);let oldWork=0,technical=0;
 for(let i=0;i<80;i++){
  const old=createLearner(a,2),current=createLearner(b,2,GENERAL_HIGH_SCHOOL_PATHS);
  oldWork+=+(old.aspiration==='work');technical+=+(current.aspiration==='technical');
  assert.equal(current.aspiration,old.aspiration==='work'?'university':old.aspiration);
  assert.deepEqual(old.subjects,current.subjects);
 }
 assert(oldWork>0&&technical>0);assert.deepEqual(a.snapshot(),b.snapshot());
});
test('21-E schedules all eligible students for GSAT; sealed scores and regular admissions stay distinct from post-career placements',()=>{
 const s=emptyAcademics();s.paths=GENERAL_HIGH_SCHOOL_PATHS;const source=createRandom(84);
 const ids=Array.from({length:400},(_,i)=>'student-'+i),seed='all-senior-routes';
 for(const [n,id] of ids.entries()){
  const l=createLearner(source,2,s.paths);l.aspiration=['work','technical','university','retake'][n%4];
  if(n<8)for(const x of Object.values(l.subjects))x.mastery=x.state=x.participation=10;
  s.students[id]=l;
 }
 const init={node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,people:ids,continuousIds:ids,seed};
 applyEntrance(s,init);const eligible=ids.slice(1); // original student 0 leaves before registration.
 function run(n){return applyEntrance(s,{node:n.kind,nodeId:n.id,date:n.date,examDates:n.dates,people:eligible,continuousIds:eligible,sourceOrder:1});}
 for(const n of nodes){
  const r=run(n);
  if(n.kind==='gsat-register'){
   assert.equal(r.participation.gsat.length,399);assert(!s.entrance.students[ids[0]].gsat);
   assert(eligible.every(id=>!s.entrance.students[id].gsat.examDate));
  }
  if(n.kind==='gsat-exam'){
   assert(eligible.every(id=>s.entrance.students[id].gsat.examDate===n.date));
   const pub=publicEntrance(s.entrance);
   assert(eligible.every(id=>pub.students[id].gsat.sealedSubjects===undefined&&pub.students[id].graduationFlow===undefined));
   assert.throws(()=>run(n),/duplicate/);
  }
 }
 assert(eligible.every(id=>Object.keys(s.entrance.students[id].gsat.subjects).length===6));
 const historical=structuredClone(s.entrance);
 const terminal=postCareerPlacements(s.entrance,eligible);
 assert.deepEqual(postCareerPlacements(structuredClone(s.entrance),eligible),terminal);
 assert.deepEqual(s.entrance,historical);
 assert(terminal.some(x=>x.flow==='employment')&&terminal.some(x=>x.placement?.route==='post-career-placement'));
 for(const x of terminal){
  if(x.flow==='employment')assert.equal(x.placement,null);
  else assert(PROGRAMMES.some(c=>c.id===x.placement.programmeId));
 }
 assert(eligible.some(id=>s.entrance.students[id].subject?.registered&&s.entrance.students[id].subject.officialScore===null));
});
test('21-E formal integrated open writes a replay-pinned policy and legacy direct admission cannot bypass the schedule',()=>{
 const seed=42,difficulty='normal';
 let w=createIntegratedDirectOpening({abilityDraft:createDirectAbilityDraft(seed,difficulty),seed,difficulty,subject:'數學',taipeiDate:'2026-12-11',careerKey:'phase21e-entrance-acceptance'});
 const opening=w;
 w=academicApply(w,[{type:'academic',action:'open'}],'phase21e-open');
 assert.equal(academicState(w).paths,GENERAL_HIGH_SCHOOL_PATHS);
 // Probe the senior bridge's binding without writing an out-of-calendar
 // jump to an integrated world (annual openings require real receipts).
 const senior=structuredClone(w);senior.position.date='2028-07-24';senior.numeric.evolution.world.registry.academicYear=2028;
 assert.equal(entranceInput(senior,{type:'academic',action:'entrance',node:'init'},academicState(w)).policy,GENERAL_ENTRANCE_POLICY);
 assert.throws(()=>academicApply(w,[{type:'academic',action:'admission',node:'gsat',personId:Object.keys(academicState(w).students)[0]}]),/use the scheduled/);
 assert.deepEqual(restoreSave(encodeSave(createSave(w,opening))).world,w);
});
