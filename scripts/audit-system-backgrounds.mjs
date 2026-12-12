/** Read-only audit. Writes JSON to stdout only; never creates a save or runs progression. */
import assert from 'node:assert/strict';
import {readFileSync, readdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {BACKGROUND_ENTRIES, BACKGROUND_GROUPS} from '../web/background-scenes.js';
import {SCENE_CASES, selectScene} from '../web/scene-context.js';
import {FIXED_SYSTEM_ROWS,ZERO_ASSETS,zeroSystemRows,endingPreviewPages,renderSystemPreview,systemPreviewState} from '../web/system-performance-preview.js';
import {savedEndingView} from '../web/phase22-ending-view.js';
import {P_ZERO_POOLS} from '../src/runtime/p-career-catalog.generated.js';
import {pDay} from '../src/runtime/p-career.js';
import {tgCareerDay} from '../src/runtime/tg-eligibility.js';
import {calendarDay,careerRange,SENIOR_CALENDAR_VERSION,THREE_YEAR,assessmentCalendar,gradeAt} from '../src/calendar/calendar.js';
import {addDays} from '../src/calendar/civil.js';
import {slotActivityKinds} from '../web/music-context.js';
import {scheduledPhase} from '../web/presentation.js';
import {SUPPLY_COPY} from '../web/rescue-card-copy.js';

const top=new URL('../',import.meta.url);
const read=p=>readFileSync(new URL(p,top));
const git=(...args)=>execFileSync('git',args,{cwd:top,encoding:'utf8',maxBuffer:25e6}).trim();
const [sourceRef='HEAD',pagesRef]=process.argv.slice(2);
const sourceSha=git('rev-parse',sourceRef+'^{commit}'),pagesSha=pagesRef?git('rev-parse',pagesRef+'^{commit}'):null;
assert.equal(git('rev-parse','HEAD^{tree}'),git('rev-parse',sourceSha+'^{tree}'),'checkout must match audited source tree');
const sourceTree=git('rev-parse',sourceSha+'^{tree}');
const pagesTree=pagesSha?new Map(git('ls-tree','-r',pagesSha).split('\n').map(s=>{
 const [meta,path]=s.split('\t');return [path,meta.split(' ')[2]];
})):null;

function webpSize(b){
 assert.equal(b.toString('ascii',0,4),'RIFF');
 assert.equal(b.toString('ascii',8,12),'WEBP');
 const chunk=b.toString('ascii',12,16);
 if(chunk==='VP8X') return [1+b.readUIntLE(24,3),1+b.readUIntLE(27,3)];
 if(chunk==='VP8L'){
  assert.equal(b[20],47);const v=b.readUInt32LE(21);return [1+(v&16383),1+((v>>>14)&16383)];
 }
 assert.equal(chunk,'VP8 ');assert.equal(b.subarray(23,26).toString('hex'),'9d012a');
 return [b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383];
}
const issues=[];
const dirs=['desktop','mobile'];
const expected=new Set(BACKGROUND_ENTRIES.map(e=>e.filename));
assert.equal(expected.size,BACKGROUND_ENTRIES.length);
const backgrounds=BACKGROUND_ENTRIES.map(e=>({...e,images:Object.fromEntries(dirs.map(orientation=>{
 const path='web/assets/backgrounds/'+orientation+'/'+e.filename;
 try{
  const b=read(path),[width,height]=webpSize(b);
  const expected=orientation==='desktop'?16/9:9/16;
  assert.ok(width>0&&height>0&&Math.abs(width/height-expected)<=.015,'invalid orientation ratio');
  const sha256=createHash('sha256').update(b).digest('hex');
  const blob=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
  assert.equal(git('rev-parse',sourceSha+':'+path),blob,'asset differs from source SHA');
  const pagesPath='preview/'+path,pagesBlob=pagesTree?.get(pagesPath)??null;
  if(pagesTree&&pagesBlob!==blob)issues.push({path,pagesPath,pagesBlob,blob,reason:'Pages tree missing or byte mismatch'});
  return [orientation,{path,width,height,bytes:b.length,sha256,blob,...(pagesTree?{pagesPath,pagesBlob,samePagesBytes:pagesBlob===blob}:{})}];
 }catch(error){issues.push({path,reason:error.message});return [orientation,null];}
}))}));
const extraImages=Object.fromEntries(dirs.map(d=>[d,readdirSync(new URL('web/assets/backgrounds/'+d,top)).filter(f=>f.endsWith('.webp')&&!expected.has(f))]));

const zeros=ZERO_ASSETS.map(u=>JSON.parse(readFileSync(u)));
const zeroRows=zeroSystemRows(zeros);
const pools=new Map(zeros.flatMap(s=>s.pools.map(p=>{
 const formal=P_ZERO_POOLS[s.category].find(r=>r.id===p.id);
 assert.equal(formal.lineCount,p.lines.length);
 assert.deepEqual(formal.lines,p.lines);
 for(const k of ['presentation','date','grades'])if(p[k]!==undefined)assert.deepEqual(formal[k],p[k]);
 const row=zeroRows.find(r=>r.id===(s.category==='TG'?'system/zero-tg-day':s.category==='P1'?'system/zero-p1-holiday':'system/zero-p4-'+p.id));
 const sourceLines=read(row.source).toString().split('\n');
 // Each row's content hash identifies the exact text without writing a second copy.
 const entries=p.lines.map((line,index)=>{
  const target='system/'+row.id.split('/')[1]+'#'+(index+1);
  const view=renderSystemPreview(row,{...systemPreviewState(row.id),page:index});
  assert.equal(view.entry,null);
  assert.match(view.html,/data-system-zero-line/);
  const escaped=JSON.stringify(line),start=sourceLines.findIndex(l=>l.trim().replace(/,$/,'')===escaped)+1;
  return {id:target,index:index+1,lineInSource:start||null,sha256:createHash('sha256').update(line).digest('hex')};
 });
 return [s.category+':'+p.id,{category:s.category,id:p.id,label:p.label,source:row.source,
  grade:formal.grades,date:formal.date??null,presentation:p.presentation,studio:row.id,count:p.lines.length,entries,
  occurrences:0,scenes:{}}];
})));
assert.equal(pools.size,14);
const {start,end}=careerRange(2026,THREE_YEAR);
const plan={validation:'fixed-calendar-v2',startYear:2026,calendarVersion:SENIOR_CALENDAR_VERSION,career:{mode:THREE_YEAR,version:2,backgroundSeed:0,difficulty:'normal'}};
const context=(day,slotId,override={})=>({slotId,dayKind:day.kind,activityKinds:slotActivityKinds(day,slotId),grade:day.grade,termId:day.term?.id??day.courseSemesterId,...override});
const categories={};
for(let date=start;date<=end;date=addDays(date,1)){
 const p=pDay(date),day=calendarDay(date,p.grade,SENIOR_CALENDAR_VERSION);
 const tg=tgCareerDay({position:{date},extensions:{'teacher-hell/world':{plan,history:[]}}});
 const id=p.category==='TG'?(tg.eligible?'general-school-day':null):p.zeroPool;
 categories[p.category]=(categories[p.category]??0)+1;
 if(!id)continue;
 const pool=pools.get(p.category+':'+id);assert.ok(pool);
 assert.ok(pool.grade.includes(p.grade)&&(!pool.date||pool.date===date));
 pool.occurrences++;
 // Exact UI timing: TG is shown only on last slot; P exposes the saved date
 // occurrence throughout the day once its first-slot draw has committed.
 for(const slot of p.category==='TG'?[tg.slots.at(-1)]:day.slots){
  const ctx=context(day,slot.id),e=selectScene(ctx);assert.ok(e);
  const sample={date,slotId:slot.id,dayKind:day.kind,activityKinds:ctx.activityKinds,scheduled:scheduledPhase(day,slot.id)};
  const row=pool.scenes[e.filename]??={eligibleDateSlots:0,example:sample,exampleFormalActivity:null};
  row.eligibleDateSlots++;
  if((sample.activityKinds.length||sample.scheduled)&&!row.exampleFormalActivity)row.exampleFormalActivity=sample;
 }
}
for(const p of pools.values())assert.ok(p.occurrences>0,p.id);

const variants=Object.fromEntries(FIXED_SYSTEM_ROWS.map(row=>[row.id,{kind:row.kind,source:row.source,status:row.status,
 count:row.pages?.length??null,entry:renderSystemPreview(row,systemPreviewState(row.id)).entry?.filename??null}]));
const supply=SUPPLY_COPY.map((c,i)=>({id:'system/rescue-luck-'+(i+1),title:c.title,beats:Object.fromEntries(['opening','success','failure'].map(k=>[k,c[k].length]))}));
const ending=Object.fromEntries([40,41,42,43,44].map(n=>[n,endingPreviewPages('system/ending-full',n).map(({title,act,background,cast})=>({title,act,authoredBackground:background??null,background:background??"school-classroom-day.webp",cast:(cast??[]).map(({artId,position,expression,wear})=>({artId,position,expression,wear}))}))]));
const afterword=endingPreviewPages('system/ending-afterword');
const afterwordComparison=afterword.map((p,n)=>({act:p.act,game:savedEndingView({pages:afterword},n).entry.filename,
 studio:renderSystemPreview(FIXED_SYSTEM_ROWS.find(r=>r.id.endsWith('/ending-afterword')),{...systemPreviewState('system/ending-afterword'),page:n}).entry.filename}));
const systemContexts=Object.fromEntries([
 ['opening','2026-07-20',{opening:true}],['year2','2027-07-19',{}],['year3','2028-07-24',{}],
 ['ceremony',assessmentCalendar('2029:spring',3,SENIOR_CALENDAR_VERSION).ceremonyDate,{}],['aftercare','2029-06-02',{aftercare:true}],['completion','2029-06-29',{completed:true}]
].map(([id,date,flags])=>{
 const day=calendarDay(date,gradeAt(date,2026),SENIOR_CALENDAR_VERSION);
 return [id,{date,slots:day.slots.map(s=>({...context(day,s.id,flags),background:selectScene(context(day,s.id,flags))?.filename??null}))}];
}));
const sceneCases=SCENE_CASES.map(c=>({id:c.id,background:selectScene(c.context)?.filename??null}));
for(const group of [sceneCases,afterwordComparison.map(p=>({background:p.game})),...Object.values(ending)])for(const p of group)
 if(!expected.has(p.background))issues.push({reason:'Unresolved scene',...p});

console.log(JSON.stringify({sourceSha,sourceTree,pagesSha:pagesSha??null,scope:'calendar projections only; no career execution',
 groups:BACKGROUND_GROUPS.length,locations:new Set(BACKGROUND_ENTRIES.map(e=>e.scene)).size,images:backgrounds.length*2,
 backgrounds,issues,extraImages,categories,start,end,zeroPools:[...pools.values()],variants,supply,ending,afterwordComparison,systemContexts,sceneCases},null,2));
