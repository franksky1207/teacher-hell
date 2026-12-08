import test from 'node:test';
import assert from 'node:assert/strict';
import {createCandidate} from '../src/player/creation.js';
import {createCareerOpening} from '../src/runtime/opening.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {directedKey,RELATION_CODES,contactKey} from '../src/world/relationships.js';
import {targetRecord} from '../src/changes/targets.js';

test('a real homeroom caregiver has a persisted 5-* holder without inventing prior contact',()=>{
 const world=createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),
  seed:75,taipeiDate:'2026-11-06',difficulty:'normal',subject:'國文',careerKey:'19F-relation-initialization'});
 const n=world.numeric.evolution.world,id=world.identity.playerId;
 const students=new Set(n.classroom.studentIds);
 const caregivers=new Set(n.careLinks.filter(link=>students.has(link.studentId)).map(link=>link.caregiverId));
 assert.ok(caregivers.size>0);
 const restored=restoreSave(encodeSave(createSave(world,world))).world.numeric.evolution.world;
 for(const person of caregivers){
  const edge=directedKey(person,id),target={kind:'relationship',id:edge};
  assert.equal(n.people[person].kind,'caregiver');
  assert.equal(n.relationships[edge].basis.kind,'care-assignment');
  assert.deepEqual(Object.keys(targetRecord(n,target)).sort(),[...RELATION_CODES].sort());
  assert.deepEqual(targetRecord(restored,target),targetRecord(n,target));
  assert.equal(Object.hasOwn(n.contacts,contactKey(person,id)),false);
 }
 assert.equal(Object.values(n.relationships).filter(e=>e.basis.kind==='care-assignment').length,caregivers.size);
});
