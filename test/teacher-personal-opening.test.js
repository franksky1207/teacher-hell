import test from 'node:test';
import assert from 'node:assert/strict';
import {createCandidate,confirmCandidate,initialFromFactors,rerollCandidate,restoreCreation,sampleAbilityFactors} from '../src/player/creation.js';
import {extendFormalStoryValues} from '../src/world/formal-story-values.js';
import {targetRecord} from '../src/changes/targets.js';
import {derivePanel} from '../src/player/panel.js';
import {createRandom,restoreRandom} from '../src/numeric/random.js';
import {createCareerOpening} from '../src/runtime/opening.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';

const ids={playerId:'teacher',schoolId:'school'};
const expected='1-1 1-2 1-3 1-4 2-1 2-2 2-3 2-4 3-1 3-2 3-3 3-4 4-1 4-2 4-3 4-4 6-1 6-2 6-3 6-4 7-1 7-2 7-3 7-4 8-3 8-4 9-3 9-4 11-1 11-2'.split(' ');
const supplement='1-1 4-2 4-3 4-4 6-2 6-3 6-4 7-3 8-3 8-4 9-4'.split(' ');
function check(sources){
 const all={...sources.person,...sources.life,...sources.work};
 assert.deepEqual(Object.keys(all).sort(),[...expected,'11-3'].sort());
 for(const code of expected)assert.ok(Number.isFinite(all[code])&&all[code]>=0&&all[code]<=100,code);
 assert.equal(Object.keys(sources.outlook.values).join(),'5-4');
 assert.equal(sources.life['7-3'],all['7-3']);
 return supplement.map(code=>all[code]);
}

test('teacher opening adds 11 personal scores without advancing the existing draft stream or changing the panel',()=>{
 const seed=74, actual=createCandidate({seed,...ids}), legacyRng=createRandom(seed);
 const base=initialFromFactors(sampleAbilityFactors(legacyRng),ids);
 assert.deepEqual(actual.random,legacyRng.snapshot());
 assert.deepEqual(derivePanel(actual.candidate),derivePanel(base));
 const added=check(actual.candidate);
 assert.ok(new Set(added).size>1);
 assert.deepEqual(actual,createCandidate({seed,...ids}));
 const reroll=rerollCandidate(actual),rerollRng=restoreRandom(actual.random);
 const rerollBase=initialFromFactors(sampleAbilityFactors(rerollRng),ids);
 assert.deepEqual(reroll.random,rerollRng.snapshot());
 assert.deepEqual(derivePanel(reroll.candidate),derivePanel(rerollBase));
 assert.notDeepEqual(check(reroll.candidate),added);
 // Reloading an existing legacy draft or finished profile never backfills.
 const oldDraft={...actual,candidate:base};
 assert.deepEqual(restoreCreation(JSON.stringify(oldDraft)),oldDraft);
 assert.equal(Object.hasOwn(confirmCandidate(oldDraft).current.person,'9-4'),false);
});

for(const difficulty of ['hard','normal','easy'])test(`formal ${difficulty} career preserves all 30 teacher values on save/load`,()=>{
 const candidate=createCandidate({seed:74,...ids}), seed=75;
 const w=createCareerOpening({candidate,seed,taipeiDate:'2026-11-06',difficulty,subject:'國文',careerKey:`teacher-30-${difficulty}`});
 const player=w.numeric.evolution.world.player;
 const added=check(candidate.candidate);
 assert.deepEqual(check(player.initial),added);
 assert.deepEqual(check(player.current),added);
 const restored=restoreSave(encodeSave(createSave(w,w))).world.numeric.evolution.world.player;
 assert.deepEqual(check(restored.initial),added);
 assert.deepEqual(check(restored.current),added);
});

test('V1 story values are seeded only for legal people, survive reload, and keep the old assessment values distinct',()=>{
 const w=createCareerOpening({candidate:createCandidate({seed:74,...ids}),seed:75,taipeiDate:'2026-11-06',difficulty:'normal',subject:'國文',careerKey:'v1-holders'});
 const n=w.numeric.evolution.world,f=n.formalStoryValues,student=n.classroom.studentIds[0];
 const caregivers=new Set(n.careLinks.filter(link=>n.classroom.studentIds.includes(link.studentId)).map(link=>link.caregiverId));
 const parent=[...caregivers][0];
 assert.equal(Object.keys(f.people).length,1+40+caregivers.size);
 assert.equal(Object.keys(f.towardTeacher).length,40+caregivers.size);
 assert.equal(Object.hasOwn(f.towardTeacher,'teacher'),false);
 assert.equal(Object.hasOwn(f.people[parent],'9-3'),false);
 assert.equal(Object.hasOwn(f.people[parent],'9-4'),false);
 assert.ok(Object.keys(f.people).every(id=>id==='teacher'||n.classroom.studentIds.includes(id)||caregivers.has(id)));
 assert.ok(f.towardTeacher[parent]['12-3']>=0&&f.towardTeacher[parent]['12-3']<=15);
 const old=n.people[student].values['9-3'],v1=targetRecord(n,{kind:'formal-story-person',id:student});
 assert.equal(v1,f.people[student]);
 assert.notEqual(v1,n.people[student].values);
 assert.equal(n.people[student].values['9-3'],old);
 assert.deepEqual(extendFormalStoryValues(n,'same actors do not reroll'),f);
 const saved=restoreSave(encodeSave(createSave(w,w))).world;
 assert.deepEqual(saved.numeric.evolution.world.formalStoryValues,f);
});
