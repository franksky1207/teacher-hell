/** Read-only notebook visual presentation contracts; no world or save creation. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderAcademicIndividual,renderClassSummary} from '../web/phase20-academics.js';
import {renderNotebookTeacher} from '../web/notebook-teacher.js';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';

const pupils=[{id:'a',name:'王同學',seatNo:1},{id:'b',name:'林同學',seatNo:2}];
const exam=(published=true)=>({key:'first',termId:'2026:autumn',round:1,date:'2026-10-07',examLabel:'第一次段考',subjects:['數學'],published,
 rows:[{...pupils[0],average:0,marks:{數學:0},classRank:2,gradeRank:12},{...pupils[1],average:82.5,marks:{數學:83},classRank:1,gradeRank:3}]});
test('class visual overview uses only disclosed finite averages, preserving raw tables and zero',()=>{
 const data={exams:[exam()],students:pupils,admissions:[]};
 const before=JSON.stringify(data),html=renderClassSummary(data);
 assert.match(html,/class-summary-distribution/);assert.match(html,/41\.25/);assert.match(html,/有效成績<\/span><strong>2 人/);
 assert.match(html,/<td>0<\/td><td>0\.00<\/td><td>2<\/td><td>12<\/td>/);
 assert.match(html,/<td>82\.50<\/td><td>1<\/td><td>3<\/td>/);
 assert.equal(JSON.stringify(data),before);
 const hidden=renderClassSummary({...data,exams:[exam(false)]});
 assert.doesNotMatch(hidden,/41\.25|class-summary-distribution/);assert.match(hidden,/尚未公布/);
});
test('GSAT and AST tables never reuse school-score mean or distribution',()=>{
 for(const [kind,marks] of [['gsat',{數學:{grade15:0}}],['ast',{數學:{raw:0,grade:0,status:'present'}}]]){
  const html=renderClassSummary({students:pupils,exams:[{key:kind,published:true,subjects:['數學'],rows:[{...pupils[0],average:99,marks}]}]},{kind});
  assert.doesNotMatch(html,/本次平均|class-summary-distribution|99\.00/);
 }
});
test('the class admissions register keeps disclosed mock marks and graduation review without re-counting offers',()=>{
 const data={exams:[],students:pupils,admissions:[],publicSummary:{
  mocks:[{date:'2028-09-06',family:'gsat',average:40,marks:[{name:'王同學',score:0},{name:'林同學',score:80}]}],
  graduation:[{name:'王同學',status:'incomplete',reasons:['required-credits']},{name:'林同學',status:'graduation',reasons:[]}]
 }};
 const before=JSON.stringify(data),html=renderClassSummary(data,{kind:'admissions'});
 assert.match(html,/班級平均學測模考趨勢/);assert.match(html,/班級平均 40\.0/);
 assert.match(html,/王同學：0\.0/);assert.match(html,/林同學：80\.0/);
 assert.match(html,/王同學：尚未符合畢業條件（必修學分不足）/);
 assert.match(html,/林同學：符合畢業條件/);
 assert.doesNotMatch(html,/確認錄取：/);
 assert.doesNotMatch(renderClassSummary(data,{kind:'gsat'}),/模考|畢業條件/);
 assert.equal(JSON.stringify(data),before);
});
test('personal academic charts precede details and preserve missing ranking states',()=>{
 const html=renderAcademicIndividual({published:{individual:[],exams:[]}});
 assert.match(html,/academic-visual-overview/);assert.match(html,/尚無已公布/);assert.doesNotMatch(html,/<svg/);
});
test('teacher foreground radar and four states keep source data and all controls',()=>{
 const current=Object.fromEntries([...ABILITY_NAMES,...STATE_NAMES].map(k=>[k,75]));
 const d={name:'王老師',date:'2026-07-20',year:1,semester:'2026:autumn',subject:'數學',tenure:10,difficulty:'普通',className:'智班',
 current,opening:{...current},daily:[],reports:[],extrema:Object.fromEntries([...ABILITY_NAMES,...STATE_NAMES].map(k=>[k,{min:null,max:null}]))};
 const before=JSON.stringify(d),html=renderNotebookTeacher(d);
 assert.match(html,/teacher-record__hero/);assert.match(html,/teacher-record__radar/);assert.match(html,/teacher-record__states/);
 assert.equal((html.match(/data-action="teacher-range:/g)||[]).length,4);
 assert.match(html,/教師資料與六能力精確值/);assert.equal(JSON.stringify(d),before);
});
