import test from 'node:test';
import assert from 'node:assert/strict';
import {renderPhase20Journal} from '../web/phase20-journal.js';
test('20-G journal calendar supports exact dates and safe named, linear results',()=>{
 const data={today:'2027-02-01',entries:[
  {title:'測試<script>',date:'2027-01-19',term:'2026學年度上學期',people:[{name:'林同學',id:'student1'}],choice:'請學生協助',result:'已完成',changes:[]},
  {title:'另一事件',date:'2027-01-20',term:'2026學年度上學期',people:[],choice:null,result:null,changes:[]}]};
 const html=renderPhase20Journal(data,{date:'2027-01-19',mode:'calendar'});
 assert.match(html,/測試&lt;script&gt;/);assert.doesNotMatch(html,/<script>|另一事件|幕後/);
 assert.match(html,/資料|已揭露結果/);assert.match(html,/2027-01/);
 assert.doesNotMatch(renderPhase20Journal(data,{date:'2027-01-20'}),/你的選擇/);
 assert.doesNotMatch(renderPhase20Journal(data,{personId:'student1'}),/另一事件/);
});
