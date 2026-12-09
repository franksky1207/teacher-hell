import test from 'node:test';
import assert from 'node:assert/strict';
import {createCandidate} from '../src/player/creation.js';
import {ABILITY_NAMES} from '../src/player/panel.js';
import {INITIAL_STATES} from '../src/player/creation.js';
import {makeDirectTeacher,withDirectAbilities,validateOpeningAbilities} from '../src/player/direct-abilities.js';
import {createCareerOpening} from '../src/runtime/opening.js';
import {HOMEROOM_KEY} from '../src/runtime/homeroom.js';
import {ANNUAL_KEY} from '../src/runtime/annual.js';
import {REVIEW_KEY} from '../src/runtime/reviews.js';
import {DIRECT_RULES} from '../src/runtime/phase20-rules.js';
import {capturePhase20RatingOpening,capturePhase20RatingTerminal,validatePhase20RatingData,PHASE20_RATING_KEY,RELATION_RATING_CODES} from '../src/runtime/phase20-rating-data.js';
import {createSave,restoreSave,encodeSave,savedRuleGeneration,saveToken,sameToken} from '../src/storage/format.js';
import {createStoredSession} from '../src/storage/session.js';
import {validateWorld} from '../src/world/validation.js';
import {directedKey} from '../src/world/relationships.js';
import {formalNpcValue,formalNpcPersonalCodes,TOWARD_TEACHER_CODES,TEACHER_STORY_CODES} from '../src/world/story-value-contract.js';
import {deriveWorldPanel} from '../src/social/reputation.js';
import {nextProgression} from '../src/runtime/progression.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';

const score=(...values)=>Object.fromEntries(ABILITY_NAMES.map((k,i)=>[k,values[i]??values[0]]));
const raw=w=>w.numeric.evolution.world;
const cached=new Map();
const old=(seed=75)=>{if(!cached.has(seed))cached.set(seed,createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),seed,taipeiDate:'2026-11-06',difficulty:'hard',subject:'國文',careerKey:'20a-contract-only-'+seed}));return structuredClone(cached.get(seed));};
function fixture(){
 // A date-isolated contract fixture. Production is not switched to this profile.
 const w=old(178),n=raw(w),id=n.player.current.playerId;
 const {playerId,schoolId,outlook,evaluations}=n.player.current;
 n.player=makeDirectTeacher({current:{playerId,schoolId,outlook,evaluations},abilities:score(30,40,45,45,50,60),random:n.player.random,difficulty:'hard'});
 delete n.formalStoryValues.people[id];
 for(const s of n.classroom.studentIds){
  n.formalStoryValues.people[s]['9-3']=50;
  for(const k of ['9-1','9-2'])n.formalStoryValues.towardTeacher[s][k]=50;
 }
 for(const p of Object.keys(n.formalStoryValues.towardTeacher))for(const k of RELATION_RATING_CODES){
  const target=k.startsWith('5-')?n.relationships[directedKey(p,id)].values:n.formalStoryValues.towardTeacher[p];
  target[k]=50;
 }
 for(const k of [HOMEROOM_KEY,ANNUAL_KEY,REVIEW_KEY])delete w.extensions[k]; // Later lifecycle, not a generated history.
 w.versions.rules=DIRECT_RULES;
 w.extensions[PHASE20_RATING_KEY]=capturePhase20RatingOpening(w);
 return w;
}

test('opening range/totals are separate from runtime bounds; precise direct scores do not share state fields',()=>{
 for(const [d,s] of [['easy',score(75)],['normal',score(60)],['hard',score(45)]])assert.deepEqual(validateOpeningAbilities(s,d),s);
 assert.throws(()=>validateOpeningAbilities(score(75),'hard'),/difficulty total/);
 assert.throws(()=>validateOpeningAbilities(score(29,46,45,45,45,60),'hard'),/range/);
 const w=fixture(),n=raw(w),a=score(0,100,40.123456789123,60,70,80);
 n.player=withDirectAbilities(n.player,a);n.teacherStates.精神=.123456789123;
 assert.deepEqual(deriveWorldPanel(n),{...a,...INITIAL_STATES,精神:.123456789123});
 assert.deepEqual(JSON.parse(JSON.stringify(n)).player.abilities,a);
 for(const bad of [score(NaN),score(Infinity),score(-1),score(101),{},null])assert.throws(()=>withDirectAbilities(n.player,bad));
 assert.throws(()=>validateWorld({...n,player:{...n.player,current:{...n.player.current,person:{'1-1':50}}}},{stage:'runtime'}));
 assert.throws(()=>validateWorld({...n,teacherStates:undefined},{stage:'runtime'}));
});

test('40/76 official holders read 48/46 current codes, not same-number legacy records or contextual people',()=>{
 const w=fixture(),n=raw(w),s=n.classroom.studentIds[0],c=n.careLinks.find(l=>l.studentId===s).caregiverId;
 assert.equal(n.classroom.studentIds.length,40);
 assert.equal(Object.values(n.people).filter(p=>p.kind==='caregiver').length,76);
 for(const [id,count] of [[s,48],[c,46]]){
  assert.equal(formalNpcPersonalCodes(n.people[id].kind).length+TOWARD_TEACHER_CODES.length,count);
  for(const k of formalNpcPersonalCodes(n.people[id].kind))assert.ok(Number.isFinite(formalNpcValue(n,id,k,'personal')));
  for(const k of TOWARD_TEACHER_CODES)assert.ok(Number.isFinite(formalNpcValue(n,id,k,'toward-teacher')));
 }
 const edge=directedKey(s,n.player.current.playerId);
 n.formalStoryValues.towardTeacher[s]['8-1']=0;
 n.reputations[edge].values['8-1']=99;
 assert.equal(formalNpcValue(n,s,'8-1','toward-teacher'),0);
 assert.throws(()=>formalNpcValue(n,s,'8-1','personal'));
 assert.throws(()=>formalNpcValue(n,c,'9-3','personal'));
 assert.throws(()=>formalNpcValue(n,'tg-local:sample:person','5-1','toward-teacher'));
 assert.throws(()=>formalNpcValue(n,Object.keys(n.people).find(id=>n.people[id].kind==='other'),'1-1','personal'));
 delete n.formalStoryValues.towardTeacher[s]['8-1'];assert.throws(()=>formalNpcValue(n,s,'8-1','toward-teacher'));
 assert.equal(TEACHER_STORY_CODES.length,30);
});

test('opening baseline is compact, rejects legacy inheritance, and terminal projection uses pre-archive roster and true zeros',()=>{
 const w=fixture(),n=raw(w),v=w.extensions[PHASE20_RATING_KEY],s=n.classroom.studentIds[0],c=n.careLinks.find(l=>l.studentId===s).caregiverId;
 assert.equal(v.opening.value,50);assert.equal(v.terminal,null);assert.equal(Object.keys(v.opening).length,6);
 assert.throws(()=>capturePhase20RatingOpening(old(178)),/new direct career/);
 n.formalStoryValues.people[s]['9-3']=0;n.formalStoryValues.towardTeacher[c]['8-2']=0;
 assert.throws(()=>capturePhase20RatingOpening(w),/actually be 50/);
 assert.throws(()=>capturePhase20RatingTerminal(w),/final date/);
 // Schema-only terminal projection in a fixture, not a claimed terminal gameplay result.
 w.position.date='2029-06-29';
 const t=capturePhase20RatingTerminal(w);assert.equal(t.classStudents[s]['9-3'],0);assert.equal(t.relationshipCaregivers[c]['8-2'],0);
 assert.equal(Object.keys(t.classStudents).length,40);
 assert.equal(Object.keys(t.relationshipCaregivers).length,76);
 assert.equal(v.opening.value,50);
 assert.deepEqual(validatePhase20RatingData({...v,terminal:t},w.identity.careerId,n.classroom.id).terminal,t);
 delete t.classStudents[s]['9-3'];assert.throws(()=>validatePhase20RatingData({...v,terminal:t},w.identity.careerId,n.classroom.id));
 n.classroom.studentIds.length=0;assert.throws(()=>capturePhase20RatingTerminal(w),/before roster archival/);
});

test('v3 storage distinguishes rules without migrating, resetting, or enabling an unfinished career',async()=>{
 const w=fixture(),v=createSave(w,w),l=old(),legacy=createSave(l,l);
 assert.equal(v.version,3);assert.equal(savedRuleGeneration(v),'direct');assert.equal(savedRuleGeneration(legacy),'legacy');
 assert.deepEqual(restoreSave(encodeSave(v)),v);assert.deepEqual(restoreSave(encodeSave(legacy)),legacy);
 assert.throws(()=>createSave(w,l),/different rule generations/);
 assert.throws(()=>createSave(w,null),/opening checkpoint/);
 const malformed=structuredClone(v);delete malformed.world.numeric.evolution.world.player.abilities;
 assert.throws(()=>restoreSave(malformed));
 assert.doesNotThrow(()=>prepareWorldOperation(l,nextProgression(l).request));
 const slots=new Map();
 const storage={async read(k){return structuredClone(slots.get(k)??{payload:null,token:null});},async write(k,payload,expected){const old=await this.read(k);assert.ok(sameToken(expected,old.token));const result={payload:restoreSave(payload),token:saveToken({payload,generation:(old.token?.generation??0)+1})};slots.set(k,result);return structuredClone(result);}};
 const one=await createStoredSession(storage,1);await one.import(encodeSave(v),{expectedToken:null});
 const prior=one.snapshot();assert.equal(await one.export(),encodeSave(v));
 await assert.rejects(one.execute({}),{code:'PHASE20_NOT_ACTIVE'});assert.deepEqual(one.snapshot(),prior);
 await assert.rejects(one.import(encodeSave(legacy),{expectedToken:prior.token}),{code:'CONFIRM'});
 assert.equal((await storage.read(2)).payload,null);assert.equal((await storage.read(3)).payload,null);
});
