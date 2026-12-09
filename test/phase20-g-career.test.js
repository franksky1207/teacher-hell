import test from 'node:test';
import assert from 'node:assert/strict';
import {createIntegratedDirectOpening} from '../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../src/player/direct-ability-draft.js';
import {projectPhase20CareerView,renderPhase20Career} from '../web/phase20-career-view.js';
test('20-G new career reports exactly six stages and does not fabricate an album or grade',()=>{
 const seed=104,difficulty='hard';
 const w=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'g-career-archive',
   taipeiDate:'2026-12-09',abilityDraft:createDirectAbilityDraft(seed,difficulty),teacherName:{surname:'林',givenName:'明哲'}});
 const before=JSON.stringify(w),d=projectPhase20CareerView(w);
 assert.equal(d.stages.length,6);
 assert.deepEqual(d.stages.map(x=>x.status),['進行中',...Array(5).fill('未開始')]);
 assert.equal(d.album,null);assert.equal(d.terminal,null);
 assert.doesNotMatch(renderPhase20Career(d),/四狀態|已公布結果/);
 assert.match(renderPhase20Career(d),/<span class="ui-label-parts"><span>高一上學期<\/span> <span>進行中<\/span>/);
 assert.match(renderPhase20Career(d),/<span class="ui-label-parts"><span>高一下學期<\/span> <span>未開始<\/span>/);
 assert.match(renderPhase20Career(d,{mode:'rating'}),/正式總評於終局/);
 assert.match(renderPhase20Career(d,{mode:'album'}),/才可打開畢業紀念冊/);
 assert.equal(JSON.stringify(w),before);
});
test('20-G pending rating keeps valid individual zero and unavailable components distinct',()=>{
 const html=renderPhase20Career({stages:[],terminal:{date:'2029-06-29',status:'pending',score:null,grade:null,
   breakdown:[{label:'教師專業能力',score:0,weight:35},{label:'班級經營成果',score:null,weight:30}],ending:'<script>正式結局</script>'}},{mode:'rating'});
 assert.match(html,/總分：—　等第：—/);
 assert.match(html,/35%）<\/dt><dd>0<\/dd>/);
 assert.match(html,/30%）<\/dt><dd>—<\/dd>/);
 assert.doesNotMatch(html,/<script>|data-story-action/);
});

test('20-G graduation album uses the same unpadded two-line label as the roster',()=>{
 const html=renderPhase20Career({stages:[],album:[{id:'alum',seat:1,name:'王小明'},{id:'no-seat',name:'無座號'}]},{mode:'album'});
 assert.match(html,/notebook-album-person:alum"><span class="roster-card-seat">1號<\/span><span class="roster-card-name">王小明<\/span>/);
 assert.match(html,/notebook-album-person:no-seat">無座號<\/button>/);
 assert.doesNotMatch(html,/>01號/);
});
