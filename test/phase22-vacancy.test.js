import test from 'node:test';
import assert from 'node:assert/strict';
import {DISTRIBUTION_PROGRAMMES} from '../src/academics/distribution-programmes.generated.js';
import {fictionalProgrammeBindings,fictionalProgrammeLabel} from '../src/academics/fictional-programmes.js';
import {officialSummerAuthority} from '../src/runtime/official-summer.js';
import {summerAdmissionsPolicy,confirmedSummerStudents,publicSummerAdmissionView} from '../src/runtime/summer-admissions.js';
import {createPostGraduationSection,applyPostGraduationSection,replayPostGraduationSection} from '../src/runtime/post-graduation.js';
import {renderSummerAdmissions,readStudentSummerDestination} from '../web/summer-admissions-view.js';
import {endingDestinationRows} from '../web/phase22-ending-view.js';

const anchor={careerId:'test-vacancy',completionId:'june-anchor',at:'2029-06-29',
 teacherStates:{精神:71},teacherAbilities:{說明:68},rating:{status:'rated',score:86.18,grade:'S'}};
const model='group1-tier0',other='group1-tier1';
const high={status:'present',grade15:15,grade60:60,raw:100,rawMax:100};
const learner=(personId,eligible=true)=>({personId,credential:'high-school-diploma',credentialReceiptId:'cohort',
 graduationFlow:'education',confirmed:false,group:1,preparation:100,
 registration:{receiptId:'June-'+personId,date:'2029-06-19',subjects:['歷史','地理','公民與社會']},
 gsat:{published:true,subjects:eligible?{國文:high,英文:high}:{}},
 listening:{published:true,level:'A'},schoolCatalogue:fictionalProgrammeBindings('vacancy-test'),
 academic:{subjects:Object.fromEntries(['歷史','地理','公民'].map(s=>[s,{mastery:100,state:100,participation:100,attendance:100}]))}});

function prepare({release=false,insufficient=false,blocked=false,limitedChoices=false,mutate=()=>{}}={}){
 const candidates=[learner('r1'),learner('r2'),...(limitedChoices?[]:[learner('r3')]),...(insufficient?[learner('r4')]:[]),...(blocked?[learner('ineligible',false)]:[])];
 const inventory=Object.fromEntries(Object.keys(DISTRIBUTION_PROGRAMMES).filter(id=>DISTRIBUTION_PROGRAMMES[id].route==='general-distribution')
  .map(id=>[id,id===model?1:id===other?2:0]));
 const office=officialSummerAuthority(anchor,candidates,inventory);
 const authority=(id,s)=>{
  const proof=office(id,s);
  // Controlled upstream disposition: an actual decline is required to
  // release a filled seat; the browser cannot submit this data.
  if(id==='distribution-preferences-close'&&limitedChoices)
   for(const row of proof.rows)row.choices=[model];
  if(id==='distribution-confirmation'&&release)
   proof.rows.find(row=>row.programmeId===model).status='declined';
  mutate(id,proof);
  return proof;
 };
 const policy=summerAdmissionsPolicy({frozenAcademic:{...anchor,seed:247,candidates},authority,vacancyRound:true,
  seasonComplete:s=>confirmedSummerStudents(s).size===candidates.length});
 let result=replayPostGraduationSection(createPostGraduationSection(anchor,policy),anchor,policy);
 function next(){
  const node=policy.next(result.state);
  const req={id:'op-'+node.id,date:node.date,kind:node.kind,nodeId:node.id,
   data:node.kind==='seal'?null:{evidenceId:authority(node.id,result.state).id}};
  result=applyPostGraduationSection(JSON.parse(JSON.stringify(result.section)),anchor,req,policy);
  assert.equal(applyPostGraduationSection(result.section,anchor,req,policy).duplicate,true);
  return result;
 }
 for(let i=0;i<6;i++) next();
 return {next,get result(){return result;},get node(){return policy.next(result.state);},policy};
}

test('22-D uses a recorded released seat, original competition, fixed bindings and separate confirmation; pending is not employment',()=>{
 const q=prepare({release:true,insufficient:true,blocked:true});
 const occupied=q.result.state.confirmation.filter(x=>x.status==='confirmed');
 const decline=q.result.state.confirmation.find(x=>x.status==='declined');
 assert.equal(occupied.length,2);
 assert.deepEqual(q.node,{id:'vacancy-preferences-close',kind:'backup',date:'2029-08-18',window:{start:'2029-08-16',end:'2029-08-18'}});
 const submitted=q.next();
 assert.equal(submitted.receipt.result.seats[model],1);
 assert.equal(submitted.receipt.result.seats[other],0);
 assert.equal(submitted.receipt.result.distributionRef,submitted.state.allocationRef);
 assert.equal(submitted.receipt.result.confirmationRef,submitted.state.confirmationRef);
 assert.equal(submitted.state.vacancy.submissions.length,1);
 assert.equal(submitted.state.vacancy.dispositions.length,3);
 assert.equal(submitted.state.vacancy.dispositions.find(x=>x.personId==='ineligible').status,'no-eligible-vacancy');
 for(const p of occupied)assert.ok(!submitted.state.vacancy.dispositions.some(x=>x.personId===p.personId));
 assert.equal(q.node.date,'2029-08-20');
 const released=q.next();
 const offer=released.state.vacancy.outcomes.find(x=>x.status==='offered');
 assert.ok(offer&&offer.personId!==decline.personId&&offer.programmeId===model);
 assert.ok(fictionalProgrammeLabel(offer.programmeBinding));
 assert.equal(offer.weightedTotal,319);
 let view=publicSummerAdmissionView(released.state);
 assert.equal(readStudentSummerDestination(view,offer.personId).status,'published');
 assert.equal(readStudentSummerDestination(view,'ineligible'),null);
 assert.equal(q.node.date,'2029-08-22');
 const accepted=q.next();
 assert.deepEqual(accepted.section.anchor,anchor);
 assert.equal(accepted.state.vacancy.confirmation.length,1);
 assert.deepEqual(accepted.state.vacancy.confirmation[0].programmeBinding,offer.programmeBinding);
 assert.equal(confirmedSummerStudents(accepted.state).size,3);
 assert.equal(q.node,undefined);
 assert.equal(q.policy.canSeal(accepted.state),false);
 view=publicSummerAdmissionView(accepted.state);
 assert.match(renderSummerAdmissions({...view,stage:'admissions-pending'}),/未取得合法錄取或確認者保持待處理/);
 const final=endingDestinationRows({students:[{id:offer.personId,name:'陳同學',seat:1}]},
  {postCareerEligibility:[{personId:offer.personId}]},view);
 assert.equal(final[0].status,'confirmed');
 assert.equal(final[0].route,'vacancy');
 assert.deepEqual(final[0].programmeBinding,offer.programmeBinding);
 const tampered=structuredClone(accepted.section);
 tampered.receipts.at(-1).result.confirmation[0].programmeId=other;
 assert.throws(()=>replayPostGraduationSection(tampered,anchor,q.policy),/receipt differs/);
});

test('22-D skips unnecessary vacancy round; if full, finishes the window without making a seat or sealing',()=>{
 const fullyPlaced=prepare();
 assert.equal(fullyPlaced.node.id,'seal');
 assert.equal(fullyPlaced.next().status,'sealed');
 const q=prepare({insufficient:true});
 assert.equal(q.next().state.vacancy.submissions.length,0);
 assert.ok(Object.values(q.result.state.vacancy.seats).every(n=>n===0));
 assert.equal(q.next().state.vacancy.outcomes[0].status,'no-eligible-vacancy');
 assert.deepEqual(q.next().state.vacancy.confirmation,[]);
 assert.equal(q.node,undefined);
 assert.equal(q.result.status,'admissions-pending');
});

test('22-D after a fully confirmed vacancy round, seal uses 8/22 without changing the teacher archive',()=>{
 const q=prepare({release:true,limitedChoices:true});
 q.next();
 assert.equal(q.next().state.vacancy.outcomes.filter(row=>row.status==='offered').length,2);
 const accepted=q.next();
 assert.equal(confirmedSummerStudents(accepted.state).size,2);
 assert.deepEqual(q.node,{id:'seal',kind:'seal',date:'2029-08-22'});
 const result=q.next();
 assert.equal(result.status,'sealed');
 assert.deepEqual(result.section.anchor,anchor);
});

test('22-D rejects fake inventory, a backdated submission, an occupied programme and a mismatched confirmation',()=>{
 const repairs=[
  ['vacancy-preferences-close',proof=>{proof.availableSeats[model]++;},/reconcile/,0],
  ['vacancy-preferences-close',proof=>{proof.rows.find(r=>r.choices.length).date='2029-08-15';},/invalid student vacancy submission/,0],
  ['vacancy-preferences-close',proof=>{proof.rows.find(r=>r.choices.length).choices=[other];},/no recorded seat/,0],
  ['vacancy-confirmation',proof=>{proof.rows[0].allocationReceiptId='wrong';},/match the published offer/,2],
 ];
 for(const [node,change,error,steps] of repairs){
  const q=prepare({release:true,insufficient:true,mutate:(id,proof)=>{if(id===node)change(proof);}});
  for(let i=0;i<steps;i++) q.next();
  assert.throws(()=>q.next(),error);
 }
});
