import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {addDays,datesBetween} from '../src/calendar/civil.js';
import {createRandom} from '../src/numeric/random.js';
import {pActiveStudents,pCandidates,pCareerWindows,pDay,planPDraw,selectPZeroLine} from '../src/runtime/p-career.js';
import {P_CAREER_STORIES,P_ZERO_POOLS} from '../src/runtime/p-career-catalog.generated.js';
import {renderPCareerCatalog,pCareerGeneratedPath} from '../scripts/p-event-stage-a/career-catalog.mjs';
import {planTaxonomy,p4PoolForDate} from '../scripts/p-event-stage-a/taxonomy.mjs';
const rosterIds=Array.from({length:40},(_,i)=>'student-fixture-'+i);
const storyRows=P_CAREER_STORIES;
const p=(date,extra={})=>planPDraw({date,rosterIds,storyRows,random:createRandom(123).snapshot(),...extra});

test('P career generated catalog binds exact official bytes, 606 records and 4,596 pages',async ()=>{
  assert.equal(await readFile(pCareerGeneratedPath,'utf8'),await renderPCareerCatalog());
  assert.equal(storyRows.length,606);
  assert.equal(storyRows.reduce((n,s)=>n+s.pageCount,0),4596);
  const resources=Object.values(P_ZERO_POOLS).flat();
  assert.equal(resources.length,14);
  assert.equal(resources.reduce((n,r)=>n+r.lineCount,0),504);
});

test('fixed 1,076 days have exclusive, exact event owners, grade pools and 21 vacation windows',()=>{
  const dates=datesBetween('2026-07-20','2029-06-29'), totals={}, byGrade={}, taxonomy=planTaxonomy();
  for (const date of dates) {
    const d=pDay(date);
    totals[d.category]=(totals[d.category]??0)+1;
    const grades=byGrade[d.category]??=[0,0,0];
    grades[d.grade-1]++;
    if (d.category==='P4') assert.equal(p4PoolForDate(taxonomy,date,d.grade)?.topicId,d.poolRef);
    if (d.category==='P5') {
      const topic=taxonomy.find(t=>t.category==='P5').groups.flatMap(g=>g.topics).find(t=>t.dates.includes(date));
      assert.equal(d.poolRef,topic.id);
      assert.equal(pCandidates(d,storyRows,[],rosterIds).length,3);
    }
  }
  assert.equal(dates.length,1076);
  assert.deepEqual(totals,{TG:550,P1:243,P2:112,P3:29,P4:80,P5:34,H4:28});
  assert.deepEqual(byGrade,{TG:[192,196,162],P1:[91,93,59],P2:[42,42,28],P3:[10,10,9],P4:[16,16,48],P5:[13,14,7],H4:[0,0,28]});
  const windows=pCareerWindows();
  assert.equal(windows.length,21);
  assert.equal(windows.reduce((n,w)=>n+w.length,0),112);
  assert.equal(windows.filter(w=>w.season==='winter').length,10);
  assert.equal(pDay('2029-01-23').window.first,'2029-01-23');
  for(let i=0;i<3;i++) assert.equal(pDay(addDays('2029-01-20',i)).poolRef,'formal-gsat-day'+(i+1));
  for(const first of ['2027-02-05','2028-01-25','2029-02-12']) {
    for(let i=0;i<6;i++) assert.deepEqual([pDay(addDays(first,i)).festivalDay,pDay(addDays(first,i)).festivalStart],[i,first]);
  }
  for(const {first,last,length} of windows) {
    if(last!==first) assert.equal(p(addDays(first,1)).status,'not-opening');
    assert.equal(p(first).status,'selected');
    const legal=pCandidates(pDay(first),storyRows,[],rosterIds);
    assert.ok(legal.every(c=>c.story.trigger.segmentDays[0]===length));
    if(length<5) assert.equal(legal.length,3);
  }
});

test('complete fixed three-year planner across 32 seeds cannot reroll, duplicate, skip, or bind an absent student',()=>{
  const dates=datesBetween('2026-07-20','2029-06-29').filter(d=>/^P/.test(pDay(d).category));
  for(let seed=0;seed<32;seed++){
    let random=createRandom(seed).snapshot();const used=[], picks={};
    for(const date of dates){
      const day=pDay(date);
      const d=p(date,{random,usedStoryIds:used});
      assert.notEqual(d.status,'blocked',d.message);
      random=d.random;
      if(d.status!=='selected')continue;
      picks[d.category]=(picks[d.category]??0)+1;
      assert.ok(!used.includes(d.storyId));
      used.push(d.storyId);
      if(d.interlude) {
        assert.equal(d.startSlot,'lunch');
        assert.deepEqual(d.interlude,day.interlude);
        assert.ok(day.slotIds.includes(d.interlude.beforeSlot));
      } else assert.ok(day.slotIds.includes(d.startSlot));
      assert.equal(d.startSlot,d.coveredSlots[0]);
      const ids=Object.values(d.roleBindings);
      assert.equal(ids.length,new Set(ids).size);
      assert.ok(ids.every(id=>rosterIds.includes(id)));
      const row=storyRows.find(s=>s.id===d.storyId);
      assert.equal(row.pageCount,d.pageCount);
      assert.equal(row.sha256,d.storySha256);
      if(day.poolRef==='parents') assert.equal(d.startSlot,'morning');
      if(day.category==='P3'&&day.festivalDay===undefined)assert.deepEqual(d.coveredSlots,row.narrativeSlots);
    }
    assert.equal(picks.P2,21);
    assert.equal(picks.P3,29);
    assert.equal(picks.P5,34);
    assert.ok(picks.P1>0&&picks.P1<243);
    assert.ok(picks.P4>0&&picks.P4<80);
  }
});

test('spring-festival sampling chooses pool rather than weighting by file count, with documented fallback',()=>{
  const date='2027-02-05', day=pDay(date);
  const legal=pCandidates(day,storyRows,[],rosterIds).map(c=>c.story);
  assert.equal(legal.length,11);
  const sharedIds=legal.filter(s=>s.trigger.festivalDays.length>1).map(s=>s.id);
  const exclusiveIds=legal.filter(s=>s.trigger.festivalDays.length===1).map(s=>s.id);
  const results=Array.from({length:500},(_,i)=>p(date,{random:createRandom(i).snapshot()}));
  const ratio=results.filter(r=>exclusiveIds.includes(r.storyId)).length/results.length;
  assert.ok(ratio>0.57&&ratio<0.75,ratio);
  assert.ok(sharedIds.includes(p(date,{usedStoryIds:exclusiveIds}).storyId));
  assert.ok(exclusiveIds.includes(p(date,{usedStoryIds:sharedIds}).storyId));
  assert.equal(p(date,{usedStoryIds:[...sharedIds,...exclusiveIds]}).status,'blocked');
});

test('on-roll shortages surface without changing RNG; roster is only the currently enrolled homeroom',()=>{
  const date='2029-06-01', old=createRandom(5).snapshot();
  const n={people:{a:{kind:'student'},b:{kind:'student'},c:{kind:'student'},d:{kind:'student'},e:{kind:'other'}},registry:{homeClassId:'home',enrollments:[
    {personId:'a',classId:'home',status:'enrolled',from:'2026-07-20',until:null,absent:true,issues:[]},
    {personId:'b',classId:'other',status:'enrolled',from:'2026-07-20',until:null},
    {personId:'c',classId:'home',status:'transferred',from:'2026-07-20',until:'2029-05-31'},
    {personId:'d',classId:'home',status:'enrolled',from:'2029-06-02',until:null},
    {personId:'e',classId:'home',status:'enrolled',from:'2026-07-20',until:null}
  ]}};
  assert.deepEqual(pActiveStudents({position:{date},numeric:{evolution:{world:n}}}),['a']);
  const r=p(date,{rosterIds:['a','a'],random:old});
  assert.equal(r.status,'blocked');
  assert.deepEqual(r.random,old);
  assert.equal(r.storyId,undefined);
});

test('zero-event narration indices are independent and same-date replay is idempotent',()=>{
  const date='2026-09-05';
  const day=pDay(date);
  const one=selectPZeroLine({day,resources:P_ZERO_POOLS});
  assert.deepEqual(one.state,{nextIndexByPool:{'P4:parent-day':1},lastShown:{date,category:'P4',poolId:'parent-day',index:0}});
  assert.equal(one.presentation,'morning-fixed-activity-completion');
  const again=selectPZeroLine({day,resources:P_ZERO_POOLS,state:one.state});
  assert.equal(again.state,one.state);
  const weekend=selectPZeroLine({day:pDay('2026-09-06'),resources:P_ZERO_POOLS,state:again.state});
  const repeat=selectPZeroLine({day:pDay('2027-02-27'),resources:P_ZERO_POOLS,state:weekend.state});
  assert.equal(repeat.index,1);
  assert.equal(repeat.state.nextIndexByPool['P1:general-holiday'],1);
  assert.throws(()=>selectPZeroLine({day:pDay('2029-06-02'),resources:P_ZERO_POOLS}),/No zero-event/);
});

test('formal vacation driver pauses for P2 and then resumes stored date/direction without re-drawing within the window',async()=>{
  const {academicWorld,applySchool}=await import('./support/academic-scenario.js');
  const {request}=await import('./support/runtime.js');
  const {prepareWorldOperation}=await import('../src/runtime/transactions.js');
  const {restoreWorldState}=await import('../src/runtime/model.js');
  const {nextVacationOperation}=await import('../src/runtime/schedule.js');
  const {currentPCareerStory}=await import('../src/runtime/p-career-state.js');
  const run=(w,name,op)=>prepareWorldOperation(w,{...request(w,name,[op]),calendarContext:{kind:'formal-event'}}).world;
  let w=academicWorld(74,'2026-08-17','vacation-day');
  w=run(w,'adopt-p2-vacation',{type:'p-adopt'});
  w=applySchool(w,[{type:'plan-vacation',id:'formal-p2-vacation',weeks:2,direction:'rest'}]);
  const first=nextVacationOperation(w);
  assert.equal(first.status,'p-draw-required');
  assert.equal(first.direction,'rest');
  assert.equal(first.endDate,'2026-08-23');
  w=prepareWorldOperation(w,first.request).world;
  const record=currentPCareerStory(w);
  const paused=nextVacationOperation(restoreWorldState(JSON.stringify(w)));
  assert.equal(paused.status,'p-story-required');
  assert.equal(paused.storyId,record.storyId);
  assert.equal(paused.occurrenceKey,pDay(w.position.date).window.id);
  for(let page=1;page<record.pageCount;page++)w=run(w,'p2-vacation-page-'+page,{type:'p-page',occurrenceKey:record.occurrenceKey,direction:'next'});
  w=run(w,'complete-p2-vacation',{type:'p-complete',occurrenceKey:record.occurrenceKey});
  assert.equal(w.position.date,'2026-08-17');
  const resume=nextVacationOperation(w);
  assert.equal(resume.status,'advance');
  w=prepareWorldOperation(w,resume.request).world;
  assert.equal(w.position.date,'2026-08-18');
  assert.equal(nextVacationOperation(w).status,'advance');
  const {renderVacationSummary}=await import('../web/system-calendar-view.js');
  const {pCareerStoryMetadata}=await import('../src/runtime/p-career-state.js');
  const history=()=>w.extensions['teacher-hell/world'].history;
  const html=()=>renderVacationSummary(history(),'formal-p2-vacation',pCareerStoryMetadata);
  assert.equal(html(),'');
  for(let remaining=6;remaining>0;remaining--){
   const next=nextVacationOperation(w);
   assert.equal(next.status,'advance');
   w=prepareWorldOperation(w,next.request).world;
  }
  w=restoreWorldState(JSON.stringify(w));
  assert.equal(w.position.date,'2026-08-24');
  assert.equal(nextVacationOperation(w).status,'idle');
  assert.equal(history().filter(h=>h.type==='vacation-summary').length,1);
  const saved=JSON.stringify(w);
  assert.match(html(),/2026-08-17 ～ 2026-08-23　休息/);
  assert.equal(html().split(record.title).length,2);
  for(const name of ['精神','熱忱','情緒','掌控'])assert.ok(html().includes(name+'　'));
  assert.equal(renderVacationSummary(history(),'other-task',pCareerStoryMetadata),'');
  assert.equal(JSON.stringify(w),saved);
});


test('P4 Saturday lunch shares the one-event 40% draw and restores all 606 story candidate entrances',()=>{
  const date='2028-07-29', day=pDay(date);
  assert.deepEqual(day.slotIds,['morning','afternoon','private']);
  assert.deepEqual(day.activitySlots,['morning','afternoon']);
  const legal=pCandidates(day,storyRows,[],rosterIds);
  for(const [seed,id] of [[68,'P4-071'],[135,'P4-090']]) {
    assert.deepEqual(legal.find(c=>c.story.id===id)?.slots,['lunch']);
    const random=createRandom(seed).snapshot(),selected=p(date,{random});
    assert.equal(selected.storyId,id);
    assert.deepEqual(selected.interlude,{slotId:'lunch',afterSlot:'morning',beforeSlot:'afternoon'});
    assert.notEqual(p(date,{random,usedStoryIds:[id]}).storyId,id);
    assert.notEqual(p(date,{random,legacySaturday:true}).storyId,id);
  }
  for(let seed=0;seed<256;seed++) {
    const rng=createRandom(seed),before=rng.snapshot(),expected=rng.chance(0.40);
    const planned=p(date,{random:before});
    assert.equal(planned.status,expected?'selected':'zero');
    assert.equal(Number(!!planned.storyId),Number(expected));
  }
  const parents=pDay('2026-09-05');
  assert.equal(parents.interlude,undefined);
  assert.ok(pCandidates(parents,storyRows,[],rosterIds).every(c=>c.slots.every(s=>s==='morning')));
  const reachable=new Set();
  for(const date of datesBetween('2026-07-20','2029-06-29')) {
    const d=pDay(date);
    if(!d.category.startsWith('P')||d.category==='P2'&&d.window.first!==date) continue;
    for(const c of pCandidates(d,storyRows,[],rosterIds))reachable.add(c.story.id);
  }
  assert.deepEqual([...reachable].sort(),storyRows.map(s=>s.id).sort());
});
