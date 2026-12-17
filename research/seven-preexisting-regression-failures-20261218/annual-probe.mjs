// Research only; run: node --test path/to/annual-probe.mjs (cwd: teacher-hell root).
// Or set TEACHER_HELL_REPO_ROOT to a pinned checkout; zero world/history injections.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
const root=resolve(process.env.TEACHER_HELL_REPO_ROOT??process.cwd());
const file=path=>pathToFileURL(resolve(root,path));
const mod=path=>import(file(path));
const {buildTgCareerEligibility}=await mod('src/runtime/tg-eligibility.js');
const {tgCareerStory}=await mod('src/runtime/tg-career-catalog.js');
const {annualOpening}=await mod('test/support/annual-scenario.js');
const {annualEvidence}=await mod('src/runtime/annual.js');
const {prepareWorldOperation}=await mod('src/runtime/transactions.js');
const {runtimeOf}=await mod('src/runtime/model.js');
const {createSave,restoreSave}=await mod('src/storage/format.js');
const {request}=await mod('test/support/runtime.js');
const {nextProgression}=await mod('src/runtime/progression.js');
const {tgCurrentCareerReservation}=await mod('src/runtime/tg-career-state.js');
const {loadTgCareerResultSource}=await mod('src/runtime/tg-career-result.js');

test('research: seven annual seed-74 story branches and T1-017 eligibility',async()=>{
 const raw=path=>readFile(file(path));
 let opening;
 let base=annualOpening({seed:74,events:false,difficulty:'normal',onOpening:w=>opening=w});
 let started=null,source=null,storyId=null;
 const locks=[], samples=[];
 const report=()=>console.log(JSON.stringify({last:base.position,locks,draws:runtimeOf(base).history.filter(h=>h.type==='tg-career-draw').map(h=>({date:h.at.date,target:h.data.target,selected:h.data.selected.map(s=>({id:s.storyId,slot:s.slotId}))}))}));
 for(let step=0;step<60;step++){
  const p=nextProgression(base,{enableTGCareer:true});
  if(p.request){
   if(p.request.operations.some(o=>o.type==='tg-career-draw')){
    const s=buildTgCareerEligibility(base,[tgCareerStory('T1-017')],{allowGInstructionalCamps:true});
    console.log(JSON.stringify({date:base.position.date,slotId:base.position.slotId,candidates:s.candidates.map(c=>({id:c.storyId,slots:c.slotIds,bindings:Object.values(c.bindingsBySlot)[0]?.length})),rejected:s.rejected}));
   }
   base=prepareWorldOperation(base,p.request).world;continue;
  }
  const locked=tgCurrentCareerReservation(base);
  locks.push({step,id:locked.storyId,...base.position});const handle=await loadTgCareerResultSource(locked,raw);
  const wStart=prepareWorldOperation(base,{...request(base,'tg-start-'+step,[{type:'tg-career-start',storyId:locked.storyId}]),calendarContext:{kind:'formal-event'}},{tgSource:handle}).world;
  samples.push([wStart,handle,locked.storyId]);
  if(locked.storyId==='T1-017'){started=wStart;source=handle;storyId=locked.storyId;break;}
  let next=prepareWorldOperation(wStart,{...request(wStart,'tg-confirm-a-'+step,[{type:'tg-career-confirm',storyId:locked.storyId,optionId:'A',pages:[]}]),calendarContext:{kind:'formal-event'}},{tgSource:handle}).world;
  base=prepareWorldOperation(next,{...request(next,'tg-finish-a-'+step,[{type:'tg-career-finish',storyId:locked.storyId,pages:[]}]),calendarContext:{kind:'formal-event'}},{tgSource:handle}).world;
 }
 report();
 for(const sample of samples){[started,source,storyId]=sample;
 console.log('legal admitted sample',storyId,started.position);
 const pick=optionId=>{
  const confirmed=prepareWorldOperation(started,{...request(started,'tg-confirm-'+optionId,[{type:'tg-career-confirm',storyId,optionId,pages:[]}]),calendarContext:{kind:'formal-event'}},{tgSource:source}).world;
  return prepareWorldOperation(confirmed,{...request(confirmed,'tg-finish-'+optionId,[{type:'tg-career-finish',storyId,pages:[]}]),calendarContext:{kind:'formal-event'}},{tgSource:source}).world;
 };
 const a=pick('A'),b=pick('B');
 const sa=annualEvidence(a),sb=annualEvidence(b),fin=x=>x.records.find(row=>row.kind==='snapshot'&&row.id.endsWith(':end'));
 const pub=x=>({abilities:fin(x).abilities,states:fin(x).states});
 if(JSON.stringify(fin(sa))!==JSON.stringify(fin(sb))){
  for(const branch of [a,b]){
   const saved=createSave(branch,opening),cold=restoreSave(JSON.stringify(saved));
   assert.deepEqual(cold.world,branch);
  }
  console.log('V3 cold both branches',storyId);
 }
 const result=x=>runtimeOf(x).history.filter(h=>['tg-career-confirm','tg-career-finish'].includes(h.type)).slice(-2).map(h=>({type:h.type,eventId:h.eventId,data:h.data}));
 console.log(JSON.stringify({storyId,snapshotEqual:JSON.stringify(fin(sa))===JSON.stringify(fin(sb)),ratings:[sa.rating.status,sb.rating.status],numericEqual:JSON.stringify(a.numeric)===JSON.stringify(b.numeric),pub:[pub(sa),pub(sb)],a:result(a),b:result(b)}));
 assert.notEqual(runtimeOf(a).history.filter(h=>h.type==='tg-career-confirm').at(-1).data.optionId,runtimeOf(b).history.filter(h=>h.type==='tg-career-confirm').at(-1).data.optionId);
 }
});
