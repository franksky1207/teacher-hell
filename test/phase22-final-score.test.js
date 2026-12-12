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

test('approved capacity is a separate capped 1/3 inventory; isolate a one-seat bottleneck without opening seats',async()=>{
 const {approvedFinalScoreInventory}=await import('../src/academics/final-score-distribution.js');
 const approved=approvedFinalScoreInventory(schoolCatalogue,'approved-receipt-fixture');
 assert.equal(approved.total,17);
 assert.equal(approved.byModel[middle],1);
 assert.equal(approved.byModel[lower],3);
 assert.ok(Object.entries(approved.byModel).every(([id,n])=>n===(id.endsWith('tier1')?1:3)));
 assert.ok(Object.keys(approved.byModel).every(id=>!id.startsWith('group8-')&&!id.endsWith('tier0')));
 const people=Array.from({length:5},(_,i)=>source('student-'+i,50-i));
 const official=apply(people,{inventory:approved});
 assert.equal(official.results.filter(r=>r.status==='suggested').length,4);
 assert.equal(official.results.filter(r=>r.status==='no-seat').length,1);
 // Research-only counterfactual. This capacity is never available to the runtime.
 const expanded={...approved,version:'research-only',byModel:{...approved.byModel,[lower]:4}};
 assert.equal(apply(people,{inventory:expanded}).results.filter(r=>r.status==='suggested').length,5);
 assert.equal(approved.byModel[lower],3);
});

test('runtime final-score receipts distinguish proven ineligibility from missing data and a capacity shortfall',async()=>{
 const {officialSummerAuthority}=await import('../src/runtime/official-summer.js');
 const {summerAdmissionsPolicy,confirmedSummerStudents,publicSummerAdmissionView,verifiedSummerSeasonComplete}=await import('../src/runtime/summer-admissions.js');
 const {createPostGraduationSection,applyPostGraduationSection,replayPostGraduationSection}=await import('../src/runtime/post-graduation.js');
 const {DISTRIBUTION_PROGRAMMES}=await import('../src/academics/distribution-programmes.generated.js');
 const {renderSummerAdmissions,readStudentSummerDestination}=await import('../web/summer-admissions-view.js');
 const anchor={careerId:'controlled-final-office',completionId:'june',at:'2029-06-29',teacherStates:{},teacherAbilities:{},rating:{status:'rated',score:86.18}};
 const family=Array.from({length:5},(_,i)=>{
  const personId='test-'+i;
  return {...source(personId,55-i),schoolCatalogue,registration:{receiptId:'registration:'+personId,date:'2029-06-19',subjects:['歷史','地理','公民與社會']},
   academic:{subjects:Object.fromEntries(['歷史','地理','公民'].map(s=>[s,{mastery:97,state:100,participation:100,attendance:100}]))},preparation:100};
 });
 const unresolved=[{personId:'known-ineligible',reason:'credential-not-established'},
  {personId:'proof-missing',reason:'missing-official-gsat'}];
 const seats=Object.fromEntries(Object.keys(DISTRIBUTION_PROGRAMMES).filter(id=>DISTRIBUTION_PROGRAMMES[id].route==='general-distribution').map(id=>[id,0]));
 const actual=officialSummerAuthority(anchor,family,seats,{unresolved});
 let change=null;
 const authority=(id,state)=>{
  const p=actual(id,state);
  if(change?.node===id)change.fn(p);
  return p;
 };
 const policy=summerAdmissionsPolicy({frozenAcademic:{...anchor,seed:42,candidates:family},authority,vacancyRound:true,finalRound:{unresolved},
  seasonComplete:s=>verifiedSummerSeasonComplete(s,family,unresolved)});
 let current=replayPostGraduationSection(createPostGraduationSection(anchor,policy),anchor,policy);
 function advance(){
  const n=policy.next(current.state);
  const req={id:n.id,nodeId:n.id,kind:n.kind,date:n.date,data:{evidenceId:authority(n.id,current.state).id}};
  current=applyPostGraduationSection(current.section,anchor,req,policy);
  assert.equal(applyPostGraduationSection(current.section,anchor,req,policy).duplicate,true);
 }
 while(policy.next(current.state).id!=='vacancy-confirmation')advance();
 assert.throws(()=>applyPostGraduationSection(current.section,anchor,{id:'p',nodeId:'final-score-release',kind:'allocation',date:'2029-08-22',data:{evidenceId:'untrusted'}},policy),/out-of-order/);
 advance();
 assert.equal(policy.next(current.state).id,'final-score-release');
 change={node:'final-score-release',fn:p=>p.inventory.byModel[lower]++};
 assert.throws(advance,/capacity or outcome evidence/);
 change=null;advance();
 assert.equal(current.receipt.result.vacancyRef,current.state.vacancy.confirmationRef);
 assert.equal(current.state.finalScore.outcomes.filter(r=>r.status==='offered').length,4);
 assert.equal(current.state.finalScore.outcomes.filter(r=>r.status==='no-seat').length,1);
 assert.equal(current.state.finalScore.outcomes.find(r=>r.status==='no-seat').sources.ast,current.state.publication['test-0'].receiptRef);
 assert.equal(current.state.finalScore.outcomes.find(r=>r.personId==='proof-missing').status,'missing-record');
 change={node:'final-score-confirmation',fn:p=>{p.rows.find(r=>r.reason==='no-seat').status='not-enrolled';}};
 assert.throws(advance,/insufficient capacity cannot/);
 change=null;advance();
 assert.equal(current.receipt.result.allocationRef,current.state.finalScore.allocationRef);
 assert.equal(confirmedSummerStudents(current.state).size,4);
 assert.equal(policy.next(current.state),undefined);
 assert.equal(policy.canSeal(current.state),false);
 const dispositions=current.state.finalScore.dispositions;
 assert.equal(dispositions.find(r=>r.reason==='no-seat').status,'requires-resolution');
 assert.equal(dispositions.find(r=>r.personId==='proof-missing').status,'requires-resolution');
 assert.equal(dispositions.find(r=>r.personId==='known-ineligible').status,'not-enrolled');
 const view=publicSummerAdmissionView(current.state);
 assert.equal(readStudentSummerDestination(view,'known-ineligible').status,'not-enrolled');
 assert.ok(dispositions.filter(r=>r.status==='confirmed').every(r=>readStudentSummerDestination(view,r.personId)?.route==='final-score'));
 assert.match(renderSummerAdmissions({...view,stage:'admissions-pending',unresolved}),/符合資格，但本輪席次不足；不列為就業/);
 assert.deepEqual(replayPostGraduationSection(JSON.parse(JSON.stringify(current.section)),anchor,policy).state.finalScore,current.state.finalScore);
});

test('conditional complement only grants the unique legal shortfall at the same full ordinary low binding',async()=>{
 const {finalScoreOneSeat,FINAL_SCORE_ONE_SEAT_POLICY}=await import('../src/runtime/final-score-round.js');
 const candidate=source('short',50);
 const enrolled=Array.from({length:3},(_,i)=>({personId:'accepted-'+i,status:'confirmed',programmeId:lower,programmeBinding:schoolCatalogue[lower]}));
 const shortage={personId:candidate.personId,status:'requires-resolution',reason:'no-seat',evidenceId:'legal-shortage'};
 const base={confirmation:[],vacancy:{confirmation:[]},publication:{short:candidate.ast},preferences:[{personId:'short',preferences:[middle,lower]}],
  finalScore:{confirmationRef:'base-confirmation',inventory:{byModel:{[middle]:1,[lower]:3},capacityRef:'base-capacity'},dispositions:[...enrolled,shortage]}};
 const applicant={...candidate,schoolCatalogue};
 const decision=finalScoreOneSeat([applicant],base);
 assert.equal(decision.programmeId,lower);
 assert.equal(decision.seats,1);
 assert.equal(decision.version,FINAL_SCORE_ONE_SEAT_POLICY);
 assert.equal(decision.shortageRef,shortage.evidenceId);
 assert.deepEqual(decision.programmeBinding,schoolCatalogue[lower]);
 assert.equal(base.finalScore.inventory.byModel[lower],3);
 function alteration(fn){const state=structuredClone(base);fn(state);return finalScoreOneSeat([applicant],state);}
 assert.equal(alteration(s=>s.finalScore.dispositions.push({...shortage,personId:'other'})),null);
 assert.equal(alteration(s=>s.finalScore.dispositions.push({...shortage,personId:'other',reason:'no-compatible-reserve-model'})),null);
 assert.equal(alteration(s=>s.finalScore.dispositions.pop()),null);
 assert.equal(alteration(s=>s.finalScore.dispositions.shift()),null);
 assert.equal(alteration(s=>s.finalScore.dispositions[0].programmeBinding=schoolCatalogue[middle]),null);
 assert.equal(alteration(s=>s.finalScore.inventory.byModel[lower]=4),null);
 assert.equal(alteration(s=>s.confirmation.push({personId:candidate.personId,status:'confirmed'})),null);
 assert.equal(finalScoreOneSeat([{...applicant,group:2}],base),null);
 const protectedCatalogue={...schoolCatalogue,[lower]:schoolCatalogue['group1-tier0']};
 assert.equal(finalScoreOneSeat([{...applicant,schoolCatalogue:protectedCatalogue}],base),null);
});
