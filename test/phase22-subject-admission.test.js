import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PROGRAMMES} from '../src/academics/admissions.js';
import {subjectAdmissionRules,subjectAdmissionGrades,firstStageSubjectOrder,secondStageSubjectMerit,selectSubjectApplicationAllocations} from '../src/academics/subject-admission-rules.js';
const spec=JSON.parse(readFileSync(new URL('../simulation/phase21e/final-approved-results.json',import.meta.url)));
const by=id=>PROGRAMMES.find(p=>p.id===id);
test('all 30 subject-admission policies match the approved compiled reference',()=>{
 assert.equal(Object.keys(spec.compiledAdmission).length,30);
 for(const p of PROGRAMMES){
  const {starsSecondFloor,...rules}=subjectAdmissionRules(p);
  const prior=spec.compiledAdmission[p.id];
  const {originalThreshold,...expected}=prior;
  assert.deepEqual(rules,expected);
  assert.equal(starsSecondFloor,(p.group===8?[9,11,12]:[3,4,7])[rules.tier]);
 }
});
test('Stars examines the second subject, not average, and is separate from technical admissions',()=>{
 const p=by('group1-tier2'),gsat={published:true,subjects:{國文:8,英文:7,社會:3}};
 assert.equal(subjectAdmissionGrades(p,gsat,'stars').passed,true);
 assert.equal(subjectAdmissionGrades(p,gsat).passed,false);
 assert.equal(subjectAdmissionGrades(p,{...gsat,published:false}),null);
 assert.equal(subjectAdmissionGrades(p,{published:true,subjects:{國文:8,英文:7,社會:null}}),null);
 assert.equal(subjectAdmissionGrades(p,{published:true,subjects:{國文:8,英文:7,社會:null}},'stars').passed,true);
});
test('original screen capacity × factor, with same-average and same-primary ties only',()=>{
 const p=by('group1-tier0'),gsat=(primary,mean)=>({published:true,subjects:{國文:primary,英文:mean,社會:mean}});
 const rows=[['A',9,8],['B',8,8],['C',7,8],['D',6,8],['E',6,8],['F',4,9],['G',4,5]].map(([personId,k,m])=>({personId,gsat:gsat(k,m)}));
 assert.deepEqual(firstStageSubjectOrder(p,rows).map(r=>r.personId),['A','B','C','D','E']);
 assert.throws(()=>firstStageSubjectOrder(p,[rows[0],rows[0]]),/duplicate/);
});
test('approved second stage preserves original integer cut and does not require technical interview',()=>{
 const p=by('technical-2'),gsat={published:true,subjects:{英文:9,數學A:9,自然:9}};
 assert.deepEqual(secondStageSubjectMerit(p,gsat,{review:80}),{merit:66,regular:true});
 assert.equal(subjectAdmissionRules(p).screenFloor,4);
 assert.equal(subjectAdmissionRules(by('group1-tier2')).meritFloor,70);
});
test('allocation honours rank, preferences and available seats; no consent or confirmation is invented',()=>{
 const programmes=['group1-tier0','group1-tier1'].map(by);
 const [a,b]=programmes.map(p=>p.id);
 const gsat={published:true,subjects:{國文:10,英文:10,社會:10}};
 const applicant=(id,m,preferences=[a,b])=>({personId:id,preferences,gsat,offers:programmes.map(p=>({id:id+'/'+p.id,programmeId:p.id,route:'application',publishedAt:'2029-05-31',status:'regular',merit:m}))});
 const rows=[applicant('B',85),applicant('A',85),applicant('C',83),applicant('missing',100,[]),{...applicant('other',98),confirmed:{}}];
 const before=structuredClone(rows);
 assert.deepEqual(selectSubjectApplicationAllocations(programmes,rows,{[b]:1}),[
  {personId:'A',offerId:'A/'+a,programmeId:a},{personId:'B',offerId:'B/'+b,programmeId:b}]);
 assert.deepEqual(rows,before);
});
