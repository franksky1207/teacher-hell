import test from 'node:test';
import assert from 'node:assert/strict';
import {runtimeScenario} from './support/runtime.js';
import {createSave,encodeSave,saveToken,sameToken} from '../src/storage/format.js';
import {TEACHER_PROFILE_KEY,makeTeacherProfile} from '../src/runtime/teacher-profile.js';
import {WorldError} from '../src/runtime/model.js';
import {reviewDamagedSlotBackup,restoreDamagedSlotBackup} from '../web/save-recovery-worker.js';

const world=runtimeScenario();
world.extensions[TEACHER_PROFILE_KEY]=makeTeacherProfile('林','小山');
const payload=createSave(world,world);
const input=encodeSave(payload);
const oldToken={careerId:'reviewed-career',attemptId:'reviewed-attempt',generation:5,revision:7};
function adapter({token=oldToken,error=new WorldError('CORRUPT','Missing save pages'),readbackError=null,race=false,healthy=false}={}){
 let header=structuredClone(token),stored=null,writes=0,reads=0;
 return {
  async inspect(slot){assert.equal(slot,2);return {token:structuredClone(header)};},
  async read(slot){
   assert.equal(slot,2);reads++;
   if(stored){if(readbackError)throw readbackError;return structuredClone(stored);}
   if(healthy)return {payload,token:header};
   throw error;
  },
  async write(slot,next,expected){
   assert.equal(slot,2);
   if(race)header={...header,generation:header.generation+1};
   if(!sameToken(header,expected))throw new WorldError('STALE','Changed before atomic write');
   assert.ok(next,'never delete old slot');
   writes++;
   header=saveToken({generation:header.generation+1,payload:next});
   stored={payload:next,token:header};
   return structuredClone(stored);
  },
  get reads(){return reads;},
  get writes(){return writes;},
 };
}
test('damaged-slot recovery reviews a fully validated backup and verifies the actual committed data',async()=>{
 const storage=adapter();
 const check=await reviewDamagedSlotBackup(storage,2,input);
 assert.deepEqual(check.incoming,{identity:world.identity,position:world.position,teacherName:'林小山'});
 assert.deepEqual(check.replacing,oldToken);
 assert.deepEqual(check.token,oldToken);
 assert.equal(storage.writes,0);
 const readsBefore=storage.reads;
 const saved=await restoreDamagedSlotBackup(storage,2,input,{expectedToken:check.token,confirmed:true});
 assert.equal(storage.reads,readsBefore+2,'diagnose and verify via storage reads');
 assert.equal(storage.writes,1);
 assert.deepEqual(saved.token,saveToken({generation:6,payload}));
 assert.deepEqual((await storage.read(2)).payload,payload);
});
test('recovery refuses healthy, metadata-less, malformed metadata and codec-unavailable slots',async()=>{
 for(const [storage,code] of [[adapter({healthy:true}),'RECOVERY_NOT_REQUIRED'],
  [adapter({token:null}),'CORRUPT'],[adapter({token:{...oldToken,attemptId:''}}),'CORRUPT'],
  [adapter({error:new WorldError('CODEC','Unavailable')}),'CODEC']]){
  await assert.rejects(reviewDamagedSlotBackup(storage,2,input),{code});
  await assert.rejects(restoreDamagedSlotBackup(storage,2,input,{expectedToken:oldToken,confirmed:true}),{code});
  assert.equal(storage.writes,0);
 }
});
test('invalid backup, no confirmation, stale reviewed generation and atomic write race preserve slot',async()=>{
 const storage=adapter();
 await assert.rejects(reviewDamagedSlotBackup(storage,2,'{'),SyntaxError);
 await assert.rejects(restoreDamagedSlotBackup(storage,2,JSON.stringify({...payload,version:2}),{expectedToken:oldToken,confirmed:true}),{code:'VERSION'});
 await assert.rejects(restoreDamagedSlotBackup(storage,2,input,{expectedToken:oldToken}),{code:'CONFIRM'});
 await assert.rejects(restoreDamagedSlotBackup(storage,2,input,{expectedToken:{...oldToken,generation:4},confirmed:true}),{code:'STALE'});
 const racing=adapter({race:true});
 await assert.rejects(restoreDamagedSlotBackup(racing,2,input,{expectedToken:oldToken,confirmed:true}),{code:'STALE'});
 assert.equal(storage.writes,0);assert.equal(racing.writes,0);
});
test('a completed write with failed readback requires recheck rather than reporting rollback',async()=>{
 const storage=adapter({readbackError:new WorldError('ABORT','Read aborted')});
 await assert.rejects(restoreDamagedSlotBackup(storage,2,input,{expectedToken:oldToken,confirmed:true}),
  {code:'RECOVERY_RECHECK'});
 assert.equal(storage.writes,1);
 assert.equal((await storage.inspect(2)).token.generation,6);
});
