/** Single authentic 20-E transfer save; no new people or story sampling. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {createHash} from 'node:crypto';
import {restoreSave} from '../src/storage/format.js';
import {runtimeOf} from '../src/runtime/model.js';
import {seatNumbers} from '../src/runtime/seats.js';
import {studentArtForActor} from '../web/story-scene.js';
import {formalNpcPersonalCodes,formalNpcValue,TOWARD_TEACHER_CODES} from '../src/world/story-value-contract.js';
test('H04: saved transfer out and transfer in retain seat, family, official art and relationships',()=>{
 assert.ok(process.env.TRANSFERS);
 const bytes=readFileSync(process.env.TRANSFERS),{world}=restoreSave(gunzipSync(bytes).toString());
 const n=world.numeric.evolution.world,r=n.registry,h=runtimeOf(world).history, seats=seatNumbers(r,r.homeClassId);
 const checks=h.filter(x=>x.type==='school-movement-check'&&x.data.gender!==null);
 assert.equal(checks.length,2);
 const [out,inc]=checks;
 assert.equal(out.data.direction,'out');assert.equal(inc.data.direction,'in');
 assert.equal(h.filter(x=>x.type==='phase20-avg-finish'&&checks.some(c=>x.data.sourceId===c.id)).length,2);
 const left=out.data.personId;
 const inOp=h.find(x=>x.type==='school'&&x.operationId===inc.operationId&&x.data.change.action==='transfer-in');
 assert.ok(inOp);
 const entry=r.enrollments.find(x=>x.reason===inOp.data.basisFactId);
 assert.ok(entry);
 const student=entry.personId;
 assert.ok(!n.classroom.studentIds.includes(left)&&n.classroom.studentIds.includes(student));
 assert.equal(n.classroom.studentIds.length,40);
 assert.ok(r.enrollments.some(x=>x.personId===left&&x.status==='transferred-out'&&x.until===out.at.date));
 assert.equal(entry.from,inc.at.date);assert.equal(entry.until,null);
 assert.equal(seats.get(student),41);assert.ok(!n.classroom.studentIds.some(id=>seats.get(id)===39));
 assert.ok(['student-043','student-044'].includes(studentArtForActor(r,student)));
 const adults=n.careLinks.filter(x=>x.studentId===student).map(x=>x.caregiverId);
 assert.ok(adults.length>0);
 for(const [id,kind,count] of [[student,'student',30],...adults.map(id=>[id,'caregiver',28])]){
  assert.equal(formalNpcPersonalCodes(kind).length,count);
  assert.ok(formalNpcPersonalCodes(kind).every(k=>Number.isFinite(formalNpcValue(n,id,k,'personal'))));
  assert.ok(TOWARD_TEACHER_CODES.every(k=>Number.isFinite(formalNpcValue(n,id,k,'toward-teacher'))));
 }
 console.log(JSON.stringify({sha256:createHash('sha256').update(bytes).digest('hex'),out:out.at.date,into:inc.at.date,seat:seats.get(student),
  portrait:studentArtForActor(r,student),caregivers:adults.length}));
});
