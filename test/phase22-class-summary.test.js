import test from 'node:test';
import assert from 'node:assert/strict';
import {SENIOR_CALENDAR_VERSION,assessmentCalendar} from '../src/calendar/calendar.js';
import {projectClassAdmissions,projectClassSummary} from '../src/runtime/notebook-class-summary.js';
import {FICTIONAL_UNIVERSITIES} from '../src/academics/fictional-programmes.js';
import {EIGHT_CAMPUS_POLICY,competitionForBinding} from '../src/academics/campus-competition.js';
import {PHASE20_TABS,renderPhase20Notebook} from '../web/phase20-notebook.js';
import {readStudentSummerDestination} from '../web/summer-admissions-view.js';

const students=Array.from({length:40},(_,i)=>({id:'p'+i,seatNo:i+1,name:'王同學'+i}));
const world=date=>({position:{date},extensions:{'teacher-hell/world':{plan:{calendarVersion:SENIOR_CALENDAR_VERSION}}},numeric:{evolution:{world:{registry:{homeClassId:'home',cohortStart:2026}}}}});
const snapshot='2029-06-29';
const school=FICTIONAL_UNIVERSITIES[0];
const programmeBinding={universityId:school.id,departmentId:school.departments[0].id};
const data=(academic,now=snapshot,summer=null)=>({
 students,exams:projectClassSummary({academic,world:world(now),students,summer}),admissions:projectClassAdmissions({academic,students,now,summer,readSummerDestination:readStudentSummerDestination})
});
const render=(classSummary,o={})=>renderPhase20Notebook({date:snapshot,tab:'classSummary',classSummary,classSummaryOptions:o,readonly:true});

test('class register has six notebook tabs, five tables and official two-level exam buttons',()=>{
 assert.equal(PHASE20_TABS.length,6);
 const d=data({terms:{}}),html=render(d,{termId:'2029:spring'});
 assert.equal((html.match(/role="tab"/g)||[]).length,6);
 assert.equal((html.match(/notebook-summary-kind:/g)||[]).length,5);
 assert.equal((html.match(/notebook-summary-term:/g)||[]).length,6);
 assert.equal((html.match(/notebook-summary-exam:/g)||[]).length,2);
 assert.match(html,/畢業考/);assert.doesNotMatch(html,/第二次段考|第三次段考|<select/);
 assert.match(html,/尚未公布/);
 assert.match(html,/完成槽唯讀/);
 const semester=render(d,{kind:'semester',termId:'2029:spring'});
 assert.equal((semester.match(/notebook-summary-term:/g)||[]).length,6);
 assert.doesNotMatch(semester,/notebook-summary-exam:/);
 for(const kind of ['gsat','ast','admissions'])assert.doesNotMatch(render(d,{kind}),/notebook-summary-term:/);
});

test('both school registers map each grade label to its chronological calendar term',()=>{
 const d=data({terms:{}},'2026-07-20');
 const expected=[
  ['高一上','2026:autumn'],['高一下','2027:spring'],
  ['高二上','2027:autumn'],['高二下','2028:spring'],
  ['高三上','2028:autumn'],['高三下','2029:spring'],
 ];
 for(const kind of ['exams','semester']){
  const html=render(d,{kind});
  const terms=[...html.matchAll(/data-action="notebook-summary-term:([^"]+)"[^>]*>([^<]+)/g)];
  assert.deepEqual(terms.map(([,id,label])=>[label,id]),expected,kind);
 }
});

test('scores are fully concealed before release; table uses formal weighted ranking against the entire year',()=>{
 const termId='2026:autumn',grade=1;
 const publication=assessmentCalendar(termId,grade,SENIOR_CALENDAR_VERSION).examPublications[0].date;
 const marks=[
  ...students.map(({id},i)=>({id,classId:'home',average:i,marks:{國文:i,英文:i===0?59.9:i===1?0.1:i}})),
  {id:'private-other-homeroom',classId:'other',average:100,marks:{國文:100,英文:100}}
 ];
 const t={termId,grade,assessments:[{round:1,marks}],closed:false};
 const academic={terms:{[termId]:t}};
 const hidden=data(academic,'2026-07-20');
 assert.deepEqual(hidden.exams.find(e=>e.key===termId+':1').rows,[]);
 const seen=data(academic,publication),rows=seen.exams.find(e=>e.key===termId+':1').rows;
 assert.equal(rows.length,40);
 assert.deepEqual([rows[0].marks.國文,rows[0].classRank,rows[0].gradeRank],[0,40,41]);
 assert.deepEqual([rows[39].average,rows[39].classRank,rows[39].gradeRank],[39,1,2]);
 const html=render(seen);
 assert.ok(html.includes('<td>59.9</td>')&&html.includes('<td>0.1</td>'));
 assert.match(html,/國文/);assert.match(html,/英文/);assert.match(html,/加權平均/);
 assert.equal((html.match(/班級排名/g)||[]).length,1);
 assert.equal((html.match(/年級排名/g)||[]).length,1);
 assert.doesNotMatch(html,/private-other-homeroom/);
});

test('admissions keeps forty pupils and shows only published official offers and same-slot summer confirmations',()=>{
 const academic={terms:{},entrance:{completed:[],campusCompetitionPolicy:EIGHT_CAMPUS_POLICY,students:{
  p0:{subject:{registered:true},offers:[{publishedAt:'2029-07-01',status:'regular',route:'technical',programmeBinding}]},
  p1:{confirmed:{date:'2029-05-01',route:'stars',programmeBinding}},
  p2:{offers:[{publishedAt:'2029-05-20',publishedStatus:'waitlist',status:'waitlist',route:'application',programmeBinding}]}
 }}};
 const earlier=data(academic);
 assert.equal(earlier.admissions.length,40);
 assert.deepEqual(earlier.admissions[0].results,[]);
 assert.equal(earlier.admissions[1].results[0].status,'confirmed');
 assert.equal(earlier.admissions[2].results[0].status,'waitlist');
 const summer={date:'2029-08-22',campusCompetitionPolicy:EIGHT_CAMPUS_POLICY,vacancy:{
  outcomes:[{personId:'p0',programmeId:'programmeA',programmeBinding,status:'offered'}],
  confirmation:[{personId:'p0',programmeId:'programmeA',status:'confirmed',evidenceId:'authority'}]
 }};
 const later=data(academic,snapshot,summer),chosen=later.admissions[0].results[0];
 assert.equal(chosen.status,'confirmed');
 assert.equal(chosen.route,'vacancy');
 assert.equal(chosen.university,school.name);
 assert.equal(chosen.department,school.departments[0].name);
 assert.equal(chosen.schoolLevel,competitionForBinding(programmeBinding).school.level);
 assert.equal(chosen.departmentLevel,competitionForBinding(programmeBinding).level);
 const html=render(later,{kind:'admissions'});
 assert.equal((html.match(/notebook-academic-student:/g)||[]).length,40);
 assert.match(html,/缺額補錄/);
 assert.doesNotMatch(html,/programmeA|authority/);
});

test('only the weighted average uses two decimal places in every semester and exam',()=>{
 const d=data({terms:{}});
 const schoolTables=d.exams.filter(e=>e.termId);
 assert.equal(schoolTables.length,23); // 17 official exams and six semester results
 for(const e of schoolTables){
  e.published=true;e.subjects=['數學A'];
  e.rows=[82,82.5,82.567,0,82.561].map((average,i)=>({
   ...students[i],marks:{數學A:i===3?0:82},average,classRank:i+1,gradeRank:i+11
  }));
  const html=render(d,{kind:e.round==='semester'?'semester':'exams',termId:e.termId,examKey:e.key});
  for(const [i,formatted] of ['82.00','82.50','82.57','0.00','82.56'].entries())
   assert.ok(html.includes('<td>'+formatted+'</td><td>'+(i+1)+'</td><td>'+(i+11)+'</td>'),e.key+': '+formatted);
  assert.match(html,/<td>0<\/td><td>0\.00<\/td>/);
 }
 for(const [kind,marks,expected] of [
  ['gsat',{數學A:{grade15:0,status:'present'}},/<td>0<\/td>/],
  ['ast',{數學甲:{raw:82,grade:45,status:'present'}},/82 分／45 級分/]
 ]){
  const e=d.exams.find(x=>x.key===kind);
  Object.assign(e,{published:true,subjects:Object.keys(marks),rows:[{...students[0],marks,average:82.567}]});
  const html=render(d,{kind});assert.match(html,expected);assert.doesNotMatch(html,/82\.57|加權平均/);
 }
 assert.doesNotMatch(render(d,{kind:'admissions'}),/加權平均/);
});
