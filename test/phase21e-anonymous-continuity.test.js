import test from 'node:test';
import assert from 'node:assert/strict';
import {STABLE_ANONYMOUS_COHORT,FIXED_ANONYMOUS_TERM,emptyAcademics,ranking} from '../src/academics/learning.js';
import {schoolRanking} from '../src/academics/admissions.js';
import {applyAcademic,academicState} from '../src/runtime/academics.js';
import {createRandom,restoreRandom} from '../src/numeric/random.js';
import {assessmentCalendar,semester} from '../src/calendar/calendar.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {academicApply,academicAt} from './support/senior-academic.js';

const terms=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'];
const home=Array.from({length:40},(_,i)=>({id:'enrollment-'+i,personId:'p-'+i,classId:'home'}));
const form=(i,anonymousPolicy=STABLE_ANONYMOUS_COHORT)=>{const termId=terms[i],grade=Math.floor(i/2)+1,year=2026+grade-1,window=assessmentCalendar(termId,grade);return {action:'open',termId,grade,year,roster:home,classes:[{id:'home',size:40},...Array.from({length:9},(_,j)=>({id:'peer-'+j,size:40}))],anonymousPolicy,...(window.assessmentPolicy?{assessmentPolicy:window.assessmentPolicy,assessmentWindow:window}:{})};};
const ids=home.map(x=>x.personId);
const fullTerm=(s,form,rng)=>{for(const round of form.assessmentPolicy?[1,2,0]:[1,2,3,0])applyAcademic(s,{action:'assess',termId:form.termId,round,activeIds:ids},rng);
 return applyAcademic(s,{action:'close',termId:form.termId,activeIds:ids,date:'2029-05-10'},rng);};

test('stable anonymous IDs, subject mastery, all-cohort year ranks and five-term Stars persist through all six terms',()=>{
 const s=emptyAcademics(),rng=createRandom(761),old=emptyAcademics(),oldRng=createRandom(761);
 let peers=null,earlyMastery=null,oldMarks=null;
 for(let i=0;i<6;i++){
  const f=form(i),legacy=form(i,FIXED_ANONYMOUS_TERM);applyAcademic(s,f,rng);applyAcademic(old,legacy,oldRng);
  const current=s.terms[f.termId].light.map(x=>x.id), first=current[0];
  peers??=current;assert.deepEqual(current,peers);
  assert.equal(current.length,360);assert.equal(Object.keys(s.anonymousStudents).length,360);
  assert.deepEqual(Object.keys(s.anonymousStudents[first]),['subjects']);
  assert.deepEqual(rng.snapshot(),oldRng.snapshot());
  if(i===1)assert.equal(s.anonymousStudents[first].subjects.國文.mastery,earlyMastery);
  const results=fullTerm(s,f,rng);fullTerm(old,legacy,oldRng);
  assert.equal(results.length,400);
  assert.equal(ranking(s.terms[f.termId]).find(r=>r.id===ids[0]).gradePopulation,400);
  assert.equal(ranking(s.terms[f.termId],1).find(r=>r.id===ids[0]).classPopulation,40);
  assert.ok(s.terms[f.termId].light.every(r=>!r.learner&&!r.courses));
  if(i===0){
   const sub=s.anonymousStudents[first].subjects.國文;assert.ok(sub.mastery>sub.baseline);
   earlyMastery=sub.mastery;oldMarks=structuredClone(s.terms[f.termId].results);
  }
  assert.deepEqual(s.terms[terms[0]].results,oldMarks);
 }
 assert.equal(Object.keys(s.students).length,40);
 assert.equal(schoolRanking(old,2026).length,40);
 const ranks=schoolRanking(s,2026);assert.equal(ranks.length,400);assert.ok(ranks.every(r=>r.population===400&&r.termIds.length===5));
 assert.deepEqual(ranks.map(r=>r.personId).filter(id=>peers.includes(id)).sort(),[...peers].sort());
 // Actual Stars nomination applies the existing school competition against the full
 // cohort, without creating entrance profiles or NPCs for anonymous peers.
 applyAcademic(s,{action:'entrance',node:'init',date:'2028-07-24',policy:'tw-senior-admissions-h3-v1',cohort:2026,people:ids,continuousIds:ids,seed:'anonymous-stars'},rng);
 const r=applyAcademic(s,{action:'entrance',node:'stars-nominate',date:'2029-03-01',nodeId:'stars',people:ids,continuousIds:ids},rng);
 assert.equal(r.schoolCompetition.ranking.length,400);
 assert.ok(r.schoolCompetition.reservations.length>0);
 assert.ok(r.schoolCompetition.reservations.every(x=>peers.includes(x.rankingId)));
 assert.equal(Object.keys(s.entrance.students).length,40);
});

test('projection replay restores peer subjects and marks after an abandoned mid-term attempt',()=>{
 const s=emptyAcademics(),rng=createRandom(10),journal=[];
 const issue=(state,random,input)=>{const before=random.snapshot(),result=applyAcademic(state,input,random);return {input,before,result};};
 journal.push(issue(s,rng,form(0)));const assess={action:'assess',termId:terms[0],round:1,activeIds:ids};
 const checkpoint=structuredClone(journal),prior=structuredClone(s.anonymousStudents);
 journal.push(issue(s,rng,assess));assert.notDeepEqual(s.anonymousStudents,prior);
 const reopened=emptyAcademics();
 for(const e of JSON.parse(JSON.stringify(checkpoint)))assert.deepEqual(applyAcademic(reopened,e.input,restoreRandom(e.before)),e.result);
 assert.deepEqual(reopened.anonymousStudents,prior);
 assert.equal(reopened.terms[terms[0]].assessments.length,0);
 assert.deepEqual(applyAcademic(reopened,assess,restoreRandom(journal[1].before)),journal[1].result);
 assert.throws(()=>applyAcademic(reopened,assess,rng),/already recorded/);
});

test('actual v3 direct-world reload reconstructs stable anonymous subject state and original exam records',()=>{
 const seed=221,difficulty='normal',opening=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'21e-peer-save',taipeiDate:'2026-12-11',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
 const termId=terms[0],p=assessmentCalendar(termId,1);
 let w=academicApply(academicAt(opening,semester(termId).start),[{type:'academic',action:'open',termId}],'21e-peer-open');
 w=academicApply(academicAt(w,p.exams[0].dates.at(-1),'private'),[{type:'academic',action:'assess',termId,round:1}],'21e-peer-exam');
 const expected=academicState(w);
 const loaded=restoreSave(encodeSave(createSave(w,opening))).world,s=academicState(loaded);
 assert.deepEqual(s.anonymousStudents,expected.anonymousStudents);
 assert.deepEqual(s.terms[termId].assessments,expected.terms[termId].assessments);
 assert.equal(ranking(s.terms[termId],1)[0].gradePopulation,400);
 assert.equal(Object.keys(loaded.numeric.evolution.world.people).length,Object.keys(w.numeric.evolution.world.people).length);
});

test('withdrawn anonymous seat does not reappear or get double-counted as a new student',()=>{
 const s=emptyAcademics(),rng=createRandom(73),first=form(0);
 applyAcademic(s,first,rng);
 const peerClass='peer-0',withdrawn=s.terms[first.termId].light.filter(r=>r.classId===peerClass).at(-1).id;
 applyAcademic(s,{action:'sync',termId:first.termId,roster:[...home,{id:'transferred-home',personId:'former-peer',classId:'home'}],
  lightWithdrawals:[{personId:'former-peer',classId:peerClass}]},rng);
 assert.equal(s.terms[first.termId].light.length,359);
 assert.ok(!s.terms[first.termId].light.some(r=>r.id===withdrawn));
 const second=form(1);second.roster=[...home,{id:'transferred-home',personId:'former-peer',classId:'home'}];
 applyAcademic(s,second,rng);
 assert.equal(s.terms[second.termId].light.length,359);
 assert.ok(!s.terms[second.termId].light.some(r=>r.id===withdrawn));
 assert.equal(s.terms[second.termId].rows.length,41);
});
