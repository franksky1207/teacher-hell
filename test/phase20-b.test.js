import test from 'node:test';
import assert from 'node:assert/strict';
import {createDirectAbilityDraft,rerollDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {OPENING_ABILITY_TOTALS} from '../src/player/direct-abilities.js';
import {createCandidate,INITIAL_STATES} from '../src/player/creation.js';
import {createDirectCareerOpening,createCareerOpening} from '../src/runtime/opening.js';
import {runtimeOf} from '../src/runtime/model.js';
import {teacherTenure} from '../src/runtime/schedule.js';
import {seatNumbers} from '../src/runtime/seats.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {formalNpcValue,formalNpcPersonalCodes,TOWARD_TEACHER_CODES} from '../src/world/story-value-contract.js';
import {PHASE20_RATING_KEY,RELATION_RATING_CODES,CLASS_RATING_CODES} from '../src/runtime/phase20-rating-data.js';
import {studentArtForActor} from '../web/story-scene.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {preferUnusedOpeningNames} from '../src/runtime/opening-name-memory.js';

const n=w=>w.numeric.evolution.world;
const args=(seed,difficulty)=>({abilityDraft:createDirectAbilityDraft(seed^0x4044,difficulty),seed,difficulty,subject:'數學',careerKey:'20b-'+seed+'-'+difficulty,taipeiDate:'2026-12-09',teacherName:{surname:'馮',givenName:'老師'}});
test('1,500 seeds × 3 difficulties have bounded reproducible exact totals; no draft mutates itself',()=>{
 for(const d of Object.keys(OPENING_ABILITY_TOTALS)){
  const combos=new Set();
  for(let seed=0;seed<1500;seed++){
   const a=createDirectAbilityDraft(seed,d),old=JSON.stringify(a),b=rerollDirectAbilityDraft(a);
   assert.deepEqual(createDirectAbilityDraft(seed,d),a);
   assert.equal(JSON.stringify(a),old);
   for(const x of [a,b]){
    const v=Object.values(x.abilities);
    assert.ok(v.every(k=>Number.isInteger(k)&&k>=30&&k<=90));
    assert.equal(v.reduce((s,k)=>s+k,0),OPENING_ABILITY_TOTALS[d]);
    assert.equal(x.difficulty,d);
   }
   combos.add(JSON.stringify(b.abilities));
  }
  assert.ok(combos.size>=1400);
 }
});

test('24 actual new careers cover all three difficulties and verify authored family, roster and value contracts',()=>{
 const summary={};
 for(let index=0;index<24;index++){
  const mode=['easy','normal','hard'][index%3],a=args(520+index,mode);
  const w=createDirectCareerOpening(a),world=n(w),r=world.registry,ids=world.classroom.studentIds;
  const bands={pair:0,parent:0,guardian:0};
  const slots=seatNumbers(r,r.homeClassId),care=new Set(),art=new Set(),name=new Set();
  assert.deepEqual(world.player.abilities,a.abilityDraft.abilities);
  assert.deepEqual(world.teacherStates,INITIAL_STATES);
  assert.equal(teacherTenure(w),{easy:20,normal:10,hard:1}[mode]);
  assert.equal(world.background?.episodes.length??0,{easy:6,normal:4,hard:0}[mode]);
  assert.equal(world.player.initial,undefined);
  assert.ok(['person','life','work'].every(k=>!(k in world.player.current)));
  assert.ok(!Object.hasOwn(world.formalStoryValues.people,world.player.current.playerId));
  assert.equal(new Set(ids).size,40);assert.equal(world.careLinks.length,76);
  for(const id of ids){
   const p=r.profiles[id],seat=slots.get(id),picture=studentArtForActor(r,id),num=Number(picture.slice(8));
   assert.ok((seat<=20)===(p.gender==='male'));assert.ok((num<=20)===(p.gender==='male'));
   assert.ok(!name.has(p.displayName));name.add(p.displayName);
   assert.ok(!art.has(picture));art.add(picture);
   const household=world.careLinks.filter(l=>l.studentId===id);
   const roles=household.map(l=>r.profiles[l.caregiverId].familyRole).sort().join(':');
   bands[roles==='father:mother'?'pair':roles==='guardian'?'guardian':'parent']++;
   assert.equal(household.filter(l=>r.profiles[l.caregiverId].primaryContact).length,1);
   for(const l of household){assert.ok(!care.has(l.caregiverId));care.add(l.caregiverId);assert.equal(world.people[l.caregiverId].familyId,world.people[id].familyId);}
  }
  assert.equal(care.size,76);assert.deepEqual(bands,{pair:36,parent:3,guardian:1});
  assert.ok(ids.some(id=>Number(studentArtForActor(r,id).slice(8))!==slots.get(id)));
  for(const [people,kind,size] of [[ids,'student',48],[care,'caregiver',46]])for(const id of people){
   assert.equal(formalNpcPersonalCodes(kind).length+TOWARD_TEACHER_CODES.length,size);
   for(const [codes,domain] of [[formalNpcPersonalCodes(kind),'personal'],[TOWARD_TEACHER_CODES,'toward-teacher']])
    for(const code of codes){
     const value=formalNpcValue(world,id,code,domain);
     if(domain==='toward-teacher'&&RELATION_RATING_CODES.includes(code)||kind==='student'&&CLASS_RATING_CODES.includes(code)&&domain===(code==='9-3'?'personal':'toward-teacher'))
      assert.equal(value,50);
     else{const row=summary[kind+':'+domain+':'+code]??=[0,0,101,-1];row[0]+=value;row[1]++;row[2]=Math.min(row[2],value);row[3]=Math.max(row[3],value);}
    }
  }
  assert.equal(w.position.date,'2026-07-20');assert.equal(runtimeOf(w).revision,1);
  assert.equal(runtimeOf(w).history[0].data.change.type,'school-initialize');
  assert.equal(w.extensions[PHASE20_RATING_KEY].opening.value,50);
  assert.equal(w.extensions[PHASE20_RATING_KEY].terminal,null);
  assert.deepEqual(w,createDirectCareerOpening(a));
  const saved=restoreSave(encodeSave(createSave(w,w)));assert.deepEqual(saved.world,w);assert.deepEqual(saved.opening,w);
  assert.throws(()=>prepareWorldOperation(saved.world,{}),{code:'PHASE20_NOT_ACTIVE'});
 }
 for(const [key,[sum,count,min,max]] of Object.entries(summary)){
  assert.ok(Math.abs(sum/count-50)<4,key+' empirical mean '+sum/count);
  assert.ok(max-min>20,key+' must not be a constant');
 }
});

test('a confirmed roll persists with fixed names, family and portrait mappings; legacy veteran content stays compatible',()=>{
 const a=args(81,'normal'),first=createDirectCareerOpening(a);
 const next=createDirectCareerOpening({...a,abilityDraft:rerollDirectAbilityDraft(a.abilityDraft)});
 assert.notDeepEqual(n(first).player.abilities,n(next).player.abilities);
 assert.deepEqual(n(first).registry,n(next).registry);
 assert.deepEqual(n(first).formalStoryValues,n(next).formalStoryValues);
 assert.deepEqual(n(first).background,n(next).background);
 const old=createCareerOpening({...a,candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'})});
 assert.deepEqual(n(first).background,n(old).background);
 const ids=n(next).classroom.studentIds,profiles=n(next).registry.profiles;
 preferUnusedOpeningNames(next,ids.map(id=>[...profiles[id].displayName].slice(1).join('')));
 const reloaded=restoreSave(encodeSave(createSave(next,next)));
 assert.deepEqual(reloaded.world,next);
 assert.throws(()=>createDirectCareerOpening({...a,difficulty:'hard'}),/different difficulty/);
 const wrong=structuredClone(next);delete n(wrong).registry.profiles[ids[0]].appearance.portraitIndex;
 assert.throws(()=>createSave(wrong,wrong),/portrait/);
});
