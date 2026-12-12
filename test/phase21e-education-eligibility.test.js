import test from 'node:test';
import assert from 'node:assert/strict';
import {curriculum,graduation,rulesFor} from '../src/academics/rules.js';
import {GENERAL_ENTRANCE_POLICY,postCareerContinuation,postCareerPlacements} from '../src/academics/admissions.js';

const confirmed=(route,programmeId,status='confirmed')=>{
 const date='2029-06-14',offerId=route+':'+programmeId;
 return {graduationFlow:'education',gsat:{registered:true,published:true},confirmed:{date,offerId,route,programmeId},offers:[{id:offerId,route,programmeId,status,confirmedAt:date}]};
};
const full={version:2,eligible:false,certificateEligible:true,complete:true};
const diploma={version:2,eligible:true,certificateEligible:false,complete:true};
function fixture(){
 const students={
  uni:confirmed('application','group1-tier0'),tech:confirmed('technical','technical-0'),
  transcriptOnly:confirmed('application','group2-tier0'),
  missingTranscript:confirmed('application','group1-tier0'),unfinished:confirmed('application','group1-tier0'),
  stars:confirmed('stars','group1-tier0'),starsMedicine:confirmed('stars8','group8-tier0'),
  noOffer:{graduationFlow:'education',intent:'university'},withdrawn:confirmed('technical','technical-0','withdrawn'),
  mismatched:confirmed('technical','group1-tier0'),special:confirmed('special','group1-tier0'),
  grad:confirmed('stars','group1-tier0'),employed:{graduationFlow:'employment'},
  fallback:{graduationFlow:'education',intent:'university',group:1,secondaryGroup:1,schoolAverage:10}
 };
 const outcomes=Object.keys(students).map(personId=>({personId,qualification:
  ['grad','employed','fallback'].includes(personId)?diploma:
  personId==='unfinished'?{...full,certificateEligible:false,complete:false}:
  personId==='transcriptOnly'?{...full,certificateEligible:false}:full}));
 const terms=Object.fromEntries(['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'].map((id,i)=>[id,
  {closed:true,...(i===5?{assessmentPolicy:'senior',publishedAt:'2029-05-11',studyCompletedAt:'2029-05-31'}:{}),
   results:Object.keys(students).filter(x=>i!==3||x!=='missingTranscript').map(id=>({id,courses:[{subject:'國文'}]}))}]));
 const entrance={policy:GENERAL_ENTRANCE_POLICY,cohort:2026,completed:[{kind:'gsat-release'},{kind:'subject-register'}],students};
 return {outcomes,academic:{entrance,terms}};
}
test('21-E final academic credentials, equivalent study and valid acceptance are distinct',()=>{
 const {academic,outcomes}=fixture(),before=structuredClone(academic);
 const {eligibility,placements}=postCareerContinuation(academic,outcomes);
 assert.deepEqual(academic,before);
 assert.deepEqual(postCareerContinuation(JSON.parse(JSON.stringify(academic)),structuredClone(outcomes)),{eligibility,placements});
 const by=Object.fromEntries(eligibility.map(x=>[x.personId,x]));
 for(const id of ['uni','tech','transcriptOnly']){
  assert.equal(by[id].secondarySchool.graduated,false);
  assert.equal(by[id].secondarySchool.transcriptTermIds.length,6);
  assert.equal(by[id].educationEligibility,'equivalent-full-study-transcript');
  assert.equal(by[id].admission.routeEligibility,'confirmed');
  assert.equal(by[id].flow,'education');
  assert.equal(placements.find(x=>x.personId===id).placement.source,'confirmed-offer');
 }
 assert.equal(by.uni.secondarySchool.credential,'completion-certificate');
 assert.equal(by.transcriptOnly.secondarySchool.credential,'no-certificate');
 for(const id of ['unfinished','missingTranscript'])assert.equal(by[id].educationEligibility,'not-established');
 for(const id of ['stars','starsMedicine'])assert.equal(by[id].admission.routeEligibility,'requires-graduation');
 for(const id of ['noOffer','unfinished','missingTranscript','stars','starsMedicine','mismatched','special','withdrawn']){
  assert.equal(by[id].flow,'undetermined');
  assert(!placements.some(x=>x.personId===id));
 }
 const grads=['grad','employed','fallback'];
 assert.deepEqual(placements.filter(x=>grads.includes(x.personId)),postCareerPlacements(academic.entrance,grads));
 assert.equal(by.grad.educationEligibility,'high-school-diploma');
 assert.equal(by.employed.flow,'employment');
});
test('21-E senior publication and completed study cannot be inferred from grades alone',()=>{
 const {academic,outcomes}=fixture(),senior=academic.terms['2029:spring'];
 delete senior.studyCompletedAt;
 assert(!postCareerContinuation(academic,outcomes).placements.some(x=>x.personId==='uni'));
 senior.studyCompletedAt='2029-05-31';
 delete senior.publishedAt;
 assert(!postCareerContinuation(academic,outcomes).placements.some(x=>x.personId==='uni'));
});

test('21-E verified completion without enough earned credits does not waive graduation',()=>{
 const {academic}=fixture();
 const records=[1,2,3].flatMap(level=>['autumn','spring'].flatMap(half=>
  curriculum(level,'humanities',null,null,2,half).map(c=>({...c,level,half,earned:c.required?c.credits:0}))));
 const qualification=graduation(records,rulesFor(2026),{studyPeriodComplete:true});
 assert.equal(qualification.earned,126);
 assert.equal(qualification.complete,true);
 assert.equal(qualification.eligible,false);
 assert.equal(qualification.certificateEligible,true);
 const outcome=[{personId:'uni',qualification}];
 const result=postCareerContinuation(academic,outcome);
 assert.equal(result.eligibility[0].secondarySchool.graduated,false);
 assert.equal(result.eligibility[0].flow,'education');
 assert.equal(result.placements[0].placement.route,'application');
});
