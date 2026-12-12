import test from 'node:test';
import assert from 'node:assert/strict';
import {renderPhase20Notebook} from '../web/phase20-notebook.js';
test('20-G six available primary topics with teacher default, and no retired controls',()=>{
 const html=renderPhase20Notebook({date:'2026-07-20'});
 assert.match(html,/data-notebook-topic="teacher"/);
 assert.equal(html.match(/role="tab"/g)?.length,6);
 assert.match(html,/教師紀錄.*班級人物.*學業成績.*班級總表.*事件日誌.*生涯回顧/s);
 assert.doesNotMatch(html,/待辦|收藏|歷史客觀事實|學年結果/);
});
test('20-G completed notebook remains read-only on every topic, missing data are not populated',()=>{
 for(const tab of ['teacher','people','academics','classSummary','events','career']){
  const html=renderPhase20Notebook({date:'2029-06-29',tab,readonly:true});
  assert.match(html,/完成槽唯讀/);
  assert.doesNotMatch(html,/advance-time|data-story-action|review-ack/);
 }
});
