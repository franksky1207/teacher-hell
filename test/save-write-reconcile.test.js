import test from 'node:test';
import assert from 'node:assert/strict';
import {assessSaveWrite} from '../web/save-write-reconcile.js';
import {createId} from '../src/contracts/foundation.js';

const token=(careerId,attemptId,generation)=>({careerId,attemptId,generation,revision:1});
const openingIdentity={careerId:'second',attemptId:'new'};
const openingToken=token('second','new',8);
const old=token('first','old',7);

test('opening reconciliation matches both saved identities and never treats another career as success',()=>{
 const saved={token:openingToken,payload:{world:{identity:openingIdentity},opening:{identity:openingIdentity}}};
 const check={kind:'opening',...openingIdentity,expectedToken:old};
 assert.equal(assessSaveWrite(saved,check),'committed');
 assert.equal(assessSaveWrite(saved,{...check,expectedToken:null}),'committed');
 assert.equal(assessSaveWrite({token:old},check),'not-committed');
 assert.equal(assessSaveWrite({token:null},{...check,expectedToken:null}),'not-committed');
 assert.equal(assessSaveWrite({token:null},check),'unknown');
 assert.equal(assessSaveWrite({...saved,payload:{...saved.payload,opening:{identity:{...openingIdentity,attemptId:'other'}}}},check),'unknown');
 assert.equal(assessSaveWrite({...saved,token:token('third','new',8)},check),'unknown');
});

test('summer reconciliation requires the original verified receipt and treats seal separately',()=>{
 const check={kind:'summer',expectedToken:old,completionId:'completion',nodeId:'ast-score-release'};
 const anchor={careerId:'first',completionId:'completion'};
 const before={token:old,payload:{postGraduation:{anchor,stage:'admissions-pending',admissions:{receipts:[]}}}};
 const receipt=(nodeId,result={})=>({request:{id:createId('operation',['first','completion','summer',nodeId]),nodeId},result});
 const committed={token:token('first','old',8),payload:{postGraduation:{anchor,stage:'admissions-pending',admissions:{receipts:[receipt('ast-score-release')]}}}};
 const sealed={token:token('first','old',9),payload:{postGraduation:{anchor,stage:'sealed',admissions:{receipts:[receipt('ast-score-release'),receipt('seal',{status:'sealed'})]}}}};
 assert.equal(assessSaveWrite(before,check),'not-committed');
 assert.equal(assessSaveWrite(committed,check),'committed');
 assert.equal(assessSaveWrite(sealed,check),'committed');
 assert.equal(assessSaveWrite(sealed,{...check,nodeId:'seal'}),'committed');
 assert.equal(assessSaveWrite(committed,{...check,nodeId:'seal'}),'unknown');
 assert.equal(assessSaveWrite(committed,{...check,completionId:'other'}),'unknown');
 assert.equal(assessSaveWrite({...committed,token:token('first','other',9)},check),'unknown');
 assert.equal(assessSaveWrite({...sealed,payload:{postGraduation:{...sealed.payload.postGraduation,stage:'admissions-pending'}}},{...check,nodeId:'seal'}),'unknown');
});
