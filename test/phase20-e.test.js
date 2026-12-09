import test from 'node:test';
import assert from 'node:assert/strict';
import {createIntegratedDirectOpening,createDirectCareerOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {prepareWorldSequence,prepareWorldOperation} from '../src/runtime/transactions.js';
import {planProgression,nextProgression} from '../src/runtime/progression.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {movementAt,pendingMovementGenders,planAcademicMovement} from '../src/runtime/academic-movement.js';
import {applySchoolOperation,SCHOOL_SUBJECTS} from '../src/world/registry.js';
import {seatNumbers} from '../src/runtime/seats.js';
import {studentArtForActor} from '../web/story-scene.js';

const args=(seed=75,subject='數學',difficulty='normal')=>({abilityDraft:createDirectAbilityDraft(seed,difficulty),seed,difficulty,subject,careerKey:'20e-'+seed,taipeiDate:'2026-12-09'});
const numeric=w=>w.numeric.evolution.world;

test('The integrated direct opening follows the genuine initial calendar and routine, with no old personal stats',()=>{
 const o=createIntegratedDirectOpening(args());
 let requests=0;
 const {world,receipts}=prepareWorldSequence(o,c=>requests++===30?null:planProgression(c).request);
 assert.equal(receipts.length,30);assert.equal(world.position.date,'2026-07-22');
 assert.equal(world.position.slotId,'p1');
 assert.deepEqual(numeric(world).player.abilities,numeric(o).player.abilities);
 assert.deepEqual(numeric(world).teacherStates,numeric(o).teacherStates);
 assert.equal(numeric(world).player.current.person,undefined);
 assert.deepEqual(restoreSave(encodeSave(createSave(world,o))).opening,o);
 const prepared=createDirectCareerOpening(args());
 assert.throws(()=>prepareWorldOperation(prepared,nextProgression(prepared).request),{code:'PHASE20_NOT_ACTIVE'});
});
test('Each official subject opens with its actual identity; difficulty retains the real veteran history',()=>{
 for(const [i,subject] of SCHOOL_SUBJECTS.entries()){
  const difficulty=['hard','normal','easy'][i%3];
  const o=createIntegratedDirectOpening(args(80+i,subject,difficulty));
  assert.equal(o.extensions['teacher-hell/world'].plan.subject,subject);
  assert.equal(numeric(o).player.origin?.count??0,{hard:0,normal:4,easy:6}[difficulty]);
  assert.equal(o.position.date,'2026-07-20');
 }
});
test('The fixed transfer dates and FIFO pairing are independent of the 10% gate',()=>{
 assert.equal(movementAt('2026-07-20','enter'),null);
 assert.equal(movementAt('2029-06-29','review'),null);
 for(const date of ['2027-01-22','2027-06-25','2028-01-21','2028-06-30','2029-01-19'])assert.equal(movementAt(date,'review'),'out');
 for(const date of ['2027-01-25','2027-07-19','2028-02-07','2028-07-24','2029-01-22'])assert.equal(movementAt(date,'enter'),'in');
 const row=(direction,gender)=>({direction,gender});
 assert.deepEqual(pendingMovementGenders([row('out','male'),row('out','female'),row('in','male')]),[row('out','female')]);
 assert.throws(()=>pendingMovementGenders([row('in','male'),row('out','female')]),/FIFO/);
 const o=createIntegratedDirectOpening(args()),n=numeric(o);
 o.position.date='2027-01-22';
 let hit=0;
 for(let i=0;i<1000;i++){o.identity.attemptId='test-sample-'+i;const a=planAcademicMovement(o,n,'out');assert.equal(a.personId!==null,a.roll===0);if(a.personId)hit++;}
 assert.ok(hit>=70&&hit<=130);
});
test('Transfer creation preserves old seats, leaves holes, and allocates reserved gender portraits',()=>{
 const o=createIntegratedDirectOpening(args()),n=structuredClone(numeric(o)),r=n.registry,old=seatNumbers(r,r.homeClassId);
 const boy=n.classroom.studentIds.find(id=>r.profiles[id].gender==='male');
 const girl=n.classroom.studentIds.find(id=>r.profiles[id].gender==='female');
 for(const id of [boy,girl])applySchoolOperation(n,{type:'school-leave',personId:id,status:'transferred-out',reason:'test-semester-complete'},'2027-01-22');
 o.position.date='2027-01-25';
 assert.equal(planAcademicMovement(o,n,'in').forced,true);
 for(const gender of ['male','female'])applySchoolOperation(n,{type:'school-enroll',personId:null,classId:r.homeClassId,action:'transfer-in',source:'test-external-'+gender,gender},'2027-01-25');
 const now=seatNumbers(r,r.homeClassId);
 for(const [id,seat] of old)assert.equal(now.get(id),seat);
 for(const [i,id] of n.classroom.studentIds.slice(-2).entries()){
  assert.equal(now.get(id),41+i);
  const art=r.profiles[id].appearance.portraitIndex;
  assert.equal(art,41+2*i);
  assert.equal(studentArtForActor(r,id),'student-'+String(art).padStart(3,'0'));
 }
 assert.equal(n.classroom.studentIds.length,40);
});
