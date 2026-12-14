import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {PHASE20_AVG_TEXT} from '../src/runtime/phase20-avg-text.js';
import {planPhase20Avg,pendingPhase20Avg} from '../src/runtime/phase20-avg-state.js';
import {renderStoryView} from '../web/story-view.js';
import {projectPhase20Avg} from '../web/phase20-avg-view.js';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';

test('Each special AVG displays its ten approved unmodified pages, with an explicit finish',async()=>{
 const doc=await readFile(new URL('../docs/20-E-轉出轉入與學期失敗特殊AVG旁白及介面規格-20261209.md',import.meta.url),'utf8');
 const lines=doc.slice(doc.indexOf('正式旁白文本A')).split('\n').filter(x=>x.startsWith('> ')).map(x=>x.slice(2));
 assert.deepEqual(lines,Object.values(PHASE20_AVG_TEXT).flatMap(x=>x.pages));
 for(const {pages} of Object.values(PHASE20_AVG_TEXT)){
  assert.equal(pages.length,10);
  for(const [i,text] of pages.entries()){
   const view={page:{text,presentation:'narration',speaker:null},pageIndex:i,pageCount:10,canPrevious:i>0,canNext:i<9,canFinish:i===9,choices:[]};
   const html=renderStoryView(view);
   assert.ok(html.includes(text));assert.ok(html.includes((i+1)+'／10'));
   assert.equal(html.includes('data-story-action="finish"'),i===9);
  }
 }
});
test('Special AVG pure view binds departing student, reachable pages and the actual stored seat',()=>{
 // Isolated presentation fixture only. It does not pass formal save validation
 // or claim that a departure occurred on this date.
 const w=createIntegratedDirectOpening({abilityDraft:createDirectAbilityDraft(75,'normal'),seed:75,difficulty:'normal',subject:'數學',taipeiDate:'2026-12-09',careerKey:'phase20-avg-projection'});
 const n=w.numeric.evolution.world,personId=n.classroom.studentIds[0],gender=n.registry.profiles[personId].gender;
 const h=w.extensions['teacher-hell/world'].history;
 h.push({type:'school-movement-check',id:'sample-no-order',data:{direction:'out',personId,gender},at:w.position});
 assert.equal(pendingPhase20Avg(w),null);
 h.pop();
 h.push({type:'school-movement-check',id:'sample-out',order:h.length+1,data:{direction:'out',personId,gender},at:w.position});
 assert.equal(pendingPhase20Avg(w).page,0);
 assert.throws(()=>planPhase20Avg(w,{type:'phase20-avg-finish',sourceId:'sample-out'}),{code:'PHASE20_AVG_PENDING'});
 assert.throws(()=>planPhase20Avg(w,{type:'phase20-avg-page',sourceId:'sample-out',direction:'previous'}),{code:'PHASE20_AVG_PENDING'});
 h.push({type:'phase20-avg-page',order:h.length+1,data:{sourceId:'sample-out',page:3}});
 const view=projectPhase20Avg(w);
 assert.equal(view.personName,n.registry.profiles[personId].displayName);
 assert.ok(view.seat>=1&&view.seat<=20);
 assert.ok(view.background.filename.endsWith('.webp'));
 assert.equal(view.view.sceneView.cast[0].id,personId);
 for(const page of [0,2,3,5,6,9]){
  h.at(-1).data.page=page;
  const v=projectPhase20Avg(w);
  assert.equal(v.view.sceneView.cast.length,page>=3&&page<=5?1:0);
  assert.equal(v.background.variant,page>=6?'dusk':'day');
 }
});
