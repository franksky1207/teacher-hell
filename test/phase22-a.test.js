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
