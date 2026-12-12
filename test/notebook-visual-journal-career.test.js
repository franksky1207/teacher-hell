/** Read-only renderer projections, not a completed game or player save. */
import test from 'node:test';
import assert from 'node:assert/strict';
import {renderPhase20Journal} from '../web/phase20-journal.js';
import {renderPhase20Career} from '../web/phase20-career-view.js';

test('visual journal keeps exact complete details and linked people behind native details',()=>{
 const result='已揭露的正式結果。'.repeat(30);
 const data={today:'2027-02-01',entries:[{title:'校園中的一天',date:'2027-01-20',term:'2026學年度上學期',
  people:[{name:'王小文',id:'known'}],choice:'保留原選項全文',result,changes:[{name:'熱忱',delta:'+1.0'}]}]};
 const original=JSON.stringify(data),html=renderPhase20Journal(data);
 assert.match(html,/phase20-log__timeline/);assert.match(html,/phase20-log__date-node/);
 assert.match(html,/<details class="notebook-original-detail"><summary>查看完整紀錄/);
 assert.ok(html.includes(result));assert.ok(html.includes('保留原選項全文'));
 assert.ok(html.includes('熱忱 +1.0'));
 assert.match(html,/data-action="notebook-known-person:known"/);
 assert.match(html,/data-journal-filter="search"/);assert.match(html,/data-journal-filter="person"/);
 assert.equal(JSON.stringify(data),original);
 const calendar=renderPhase20Journal(data,{mode:'calendar',month:'2027-01'});
 assert.match(calendar,/notebook-log-date:2027-01-20/);assert.match(calendar,/2027-01-20，1 件事件/);
});

test('visual journal renders no guessed result or effects and keeps bounded paging',()=>{
 const data={today:'2027-02-01',entries:Array.from({length:25},(_,i)=>({title:'已知事件'+i,date:'2027-01-20',term:'2026學年度上學期',people:[],choice:null,result:null,changes:[]}))};
 const html=renderPhase20Journal(data);
 assert.equal((html.match(/class="phase20-log__entry"/g)??[]).length,12);
 assert.match(html,/notebook-log-page:2/);assert.doesNotMatch(html,/你的選擇|已揭露結果|查看完整紀錄/);
 assert.equal((html.match(/phase20-log__date-node/g)??[]).length,1);
});

test('visual career journey preserves six stages, original values, known milestones and published-only album',()=>{
 const data={stages:Array.from({length:6},(_,i)=>({title:['高一上','高一下','高二上','高二下','高三上','高三下'][i]+'學期',status:i===0?'已完成':i===1?'進行中':'未開始',
  date:'2027-01-22',summary:'原正式學期摘要',abilities:{專業:{start:0,end:10}},states:{精神:{start:null,end:0}},
  events:['已保存代表事件'],arrivals:0,departures:1,classGrades:null})),markers:[{date:'2027-01-22',title:'已保存里程碑'}],album:null,terminal:null};
 const before=JSON.stringify(data),html=renderPhase20Career(data,{stageIndex:0});
 assert.equal((html.match(/class="notebook-journey__step"/g)??[]).length,6);
 assert.match(html,/data-stage-state="completed"/);assert.match(html,/data-stage-state="current"/);assert.match(html,/data-stage-state="pending"/);
 assert.match(html,/原正式學期摘要/);assert.match(html,/已保存代表事件/);
 assert.match(html,/<details class="notebook-original-detail"><summary>查看完整學期比較/);
 assert.match(html,/精神：— → 0.0（—）/);assert.match(html,/尚無已公布結果/);
 assert.match(html,/已保存里程碑/);assert.equal(JSON.stringify(data),before);
 const future=renderPhase20Career(data,{stageIndex:2});
 assert.doesNotMatch(future,/原正式學期摘要|已保存代表事件|查看完整學期比較/);
 assert.match(renderPhase20Career(data,{mode:'album'}),/才可打開畢業紀念冊/);
 assert.match(renderPhase20Career(data,{mode:'rating'}),/正式總評於終局/);
});
