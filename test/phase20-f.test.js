import test from 'node:test';
import assert from 'node:assert/strict';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {createIntegratedDirectOpening,createCareerOpening} from '../src/runtime/opening.js';
import {createCandidate} from '../src/player/creation.js';
import {readCareerCompletion} from '../src/runtime/career.js';
import {CLASS_RATING_CODES,RELATION_RATING_CODES,PHASE20_RATING_KEY,capturePhase20RatingTerminal} from '../src/runtime/phase20-rating-data.js';
import {projectPhase20Rating,scorePhase20RatingCandidate,PHASE20_RATING_POLICY,PHASE20_RATING_WEIGHTS} from '../src/runtime/phase20-rating.js';
import {applySchoolOperation} from '../src/world/registry.js';
import {directedKey} from '../src/world/relationships.js';
import {applyDirectTransferIn} from '../src/world/world.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';

const filled=(keys,value)=>Object.fromEntries(keys.map(k=>[k,value]));
const trial={k3:5,k4:5,gradeThresholds:[{min:80,grade:'trial-high'},{min:56.5,grade:'trial-mid'},{min:0,grade:'trial-low'}]};
let initial;
const opening=()=>structuredClone(initial??=createIntegratedDirectOpening({
 abilityDraft:createDirectAbilityDraft(75,'normal'),seed:75,subject:'數學',difficulty:'normal',taipeiDate:'2026-12-09',careerKey:'20-f-fixture',
}));
// These are isolated scoring/source tests; no fixture is a completed career or a save.
function fixture(){
 const w=opening();w.position.date='2029-06-29';
 const data={...w.extensions[PHASE20_RATING_KEY],terminal:capturePhase20RatingTerminal(w)};
 const t=data.terminal;t.abilities=filled(ABILITY_NAMES,60);t.states=filled(STATE_NAMES,80);
 return data;
}
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-10,`${a} != ${b}`);
const setGroup=(rows,code,value)=>{for(const row of Object.values(rows))row[code]=value;};

test('F1/F2/F5: terminal means only, exact approved weights and trial total 56.5',()=>{
 const d=fixture(),r=scorePhase20RatingCandidate(d,trial);
 assert.deepEqual(Object.values(PHASE20_RATING_WEIGHTS),[.35,.10,.30,.25]);
 assert.deepEqual(r.components,{s1:60,s2:80,s3:50,s4:50});
 assert.equal(r.score,56.5);assert.equal(r.grade,'trial-mid');assert.equal(r.mode,'calibration');
 assert.equal(r.classManagement.delta,0);assert.equal(r.relationships.delta,0);
 assert.equal(r.relationships.students.delta,0);assert.equal(r.relationships.caregivers.delta,0);
 assert.equal(r.classManagement.openingCount,40);assert.equal(r.relationships.caregivers.openingCount,76);
 d.terminal.abilities[ABILITY_NAMES[0]]=60.123456789;d.terminal.states[STATE_NAMES[0]]=80.987654321;
 const p=scorePhase20RatingCandidate(d,trial);near(p.components.s1,60+.123456789/6);
 near(p.components.s2,80+.987654321/4);
 near(p.score,56.5+.35*.123456789/6+.10*.987654321/4);
});

test('F3/F4: class delta 2 and mixed student/caregiver deltas 4 and -1 preserve separate denominators',()=>{
 const d=fixture(),t=d.terminal;
 for(const code of CLASS_RATING_CODES)setGroup(t.classStudents,code,52);
 for(const code of RELATION_RATING_CODES){
  const negative=['5-4','8-2'].includes(code);
  setGroup(t.relationshipStudents,code,negative?46:54);
  setGroup(t.relationshipCaregivers,code,negative?51:49);
 }
 const r=scorePhase20RatingCandidate(d,trial);
 assert.equal(r.classManagement.delta,2);assert.equal(r.components.s3,60);
 assert.equal(r.relationships.students.delta,4);assert.equal(r.relationships.caregivers.delta,-1);
 assert.equal(r.relationships.delta,3);assert.equal(r.components.s4,65);
});

test('F4: both reverse codes move in the opposite direction, for both populations',()=>{
 for(const code of ['5-4','8-2'])for(const side of ['relationshipStudents','relationshipCaregivers']){
  const d=fixture(),metric=side==='relationshipStudents'?'students':'caregivers';
  setGroup(d.terminal[side],code,40);near(projectPhase20Rating(d).relationships[metric].delta,10/6);
  setGroup(d.terminal[side],code,60);near(projectPhase20Rating(d).relationships[metric].delta,-10/6);
 }
});

test('F3/F4/F5: numeric zeros count, unselected people still count, and both transformed scores saturate',()=>{
 const d=fixture(),t=d.terminal;
 Object.values(t.classStudents)[0]['9-3']=0;
 let r=scorePhase20RatingCandidate(d,trial);
 near(r.classManagement.delta,-50/(3*40));
 assert.equal(r.classManagement.terminalCount,40);
 for(const key of ABILITY_NAMES)t.abilities[key]=100;
 for(const key of STATE_NAMES)t.states[key]=100;
 for(const code of CLASS_RATING_CODES)setGroup(t.classStudents,code,100);
 for(const code of RELATION_RATING_CODES)for(const side of ['relationshipStudents','relationshipCaregivers'])
  setGroup(t[side],code,['5-4','8-2'].includes(code)?0:100);
 r=scorePhase20RatingCandidate(d,trial);assert.equal(r.components.s3,100);assert.equal(r.components.s4,100);assert.equal(r.score,100);
 for(const key of ABILITY_NAMES)t.abilities[key]=0;
 for(const key of STATE_NAMES)t.states[key]=0;
 for(const code of CLASS_RATING_CODES)setGroup(t.classStudents,code,0);
 for(const code of RELATION_RATING_CODES)for(const side of ['relationshipStudents','relationshipCaregivers'])
  setGroup(t[side],code,['5-4','8-2'].includes(code)?100:0);
 r=scorePhase20RatingCandidate(d,trial);assert.equal(r.score,0);assert.equal(r.grade,'trial-low');
});

test('F3/F4: 38/40/42 active rosters use their own denominators and retired/added pupils are not paired',()=>{
 for(const [leave,join] of [[0,0],[2,0],[2,2],[0,2]]){
  const w=opening(),v=w.extensions[PHASE20_RATING_KEY];let n=w.numeric.evolution.world;
  const initialIds=[...n.classroom.studentIds],initialSet=new Set(initialIds);
  const removed=initialIds.slice(0,leave);
  const removedCarers=n.careLinks.filter(l=>removed.includes(l.studentId)).map(l=>l.caregiverId);
  for(const id of removed)applySchoolOperation(n,{type:'school-leave',personId:id,status:'transferred-out',reason:'test-source-only'},'2027-01-22');
  for(const gender of ['male','female'].slice(0,join))
   n=applyDirectTransferIn(n,{type:'school-enroll',personId:null,classId:n.classroom.id,action:'transfer-in',source:'test-roster-input-'+gender,gender},'2027-01-25',w.identity.careerId);
  w.numeric.evolution.world=n;
  const retained=n.classroom.studentIds[0],carer=n.careLinks.find(l=>l.studentId===retained).caregiverId;
  if(join)for(const id of n.classroom.studentIds.filter(id=>!initialSet.has(id)))n.formalStoryValues.people[id]['9-3']=80;
  // Deliberate duplicate linkage in the source census (not a saved registry)
  // verifies one carer per actual identity rather than one per care link.
  n.careLinks.push({...n.careLinks.find(l=>l.caregiverId===carer),studentId:n.classroom.studentIds[1]});
  n.formalStoryValues.towardTeacher[carer]['8-1']=80;
  // Nonscoring personal/legacy relation data must not affect the output.
  n.formalStoryValues.people[retained]['9-4']=100;
  n.reputations[directedKey(retained,n.player.current.playerId)].values['8-1']=100;
  w.position.date='2029-06-29';
  const t=capturePhase20RatingTerminal(w),r=projectPhase20Rating({...v,terminal:t});
  assert.equal(r.classManagement.openingCount,40);assert.equal(r.relationships.caregivers.openingCount,76);
  assert.equal(r.classManagement.terminalCount,40-leave+join);
  const trueCaregivers=new Set(n.careLinks.filter(l=>n.classroom.studentIds.includes(l.studentId)).map(l=>l.caregiverId));
  assert.equal(r.relationships.caregivers.terminalCount,trueCaregivers.size);
  assert.ok(removed.every(id=>!Object.hasOwn(t.classStudents,id)));
  assert.ok(removedCarers.every(id=>!Object.hasOwn(t.relationshipCaregivers,id)));
  near(r.relationships.caregivers.delta,30/(6*trueCaregivers.size));
  near(r.classManagement.delta,join*30/(3*(40-leave+join)));
  assert.equal(r.relationships.students.delta,0);
 }
});

test('F3/F4 missing legitimate values, wrong code/direction, and contextual people are not fallback inputs',()=>{
 const w=opening(),n=w.numeric.evolution.world,id=n.classroom.studentIds[0];
 w.position.date='2029-06-29';
 delete n.formalStoryValues.people[id]['9-3'];
 assert.throws(()=>capturePhase20RatingTerminal(w),/finite number/);
 n.formalStoryValues.people[id]['9-3']=50;
 n.classroom.studentIds.push('contextual-npc');
 assert.throws(()=>capturePhase20RatingTerminal(w),/No persistent story score/);
 for(const corrupt of [
  d=>{const r=Object.values(d.terminal.classStudents)[0];delete r['9-3'];r['9-4']=50;},
  d=>{Object.values(d.terminal.relationshipStudents)[0]['8-2']=101;},
  d=>{d.terminal.relationshipCaregivers=structuredClone(d.terminal.relationshipStudents);},
  d=>{d.terminal.careerId='foreign';},
  d=>{d.opening.studentCount=38;},
  d=>{d.opening.value=0;},
  d=>{d.terminal=null;},
 ]){const data=fixture();corrupt(data);assert.throws(()=>projectPhase20Rating(data));}
});

test('F6: pending and partial calibration never substitute values or feed back into a formal projection',()=>{
 const d=fixture(),before=structuredClone(d),formal=projectPhase20Rating(d);
 assert.deepEqual(formal.components,{s1:60,s2:80,s3:null,s4:null});
 assert.deepEqual(formal.missing,['k3','k4','gradeThresholds']);
 assert.equal(formal.status,'pending');assert.equal(formal.score,null);assert.equal(formal.grade,null);
 const one=scorePhase20RatingCandidate(d,{...trial,k3:null});
 assert.equal(one.components.s3,null);assert.equal(one.components.s4,50);assert.equal(one.score,null);assert.equal(one.grade,null);
 const two=scorePhase20RatingCandidate(d,{...trial,gradeThresholds:null});
 assert.equal(two.score,56.5);assert.equal(two.grade,null);assert.equal(two.status,'pending');
 assert.deepEqual(PHASE20_RATING_POLICY,{k3:null,k4:null,gradeThresholds:null});
 assert.deepEqual(d,before);assert.deepEqual(projectPhase20Rating(d),formal);
 for(const params of [
  {},{...trial,k3:0},{...trial,k4:-1},{...trial,k3:Infinity},{...trial,k3:'5'},
  {...trial,gradeThresholds:[]},{...trial,gradeThresholds:[{grade:'x',min:5}]},
  {...trial,gradeThresholds:[{grade:'x',min:50},{grade:'x',min:0}]},
  {...trial,gradeThresholds:[{grade:'x',min:0},{grade:'z',min:50}]},
  {...trial,gradeThresholds:[{grade:'x',min:101},{grade:'z',min:0}]},
 ])assert.throws(()=>scorePhase20RatingCandidate(d,params));
});

test('F7: read-only game projection does not score a new or unfinished career, for either v3 generation',()=>{
 const direct=opening();
 const legacy=createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),seed:75,
  taipeiDate:'2026-11-06',difficulty:'hard',subject:'國文',careerKey:'20-f-legacy'});
 for(const w of [legacy,direct]){
  assert.equal(readCareerCompletion(w),null);
  const save=encodeSave(createSave(w,w));
  const imported=restoreSave(save);assert.equal(readCareerCompletion(imported.world),null);
  assert.equal(encodeSave(imported),save);
 }
});
