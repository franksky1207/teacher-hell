import test from 'node:test';
import assert from 'node:assert/strict';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {endingStudents,readFormalEndingSequence} from '../web/phase22-ending-sequence.js';
import {endingSequenceForStudents} from '../web/phase22-ending-pages.js';
import {ENDING_PREVIEW_COPY as copy} from '../web/ending-preview-copy.js';

const start=()=>{
 const seed=224,difficulty='normal';
 return createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'22e-farewell',taipeiDate:'2026-12-12',abilityDraft:createDirectAbilityDraft(seed,difficulty)});
};
const until='2029-06-29';
test('official opening uses real profiles and portraits, but never unlocks an ending',()=>{
 const world=start(),r=world.numeric.evolution.world.registry;
 const roster=endingStudents(r,r.homeClassId,until);
 assert.deepEqual(roster.map(s=>s.id),r.cohorts[0].initialStudentIds);
 for(const s of roster)assert.deepEqual(s,{id:s.id,name:r.profiles[s.id].displayName,artId:'student-'+String(r.profiles[s.id].appearance.portraitIndex).padStart(3,'0')});
 assert.equal(new Set(roster.map(s=>s.artId)).size,40);
 assert.equal(readFormalEndingSequence(world),null);
});

test('40 to 44 farewell cast: transferred-out, re-entry, arrival order, exact text and final single',()=>{
 const r=start().numeric.evolution.world.registry;
 const original=r.cohorts[0].initialStudentIds,home=r.homeClassId;
 r.enrollments.find(e=>e.personId===original[5]).until='2027-01-25';
 for(const n of [0,1,2,3,4]){
  if(n){
   const id=['c','b','a','d'][n-1],from=['2027-07-19','2027-07-19','2028-01-25','2028-01-25'][n-1];
   // Isolated roster-only fixture, not a legal world or terminal credential.
   r.profiles[id]={displayName:'轉入測試'+id,appearance:{portraitIndex:40+n}};
   r.enrollments.push({classId:home,personId:id,from,until:null});
   if(n===1)r.enrollments.push({classId:home,personId:id,from:'2029-01-28',until:null});
  }
  const students=endingStudents(r,home,until);
  assert.deepEqual(students.map(x=>x.id),[...original,...[[],['c'],['b','c'],['b','c','a'],['b','c','a','d']][n]]);
  const pages=endingSequenceForStudents(students),cast=pages.filter(p=>p.act==='farewell');
  assert.equal(cast.length,Math.ceil((40+n)/2));
  assert.equal(cast.at(-1).cast[0].position,n%2?'center':'left');
  assert.deepEqual(cast.flatMap(p=>p.cast.map(c=>c.id)),students.map(s=>s.id));
  assert.equal(pages.findIndex(p=>p.act==='ceremony'),6+cast.length);
  assert.deepEqual(pages.slice(0,6).map(p=>p.paragraphs),copy.semesters.map(p=>p.paragraphs));
  for(let i=0;i<cast.length;i++){
   assert.equal(cast[i].background,copy.groups[i].background);
   assert.deepEqual(cast[i].paragraphs,copy.groups[i].paragraphs);
   assert.ok(cast[i].cast.every(c=>c.expression==='happy'&&c.wear==='uniform-summer'));
  }
  const page=cast[0];page.paragraphs[0]='test';
  assert.equal(endingSequenceForStudents(students).find(p=>p.act==='farewell').paragraphs[0],copy.groups[0].paragraphs[0]);
 }
 r.enrollments.push({classId:home,personId:'irrelevant',from:'2029-07-01',until:null},{classId:'elsewhere',personId:'other',from:'2027-01-01',until:null});
 assert.equal(endingStudents(r,home,until).length,44);
 r.profiles.b.appearance.portraitIndex=r.profiles.c.appearance.portraitIndex;
 assert.throws(()=>endingStudents(r,home,until),/repeated durable/);
});

test('archive player can only turn pages with explicit controls and never skips to another act',async()=>{
 const {savedEndingView,savedEndingPageIndex}=await import('../web/phase22-ending-view.js');
 const world=start(),reg=world.numeric.evolution.world.registry;
 const roster=endingStudents(reg,reg.homeClassId,until);roster[0].name='<同學>';
 const seq={pages:endingSequenceForStudents(roster)};
 assert.equal(savedEndingPageIndex(seq,0,'previous'),0);
 assert.equal(savedEndingPageIndex(seq,0,'finish'),0);
 const first=savedEndingView(seq,6);
 assert.match(first.html,/aria-label="&lt;同學&gt;"/);
 assert.match(first.html,/uniform-summer/);
 assert.match(first.html,/data-expression="happy"/);
 assert.doesNotMatch(first.html,/data-story-advance/);
 assert.equal(savedEndingPageIndex(seq,6,'next'),7);
 assert.equal(savedEndingPageIndex(seq,6,'previous'),5);
 const last=seq.pages.length-1;
 assert.equal(savedEndingPageIndex(seq,last,'next'),last);
 assert.equal(savedEndingPageIndex(seq,last,'finish'),null);
});

test('22-E frozen teacher calendar uses approved dates without declaring live admissions results',async()=>{
 const {renderPlannedSummerCalendar}=await import('../web/summer-admissions-calendar-view.js');
 assert.equal(renderPlannedSummerCalendar(null),'');
 assert.equal(renderPlannedSummerCalendar('sealed'),'');
 const calendar=renderPlannedSummerCalendar('teacher-frozen');
 assert.deepEqual([...calendar.matchAll(/<time datetime="([^"]+)"/g)].map(m=>m[1]),
  ['2029-07-14','2029-07-15','2029-07-30','2029-08-01','2029-08-05','2029-08-13']);
 assert.match(calendar,/升學結果尚未封存/);
 assert.doesNotMatch(calendar,/已錄取|已放榜|確認日期|<button/);
});

test('22-E summer UI exposes only available institutional step, and confirmation separately',async()=>{
 const {renderSummerAdmissions}=await import('../web/summer-admissions-view.js');
 const studentName=()=>'<學生>';
 const programmeName=()=>'某系';
 const frozen=renderSummerAdmissions({stage:'teacher-frozen',next:{id:'ast-sitting-1',date:'2029-07-14'},sealed:{secret:33},outcomes:null},{studentName,programmeName});
 assert.match(frozen,/summer-advance:ast-sitting-1/);
 assert.doesNotMatch(frozen,/secret|<select|<input|已確認錄取|正式分科成績/);
 const offered={personId:'a',programmeId:'g1',status:'offered'};
 const state={stage:'admissions-pending',next:{id:'distribution-confirmation',date:'2029-08-13'},outcomes:[offered]};
 const html=renderSummerAdmissions(state,{studentName,programmeName});
 assert.match(html,/&lt;學生&gt;：某系・已放榜，待確認/);
 assert.doesNotMatch(html,/已確認錄取/);
 const sealed=renderSummerAdmissions({...state,stage:'sealed',confirmation:[{personId:'a',status:'confirmed'}]},{studentName,programmeName});
 assert.match(sealed,/已確認錄取/);
 assert.doesNotMatch(sealed,/summer-advance/);
 const pending=renderSummerAdmissions({stage:'admissions-pending',next:null,outcomes:[{personId:'a',status:'no-eligible-programme'}]},{studentName,programmeName});
 assert.match(pending,/暫無符合採計條件/);
 assert.doesNotMatch(pending,/已確認錄取|summer-advance/);
});

test('22-E first ending bookmark resumes on this browser without changing a completed save',async()=>{
 const {readEndingBookmark,storeEndingBookmark}=await import('../web/phase22-ending-view.js');
 const data=new Map(),storage={getItem:key=>data.get(key),setItem:(key,value)=>data.set(key,value)};
 assert.deepEqual(readEndingBookmark(storage,'career-a'),{read:false,page:0});
 storeEndingBookmark(storage,'career-a',7);
 assert.deepEqual(readEndingBookmark(storage,'career-a'),{read:false,page:7});
 assert.deepEqual(readEndingBookmark(storage,'career-b'),{read:false,page:0});
 storeEndingBookmark(storage,'career-a',null);
 assert.deepEqual(readEndingBookmark(storage,'career-a'),{read:true,page:0});
 const unavailable={getItem(){throw Error('disabled');},setItem(){throw Error('disabled');}};
 assert.doesNotThrow(()=>storeEndingBookmark(unavailable,'career-a',1));
 assert.deepEqual(readEndingBookmark(unavailable,'career-a'),{read:false,page:0});
});

test('22-E destination sheet separates legitimate results, unconfirmed offers, and students outside the graduating class',async()=>{
 const {endingDestinationRows,renderEndingDestinations}=await import('../web/phase22-ending-view.js');
 const ids=['june','august','offer','mismatch','employment','transfer','historical','pending'];
 const sequence={students:ids.map(id=>({id,name:id==='june'?'<同學>':id}))};
 const completion={postCareerEligibility:ids.filter(id=>id!=='transfer').map(personId=>({personId})),
  postCareerPlacements:[
   {personId:'june',flow:'education',placement:{source:'confirmed-offer',programmeId:'u1',route:'stars'}},
   {personId:'historical',flow:'education',placement:{source:'guaranteed-continuation',programmeId:'historic-fallback'}}
  ]};
 const summer={
  outcomes:['august','offer','mismatch','transfer'].map(personId=>({personId,programmeId:'u2',status:'offered'})),
  confirmation:[
   {personId:'august',programmeId:'u2',status:'confirmed',evidenceId:'confirmation-1'},
   {personId:'mismatch',programmeId:'different',status:'confirmed',evidenceId:'confirmation-2'},
  ],
  excluded:[{personId:'employment',reason:'employment'}]
 };
 const before=JSON.stringify({sequence,completion,summer}),rows=endingDestinationRows(sequence,completion,summer);
 assert.deepEqual(rows.map(r=>r.status),['confirmed','confirmed','published','pending','employment','outside-class','pending','pending']);
 const html=renderEndingDestinations(rows,id=>'<'+id+'>');
 assert.match(html,/&lt;同學&gt;：繁星推薦・&lt;u1&gt;（已確認）/);
 assert.match(html,/august：分發入學・&lt;u2&gt;（已確認）/);
 assert.match(html,/offer：分發入學・&lt;u2&gt;（已放榜，待確認）/);
 assert.match(html,/transfer：未列於本班結屆紀錄/);
 assert.doesNotMatch(html,/historic-fallback|<button|<select/);
 assert.equal(JSON.stringify({sequence,completion,summer}),before);
});

test('22-E approved three-page afterword gates August until authoritative end, then shows results and rating in order',async()=>{
 const {withEndingAfterword}=await import('../web/phase22-ending-pages.js');
 const {savedEndingView,savedEndingPageIndex}=await import('../web/phase22-ending-view.js');
 const registry=start().numeric.evolution.world.registry,roster=endingStudents(registry,registry.homeClassId,until);
 const sequence={students:roster.map((s,i)=>({...s,seat:i+1})),pages:endingSequenceForStudents(roster)};
 const base=structuredClone(sequence.pages);
 const cut=withEndingAfterword(sequence,{stage:'admissions-pending',next:{id:'distribution-confirmation'}});
 assert.deepEqual(cut.pages.slice(0,-1),base);
 assert.equal(cut.pages.at(-1).act,'july');
 assert.deepEqual(cut.pages.at(-1).paragraphs,[
  '三年的導師生涯已經結束。','但對於那些剛剛離開教室的學生而言，還有一些事情，尚未畫下句點。',
  '有些人已經確定了自己的下一站，有些人則仍在為接下來的考試做準備。','日子，就這樣繼續往前走。']);
 assert.match(savedEndingView(cut,base.length).html,/查看暑期升學紀錄/);
 assert.equal(savedEndingPageIndex(cut,base.length,'finish'),null);
 const summer={stage:'admissions-pending',next:{id:'seal'}};
 const ready=withEndingAfterword(sequence,summer);
 assert.deepEqual(ready.pages.slice(base.length).map(x=>x.act),['july','august','destinations','last-narration','rating']);
 assert.deepEqual(ready.pages[base.length+1].paragraphs,[
  '隨著最後一場升學考試與分發告一段落，學生們的去向也陸續確定了。','有人即將走進另一所學校，有人準備踏入職場。',
  '從今以後，他們不再是你名冊上的學生，而是各自走向不同人生的大人。','你打開了這個班級最後一份學生去向紀錄。']);
 assert.deepEqual(ready.pages[base.length+3].paragraphs,[
  '三年裡，你做過許多決定。','有些事情處理得很好，有些事情或許還能做得更好。',
  '但無論如何，這段屬於你與這個班級的故事，已經走到了最後。','那麼，這三年的你，究竟是一位怎樣的導師呢？']);
 assert.deepEqual(sequence.pages,base);
 const completion={at:{date:until},rating:{grade:'S',score:87.95,status:'rated'},
  ratingBreakdown:{components:{s1:100,s2:100,s3:60,s4:60}},
  postCareerEligibility:roster.map(s=>({personId:s.id})),
  postCareerPlacements:roster.map(s=>({personId:s.id,flow:'education',placement:{source:'confirmed-offer',programmeId:'candidate',route:'application'}}))};
 assert.throws(()=>savedEndingView(ready,base.length+2,{summer:{stage:'admissions-pending'},completion}),/not yet available/);
 const ctx={summer,completion,programmeName:()=>'某大學・某系'};
 assert.match(savedEndingView(ready,base.length+2,ctx).html,/本班結屆 40 人；升學 40 人、就業 0 人/);
 assert.match(savedEndingView(ready,base.length+2,ctx).html,/1號/);
 const rating=savedEndingView(ready,ready.pages.length-1,ctx).html;
 assert.match(rating,/87.95/);assert.match(rating,/data-action="ending-seal">完成生涯/);
 assert.doesNotMatch(savedEndingView(ready,ready.pages.length-1,{...ctx,summer:{stage:'sealed'}}).html,/ending-seal/);
 const {renderSummerAdmissions}=await import('../web/summer-admissions-view.js');
 assert.doesNotMatch(renderSummerAdmissions(summer),/summer-advance:seal/);
});

test('22-E storage list and pause menu distinguish teacher freeze from final read-only state',async()=>{
 const {careerSlotStage,renderPhase20Menu}=await import('../web/phase20-menu.js');
 const token={},opts={slot:1,position:{date:'2029-06-29'},savedToken:token,currentToken:token,sameToken:(a,b)=>a===b};
 const summary={completed:true,date:'2029-06-29'};
 for(const graduationStage of ['teacher-frozen','admissions-pending']){
  assert.deepEqual(careerSlotStage({...summary,graduationStage}),{readOnly:false,action:'繼續升學與結局',status:'教師任期完成・升學未封存'});
  const html=renderPhase20Menu({...opts,summary:{...summary,graduationStage}});
  assert.match(html,/升學未封存/);assert.doesNotMatch(html,/唯讀|最近成功保存/);
 }
 assert.equal(careerSlotStage({...summary,graduationStage:'sealed'}).action,'唯讀查閱');
 assert.match(renderPhase20Menu({...opts,summary:{...summary,graduationStage:'sealed'}}),/完成槽・唯讀/);
});
