import test from 'node:test';
import assert from 'node:assert/strict';
import {fictionalProgrammeBindings,fictionalProgrammeLabel} from '../src/academics/fictional-programmes.js';
import {inspectFinalScoreApplicant,selectFinalScoreDistribution} from '../src/academics/final-score-distribution.js';

const schoolCatalogue=fictionalProgrammeBindings('test');
const middle='group1-tier1',lower='group1-tier2',engineering='group2-tier2';
const mark=(grade,exam)=>({status:'present',raw:grade*1.5,rawMax:100,...(exam==='gsat'?{grade15:Math.ceil(grade/4),grade60:grade}:{grade})});
const source=(personId,grade,opts={})=>({personId,graduationFlow:'education',confirmed:false,credential:'high-school-diploma',
 credentialReceiptId:'frozen-cohort',registration:{receiptId:'June:'+personId},
 gsat:{published:true,subjects:Object.fromEntries(['國文','英文','數學A','自然'].map(n=>[n,mark(grade,'gsat')]))},
 ast:{published:true,receiptRef:'July-publication',subjects:Object.fromEntries(['歷史','地理','公民與社會','物理','化學','數學甲','生物'].map(n=>[n,mark(grade,'ast')]))},
 group:1,savedPreferences:[middle,lower],...opts});
const inventory={version:'controlled-not-official',capacityRef:'fixture-only',total:2,byModel:{[middle]:1,[lower]:1}};
const apply=(applicants,patch={})=>selectFinalScoreDistribution({applicants,schoolCatalogue,inventory,...patch});

test('22-D last score candidate honours course scores, saved order and stable school ID',()=>{
 const a=source('a',30),b=source('b',53),c=source('c',22);
 const result=apply([a,b,c]);
 assert.deepEqual(result,apply([c,b,a]));
 assert.equal(result.results[0].programmeId,lower);
 assert.equal(result.results[1].programmeId,middle);
 assert.equal(result.results[1].weightedTotal,291.5);
 assert.equal(result.results[2].status,'no-seat');
 assert.ok(fictionalProgrammeLabel(result.results[0].programmeBinding));
 assert.deepEqual(result.results[1].programmeBinding,schoolCatalogue[middle]);
 const preferences=source('recorded',54,{savedPreferences:[lower,middle]});
 assert.equal(apply([preferences]).results[0].programmeId,lower);
 const sameWeightedA=source('A',40),sameWeightedB=source('B',40);
 sameWeightedB.ast.subjects['歷史']=mark(41,'ast');
 sameWeightedB.ast.subjects['地理']=mark(39,'ast');
 assert.equal(apply([sameWeightedA,sameWeightedB]).results[1].programmeId,middle);
});

test('22-D no re-entry for confirmed and employment; no cross-field assignment, wrong credential or dismissed binding',()=>{
 const uncertain=source('uncertain',55,{credential:null,credentialReceiptId:undefined});
 const missing=source('missing',55,{ast:{published:false}});
 const credential=source('credential',55,{credential:'no-equivalence'});
 const declined=source('declined',50,{declinedBindings:[schoolCatalogue[middle]]});
 const math=source('math',50,{group:2,savedPreferences:[middle,engineering]});
 const blocked=source('blocked',1);
 const equivalent=source('equivalent',40,{credential:'equivalent-full-study-transcript'});
 const statuses=Object.fromEntries(apply([uncertain,missing,credential,declined,math,blocked,equivalent,
  source('already',58,{confirmed:true}),source('voluntary',55,{graduationFlow:'employment'})]).results.map(r=>[r.personId,r]));
 assert.equal(statuses.already.status,'already-resolved');
 assert.equal(statuses.voluntary.status,'already-resolved');
 assert.equal(statuses.uncertain.status,'missing-record');
 assert.equal(statuses.missing.status,'missing-record');
 assert.equal(statuses.credential.status,'credential-ineligible');
 assert.equal(statuses.blocked.status,'no-compatible-programme');
 assert.equal(statuses.declined.programmeId,lower);
 assert.equal(statuses.equivalent.programmeId,middle);
 assert.equal(statuses.math.status,'no-seat');
 assert.ok(inspectFinalScoreApplicant(math,schoolCatalogue).choices.every(x=>x.programmeId.startsWith('group2-')));
 const partial=source('partial',48);delete partial.ast.subjects['歷史'];
 assert.equal(inspectFinalScoreApplicant(partial,schoolCatalogue).status,'no-compatible-programme');
 assert.equal(inspectFinalScoreApplicant(math,{}).status,'missing-catalogue');
});

test('22-D rejects unspecified capacity, artificial seat multiplication, and protected expansion',()=>{
 assert.throws(()=>apply([],{inventory:null}),/capacity receipt/);
 assert.throws(()=>apply([],{inventory:{...inventory,total:1}}),/cohort limit/);
 assert.throws(()=>apply([],{inventory:{...inventory,byModel:{'group8-tier1':1}}}),/protected/);
 assert.throws(()=>apply([],{inventory:{...inventory,byModel:{'group1-tier0':1}}}),/protected/);
 assert.throws(()=>apply([],{inventory:{...inventory,byModel:{'group7-tier2':1}}}),/unsupported/);
 assert.throws(()=>apply([],{schoolCatalogue:{...schoolCatalogue,[lower]:schoolCatalogue[middle]}}),/duplicated/);
 assert.throws(()=>apply([source('same',40),source('same',44)]),/one validated record/);
 assert.deepEqual(apply([]).results,[]);
});
