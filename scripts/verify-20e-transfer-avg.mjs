/** Run after the real boundary scenario:
 * CAREER_KEY=phase20-e-transfers-34 STOP_AT=2027-01-25 NO_P=1 CAPTURE_AVG=1
 *   node scripts/verify-20e-timeline.mjs
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {restoreSave} from '../src/storage/format.js';
import {runtimeOf} from '../src/runtime/model.js';
import {pendingPhase20Avg} from '../src/runtime/phase20-avg-state.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {formalNpcValue,TOWARD_TEACHER_CODES,formalNpcPersonalCodes} from '../src/world/story-value-contract.js';
import {seatNumbers} from '../src/runtime/seats.js';
import {projectPhase20Avg,requestPhase20Avg} from '../web/phase20-avg-view.js';
import {nextProgression} from '../src/runtime/progression.js';
import {buildTgCareerEligibility} from '../src/runtime/tg-eligibility.js';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
const root=process.env.OUT??'/tmp/teacher20e-run';
const read=async name=>restoreSave(gunzipSync(await readFile(root+'/'+name+'.json.gz')).toString());
const n=w=>w.numeric.evolution.world;
for(const [kind,date] of [['out','2027-01-22'],['in','2027-01-25']])test(`actual school boundary persists ${kind} AVG and the authoritative roster`,async()=>{
 const start=(await read('avg-'+kind+'-page0')).world;
 const halfway=(await read('avg-'+kind+'-page4')).world;
 const done=(await read('avg-'+kind+'-completed')).world;
 assert.equal(start.position.date,date);assert.deepEqual(halfway.position,start.position);assert.deepEqual(done.position,start.position);
 const open=pendingPhase20Avg(start),mid=pendingPhase20Avg(halfway);
 assert.equal(open.kind,kind);assert.equal(open.page,0);assert.equal(mid.page,4);assert.equal(open.id,mid.id);
 const storyCount=w=>runtimeOf(w).history.filter(h=>['tg-career-draw','p-career-draw','p-career-complete','p-career-h4-draw'].includes(h.type)).length;
 assert.equal(storyCount(done),storyCount(start));
 const view=projectPhase20Avg(halfway);assert.ok(view.personName);assert.equal(view.view.sceneView.cast.length,1);
 assert.equal(pendingPhase20Avg(done),null);
 const id=view.view.sceneView.cast[0].id,initial=n(start).registry.cohorts[0].initialStudentIds;
 assert.ok(n(halfway).classroom.studentIds.includes(id));
 const phaseReads=runtimeOf(done).history.filter(h=>h.data?.sourceId===open.id);
 assert.equal(phaseReads.filter(h=>h.type==='phase20-avg-page').length,9);
 assert.equal(phaseReads.filter(h=>h.type==='phase20-avg-finish').length,1);
 assert.deepEqual(STATE_AND_ABILITIES(start),STATE_AND_ABILITIES(done));
 if(kind==='out'){
  assert.ok(initial.includes(id));assert.ok(!n(done).classroom.studentIds.includes(id));
  assert.equal(seatNumbers(n(done).registry,n(done).registry.homeClassId).get(id),view.seat);
  assert.equal(n(done).registry.enrollments.find(e=>e.personId===id).status,'transferred-out');
 }else{
  assert.ok(!initial.includes(id));assert.equal(view.seat,41);assert.ok(view.view.sceneView.cast[0].artId);
  assert.ok(n(done).classroom.studentIds.includes(id));
  assert.equal(formalNpcPersonalCodes('student').length+TOWARD_TEACHER_CODES.length,48);
  assert.equal(formalNpcValue(n(done),id,'9-3','personal'),50);
  const caregiver=n(done).careLinks.find(link=>link.studentId===id).caregiverId;
  assert.equal(formalNpcValue(n(done),caregiver,'5-1','toward-teacher'),50);
  const departed=runtimeOf(done).history.find(h=>h.type==='school-movement-check'&&h.data.direction==='out'&&h.data.personId!==null)?.data.personId;
  assert.ok(departed);
  // There are presently no approved T/G stories on this specific winter
  // camp day. Don't alter story rules: verify the same roster on the next
  // ordinary school day produced by the real continuation.
  const school=process.env.FOLLOWUP_SAVE?restoreSave(gunzipSync(await readFile(process.env.FOLLOWUP_SAVE)).toString()).world:done;
  assert.equal(school.identity.attemptId,done.identity.attemptId);
  const {candidates}=buildTgCareerEligibility(school,TG_CAREER_CATALOG);
  const bindingIds=new Set(candidates.flatMap(candidate=>Object.values(candidate.bindingsBySlot).flat().flatMap(row=>Object.values(row))));
  if(process.env.FOLLOWUP_SAVE)assert.ok(bindingIds.has(id),'eligible incoming student appears in formal candidates');
  else assert.equal(candidates.length,0,'no approved story is scheduled for the winter opening sample');
  assert.ok(!bindingIds.has(departed),'departed student cannot be drawn from the active roster');
  const next=nextProgression(done,{enableTGCareer:true});
  assert.equal(next.request.operations[0].type,'tg-career-draw');
  assert.equal(prepareWorldOperation(done,next.request).duplicate,false);
 }
 const illegal={...requestPhase20Avg(halfway,'next'),operations:[{type:'finish-slot',completedActivityIds:[]}]};
 assert.throws(()=>prepareWorldOperation(halfway,illegal),{code:'PHASE20_AVG_PENDING'});
});
function STATE_AND_ABILITIES(w){return [n(w).player.abilities,n(w).teacherStates]}
