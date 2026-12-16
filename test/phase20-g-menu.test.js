import test from 'node:test';
import assert from 'node:assert/strict';
import {renderPhase20Menu,playerSemesterLabel,playerSlotLabel} from '../web/phase20-menu.js';
import {AVG_TEXT_PREF,readAvgTextSize,setAvgTextSize,renderPlayerSettings} from '../web/player-preferences.js';

const token={generation:2,careerId:'career',attemptId:'attempt',revision:18};
const summary={date:'2027-01-19',slotId:'study1',completed:false};
const active={date:'2027-01-20',statisticsPeriodId:'2026:autumn'};
const match=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const base={slot:1,position:active,summary,savedToken:token,currentToken:{...token},sameToken:match};
test('20-G pause menu has six actions and honest worker-verified save metadata',()=>{
 const html=renderPhase20Menu(base);
 assert.match(html,/2027-01-20・2026學年度上學期/);
 assert.match(html,/最近成功保存：2027-01-19・晚自習第 1 節/);
 assert.equal((html.match(/<button /g)||[]).length,6);
 assert.doesNotMatch(html,/學年結果|手動存檔|快速讀檔| disabled/);
 assert.equal(playerSemesterLabel('2027:spring'),'2026學年度下學期');
 assert.equal(playerSlotLabel('raw-unknown'),'');
});
test('20-G does not show current screen as a save or leave it on unconfirmed state',()=>{
 for(const overrides of [{summary:null},{currentToken:{...token,generation:1}},{busy:true},{failed:true},{sameToken:null}]){
  const html=renderPhase20Menu({...base,...overrides});
  assert.doesNotMatch(html,/最近成功保存|2027-01-19/);
  assert.match(html,/data-action="menu-choose-slot" disabled/);
  assert.match(html,/data-action="menu-return-title" disabled/);
 }
 assert.match(renderPhase20Menu({...base,summary:{...summary,completed:true,progressLabel:'<unsafe>'}}),/完成槽・唯讀[\s\S]+&lt;unsafe&gt;/);
});
test('20-G uses one safe, local AVG text preference and leaves music with MusicPlayer',()=>{
 const root={dataset:{}},local=new Map(),store={getItem:k=>local.get(k),setItem:(k,v)=>local.set(k,v)};
 assert.equal(readAvgTextSize(store),'normal');
 assert.equal(setAvgTextSize(root,'large',store),true);
 assert.equal(root.dataset.avgTextSize,'large');
 assert.equal(local.size,1);assert.equal(local.get(AVG_TEXT_PREF),'large');assert.equal(readAvgTextSize(store),'large');
 assert.equal(setAvgTextSize(root,'constructor',store),false);
 const html=renderPlayerSettings('large');
 assert.match(html,/data-music-enabled/);assert.match(html,/data-music-volume/);
 assert.match(html,/value="large" selected/);assert.equal((html.match(/<option /g)||[]).length,3);
});

test('menu and formal system scenes use the same three late study labels',async()=>{
 const {playerSlotLabel}=await import('../web/phase20-menu.js');
 const {slotDisplayName}=await import('../web/system-calendar-view.js');
 for(const n of [1,2,3]){
  assert.equal(playerSlotLabel('study'+n),'晚自習第 '+n+' 節');
  assert.equal(slotDisplayName('study'+n),playerSlotLabel('study'+n));
 }
 assert.equal(playerSlotLabel('unlisted'),'');
 assert.equal(slotDisplayName('unlisted'),'unlisted');
});
