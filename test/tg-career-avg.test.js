import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {createCandidate} from '../src/player/creation.js';
import {createCareerOpening} from '../src/runtime/opening.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {nextProgression} from '../src/runtime/progression.js';
import {tgCurrentCareerReservation} from '../src/runtime/tg-career-state.js';
import {tgFormalExposureCounts} from '../src/runtime/tg-career-casting.js';
import {loadTGCareerAvg,tgCareerPresentationKey,projectTGCareerAvg,tgCareerAvgAction,tgCareerInteractionHandoff} from '../web/tg-career-view.js';
import {renderStoryView} from '../web/story-view.js';
const base=new URL('../',import.meta.url);
const fetcher=async url=>{const file=new URL(url);file.search='';return new Response(await readFile(file));};
async function fixture(){
 const start=createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),
 seed:75,taipeiDate:'2026-11-06',difficulty:'normal',subject:'國文',careerKey:'19B-fixed-4'});
 let w=start;
 for(let i=0;i<32&&!tgCurrentCareerReservation(w);i++)w=prepareWorldOperation(w,nextProgression(w,{enableTGCareer:true}).request).world;
 const reservation=tgCurrentCareerReservation(w);
 const story=await loadTGCareerAvg(base,reservation,{fetcher});
 return {start,w,story,reservation};
}
test('formal AVG uses the actual saved draw, official bytes, actual students, and the existing renderer',async()=>{
 const {start,w,story,reservation}=await fixture(),snapshot=encodeSave(createSave(w,start)),saved=restoreSave(snapshot);
 const binding=Object.values(reservation.bindings).find(id=>w.numeric.evolution.world.people[id]?.kind==='student');
 const officialName=w.numeric.evolution.world.registry.profiles[binding].displayName;
 assert.ok(story.pages.some((_,page)=>projectTGCareerAvg(w,story,reservation,{page}).view.sceneView.cast.some(a=>a.name===officialName&&a.artId?.startsWith('student-'))));
 const resumed=tgCurrentCareerReservation(saved.world);
 assert.deepEqual(resumed,reservation);
 assert.deepEqual(projectTGCareerAvg(saved.world,story,resumed),projectTGCareerAvg(w,story,reservation));
 assert.match(renderStoryView(projectTGCareerAvg(w,story,reservation).view),/story-view/);
 await assert.rejects(loadTGCareerAvg(base,reservation,{fetcher:async()=>new Response('wrong')}),/digest mismatch/);
 assert.throws(()=>projectTGCareerAvg({...w,position:{...w.position,slotId:'p8'}},story,reservation),/預約不符/);
 assert.equal(encodeSave(createSave(w,start)),snapshot);
});
test('all eight T branches are read-only; unconfirmed selection cannot roll or write',async()=>{
 const {w,story,reservation}=await fixture();
 const page=story.pages.length-1,last=projectTGCareerAvg(w,story,reservation,{page}).view;
 assert.equal(last.choices.length,4);
 const selected=tgCareerAvgAction({page},'select',last,'A');
 const confirm=projectTGCareerAvg(w,story,reservation,selected).view;
 assert.equal(confirm.confirmation.optionId,'A');
 // UI pagination alone cannot lock a result; confirmation uses the formal worker.
 assert.deepEqual(tgCareerAvgAction(selected,'confirm',confirm),{page,selection:'A'});
 for(let i=0;i<8;i++){
  const optionId=[...'ABCD'].find(o=>story.detail.matrix[o][i]>0);
  const result={resultId:'R'+(i+1),optionId,reservationKey:tgCareerPresentationKey(w,reservation)};
  assert.equal(projectTGCareerAvg(w,story,reservation,{page:0},result).view.choices.length,0);
  assert.throws(()=>projectTGCareerAvg(w,story,reservation,{page:0},{...result,reservationKey:'other'}),/已確認/);
 }
});
test('only reconciled attributed student pages appear in the handoff; paging does not award exposure',async()=>{
 const {w,story,reservation}=await fixture();
 const claims=story.pages.flatMap((_,page)=>{const proof=projectTGCareerAvg(w,story,reservation,{page}).evidence;return proof?[proof]:[];});
 assert.ok(claims.length);
 const [proof]=claims;
 const handoff=tgCareerInteractionHandoff(w,story,reservation,[proof,proof,{...proof,id:'fake'}]);
 assert.deepEqual(handoff.pages,[proof]);
 assert.equal(handoff.teacherWitnessId,w.identity.playerId);
 assert.equal(tgFormalExposureCounts(w).size,0);
});

test('19-E validates the presented evidence against the locked original before any write',async()=>{
 const {loadTgCareerResultSource,verifyTgCareerPresentedPages}=await import('../src/runtime/tg-career-result.js');
 const {w,story,reservation}=await fixture();
 const source=await loadTgCareerResultSource(reservation,path=>readFile(new URL(path,base)));
 const actual=story.pages.map((_,page)=>projectTGCareerAvg(w,story,reservation,{page}).evidence).filter(Boolean)[0];
 assert.ok(actual);
 assert.deepEqual(verifyTgCareerPresentedPages(w,reservation,source,[actual,actual]),[actual]);
 for(const invalid of [{...actual,id:'other-student'},{...actual,branch:'R1'},{...actual,page:-1}]){
  assert.throws(()=>verifyTgCareerPresentedPages(w,reservation,source,[invalid]),/正式互動/);
 }
 assert.equal(tgFormalExposureCounts(w).size,0);
});
