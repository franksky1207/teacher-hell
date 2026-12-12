/** Isolated read-side data only. This creates no terminal world or save. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {FICTIONAL_UNIVERSITIES} from '../src/academics/fictional-programmes.js';
import {EIGHT_CAMPUS_POLICY} from '../src/runtime/academics.js';
import {projectClassAdmissions} from '../src/runtime/notebook-class-summary.js';
import {careerDestinationLabel,currentCareerPending,readStudentCareerDestination,readPublishedSubjectResult,renderSummerAdmissions,summarizeCareerDestinations} from '../web/summer-admissions-view.js';
import {renderNotebookAcademics} from '../web/notebook-academics.js';
import {renderClassSummary} from '../web/phase20-academics.js';
import {projectCompletionAlbum,projectCompletionRating,renderCompletionSummary,renderPhase20Career} from '../web/phase20-career-view.js';
import {careerSlotStage,renderPhase20Menu} from '../web/phase20-menu.js';
import {renderPhase20Notebook} from '../web/phase20-notebook.js';
import {endingDestinationRows,renderEndingDestinations,savedEndingView} from '../web/phase22-ending-view.js';
import {publicSummerAdmissionView} from '../src/runtime/summer-admissions.js';

const seats=['june','late','partial','out'];
const students=seats.map((id,i)=>({id,name:'王'+['大文','正文','小文','一文'][i],seatNo:i+1,seat:i+1}));
const school=FICTIONAL_UNIVERSITIES[10],department=school.departments[0];
const bind={universityId:school.id,departmentId:department.id};
const offer=id=>({personId:id,status:'offered',programmeId:'fixture-programme',programmeBinding:bind});
const confirmed=id=>({...offer(id),status:'confirmed',evidenceId:'isolated-confirmation:'+id});
const completion={years:3,at:{date:'2029-06-29'},rating:{status:'rated',score:87.95,grade:'S'},
 ratingBreakdown:{components:{s1:70,s2:80,s3:90,s4:100}},
 postCareerEligibility:['june','late'].map(personId=>({personId})),
 postCareerPlacements:[{personId:'june',flow:'education',placement:{...offer('june'),route:'stars',source:'confirmed-offer'}}]};
const summer={stage:'admissions-pending',next:{id:'seal'},date:'2029-08-30',campusCompetitionPolicy:EIGHT_CAMPUS_POLICY,
 publication:{late:{date:'2029-07-30',published:true,subjects:{歷史:{status:'present',raw:0,grade:0},地理:{status:'present',raw:83.17,grade:55}}}},
 ordinary:{offers:[offer('june'),offer('late')],confirmation:[confirmed('june'),confirmed('late')]}};
const archive={data:{classId:'home',outcomes:students.slice(0,3).map(({id})=>({personId:id,qualification:{eligible:id!=='partial',certificateEligible:id==='partial'}}))}};
const registry={homeClassId:'home',classes:{home:{}},cohorts:[{classId:'home',initialStudentIds:seats}],enrollments:[],
 profiles:Object.fromEntries(students.map((s,i)=>[s.id,{displayName:s.name,gender:'male',appearance:{portraitIndex:i+1}}]))};
test('same public outcome and ID are consistent across five surfaces; June precedes August and roster is not eligibility',()=>{
 const before=structuredClone({summer,completion,archive});
 const resolve=(state,id)=>readStudentCareerDestination(completion,state,id);
 assert.equal(resolve(summer,'june').route,'stars');
 assert.equal(resolve(summer,'late').route,'ordinary-final');
 assert.equal(resolve(summer,'partial'),null);
 const album=projectCompletionAlbum(archive,registry,null,completion,summer,completion.at.date);
 const classResults=projectClassAdmissions({academic:{},students,now:completion.at.date,summer,readSummerDestination:resolve});
 const ending=endingDestinationRows({students,graduatingIds:archive.data.outcomes.map(o=>o.personId)},completion,summer);
 assert.equal(ending.find(p=>p.id==='partial').status,'pending');
 assert.equal(ending.find(p=>p.id==='out').status,'outside-class');
 assert.equal(album.length,3);
 for(const id of ['june','late']){
  const official=resolve(summer,id),label=careerDestinationLabel(official);
  assert.equal(album.find(p=>p.id===id).admissions,label);
  assert.equal(careerDestinationLabel(ending.find(p=>p.id===id)),label);
  const result=classResults.find(p=>p.id===id).results[0];
  assert.deepEqual([result.university,result.department,result.route,result.status],[school.name,department.name,official.route,'confirmed']);
  const officialSummary=renderSummerAdmissions(summer,{completion,students:[id],studentName:x=>x,readOnly:true});
  assert.ok(officialSummary.includes(label));assert.doesNotMatch(officialSummary,/data-action="summer-advance:/);
  const notebook=renderNotebookAcademics({students,terms:[],selectedId:id,summerDestination:official,ast:readPublishedSubjectResult(summer,id),
   entrance:{route:'subject-preparing',mocks:[],applications:[],offers:[],pending:['july-subject-exam','august-distribution']}});
  assert.ok(notebook.includes(label));assert.doesNotMatch(notebook,/結果未知|尚未應試/);
  if(id==='late'){
   assert.match(notebook,/歷史：0 分・0 級分/);assert.match(notebook,/地理：83.17 分・55 級分/);
   assert.match(officialSummary,/地理：83.17 分／55 級分/);
   const table=renderClassSummary({students,admissions:[],exams:[{key:'ast',published:true,subjects:['歷史','地理'],
    rows:[{...students[1],marks:readPublishedSubjectResult(summer,id).subjects}]}]},{kind:'ast'});
   assert.match(table,/0 分／0 級分/);assert.match(table,/83.17 分／55 級分/);
  }
 }
 const readOnly={...summer,stage:'sealed',next:null};
 const reread=structuredClone(readOnly);
 assert.deepEqual(projectCompletionAlbum(archive,registry,null,completion,reread,completion.at.date),album);
 assert.deepEqual({summer,completion,archive},before);
});
test('stage and public publication fences do not fabricate results, assert sealed before read-only, and do not copy rating',()=>{
 const summaries=[
  [null,null,false,'生涯進行中'],['teacher-frozen','ast-sitting-1',false,'升學未封存'],
  ['admissions-pending','seal',false,'等待封存'],['sealed',null,true,'唯讀']
 ];
 for(const [graduationStage,summerNextId,readOnly,label] of summaries){
  const summary={completed:graduationStage!==null,date:'2029-06-29',graduationStage,summerNextId},token={};
  const status=careerSlotStage(summary);
  assert.equal(status.readOnly,readOnly);assert.ok(status.status.includes(label));
  const menu=renderPhase20Menu({slot:1,summary,savedToken:token,currentToken:token,sameToken:(a,b)=>a===b});
  if(graduationStage)assert.ok(menu.includes(label));
  if(graduationStage)assert.ok(renderCompletionSummary(completion,{graduationStage,summerNextId}).includes(label));
  const notebook=renderPhase20Notebook({date:'2029-06-29',tab:'career',readonly:readOnly,careerStatus:graduationStage&&!readOnly?status.status:null});
  assert.equal(notebook.includes('完成槽唯讀'),readOnly);
 }
 const todos=['july-subject-exam','august-distribution','next-year-exam-planning'];
 assert.deepEqual(currentCareerPending(todos,null,{published:true}),todos.slice(1));
 assert.deepEqual(currentCareerPending(todos,{status:'published'}),['next-year-exam-planning']);
 assert.deepEqual(currentCareerPending(todos,{status:'confirmed'}),[]);
 const pending={...summer,date:'2029-07-29',next:{id:'ast-score-release',date:'2029-07-30'}};
 assert.equal(readPublishedSubjectResult(pending,'late'),null);
 assert.doesNotMatch(renderSummerAdmissions(pending,{readOnly:true}),/summer-advance|歷史：0/);
 assert.deepEqual(publicSummerAdmissionView({preferences:[{personId:'late',preferences:['one']}]}).preferences,[{personId:'late',preferences:['one']}]);
 const terminal=projectCompletionRating(completion);
 assert.equal(terminal.score,completion.rating.score);assert.deepEqual(terminal.breakdown.map(p=>p.score),[70,80,90,100]);
 assert.match(renderPhase20Career({stages:[],terminal},{mode:'rating'}),/87.95/);
 const seq={pages:[{act:'destinations',title:'去向'},{act:'rating',title:'總評'}]};
 assert.throws(()=>savedEndingView(seq,0,{completion,summer:pending}),/not yet available/);
 assert.match(savedEndingView(seq,1,{completion,summer}).html,/ending-seal/);
 const preview={preview:true,completion:null};
 assert.match(savedEndingView(seq,0,preview).html,/未載入正式存檔/);
 assert.doesNotMatch(savedEndingView(seq,1,preview).html,/ending-seal|87.95/);
 assert.match(savedEndingView(seq,1,{...preview,previewTerminal:terminal}).html,/87.95/);
 assert.doesNotMatch(savedEndingView(seq,1,{...preview,previewTerminal:terminal}).html,/ending-seal/);
 assert.doesNotMatch(savedEndingView(seq,1,{completion,summer:{stage:'sealed'}}).html,/ending-seal/);
});

test('CAREER-39 counts the same archived student dispositions once per person on both surfaces',()=>{
 const roster=['work','ineligible','evidence-missing','pending','confirmed','prior','not-member']
  .map((id,i)=>({id,name:id,seat:i+1,seatNo:i+1}));
 const classRoster=roster.slice(0,-1);
 // Just public read-side inputs, not a generated completed world or a save.
 const currentCompletion={postCareerPlacements:[{personId:'prior',flow:'education',
  placement:{source:'confirmed-offer',programmeId:'p',programmeBinding:bind,route:'stars'}}]};
 const readOnlyLane={stage:'admissions-pending',next:{id:'seal'},date:'2029-08-30',
  excluded:[{personId:'work',reason:'employment'},{personId:'not-member',reason:'employment'}],
  finalScore:{dispositions:[
   {personId:'ineligible',status:'not-enrolled',reason:'credential-ineligible',evidenceId:'read-side:evidence'},
   {personId:'evidence-missing',status:'not-enrolled',reason:'credential-ineligible'},
   {personId:'pending',status:'requires-resolution',reason:'no-seat',evidenceId:'read-side:pending'},
  ]},
  ordinary:{offers:[offer('confirmed')],confirmation:[confirmed('confirmed')]},
 };
 const before=structuredClone(readOnlyLane);
 const resolve=(lane,id)=>readStudentCareerDestination(currentCompletion,lane,id);
 const admissions=projectClassAdmissions({academic:{},students:classRoster,now:'2029-06-29',
  summer:readOnlyLane,readSummerDestination:resolve});
 const ending=endingDestinationRows({students:roster,graduatingIds:classRoster.map(p=>p.id)},
  currentCompletion,readOnlyLane);
 assert.deepEqual(ending.map(r=>r.status),[
  'employment','not-enrolled','pending','pending','confirmed','confirmed','outside-class',
 ]);
 assert.deepEqual(summarizeCareerDestinations([...ending,ending[0],ending[1],ending[5],{id:'not-member',status:'employment'}]),
  {roster:6,confirmed:2,employment:2,directEmployment:1,notEnrolled:1,pending:2});
 const notebook=renderClassSummary({exams:[],students:classRoster,admissions},{kind:'admissions'});
 const finale=renderEndingDestinations(ending,undefined,{summary:true});
 assert.match(notebook,/已確認錄取<\/span><strong>2 人/);
 assert.match(notebook,/已公布就業去向<\/span><strong>2 人/);
 assert.match(notebook,/直接就業 1 人及未取得合法升學結果 1 人/);
 assert.match(notebook,/未取得合法升學結果（非自主就業）/);
 assert.match(finale,/本班結屆 6 人；升學 2 人、就業 2 人（直接就業 1 人、未取得合法升學結果 1 人）、尚待正式結果 2 人/);
 const zeroAdmissions=admissions.filter(r=>['confirmed','prior'].includes(r.id));
 const zeroEnding=ending.filter(r=>['confirmed','prior'].includes(r.id));
 assert.match(renderClassSummary({exams:[],students:classRoster,admissions:zeroAdmissions},{kind:'admissions'}),
  /已公布就業去向<\/span><strong>0 人/);
 assert.match(renderEndingDestinations(zeroEnding,undefined,{summary:true}),/就業 0 人/);
 const sealed={...readOnlyLane,stage:'sealed',next:null};
 assert.deepEqual(projectClassAdmissions({academic:{},students:classRoster,now:'2029-06-29',
  summer:sealed,readSummerDestination:resolve}),admissions);
 assert.deepEqual(endingDestinationRows({students:roster,graduatingIds:classRoster.map(p=>p.id)},
  currentCompletion,sealed),ending);
 assert.deepEqual(readOnlyLane,before);
});
