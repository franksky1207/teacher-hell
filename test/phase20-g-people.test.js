import test from 'node:test';
import assert from 'node:assert/strict';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {formalNpcValue,TOWARD_TEACHER_CODES} from '../src/world/story-value-contract.js';
import {projectPhase20People,renderPhase20People} from '../web/phase20-people.js';
import {readFileSync} from 'node:fs';
import {academicWorld,assessAcademicRound,academicPublication} from './support/academic-scenario.js';
import {change,leave} from './support/school-scenario.js';
import {projectNotebookAcademics} from '../web/notebook-academics.js';
const seed=812,difficulty='normal';
const opening=()=>createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'phase20-g-roster',
  taipeiDate:'2026-12-09',abilityDraft:createDirectAbilityDraft(seed,difficulty),teacherName:{surname:'林',givenName:'明哲'}});
test('20-G roster present, directional, exact initial scores and family links',()=>{
 const w=opening(),n=w.numeric.evolution.world,old=JSON.stringify(w),p=projectPhase20People(w);
 assert.equal(p.people.filter(x=>x.kind==='student').length,40);
 assert.equal(p.people.filter(x=>x.kind==='caregiver').length,76);
 assert.deepEqual(p.vacancies,[]);
 const student=p.people.find(x=>x.kind==='student');
 assert.equal(student.status,'在籍');
 for(const row of p.people)for(const code of TOWARD_TEACHER_CODES){
  assert.equal(row.values[code].current,formalNpcValue(n,row.id,code,'toward-teacher'));
  assert.equal(row.values[code].initial,row.values[code].current);
 }
 assert.ok(p.people.some(x=>x.values['10-2'].initial!==50));
 assert.equal(student.family.every(id=>p.people.find(p=>p.id===id).family.includes(student.id)),true);
 assert.doesNotMatch(JSON.stringify(p),/"(?:1-1|9-3|9-4|11-1|11-2)":/);
 assert.equal(JSON.stringify(w),old);
 const html=renderPhase20People(p,{selectedId:student.id,mode:'cards',portrait:{artId:student.art}});
 assert.match(html,/班級關係熱力圖/);
 assert.match(html,/收起人物立繪/);
 assert.match(html,/aria-expanded="true"/);
 assert.doesNotMatch(html,/id="notebook-student-portrait"[^>]* hidden/);
 assert.match(html,/詳細關係與歷程/);
 assert.match(html,new RegExp('class="roster-card-seat">9號</span><span class="roster-card-name">'+p.people.find(x=>x.seat===9).name+'</span>'));
 assert.doesNotMatch(html,/>0[1-9]號/);
 assert.match(html,/roster-heat__cell[^>]*><button[^>]+class="roster-card-person"/);
 const list=renderPhase20People(p,{mode:'list'}).split('<details class="roster-heat"')[0];
 assert.doesNotMatch(list,/roster-card-name|>0[1-9]號/);
 for(const seat of [1,10])assert.match(list,new RegExp(
  '<span class="seat-number-inline">'+seat+'號</span> <span class="seat-name-inline">'));
 assert.doesNotMatch(html,/共同已知事件|已知人物關係圖/);
});

test('notebook V1 is portrait-first while exact relations, family, events and text roster stay available',()=>{
 const p=projectPhase20People(opening()),student=p.people.find(x=>x.kind==='student');
 const known={...student,recentKnown:[{id:'isolated-known',date:'2026-07-20',description:'<已揭露>活動紀錄'}]};
 const data={...p,people:p.people.map(x=>x.id===student.id?known:x)};
 const before=JSON.stringify(data);
 const html=renderPhase20People(data,{selectedId:student.id});
 assert.match(html,/roster-list--cards/);
 assert.match(html,/notebook-person-hero/);
 assert.match(html,/&lt;已揭露&gt;活動紀錄/);
 assert.match(html,/詳細關係與歷程/);
 assert.match(html,/家庭關係數值比較/);
 assert.equal((html.match(/<dt>/g)??[]).length,18);
 for(const code of TOWARD_TEACHER_CODES)assert.match(html,new RegExp('notebook-relation-metric:'+code));
 assert.ok(html.includes('notebook-academic-from-person:'+student.id));
 assert.ok(html.includes('notebook-events-from-person:'+student.id));
 assert.ok(html.includes('notebook-person:'+student.family[0]));
 assert.match(renderPhase20People(data,{mode:'list'}),/roster-list--list/);
 assert.equal(JSON.stringify(data),before);
});

test('notebook V1 uses neutral identity without art and never infers unknown events or values as zero',()=>{
 const person={id:'parent:known',name:'<照顧者>',kind:'caregiver',status:'照顧者',art:null,family:[],recentKnown:[]};
 const data={className:'導師班',people:[person],vacancies:[],season:'summer'};
 const html=renderPhase20People(data,{selectedId:person.id,category:'caregiver'});
 assert.match(html,/notebook-person-placeholder/);
 assert.match(html,/&lt;照顧者&gt;/);
 assert.match(html,/尚無已揭露的個別事件紀錄/);
 assert.doesNotMatch(html,/data-story-portrait|<progress|個人成績|<dd>0/);
 assert.match(html,/notebook-events-from-person:parent:known/);
});

test('notebook V1 honors only the selected approved portrait and its existing legal costume context',()=>{
 const student={id:'s',name:'正式學生',kind:'student',seat:1,status:'在籍',art:'student-001',family:[]};
 const data={people:[student],className:'智班',vacancies:[],season:'summer'};
 const html=renderPhase20People(data,{selectedId:'s',portrait:{artId:'student-001',wear:'casual',cell:'graduation-trip-2',expression:'happy'}});
 assert.match(html,/data-story-wear="casual"/);
 assert.match(html,/data-story-cell="graduation-trip-2"/);
 assert.match(html,/data-expression="happy"/);
 const unmatched=renderPhase20People(data,{selectedId:'s',portrait:{artId:'student-002',wear:'casual',cell:'graduation-trip-2',expression:'angry'}});
 assert.doesNotMatch(unmatched,/data-story-wear="casual"|data-expression="angry"/);
 assert.match(unmatched,/data-story-wear="uniform-summer"/);
 const bad={...data,people:[{...student,art:'student-000'}]};
 assert.doesNotMatch(renderPhase20People(bad,{selectedId:'s'}),/data-story-portrait/);
});

test('former students use the class register link only for published homeroom records',()=>{
 // A single assessment fixture before and after its release, without creating a career save.
 const assessed=assessAcademicRound(academicWorld(),1);
 const id=assessed.numeric.evolution.world.classroom.studentIds[0];
 for(const released of [false,true]){
  const w=change(released?academicPublication(assessed,1):assessed,'depart',[leave(id)]);
  const before=JSON.stringify(w),people=projectPhase20People(w);
  assert.equal(people.people.find(p=>p.id===id).status,'已轉出');
  assert.ok(renderPhase20People(people,{selectedId:id}).includes('notebook-academic-from-person:'+id));
  const summary=projectNotebookAcademics(w,null,null,{summary:true});
  assert.equal(summary.students.some(p=>p.id===id),released);
  assert.ok(!summary.admissions.some(p=>p.id===id));
  const detail=()=>projectNotebookAcademics(w,id,null,{player:true});
  if(released)assert.equal(detail().published.individual.length,1);
  else assert.throws(detail,RangeError);
  assert.equal(JSON.stringify(w),before);
 }
 const source=readFileSync(new URL('../web/game.js',import.meta.url),'utf8');
 const route=source.split("if(cmd==='notebook-academic-from-person')")[1].split("if(cmd===")[0];
 assert.ok(route.includes("notebookData('classSummary')"));
});
