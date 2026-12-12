import {hasDirectTeacher,validateDirectTeacher} from '../player/direct-abilities.js';
import {validateFormalStoryValues} from './formal-story-values.js';
import {validateFormalNpcScoreRoster} from './story-value-contract.js';
import {validatePTeacherState,validateTeacherStates} from "../player/p-state.r-5dc4b494a07ab653.js";
import { validatePrehistory } from "./prehistory.r-5dc4b494a07ab653.js";
import { validateRegistry, historicalSchoolBasis, historicalSchoolBasisIndex } from "./registry.r-5dc4b494a07ab653.js";
import { resolveWorldEvaluations, validateSocial } from './evaluations.js';
import { assertShape, identifier } from '../player/panel.js';
import { restoreCreation } from '../player/creation.js';
import { restoreRandom } from '../numeric/random.js';
import { validateRecord } from '../numeric/record.js';
import { validateRoles } from './roles.js';
import { STUDENT_CODES, CAREGIVER_CODES, FAMILY_CODES, GROUP_CODES, SCHOOL_CODES } from './people.js';
import { RELATION_CODES, REPUTATION_CODES, directedKey, contactKey, personValues, relationshipBasis } from './relationships.js';

function table(value) { assertShape(value,Object.keys(value ?? {})); return Object.entries(value); }
export function exactRecord(value,codes) {
  validateRecord(value); assertShape(value,codes);
  // Both checks above already proved each own field is an enumerable data
  // property and every present value is legal. Only reject unset values here.
  for(const code of codes)if(value[code]===null)throw new RangeError(`Required ${code}: unset`);
}
function uniqueList(ids) {
  if (!Array.isArray(ids) || new Set(ids).size!==ids.length) throw new RangeError('Expected unique IDs');
  ids.forEach(identifier);
}

/** O(people + care links + stored relationships); no all-pairs traversal. */
export function validateWorld(world, { stage = 'initial' } = {}) {
  if (!['initial','runtime'].includes(stage)) throw new RangeError('Unknown validation stage');
  assertShape(world,['version','player','school','classroom','people','families','careLinks','contacts','relationships','reputations','random',...(Object.hasOwn(world,'social')?['social']:[]),...(Object.hasOwn(world,'registry')?['registry']:[]),...(Object.hasOwn(world,'background')?['background']:[]),...(Object.hasOwn(world,'pTeacherState')?['pTeacherState']:[]),...(Object.hasOwn(world,'teacherStates')?['teacherStates']:[]),...(Object.hasOwn(world,'formalStoryValues')?['formalStoryValues']:[])]);
  if(Object.hasOwn(world,'teacherStates')){validateTeacherStates(world.teacherStates);if(Object.hasOwn(world,'pTeacherState'))throw new RangeError('Conflicting teacher state sources');}
  if(Object.hasOwn(world,'pTeacherState'))validatePTeacherState(world.pTeacherState);
  if(Object.hasOwn(world,'formalStoryValues'))validateFormalStoryValues(world,world.formalStoryValues);
  if (world.version!==1) throw new RangeError('Unsupported world version');
  if(hasDirectTeacher(world)&&(!world.teacherStates||!world.formalStoryValues))throw new RangeError('Direct teacher requires independent states and formal NPC values');
  const player=hasDirectTeacher(world)?validateDirectTeacher(world.player):restoreCreation(world.player,{resolveEvaluations: entries => resolveWorldEvaluations(world,entries),teacherStates:world.teacherStates});
  if (player.phase!=='confirmed') throw new RangeError('Confirm player before world initialization');
  const playerId=player.current.playerId;
  assertShape(world.school,['id','mode','values']);
  if (world.school.id!==player.current.schoolId || !['private','public'].includes(world.school.mode)) throw new RangeError('School mismatch');
  exactRecord(world.school.values,SCHOOL_CODES);
  assertShape(world.classroom,['id','schoolId','teacherId','studentIds','values']);
  const classroom=world.classroom;
  identifier(classroom.id);
  if (classroom.schoolId!==world.school.id || classroom.teacherId!==playerId) throw new RangeError('Invalid class assignment');
  uniqueList(classroom.studentIds);
  if (stage==='initial' && classroom.studentIds.length!==40) throw new RangeError('First cohort must start with 40 students');
  exactRecord(classroom.values,GROUP_CODES);
  const ids=new Set([playerId,world.school.id,classroom.id]);
  if (ids.size!==3) throw new RangeError('Entity identity collision');
  const familyCounts=new Map();
  for (const [id,family] of table(world.families)) {
    assertShape(family,['id','values']); identifier(id);
    if (id!==family.id || ids.has(id)) throw new RangeError('Family identity collision');
    ids.add(id); familyCounts.set(id,{students:0,caregivers:0});
    exactRecord(family.values,FAMILY_CODES);
  }
  let students=0;
  for (const [id,person] of table(world.people)) {
    assertShape(person,['id','kind','roleIds','familyId','values']); identifier(id);
    if (id!==person.id || ids.has(id) || !['student','caregiver','other'].includes(person.kind)) throw new RangeError('Invalid person identity');
    ids.add(id); validateRoles(person.roleIds);
    exactRecord(person.values,person.kind==='student'?STUDENT_CODES:CAREGIVER_CODES);
    if (person.kind==='other') {
      if (person.familyId!==null) throw new RangeError('Other NPC household must be established separately');
    } else {
      const family=familyCounts.get(person.familyId);
      if (!family) throw new RangeError('Dangling family reference');
      if (person.kind==='student') {
        students++; family.students++;
        if (!(world.registry?person.roleIds.some(id=>[11,12,13,18].includes(id)):person.roleIds.includes(11))) throw new RangeError('Missing core student tag');
      } else {
        family.caregivers++;
        if (!person.roleIds.includes(19)) throw new RangeError('Missing caregiver tag');
      }
    }
  }
  if ((stage==='initial' && students!==40) || classroom.studentIds.some(id=>!Object.hasOwn(world.people,id) || world.people[id].kind!=='student')) throw new RangeError('Invalid core student membership');
  for (const count of familyCounts.values()) if (!count.students || !count.caregivers) throw new RangeError('Orphan household');
  if (!Array.isArray(world.careLinks)) throw new TypeError('Care links required');
  const links=new Set(), caredFor=new Set(), activeCaregivers=new Set();
  for (const link of world.careLinks) {
    assertShape(link,['studentId','caregiverId']);
    identifier(link.studentId); identifier(link.caregiverId);
    const student=Object.hasOwn(world.people,link.studentId)?world.people[link.studentId]:null;
    const caregiver=Object.hasOwn(world.people,link.caregiverId)?world.people[link.caregiverId]:null;
    const key=directedKey(link.studentId,link.caregiverId);
    if (!student || !caregiver || student.kind!=='student' || caregiver.kind!=='caregiver' || student.familyId!==caregiver.familyId || links.has(key)) throw new RangeError('Invalid care link');
    links.add(key); caredFor.add(student.id); activeCaregivers.add(caregiver.id);
  }
  if (caredFor.size!==students || Object.values(world.people).some(p=>p.kind==='caregiver' && !activeCaregivers.has(p.id))) throw new RangeError('Missing care association');
  for (const [key,contact] of table(world.contacts)) {
    assertShape(contact,['a','b','reference']); identifier(contact.reference);
    identifier(contact.a); identifier(contact.b);
    personValues(world,contact.a); personValues(world,contact.b);
    if (contact.a===contact.b || key!==contactKey(contact.a,contact.b)) throw new RangeError('Invalid contact');
  }
  const provenance=stage==='runtime'&&world.registry?historicalSchoolBasisIndex(world):null;
  for (const [key,relation] of table(world.relationships)) {
    assertShape(relation,['fromId','toId','basis','values']);
    identifier(relation.fromId); identifier(relation.toId);
    if (key!==directedKey(relation.fromId,relation.toId)) throw new RangeError('Invalid relationship key');
    assertShape(relation.basis,['kind','referenceId']);
    // Stored class provenance can outlive active membership; it is not a new contact claim.
    const fromStudent=Object.hasOwn(world.people,relation.fromId)&&world.people[relation.fromId].kind==='student';
    const toStudent=Object.hasOwn(world.people,relation.toId)&&world.people[relation.toId].kind==='student';
    const caregiverId=relation.fromId===playerId?relation.toId:relation.toId===playerId?relation.fromId:null;
    const historicalClass=stage==='runtime'&&(world.registry?historicalSchoolBasis(world,relation,provenance):relation.basis.referenceId===classroom.id&&(
      (relation.basis.kind==='teacher-assignment'&&((relation.fromId===playerId&&toStudent)||(relation.toId===playerId&&fromStudent)))||
      (relation.basis.kind==='same-class'&&fromStudent&&toStudent&&relation.fromId!==relation.toId)||
      (relation.basis.kind==='care-assignment'&&caregiverId!==null&&Object.hasOwn(world.people,caregiverId)&&world.people[caregiverId].kind==='caregiver')
    ));
    if (!historicalClass) {
      const expected=relationshipBasis(world,relation.fromId,relation.toId);
      if (expected.kind!==relation.basis.kind || expected.referenceId!==relation.basis.referenceId) throw new RangeError('Invalid relationship basis');
    }
    exactRecord(relation.values,RELATION_CODES);
    if (relation.toId===playerId && !Object.hasOwn(world.reputations,key)) throw new RangeError('Missing incoming expectation');
  }
  for (const [key,reputation] of table(world.reputations)) {
    assertShape(reputation,['fromId','toId','scope','values']); identifier(reputation.scope);
    identifier(reputation.fromId); identifier(reputation.toId);
    if (!Object.hasOwn(world.relationships,key) || key!==directedKey(reputation.fromId,reputation.toId) || (reputation.toId!==playerId && !Object.hasOwn(world.social?.attestations ?? {},key))) throw new RangeError('Dangling reputation source');
    exactRecord(reputation.values,REPUTATION_CODES);
  }
  for (const evaluation of player.current.evaluations) {
    if (evaluation.kind==='person') personValues(world,evaluation.sourceId);
    if (evaluation.kind==='group' && ![classroom.id,world.school.id].includes(evaluation.sourceId) && !world.registry?.classes[evaluation.sourceId]?.values && !Object.hasOwn(world.social?.groups ?? {},evaluation.sourceId)) throw new RangeError('Unknown evaluation group');
  }
  if (Object.hasOwn(world,'registry')) validateRegistry(world);
  if (Object.hasOwn(world,'social')) validateSocial(world);
  if(hasDirectTeacher(world))validateFormalNpcScoreRoster(world);
  validatePrehistory(world);
  assertShape(world.random,['structure','people','relationships','environment']);
  Object.values(world.random).forEach(restoreRandom);
  return world;
}
