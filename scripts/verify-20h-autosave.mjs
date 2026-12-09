/** Exercise the existing stored-session auto-save once on a verified summer
 * opening. The tiny CAS adapter is isolated; no browser DB or player slot.
 * OPENING=... GRADE=2|3 node --test scripts/verify-20h-autosave.mjs */
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import {restoreSave,encodeSave,saveToken,sameToken} from '../src/storage/format.js';
import {createStoredSession} from '../src/storage/session.js';
import {nextProgression} from '../src/runtime/progression.js';
import {runtimeOf} from '../src/runtime/model.js';
import {calendarDay} from '../src/calendar/calendar.js';
import {retrySemester} from '../src/runtime/retry-checkpoint.js';
const grade=Number(process.env.GRADE);
assert.ok([2,3].includes(grade));
test(`H0${grade-1}: saved opening uses the production stored-session CAS on its first story draw`,async()=>{
 const original=gunzipSync(readFileSync(process.env.OPENING)).toString(),payload=restoreSave(original);
 const {world,opening}=payload, date=grade===2?'2027-07-19':'2028-07-24';
 assert.equal(world.position.date,date);
 assert.equal(retrySemester(opening),date.slice(0,4)+':autumn');
 if(grade===3){
  const cal=runtimeOf(world).plan.calendarVersion;
  assert.ok(calendarDay('2028-07-27',3,cal).activities.some(a=>a.kind==='mock-gsat'));
  assert.ok(!calendarDay('2028-07-27',2,cal).activities.some(a=>a.kind==='mock-gsat'));
 }
 let disk={payload,token:saveToken({payload,generation:1})},serialized,writes=0;
 const db={
  read:async slot=>{assert.equal(slot,1);return disk;},
  inspect:async slot=>{assert.equal(slot,1);return {token:disk.token};},
  write:async(slot,next,expected)=>{
   assert.equal(slot,1);assert.ok(sameToken(expected,disk.token));
   serialized=encodeSave(next);
   disk={payload:next,token:saveToken({payload:next,generation:2})};
   writes++;
   return disk;
  }
 };
 const s=await createStoredSession(db,1);
 const q=nextProgression(world,{enableTGCareer:true}).request;
 assert.equal(q.operations[0].type,'tg-career-draw');
 const installed=await s.execute(q,{expectedToken:disk.token});
 assert.equal(installed.committed,true);assert.equal(installed.duplicate,false);
 const restored=restoreSave(serialized);
 assert.deepEqual(restored.opening,opening);
 assert.deepEqual(restored.world,disk.payload.world);
 assert.ok(runtimeOf(restored.world).commits.some(c=>c.id===q.id));
 disk={...disk,payload:restored};
 const again=await (await createStoredSession(db,1)).execute(q,{expectedToken:installed.token});
 assert.equal(again.duplicate,true);assert.ok(sameToken(again.token,installed.token));
 assert.equal(writes,1);
 console.log(JSON.stringify({grade,date,writes,openingRevision:runtimeOf(opening).revision,resultRevision:runtimeOf(restored.world).revision}));
});
process.on('exit',()=>console.log('maxRSSKiB',process.resourceUsage().maxRSS));
