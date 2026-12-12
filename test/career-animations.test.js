import test from 'node:test';
import assert from 'node:assert/strict';
import {runInNewContext} from 'node:vm';
import {readFileSync} from 'node:fs';
import {calendarDay,gradeAt,positionFor,CALENDAR_VERSION} from '../src/calendar/calendar.js';
import {addDays,datesBetween} from '../src/calendar/civil.js';
import {admittedAnimationCast,createAnimationJournal,dailyCareerAnimation,milestoneCareerAnimations,careerRatingAnimation,registeredSummerExamAnimation} from '../web/career-animation-triggers.js';

const PATH='../web/studio-animations/player/';
const showcase=runInNewContext(['program.js','encounters.js','moments.js'].map(name=>
 readFileSync(new URL(PATH+name,import.meta.url),'utf8')).join('\n')+
 '\nprogram.map((item,i)=>({code:i<9?\'A\'+(i+1):i<26?\'B\'+(i-8):\'C\'+(i-25),versions:item.versions.length}))');
const code=x=>x.code[0]+x.code.slice(1).padStart(2,'0');
const day=(date)=>calendarDay(date,gradeAt(date,2026),CALENDAR_VERSION);
function controlled(date,slot=day(date).slots[0].id,history=[],facts=[]){
 return {versions:{rules:'n1-n8-v1'},identity:{careerId:'display-test'},position:positionFor(date,slot,2026),
  extensions:{'teacher-hell/world':{plan:{startYear:2026,calendarVersion:CALENDAR_VERSION,cursor:42},history,facts}},
  numeric:{evolution:{world:{people:{},registry:{}}}}};
}
const projected=(date,slot,history,facts,options)=>milestoneCareerAnimations(controlled(date,slot,history,facts),options);
function slotReceipt(date,slotId,activityIds=[]){
 return {type:'slot-complete',cursor:42,at:{date,slotId},data:{activityIds}};
}
test('catalog holds the full unchanged 9/17/20 formats and 104 versions',()=>{
 assert.equal(showcase.length,46);
 assert.equal(showcase.reduce((n,item)=>n+item.versions,0),104);
 assert.equal(new Set(showcase.map(code)).size,46);
 assert.equal(showcase.find(row=>code(row)==='A09').versions,6);
});
test('calendar-only projections match legal entry assets without mutating records',()=>{
 const selected=new Map();
 // Pure calendar traversal: no world progression, settlements, or saves.
 for(const date of datesBetween('2026-07-20','2029-06-29')){
  const d=day(date);
  for(const s of d.slots){
   if(d.activities.some(a=>['formal-gsat','mock-subject'].includes(a.kind)&&a.date===date))continue;
   const w=controlled(date,s.id),copy=JSON.stringify(w);
   for(const x of milestoneCareerAnimations(w)){
    const row=showcase.find(item=>x.code===code(item));
    assert.ok(row&&x.version>=0&&x.version<row?.versions,JSON.stringify(x));
    if(!selected.has(x.code))selected.set(x.code,new Set());
    selected.get(x.code).add(x.version);
   }
   assert.equal(JSON.stringify(w),copy);
  }
 }
 for(const [id,n] of Object.entries({A01:1,A03:2,A04:3,B01:3,B02:3,B03:3,B04:3,B05:3,B06:1,B07:4,
  B08:6,B09:2,B10:5,B11:4,B13:4,B16:1,C08:1,C09:1}))
  assert.equal(selected.get(id)?.size,n,id);
});
test('all six semester report versions use the canonical period and actual receipt date',()=>{
 const dates=['2027-01-22','2027-06-25','2028-01-21','2028-06-30','2029-01-18','2029-06-29'];
 const periods=['2026:autumn','2027:spring','2027:autumn','2028:spring','2028:autumn','2029:spring'];
 dates.forEach((date,version)=>{
  const x=projected(date,undefined,[],[],{review:{id:'official-review-'+version,data:{periodId:periods[version]}}});
  assert.equal(x.length,1);
  assert.deepEqual([x[0].code,x[0].date,x[0].version],['A06',date,version]);
 });
 assert.deepEqual(projected(dates[0],undefined,[],[],{review:{id:'missing-data'}}),[]);
});
test('sports/anniversary use separate completed footage; trip montage needs all three receipts and can follow day 3 advance',()=>{
 for(const [d,kind,range] of [['2026-12-11','sports',[0,3.75]],['2026-12-12','anniversary',[4.65,10]]]){
  const a=day(d).activities.find(a=>a.kind===kind),slot=day(d).slots.findLast(s=>s.activityIds.includes(a.id)).id;
  assert.ok(!projected(d,slot).some(x=>x.code==='A02'));
  const match=projected(d,slot,[slotReceipt(d,slot,[a.id])]).filter(x=>x.code==='A02');
  assert.equal(match.length,1);assert.deepEqual(match[0].clip,range);
 }
 const trip=['2028-05-10','2028-05-11','2028-05-12'].map((date,i)=>
  slotReceipt(date,'travel-day',[day(date).activities.find(a=>a.kind==='graduation-trip-'+(i+1)).id]));
 assert.ok(!projected('2028-05-13',undefined,trip.slice(1)).some(x=>x.code==='A05'));
 const entry=projected('2028-05-13',undefined,trip).find(x=>x.code==='A05');
 assert.equal(entry.date,'2028-05-12');assert.equal(entry.actorsByShot.length,7);
 assert.ok(!projected('2028-05-14',undefined,trip).some(x=>x.code==='A05'));
});
test('vacation starts and class promotions are admitted only at actual boundaries',()=>{
 for(const delayed of ['2027-01-30','2027-02-11','2028-01-31','2028-02-12'])
  assert.ok(!projected(delayed).some(x=>x.code==='B11'),delayed);
 for(const [date,grade] of [['2027-07-19',2],['2028-07-24',3]]){
  const k=grade===2?'C18':'C19';
  assert.ok(!projected(date).some(x=>x.code===k));
  const saved={type:'year-transition',data:{academicYear:Number(date.slice(0,4))},id:'actual-transition'};
  assert.ok(projected(date,undefined,[saved]).some(x=>x.code===k));
  assert.ok(projected(date,'p1',[saved]).some(x=>x.code==='B10'&&x.version===2*(grade-1)));
 }
 const date='2028-01-01';
 assert.ok(!projected(date).some(x=>x.code==='B12'));
 assert.ok(projected(date,undefined,[slotReceipt(addDays(date,-1),'evening')]).some(x=>x.code==='B12'&&x.version===1));
});
test('active class actor identity is not the demo ID, seat, or uninvolved former student',()=>{
 const w=controlled('2026-12-02','lunch');
 const current=['present','absent','future','away'];
 const registry={homeClassId:'ours',cohorts:[{classId:'ours',initialStudentIds:[...current,...Array.from({length:36},(_,i)=>'p'+i)]}],
  profiles:{present:{appearance:{portraitIndex:9}}},
  enrollments:current.map((id,i)=>({personId:id,classId:i===3?'away':'ours',
   status:'enrolled',from:i===2?'2026-12-03':'2026-07-20',until:i===1?'2026-12-02':null}))};
 w.numeric.evolution.world={registry,people:Object.fromEntries(current.map(id=>[id,{kind:'student'}]))};
 assert.deepEqual(admittedAnimationCast(w,w.position.date,'activity'),
  [{art:9,wear:'uniform-winter',cell:null}]);
 assert.deepEqual(admittedAnimationCast(w,w.position.date,'activity','any',new Set(['away'])),[]);
});
test('daily hash uses five eligible gates; deterministic 8% and durable full 3-day cooldown',()=>{
 const date='2026-09-01',slot='early';
 const rolls=Array.from({length:10000},(_,i)=>dailyCareerAnimation({date,slot,identity:'career-'+i}));
 assert.ok(Math.abs(rolls.filter(Boolean).length/rolls.length-.08)<.012);
 const i=rolls.findIndex(Boolean),first=rolls[i],identity='career-'+i;
 assert.deepEqual(dailyCareerAnimation({date,slot,identity}),first);
 assert.equal(dailyCareerAnimation({date,slot,identity,eligible:false}),null);
 assert.equal(dailyCareerAnimation({date,slot:'p6',identity}),null);
 const prefs=new Map(),store={getItem:k=>prefs.get(k),setItem:(k,v)=>prefs.set(k,v)};
 const a=createAnimationJournal(store);
 assert.equal(a.begin(identity,first),true);
 const b=createAnimationJournal(store);
 assert.equal(b.state(identity,first.key),'pending');
 for(let d=0;d<4;d++)assert.equal(b.dailyAllowed(identity,addDays(date,d)),false);
 assert.equal(b.dailyAllowed(identity,addDays(date,4)),true);
 b.finish(identity,first);
 assert.equal(a.state(identity,first.key),'seen');
 assert.equal(a.begin(identity,first),false);
 assert.equal(b.dailyAllowed('different-career',date),true);
});

test('A09 defers the six formal grades until seal-ready, preserving the frozen grade',()=>{
 // Only a controlled receipt read, no saved completion/world simulation.
 for(const [version,grade] of ['SSS','SS','S','A','B','C'].entries()){
  const w=controlled('2029-06-29',undefined,[{type:'career-completion',id:'rating',
   data:{rating:{grade,status:'rated',score:86},ending:{}}}]);
  assert.equal(careerRatingAnimation(w,{summer:{next:{id:'ast-sitting-1'}}}),null);
  const x=careerRatingAnimation(w,{summer:{next:{id:'seal'}}});
  assert.deepEqual([x.code,x.version,x.grade],['A09',version,grade]);
  assert.deepEqual(careerRatingAnimation(w,{graduationStage:'sealed'}),x);
 }
});
test('B17 needs a verified registration with a subject on precisely this exam day',()=>{
 const node={id:'ast-sitting-2',date:'2029-07-15',subjects:['歷史','地理','數學乙','公民與社會']};
 assert.equal(registeredSummerExamAnimation(node,[{registration:{receiptId:'valid',subjects:['數學甲']}}]),null);
 assert.equal(registeredSummerExamAnimation(node,[{registration:{subjects:['歷史']}}]),null);
 const x=registeredSummerExamAnimation(node,[{registration:{receiptId:'valid',subjects:['歷史']}}]);
 assert.deepEqual([x.code,x.version,x.date,x.subjects],['B17',1,node.date,node.subjects]);
});
test('important same-day animation prevents daily draw without creating a daily cooldown',()=>{
 const journal=createAnimationJournal(null),id='particular-career',date='2026-07-20';
 const clip={key:'A01/first-classroom',date,important:true};
 assert.ok(journal.begin(id,clip));
 assert.equal(journal.dailyAllowed(id,date),false);
 assert.equal(journal.dailyAllowed(id,addDays(date,1)),true);
 journal.finish(id,clip);
 assert.equal(journal.dailyAllowed(id,date),false);
});
