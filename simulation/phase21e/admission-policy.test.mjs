import test from 'node:test';
import assert from 'node:assert/strict';
import {PROGRAMMES} from '../../src/academics/admissions.js';
import {cut,firstStage,allocate,keyedRandom,policy,merit} from './admission-policy.mjs';
const by=id=>PROGRAMMES.find(p=>p.id===id);
const gsat=(dict={},score=42)=>({score,subjects:{國文:7,英文:7,數學A:7,數學B:7,社會:7,自然:7,...dict}});
test('covered subjects can qualify a specialist without inflating the exam or admitting every low score',()=>{
 const c=by('group2-tier1');
 const p={gsat:gsat({國文:1,社會:1,數學B:1,英文:8,數學A:9,自然:7})};
 assert.equal(cut(p,c,'control'),false);
 assert.equal(cut(p,c,'strata'),false);
 assert.equal(cut(p,c,'subjects'),true);
 const copy=structuredClone(p);delete copy.gsat.subjects.數學A;
 assert.equal(cut(copy,c,'subjects'),false);
 assert.equal(cut({gsat:gsat({英文:2})},c,'subjects'),false);
 assert.equal(merit(p,{review:70,interview:75},c,'subjects'),65);
 assert.equal(policy(by('technical-0')).weights[2],0);
});
test('Stars and regular selection do not use identical stage-one subject criteria',()=>{
 const c=by('group2-tier1');
 const p={gsat:gsat({英文:5,數學A:4,自然:1})};
 assert.equal(cut(p,c,'subjects','stars'),true);
 assert.equal(cut(p,c,'subjects'),false);
});
test('first stage cannot bypass screening and retains exact boundary ties',()=>{
 const c=by('group2-tier0');
 const students=[10,9,8,7,7,6,14].map((g,i)=>({personId:String(i),gsat:gsat({英文:g,數學A:g,自然:g}),
  applications:[{programmeId:c.id,status:i===6?'rejected':'screened'}]}));
 firstStage(students,[c]);
 assert.deepEqual(students.map(p=>p.applications[0].status),['screened','screened','screened','screened','screened','rejected','rejected']);
});
test('competitive allocation respects capacity, choices, one allocation and actual waitlist date',()=>{
 const a=by('group1-tier0'),b=by('group2-tier0'),other=by('group3-tier0');
 const offer=(c,m,status='regular')=>({id:c.id,programmeId:c.id,route:'application',merit:m,status,publishedAt:'2029-05-29'});
 const p=(id,list)=>({personId:id,gsat:gsat(),applications:list.map(o=>({programmeId:o.programmeId})),offers:list});
 const x=p('x',[offer(a,80),offer(b,70,'waitlist')]),y=p('y',[offer(a,90),offer(b,65)]),z=p('z',[offer(other,100)]);
 allocate([x,y,z],[a,b,other],()=>true,p=>p.personId!=='z','2029-06-01');
 assert.equal(x.allocation,b.id);assert.equal(y.allocation,a.id);assert.equal(z.allocation,undefined);
 assert.equal(x.offers[1].advancedAt,'2029-06-01');
});
test('matched applicant and department get same portfolio and interview noise regardless of candidate order',()=>{
 const sample=(stage,id,c)=>keyedRandom('same',stage,id,c).uniform(-3,3);
 const exact=sample('interview','1','group1-tier1');
 sample('interview','2','group2-tier0');
 assert.equal(sample('interview','1','group1-tier1'),exact);
 assert.notEqual(sample('portfolio','1','group1-tier1'),exact);
});
