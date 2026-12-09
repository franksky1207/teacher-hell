import test from 'node:test';
import assert from 'node:assert/strict';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {projectNotebookTeacher,renderNotebookTeacher} from '../web/notebook-teacher.js';
import {displayPlayerValue,playerValueComparison} from '../web/phase20-panel-format.js';
import {displayPanelValue} from '../src/player/panel-display.js';

test('20-G formats only deliberate public values without changing v3 display predicates',()=>{
 assert.equal(displayPlayerValue(72.3568,'教學能力'),'72.36');
 assert.equal(displayPlayerValue(65,'教學能力'),'65.00');
 assert.equal(displayPlayerValue(100,'精神'),'100.0');
 assert.equal(displayPlayerValue(85.7462,'精神'),'85.7');
 assert.equal(displayPlayerValue(null,'精神'),'—');
 assert.equal(displayPanelValue(65,'教學能力'),'65.0');
 assert.deepEqual(playerValueComparison('教學能力',50,50.018),{start:'50.00',end:'50.02',delta:'+0.02',changed:true});
});
test('20-G real career teacher record projects saved opening without students, hidden values, writes or fake days',()=>{
 const seed=80,difficulty='normal';
 const w=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'ui-teacher-test',
  taipeiDate:'2026-12-09',abilityDraft:createDirectAbilityDraft(seed,difficulty),teacherName:{surname:'林',givenName:'明哲'}});
 const before=JSON.stringify(w);
 const d=projectNotebookTeacher(w);
 assert.equal(d.name,'林明哲');assert.equal(d.difficulty,'普通');assert.equal(d.tenure,10);
 assert.equal(d.subject,'數學');assert.equal(d.current.精神,100);
 assert.deepEqual(d.current,d.opening);assert.deepEqual(d.daily,[]);
 assert.equal(d.extrema.精神.min.date,'2026-07-20');
 assert.equal(JSON.stringify(w),before);
 assert.doesNotMatch(JSON.stringify(d),/numeric|careerKey|personId/);
 assert.match(renderNotebookTeacher(d,'精神','week'),/100\.0/);
 assert.match(renderNotebookTeacher(d),/尚無可查閱資料/);
});
