import test from 'node:test';
import assert from 'node:assert/strict';
import {storyPreviewSlots,storyPreviewYouthRoles} from '../src/runtime/story-preview-content.js';
import {sampleWorld,storyPreviewProjection} from '../web/story-performance-preview.js';
import {choosePreviewCast,renderPreviewCastControls} from '../web/story-preview-cast.js';
import {renderStoryView} from '../web/story-view.js';

const source=ids=>'## 3｜角色\n- **常駐數值角色槽位**：\n\n| 槽位鍵 | 人物資格 | 限制 | 備註 |\n| --- | --- | --- | --- |\n'+ids.map(([key,name])=>'| '+key+' | '+name+' | 限當事者 | 不改數值 |').join('\n')+'\n## 4｜分支\n';
const slotsOf=ids=>storyPreviewSlots(source(ids));

test('work titles and class offices use existing visual kinds, not guessed from keys or family mentions',()=>{
 const ids=[['staff_a','常駐場地調度職員'],['staff_b','本校常駐生輔職員'],['staff_c','具合格電工資格的總務技工'],['student_a','現任本班班長'],['student_b','本班在籍自願編輯'],['student_c','本班學生'],['student_d','身分未定'],['staff_d','身分未定'],['guardian_a','本班學生的合法家長'],['teacher_self','玩家導師本人']];
 assert.deepEqual([...slotsOf(ids)],[['staff_a','staff'],['staff_b','staff'],['staff_c','staff'],['student_a','student'],['student_b','student'],['student_c','student'],['guardian_a','guardian']]);
 assert.deepEqual([...storyPreviewYouthRoles(source(ids))],['student_a','student_b']);
});

test('undefined class officers use young generic silhouettes without mapping to class or transfer identities',()=>{
 const md=source([['student_a','現任本班班長'],['staff_a','本校常駐生輔職員']]);
 const preview={detail:{storyId:'G1394',sourceMarkdown:md,options:[],results:[]},hasAnnotations:true,slots:storyPreviewSlots(md),youthSilhouetteRoles:storyPreviewYouthRoles(md),
 pages:[{text:'見面',scene:'school:corridor',speaker:'student_a',presentation:'dialogue',cast:[{role:'student_a'},{role:'staff_a'}]},
 {text:'通話',scene:'school:corridor',speaker:'staff_a',presentation:'phone',cast:[]}]};
 preview.sample=sampleWorld(preview);
 const id=preview.sample.actors.get('student_a');
 assert.match(id,/^avg-preview-G1394-student_a$/);
 assert.equal(preview.sample.world.numeric.evolution.world.people[id].kind,'student');
 assert(!preview.sample.world.numeric.evolution.world.registry.cohorts[0].initialStudentIds.includes(id));
 for(const blocked of ['student-001','student-040','student-041','student-044','adult-senior-male-01'])assert(choosePreviewCast(preview,{},'student_a',blocked).error);
 const youth='adult-young-male-02';
 assert.deepEqual(choosePreviewCast(preview,{},'student_a',youth).selection,{student_a:youth});
 const options=renderPreviewCastControls(preview);assert.match(options,/學生／青年剪影/);assert.doesNotMatch(options,/student-0\d\d/);
 const project=(page,castSelection)=>storyPreviewProjection(preview,{page,castSelection}).view;
 const first=project(0,{student_a:youth}),actor=first.sceneView.cast.find(a=>a.id===id);
 assert.equal(actor.kind,'student');assert.equal(actor.artId,youth);
 assert.match(renderStoryView(first),/data-story-adult="adult-young-male-02"/);
 assert.doesNotMatch(renderStoryView(first),/data-story-portrait=/);
 assert.match(project(0,{student_a:'student-041'}).sceneView.cast.find(a=>a.id===id).artId,/^adult-young-/);
 assert.doesNotMatch(renderStoryView(project(1,{})),/data-story-(portrait|adult)=/);
});
