import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PROGRAMMES,GENERAL_ENTRANCE_POLICY,applyEntrance,publicEntrance} from '../src/academics/admissions.js';
import {createLearner,emptyAcademics,GENERAL_HIGH_SCHOOL_PATHS} from '../src/academics/learning.js';
import {createRandom} from '../src/numeric/random.js';
import {GSAT_JOURNAL_POLICY} from '../src/academics/gsat-journal.js';
import {FICTIONAL_UNIVERSITIES,FICTIONAL_PROGRAMME_POLICY,fictionalProgrammeBindings,fictionalProgrammeCompatible,fictionalProgrammeLabel} from '../src/academics/fictional-programmes.js';

test('fixed formal 60/168/1024 source, stable pair IDs, exactly 30 unchanged allocation model keys',()=>{
 const original=JSON.parse(readFileSync(new URL('../docs/22-D-虛構大學與實際科系名稱配置名冊-20261212.json',import.meta.url),'utf8'));
 assert.deepEqual(FICTIONAL_UNIVERSITIES.map(s=>({...s,departments:s.departments.map(d=>d.name)})),
  original.universities.map(({id,name,tier,departments})=>({id,name,tier,departments})));
 assert.equal(FICTIONAL_UNIVERSITIES.length,60);
 const all=FICTIONAL_UNIVERSITIES.flatMap(s=>s.departments);
 assert.equal(all.length,1024);
 assert.equal(new Set(all.map(d=>d.id)).size,168);
 assert.deepEqual(PROGRAMMES.map(p=>p.id),original.modelIdsUnchanged);
 for(let n=0;n<32;n++){
  const bindings=fictionalProgrammeBindings('catalogue-'+n);
  assert.deepEqual(Object.keys(bindings).sort(),original.modelIdsUnchanged.slice().sort());
  assert.equal(new Set(Object.values(bindings).map(x=>JSON.stringify(x))).size,30);
  for(const [id,binding] of Object.entries(bindings)){
   assert.ok(fictionalProgrammeLabel(binding));
   assert.ok(fictionalProgrammeCompatible(id,binding.universityId,binding.departmentId));
   if(!/^group(5-tier[12]|6-tier[12]|7-tier2)$/.test(id))
    assert.doesNotMatch(fictionalProgrammeLabel(binding),/・(醫學系|牙醫學系|獸醫學系|中醫學系|音樂學系|體育學系|美術學系)$/);
  }
  for(let i=0;i<3;i++){
   assert.equal(bindings['group1-tier'+i].universityId,bindings['group2-tier'+i].universityId);
   assert.equal(bindings['group2-tier'+i].universityId,bindings['group3-tier'+i].universityId);
   assert.equal(bindings['technical-'+(2*i)].universityId,bindings['technical-'+(2*i+1)].universityId);
  }
  assert.equal(new Set([0,1,2].map(i=>bindings['group8-tier'+i].universityId)).size,3);
 }
 assert.notDeepEqual(fictionalProgrammeBindings('career-A'),fictionalProgrammeBindings('career-B'));
 assert.equal(fictionalProgrammeLabel({universityId:'U01',departmentId:'unlisted'}),null);
});

test('application receipts lock concrete school/department before results; marks, seats and RNG do not change',()=>{
 const make=withCatalogue=>{
  const s=emptyAcademics();s.paths=GENERAL_HIGH_SCHOOL_PATHS;
  const personId='student-01';s.students[personId]=createLearner(createRandom(44),2,s.paths);
  applyEntrance(s,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,people:[personId],continuousIds:[personId],
   seed:'fictional-test',gsatPolicy:GSAT_JOURNAL_POLICY,...(withCatalogue?{fictionalProgrammePolicy:FICTIONAL_PROGRAMME_POLICY}:{})});
  const p=s.entrance.students[personId];p.gsat={published:true,registered:true,score:96,results:Object.fromEntries(['國文','英文','數學A','數學B','社會','自然'].map(subject=>[subject,{grade15:15,grade60:60}]))};
  p.intent='university';p.group=1;p.secondaryGroup=2;p.graduationFlow='education';
  return [s,personId];
 };
 const [s,id]=make(true),[legacy]=make(false);
 const run=(data,node,date)=>applyEntrance(data,{node,nodeId:node,date,people:[id],continuousIds:[id],sourceOrder:1});
 const receipt=run(s,'application-register','2029-03-23');
 run(legacy,'application-register','2029-03-23');
 const chosen=receipt.results[0].applications;
 assert.equal(chosen.length,6);
 assert.ok(chosen.every(x=>x.programmeLabel===fictionalProgrammeLabel(x.programmeBinding)));
 assert.ok(legacy.entrance.students[id].applications.every(x=>!x.programmeBinding));
 const resumed=JSON.parse(JSON.stringify(s));
 for(const [node,date] of [['application-screen','2029-03-30'],['application-review','2029-05-21'],['application-result','2029-06-04'],['application-allocation','2029-06-13'],['application-confirm','2029-06-18']]){
  const a=run(resumed,node,date),b=run(legacy,node,date);
  assert.deepEqual(a.entranceRandomAfter,b.entranceRandomAfter);
 }
 const p=publicEntrance(resumed.entrance).students[id],prior=legacy.entrance.students[id];
 assert.ok(p.offers.length>0);assert.ok(p.confirmed);
 assert.deepEqual(p.offers.map(({programmeBinding,programmeLabel,...o})=>o),prior.offers.map(({programmeLabel,...o})=>o));
 for(const o of p.offers)assert.deepEqual(o.programmeBinding,chosen.find(x=>x.programmeId===o.programmeId).programmeBinding);
 assert.deepEqual(p.confirmed.programmeBinding,p.offers.find(o=>o.id===p.confirmed.offerId).programmeBinding);
});

test('protected special-selection models do not gain fictional specialty eligibility from a label',()=>{
 const s=emptyAcademics();s.paths=GENERAL_HIGH_SCHOOL_PATHS;
 const id='student-guard';s.students[id]=createLearner(createRandom(28),2,s.paths);
 applyEntrance(s,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,
  people:[id],continuousIds:[id],seed:'special-label-guard',gsatPolicy:GSAT_JOURNAL_POLICY,fictionalProgrammePolicy:FICTIONAL_PROGRAMME_POLICY});
 const p=s.entrance.students[id];Object.assign(p,{group:4,secondaryGroup:4,intent:'university',graduationFlow:'education',preparation:100,specialInterest:true});
 applyEntrance(s,{node:'special-register',nodeId:'special-register',date:'2028-11-03',people:[id],continuousIds:[id],sourceOrder:2});
 assert.match(p.special.programmeId,/^group4-/);
 assert.equal(p.special.programmeBinding,undefined);
 assert.match(publicEntrance(s.entrance).students[id].special.programmeLabel,/校系資格待核對/);
});
