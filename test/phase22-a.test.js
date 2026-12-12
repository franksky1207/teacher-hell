import test from 'node:test';
import assert from 'node:assert/strict';
import {createPostGraduationSection as start,replayPostGraduationSection as replay,applyPostGraduationSection as apply,readFrozenTeacherArchive} from '../src/runtime/post-graduation.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {AST_SUBJECTS,astGrade60,scoreAstSubject,scoreAstSitting} from '../src/academics/ast-score.js';
import {astScale,subjectGrade} from '../simulation/phase21e/final-approved-model.mjs';

// Model fixtures exercise correctness of the protocol only. They are not
// official dates, projected admissions, a completed save, or game policy.
const anchor={careerId:'unit-career',completionId:'unit-june-receipt',at:'2029-06-29',teacherStates:{精神:71},teacherAbilities:{說明:68},
 rating:{status:'rated',grade:'S',score:86.18084915268318}};
const nodes=[
 {id:'exam',kind:'exam',date:'2029-07-13'},
 {id:'publish',kind:'publication',date:'2029-07-29'},
 {id:'closing',kind:'seal',date:'2029-08-19'},
];
const policy={
 id:'unit-only-no-live-admissions',
 initial:()=>({step:0,complete:false}),
 next:s=>nodes[s.step],
 canSeal:s=>s.complete,
 apply:(s,n,data)=>{
  if(n.kind==='exam'&&data!=='fixture-evidence')throw Error('evidence required');
  return {state:{step:s.step+1,complete:n.kind==='publication'},result:{fixture:true,node:n.id}};
 },
};
const command=i=>{const n=nodes[i];return {id:n.id,nodeId:n.id,kind:n.kind,date:n.date,data:i===0?'fixture-evidence':null};};
const applyAt=(raw,i)=>apply(raw,anchor,command(i),policy);

test('22-A protocol freezes teacher, resumes a JSON section, deduplicates and seals after resolved outcomes',()=>{
 const before=structuredClone(anchor),s=start(anchor,policy);
 assert.equal(replay(s,anchor,policy).status,'teacher-frozen');
 const a=applyAt(s,0);
 assert.equal(a.status,'admissions-pending');assert.equal(a.date,'2029-07-13');
 assert.equal(a.receipt.previousId,anchor.completionId);
 const resumed=JSON.parse(JSON.stringify(a.section));
 const duplicate=applyAt(resumed,0);assert.equal(duplicate.duplicate,true);assert.deepEqual(duplicate.receipt,a.receipt);
 const b=applyAt(resumed,1);assert.equal(b.receipt.previousId,a.receipt.id);
 const c=applyAt(b.section,2);
 assert.equal(c.status,'sealed');
 assert.equal(applyAt(c.section,2).duplicate,true);
 assert.throws(()=>apply(c.section,anchor,{...command(2),id:'other'},policy),/read-only/);
 assert.deepEqual(anchor,before);assert.deepEqual(c.section.anchor,before);
});
test('22-A rejects forged scores/anchor, altered results, no evidence, skipped or repeated nodes and premature seal',()=>{
 const s=start(anchor,policy),a=applyAt(s,0),b=applyAt(a.section,1);
 assert.throws(()=>applyAt(s,1),/out-of-order/);
 assert.throws(()=>applyAt(s,2),/out-of-order/);
 assert.throws(()=>apply(s,anchor,{...command(0),date:'2029-06-29'},policy),/invalid/);
 assert.throws(()=>apply(s,anchor,{...command(0),kind:'story'},policy),/invalid/);
 assert.throws(()=>apply(s,anchor,{...command(0),data:null},policy),/evidence required/);
 assert.throws(()=>apply(a.section,anchor,{...command(0),data:null},policy),/reused/);
 assert.throws(()=>apply(b.section,anchor,command(2),{...policy,canSeal:()=>false}),/missing final/);
 const altered=structuredClone(a.section);altered.receipts[0].result.fixture=false;
 assert.throws(()=>replay(altered,anchor,policy),/legal replay/);
 const alteredAnchor=structuredClone(a.section);alteredAnchor.anchor.rating.score++;
 assert.throws(()=>replay(alteredAnchor,anchor,policy),/frozen/);
 assert.throws(()=>replay(a.section,{...anchor,careerId:'another'},policy),/archive identity/);
 assert.throws(()=>replay(a.section,anchor,null),/policy is not available/);
 assert.equal(s.receipts.length,0);
});
test('an actual new formal career cannot be misidentified as a June 29 completion',()=>{
 const seed=16,difficulty='normal';
 const w=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'22a-no-fake-terminal',taipeiDate:'2026-12-12',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 assert.throws(()=>readFrozenTeacherArchive(w),/legal rated June 29/);
});
test('22-D AST checks all cent-rounded boundaries against the approved eight-subject scores',()=>{
 assert.deepEqual(Object.keys(AST_SUBJECTS).sort(),Object.keys(astScale).sort());
 for(const s of Object.keys(AST_SUBJECTS)){
  for(let g=1;g<60;g++){
   const boundary=Math.floor(100*g*astScale[s].width+.5+1e-9);
   for(const cents of [boundary-1,boundary,boundary+1])if(cents<=10000)
    assert.equal(astGrade60(s,cents/100),subjectGrade(cents/100,s),s+' '+cents);
  }
  for(const B of [0,51.55,75,91.03,100])for(const eps of [-5,0,5]){
   const r=scoreAstSubject(s,B,eps);
   assert.equal(r.grade,subjectGrade(Math.min(100,Math.max(0,55+1.2*(B-75)+eps)),s));
  }
 }
});
test('22-D AST respects real sitting status and no Chinese/English subject exam input',()=>{
 const learner={subjects:Object.fromEntries(Object.values(AST_SUBJECTS).map(s=>[s,{mastery:s==='數學A'?90:60,state:60,participation:60,attendance:60}]))};
 let draws=0;
 const rng={uniform:(min,max)=>{assert.deepEqual([min,max],[-5,5]);draws++;return 0;}};
 const r=scoreAstSitting(learner,60,{'數學甲':'present',生物:'absent',歷史:'not-registered'},rng);
 assert.equal(draws,1);
 assert.deepEqual(r['數學甲'],scoreAstSubject('數學甲',79.5,0));
 assert.deepEqual(r.生物,{raw:0,grade:0,status:'absent'});
 assert.deepEqual(r.歷史,{raw:null,grade:null,status:'not-registered'});
 assert.throws(()=>scoreAstSitting(learner,60,{國文:'present'},rng),/invalid AST/);
});

test('22-D uses the exact 19 available templates, their minima and authorised course grades',async()=>{
 const {readFileSync}=await import('node:fs');
 const {DISTRIBUTION_PROGRAMMES}=await import('../src/academics/distribution-programmes.generated.js');
 const {distributionCandidateScore}=await import('../src/academics/distribution-score.js');
 const {programmes}=JSON.parse(readFileSync(new URL('../simulation/phase21e/subject-distribution-programmes.json',import.meta.url)));
 assert.equal(Object.keys(DISTRIBUTION_PROGRAMMES).length,30);
 let audited=0;
 for(const [id,{route,requiresPractical,subjects,requirements,minimumRegistration}] of Object.entries(programmes)){
  assert.deepEqual(DISTRIBUTION_PROGRAMMES[id],{route,requiresPractical,subjects,requirements,...(minimumRegistration?{minimumRegistration}: {})});
  if(route==='general-distribution')audited++;
 }
 assert.equal(audited,19);
 const marks=(names,grade,ast=false)=>Object.fromEntries(names.map(s=>[s,{status:'present',raw:60,...(ast?{grade}:{grade15:15,grade60:grade,rawMax:100})}]));
 const entry={gsat:{published:true,subjects:marks(['英文','國文'],20)},
  ast:{published:true,subjects:marks(['歷史','地理','公民與社會'],15,true)}};
 entry.ast.subjects.歷史.grade=17;
 assert.equal(distributionCandidateScore('group1-tier0',entry),null,'87 equals, not above, the registration floor');
 entry.ast.subjects.歷史.grade++;
 assert.equal(distributionCandidateScore('group1-tier0',entry).score,98);
 entry.ast.subjects.歷史={status:'not-registered',raw:null,grade:null};
 assert.equal(distributionCandidateScore('group1-tier0',entry),null);
 assert.equal(distributionCandidateScore('group5-tier1',entry),null);
 assert.equal(distributionCandidateScore('technical-0',entry),null);
});

test('22-D distribution honors actual preferences, marks, remaining seats and cohort-scoped deterministic ties',async()=>{
 const {selectAugustDistribution}=await import('../src/academics/distribution-allocation.js');
 const {keyedRandom}=await import('../simulation/phase21e/admission-policy.mjs');
 const programme='group1-tier0',backup='group1-tier1',blocked='group5-tier1';
 const candidate=(personId,grade,raw=60,preferences=[blocked,programme,backup])=>{
  const mark=(names,scale)=>Object.fromEntries(names.map(s=>[s,{status:'present',raw,...scale}]));
  return {personId,preferenceReceiptId:'august:'+personId,eligible:true,registered:true,confirmed:false,graduationFlow:'education',preferences,
   gsat:{published:true,subjects:mark(['英文','國文'],{grade15:13,grade60:grade,rawMax:100})},
   ast:{published:true,subjects:mark(['歷史','地理','公民與社會'],{grade})}};
 };
 const seats={[programme]:1,[backup]:1},run=(submissions,seed=22)=>selectAugustDistribution({seed,availableSeats:seats,submissions});
 const [weak,strong]=[candidate('a',50),candidate('z',52)];
 const results=run([weak,strong,candidate('x',60,90,[])]);
 assert.deepEqual(results.map(r=>[r.personId,r.programmeId,r.preferenceReceiptId]),[['a',backup,'august:a'],['z',programme,'august:z']]);
 assert.ok(results.every(r=>!('confirmed' in r)));
 assert.deepEqual(run([strong,weak]),results);
 assert.equal(run([candidate('a',50,60),candidate('b',50,61)]).find(r=>r.programmeId===programme).personId,'b');
 // Keep the same weighted total; the first configured subject (英文) breaks the tie.
 const g1=candidate('a',50),g2=candidate('b',50);
 g2.gsat.subjects.英文.grade60+=2;g2.ast.subjects.歷史.grade-=3;
 const byGrade=run([g1,g2]);
 assert.equal(byGrade.find(r=>r.programmeId===programme).personId,'b');
 for(const seed of [0,1,22,0xffffffff]){
  const expected=['a','b'].sort((a,b)=>keyedRandom(seed,'august-complete-tie',a,programme).nextUint32()-keyedRandom(seed,'august-complete-tie',b,programme).nextUint32())[0];
  const pair=[candidate('a',50),candidate('b',50)];
  assert.equal(run(pair,seed).find(r=>r.programmeId===programme).personId,expected);
  assert.deepEqual(run(pair.reverse(),seed),run(pair,seed));
 }
 assert.throws(()=>run([weak,weak]),/duplicate/);
 assert.throws(()=>run([{...weak,confirmed:true}]),/only lawful/);
 assert.throws(()=>run([{...weak,graduationFlow:'employment'}]),/only lawful/);
 assert.throws(()=>selectAugustDistribution({seed:22,availableSeats:{[programme]:2},submissions:[weak]}),/inventory/);
 assert.deepEqual(selectAugustDistribution({seed:22,availableSeats:{[programme]:0},submissions:[weak]}),[]);
});

test('actual v3 input refuses a forged June checkpoint or an invented admissions lane on an active career',async()=>{
 const {frozenTeacherSaveSection}=await import('../src/runtime/post-graduation.js');
 const {createSave,encodeSave,restoreSave}=await import('../src/storage/format.js');
 const seed=16,difficulty='normal';
 const world=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'22a-active-v3',taipeiDate:'2026-12-12',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 const current=createSave(world,world);
 assert.equal(Object.hasOwn(current,'postGraduation'),false);
 assert.deepEqual(restoreSave(encodeSave(current)),current);
 const frozen=frozenTeacherSaveSection(anchor);
 frozen.anchor.teacherStates.精神=0;
 assert.equal(anchor.teacherStates.精神,71);
 for(const postGraduation of [null,frozen,{...frozen,stage:'sealed'}, {...frozen,admissions:{receipts:[{id:'forged'}]}}]){
  assert.throws(()=>restoreSave({...current,postGraduation}),{code:'POST_GRADUATION'});
 }
});

test('22-D approved game dates are immutable, ordered, and not regular teacher days',async()=>{
 const {POST_GRADUATION_MILESTONES,AUGUST_PREFERENCE_WINDOW,inAugustPreferenceWindow,FROZEN_TEACHER_END}=await import('../src/calendar/post-graduation.js');
 const {admissionCalendar}=await import('../src/calendar/admissions.js');
 const {SENIOR_CALENDAR_VERSION}=await import('../src/calendar/calendar.js');
 assert.equal(FROZEN_TEACHER_END,'2029-06-29');
 assert.deepEqual(POST_GRADUATION_MILESTONES.map(n=>[n.kind,n.date]),[
  ['exam','2029-07-14'],['exam','2029-07-15'],['publication','2029-07-30'],
  ['preference','2029-08-05'],['allocation','2029-08-13'],
 ]);
 assert.deepEqual(AUGUST_PREFERENCE_WINDOW,{start:'2029-08-01',end:'2029-08-05'});
 assert.throws(()=>{POST_GRADUATION_MILESTONES[0].date='2029-06-29';},TypeError);
 for(const date of ['2029-08-01','2029-08-05'])assert.equal(inAugustPreferenceWindow(date),true);
 for(const date of ['2029-07-31','2029-08-06','2029-08-1','2029-08-05T16:00:00','2030-08-05'])assert.equal(inAugustPreferenceWindow(date),false);
 assert(admissionCalendar(2026,SENIOR_CALENDAR_VERSION).every(n=>n.date<=FROZEN_TEACHER_END));
 assert(!POST_GRADUATION_MILESTONES.some(n=>n.kind==='seal'||n.kind==='confirmation'));
});

test('22-D stages require attested records on approved dates; an August offer is not confirmation or sealing',async()=>{
 const {summerAdmissionsPolicy,publicSummerAdmissionView}=await import('../src/runtime/summer-admissions.js');
 const {POST_GRADUATION_MILESTONES}=await import('../src/calendar/post-graduation.js');
 const {DISTRIBUTION_PROGRAMMES}=await import('../src/academics/distribution-programmes.generated.js');
 const subjects=Object.fromEntries(['數學A','歷史','地理','公民','物理','化學','生物','數學B'].map(s=>[s,
  {mastery:94,state:95,participation:95,attendance:96}]));
 const g=Object.fromEntries(['國文','英文'].map(s=>[s,{raw:88,rawMax:100,grade15:14,grade60:57,status:'present'}]));
 const p={personId:'a',credentialReceiptId:'credential-a',credential:'high-school-diploma',graduationFlow:'education',confirmed:false,gsat:{published:true,subjects:g},preparation:94,academic:{subjects},
  registration:{receiptId:'reg-a',date:'2029-06-12',subjects:['物理','歷史','地理','公民與社會']}};
 const second={...p,personId:'b',credential:'equivalent-full-study-transcript',credentialReceiptId:'credential-b',registration:{receiptId:'reg-b',date:'2029-06-12',subjects:['歷史']}};
 const frozenAcademic={careerId:anchor.careerId,completionId:anchor.completionId,seed:3155,candidates:[p,second]};
 const m=POST_GRADUATION_MILESTONES,inventory=Object.fromEntries(Object.entries(DISTRIBUTION_PROGRAMMES).filter(([,d])=>d.route==='general-distribution').map(([id])=>[id,id==='group1-tier0'?1:0]));
 const records=m.map((n,i)=>({id:'office-'+i,nodeId:n.id,date:n.date,careerId:anchor.careerId,completionId:anchor.completionId,final:true}));
 records[0].rows=[{personId:'a',subject:'物理',status:'present',id:'sit-a-0',registrationReceiptId:'reg-a'}];
 records[1].rows=[
  {personId:'a',subject:'歷史',status:'present',id:'sit-a-1',registrationReceiptId:'reg-a'},
  {personId:'a',subject:'地理',status:'absent',id:'sit-a-2',registrationReceiptId:'reg-a'},
  {personId:'a',subject:'公民與社會',status:'present',id:'sit-a-3',registrationReceiptId:'reg-a'},
  {personId:'b',subject:'歷史',status:'present',id:'sit-b-1',registrationReceiptId:'reg-b'},
 ];
 records[3].rows=[
  {personId:'a',status:'submitted',date:'2029-08-01',submittedBy:'a',choices:['group1-tier0'],id:'pref-a',registrationReceiptId:'reg-a'},
  {personId:'b',status:'not-submitted',date:'2029-08-05',choices:null,id:'pref-b',registrationReceiptId:'reg-b'},
 ];
 records[4].availableSeats=inventory;
 const policy=summerAdmissionsPolicy({frozenAcademic,authority:id=>records.find(r=>r.nodeId===id)});
 const cmd=i=>({id:'step-'+i,nodeId:m[i].id,kind:m[i].kind,date:m[i].date,data:{evidenceId:records[i].id}});
 const source=start(anchor,policy);
 assert.throws(()=>apply(source,anchor,cmd(1),policy),/out-of-order/);
 assert.throws(()=>apply(source,anchor,{...cmd(0),data:{evidenceId:'fake'}},policy),/official evidence/);
 let after=apply(source,anchor,cmd(0),policy);
 assert(!Object.hasOwn(after.receipt.result,'published'));
 assert.equal(after.receipt.result.sealed.length,1,'private receipt proves the exact mark');
 assert.deepEqual(publicSummerAdmissionView(after.state),{publication:null,outcomes:null,confirmation:null});
 const firstSaved=JSON.parse(JSON.stringify(after.section));
 assert.equal(apply(firstSaved,anchor,cmd(0),policy).duplicate,true);
 records[0].rows[0].status='absent';
 assert.throws(()=>replay(firstSaved,anchor,policy),/receipt differs from legal replay/);
 records[0].rows[0].status='present';
 after=apply(firstSaved,anchor,cmd(1),policy);
 assert.equal(after.state.publication,null);
 after=apply(after.section,anchor,cmd(2),policy);
 assert.deepEqual(after.receipt.result.published.a.subjects.地理,{raw:0,grade:0,status:'absent'});
 assert.equal(after.receipt.result.published.a.subjects.公民,undefined);
 const beforePref=after.section,choices=records[3].rows[0];
 choices.submittedBy='teacher';assert.throws(()=>apply(beforePref,anchor,cmd(3),policy),/fabricated/);
 choices.submittedBy='a';choices.date='2029-08-06';assert.throws(()=>apply(beforePref,anchor,cmd(3),policy),/late/);
 choices.date='2029-08-05';
 after=apply(beforePref,anchor,cmd(3),policy);
 after=apply(after.section,anchor,cmd(4),policy);
 assert.deepEqual(after.receipt.result.outcomes.map(({personId,status})=>[personId,status]),[['a','offered'],['b','not-submitted']]);
 assert.equal(after.status,'admissions-pending');
 assert.deepEqual(after.section.anchor,anchor);
 assert.equal(policy.canSeal(after.state),false);
 assert.deepEqual(replay(JSON.parse(JSON.stringify(after.section)),anchor,policy).state,after.state);
 assert.throws(()=>apply(after.section,anchor,{id:'new',nodeId:'confirm-now',kind:'confirmation',date:'2029-08-13',data:null},policy),/out-of-order/);
 const confirmation={id:'office-confirm',nodeId:'distribution-confirmation',date:'2029-08-17',careerId:anchor.careerId,completionId:anchor.completionId,final:true,
  rows:[{id:'confirm-a',personId:'a',submittedBy:'a',programmeId:'group1-tier0',allocationReceiptId:'office-4',preferenceReceiptId:'pref-a',status:'confirmed',date:'2029-08-17'}]};
 records.push(confirmation);
 const confirm={id:'confirm',nodeId:confirmation.nodeId,kind:'confirmation',date:confirmation.date,data:{evidenceId:confirmation.id}};
 confirmation.rows[0].submittedBy='teacher';
 assert.throws(()=>apply(after.section,anchor,confirm,policy),/come from the student/);
 confirmation.rows[0].submittedBy='a';
 const accepted=apply(after.section,anchor,confirm,policy);
 assert.equal(accepted.state.outcomes[0].status,'offered','the historical announcement stays immutable');
 assert.equal(publicSummerAdmissionView(accepted.state).confirmation[0].status,'confirmed');
 assert.equal(policy.canSeal(accepted.state),false);
 assert.throws(()=>summerAdmissionsPolicy({frozenAcademic:{...frozenAcademic,candidates:[{...p,confirmed:true}]},authority:()=>null}),/already has/);
 records[1].rows[1].subject='數學乙';
 assert.throws(()=>apply(firstSaved,anchor,cmd(1),policy),/unregistered subject/);
});

test('22-D June subject decision requires student submission and dates; unknown is never converted to a registration',async()=>{
 const {applyEntrance,GENERAL_ENTRANCE_POLICY}=await import('../src/academics/admissions.js');
 const {emptyAcademics,createLearner,GENERAL_HIGH_SCHOOL_PATHS}=await import('../src/academics/learning.js');
 const {createRandom}=await import('../src/numeric/random.js');
 const {GSAT_JOURNAL_POLICY}=await import('../src/academics/gsat-journal.js');
 const {projectSummerIntake}=await import('../src/runtime/summer-intake.js');
 const s=emptyAcademics(2),people=['registered','declined','unknown'];s.paths=GENERAL_HIGH_SCHOOL_PATHS;
 for(const [i,id] of people.entries())s.students[id]=createLearner(createRandom(154+i),2,s.paths);
 applyEntrance(s,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,
  gsatPolicy:GSAT_JOURNAL_POLICY,people,continuousIds:people,seed:'summer-intake'});
 for(const p of Object.values(s.entrance.students))Object.assign(p,{graduationFlow:'education',gsat:{registered:true,published:true,results:{英文:{grade15:10}}}});
 const choice=(id,subjects,sourceOrder=10,date='2029-06-10')=>({node:'decision',personId:id,date,sourceOrder,basisFactId:'office-choice-'+sourceOrder,
  windows:[{kind:'subject-register',window:['2029-06-05','2029-06-19']}],decision:{kind:'subject-choice',subjects}});
 assert.throws(()=>applyEntrance(s,choice('registered',['英文'])),/within-window subject evidence/);
 assert.throws(()=>applyEntrance(s,choice('registered',['歷史'],9,'2029-06-20')),/within-window subject evidence/);
 applyEntrance(s,choice('registered',['歷史','地理']));
 applyEntrance(s,choice('declined',[],11));
 const june={node:'subject-register',nodeId:'subject-register',date:'2029-06-19',sourceOrder:12,people,continuousIds:people};
 applyEntrance(s,june);
 assert.throws(()=>applyEntrance(s,choice('registered',['數學甲'],13,'2029-06-19')),/within-window subject evidence/);
 assert.deepEqual(s.entrance.students.registered.subject.registration.subjects,['歷史','地理']);
 assert.equal(s.entrance.students.unknown.subject,undefined);
 const completion={id:anchor.completionId,at:{date:anchor.at},data:{careerId:anchor.careerId,postCareerEligibility:people.map(personId=>(
  {personId,educationEligibility:'high-school-diploma',admission:{routeEligibility:'no-confirmation'}}))}};
 const result=projectSummerIntake({anchor,completion,academic:s,eligibilityReceiptId:'cohort'});
 assert.deepEqual(result.candidates.map(p=>p.personId),['registered']);
 assert.deepEqual(result.candidates[0].registration,{receiptId:'office-choice-10',date:'2029-06-10',subjects:['歷史','地理']});
 assert.deepEqual(result.excluded,[]);
 assert.deepEqual(result.unresolved,[{personId:'declined',reason:'no-valid-registration',receiptId:'office-choice-11'},
  {personId:'unknown',reason:'june-subject-choice-unverified'}]);
});

test('22-D formal NPC choices submit in-window, preserve direct employment, and never assign an unearned offer',async()=>{
 const {FICTIONAL_PROGRAMME_POLICY,fictionalProgrammeLabel}=await import('../src/academics/fictional-programmes.js');
 const {applyEntrance,GENERAL_ENTRANCE_POLICY}=await import('../src/academics/admissions.js');
 const {emptyAcademics,createLearner,GENERAL_HIGH_SCHOOL_PATHS}=await import('../src/academics/learning.js');
 const {createRandom}=await import('../src/numeric/random.js');
 const {GSAT_JOURNAL_POLICY}=await import('../src/academics/gsat-journal.js');
 const {SUMMER_STUDENT_CHOICE}=await import('../src/academics/summer-student-choice.js');
 const {projectSummerIntake}=await import('../src/runtime/summer-intake.js');
 const {officialSummerAuthority}=await import('../src/runtime/official-summer.js');
 const {summerAdmissionsPolicy,publicSummerAdmissionView}=await import('../src/runtime/summer-admissions.js');
 const {DISTRIBUTION_PROGRAMMES}=await import('../src/academics/distribution-programmes.generated.js');
 const {createPostGraduationSection:start,applyPostGraduationSection:apply,replayPostGraduationSection:replay}=await import('../src/runtime/post-graduation.js');
 const s=emptyAcademics(2),people=['candidate','worker','blocked','prior'];s.paths=GENERAL_HIGH_SCHOOL_PATHS;
 const full={raw:100,rawMax:100,grade15:15,grade60:60,status:'present'};
 const zero={raw:0,rawMax:100,grade15:0,grade60:0,status:'absent'};
 for(const [i,id] of people.entries()){
  s.students[id]=createLearner(createRandom(754+i),2,s.paths);
  for(const x of Object.values(s.students[id].subjects))Object.assign(x,{mastery:100,state:100,participation:100,attendance:100});
 }
 applyEntrance(s,{node:'init',date:'2028-07-24',cohort:2026,policy:GENERAL_ENTRANCE_POLICY,gsatPolicy:GSAT_JOURNAL_POLICY,fictionalProgrammePolicy:FICTIONAL_PROGRAMME_POLICY,people,continuousIds:people,seed:'npc-registered'});
 for(const p of Object.values(s.entrance.students))Object.assign(p,{group:1,secondaryGroup:1,preparation:100,
  graduationFlow:p.personId==='worker'?'employment':'education',gsat:{registered:true,published:true,results:{英文:full,國文:full}}});
 Object.assign(s.entrance.students.blocked.gsat,{results:{}});
 s.entrance.students.prior.confirmed={programmeId:'group1-tier1'};
 s.entrance.students.candidate.astChoice={date:'2029-06-10',sourceOrder:8,receiptId:'earlier-optional-opt-out',subjects:[]};
 applyEntrance(s,{node:'subject-register',nodeId:'subject-register',date:'2029-06-19',sourceOrder:10,people,
  continuousIds:people,studentChoicePolicy:SUMMER_STUDENT_CHOICE});
 assert.deepEqual(s.entrance.students.candidate.subject.registration.subjects,['歷史','地理','公民與社會']);
 assert.equal(s.entrance.students.candidate.subject.registration.submittedBy,'candidate');
 assert.equal(s.entrance.students.worker.subject,undefined);
 assert.equal(s.entrance.students.prior.subject,undefined);
 const completion={id:anchor.completionId,at:{date:anchor.at},data:{careerId:anchor.careerId,postCareerEligibility:people.map(personId=>({
  personId,educationEligibility:'high-school-diploma',admission:{routeEligibility:personId==='prior'?'confirmed':'no-confirmation'},
 }))}};
 const intake=projectSummerIntake({anchor,completion,academic:s,eligibilityReceiptId:'cohort'});
 assert.deepEqual(intake.excluded.map(x=>x.reason),['employment','earlier-confirmation']);
 assert.equal(s.entrance.students.blocked.astSubmissionAttempt.submittedBy,'blocked');
 assert.deepEqual(intake.unresolved,[{personId:'blocked',reason:'no-eligible-subject-route',receiptId:s.entrance.students.blocked.astSubmissionAttempt.receiptId}]);
 const inventory=Object.fromEntries(Object.keys(DISTRIBUTION_PROGRAMMES).filter(id=>DISTRIBUTION_PROGRAMMES[id].route==='general-distribution').map(id=>[id,id==='group1-tier0'?1:0]));
 const run=(candidates,seats)=>{
  const authority=officialSummerAuthority(anchor,candidates,seats);
  const policy=summerAdmissionsPolicy({frozenAcademic:{...anchor,seed:123,candidates},authority,seasonComplete:x=>x.confirmation.every(r=>r.status==='confirmed')&&x.confirmation.length===candidates.length});
  let lane=start(anchor,policy),result=replay(lane,anchor,policy);
  const step=()=>{
   const n=policy.next(result.state);
   const req={id:n.id,nodeId:n.id,kind:n.kind,date:n.date,data:n.kind==='seal'?null:{evidenceId:authority(n.id,result.state).id}};
   result=apply(JSON.parse(JSON.stringify(lane)),anchor,req,policy);lane=result.section;
   assert.equal(apply(lane,anchor,req,policy).duplicate,true);
  };
  step();step();assert.equal(publicSummerAdmissionView(result.state).publication,null);
  step();step();assert.equal(publicSummerAdmissionView(result.state).outcomes,null);
  step();step();
  if(policy.next(result.state))step();
  return result;
 };
 const valid=run(intake.candidates,inventory);
 assert.equal(valid.state.outcomes[0].programmeId,'group1-tier0');
 const pair=intake.candidates[0].registration.programmeBindings['group1-tier0'];
 assert.ok(fictionalProgrammeLabel(pair));
 assert.deepEqual(valid.state.preferences[0].programmeBindings['group1-tier0'],pair);
 assert.deepEqual(valid.state.outcomes[0].programmeBinding,pair);
 assert.deepEqual(valid.state.confirmation[0].programmeBinding,pair);
 assert.equal(valid.state.confirmation[0].status,'confirmed');assert.equal(valid.status,'sealed');
 assert.deepEqual(valid.section.anchor,anchor);
 assert.equal(run(intake.candidates,Object.fromEntries(Object.keys(inventory).map(id=>[id,0]))).state.outcomes[0].status,'not-placed');
 const invalid=run([{...intake.candidates[0],gsat:{published:true,subjects:{英文:zero,國文:zero}},
  preparation:0,academic:{subjects:Object.fromEntries(Object.keys(s.students.candidate.subjects).map(k=>[k,{mastery:0,state:0,participation:0,attendance:0}]))}}],inventory);
 assert.equal(invalid.state.outcomes[0].status,'no-eligible-programme');
 assert.equal(invalid.status,'admissions-pending');
});
