import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {validateStoryDraft,seedCodesFromMarkdown,topicIdsFromMarkdown} from '../scripts/story-draft-validator.js';
import {validateCurrentTReview,approvedResultDeltas} from '../scripts/t-review-technical-lineage.js';
import {readTopicWindows} from '../scripts/story-windows.js';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const topics=read('docs/T1-T6-特定故事20主題與觸發日期.md');
const rules={seeds:seedCodesFromMarkdown(read('docs/事件四數值三層平衡種子2400組.md')),
 topics:topicIdsFromMarkdown(topics),windows:readTopicWindows(topics)};
const get=id=>TG_CAREER_CATALOG.find(x=>x.id===id).sourcePath;
test('technical lineage requires original audited numbers and the exact approved active source',()=>{
 const id='T1-127',source=get(id),md=read(source),dir=source.slice(0,source.lastIndexOf('/')+1);
 const review=JSON.parse(read(dir+'驗收紀錄/活動前-127-138-創作選項與逐格因果初審.json')).stories.find(r=>r.storyId===id);
 const current=validateStoryDraft(md,rules),deltas=approvedResultDeltas(id,md,review,current);
 assert.equal(deltas.length,8);
 assert.notEqual(deltas[0],review.resultAudit[0].delta);
 const altered=structuredClone(review);altered.resultAudit[0].delta=deltas[0];
 assert.throws(()=>approvedResultDeltas(id,md,altered,current),/版本不符/);
 assert.throws(()=>approvedResultDeltas(id,md+'\n',review,current),/版本不符/);
});
test('mechanically resolved zeros may be retired; active or new warnings still require a genuine review',()=>{
 const id='T3-007',source=get(id),md=read(source),dir=source.slice(0,source.lastIndexOf('/')+1);
 const review=JSON.parse(read(dir+'驗收紀錄/evidence/'+id+'.json')),r=validateStoryDraft(md,rules);
 assert.deepEqual(r.details.npcAudit.warningIds,['npc_all_zero_code:student_a:8-1']);
 assert.doesNotThrow(()=>validateCurrentTReview(id,md,review,r,rules));
 const altered=structuredClone(review);
 altered.npcWarningReviews=altered.npcWarningReviews.filter(x=>x.id!=='npc_all_zero_code:student_a:8-1');
 assert.throws(()=>validateCurrentTReview(id,md,altered,r,rules),/警示/);
 const newCase=structuredClone(r);newCase.details.npcAudit.warningIds.push('npc_single_actor');
 assert.throws(()=>validateCurrentTReview(id,md,review,newCase,rules),/未完成複查/);
 const fresh=structuredClone(review);
 fresh.npcWarningReviews=fresh.npcWarningReviews.filter(x=>r.details.npcAudit.warningIds.includes(x.id));
 assert.doesNotThrow(()=>validateCurrentTReview(id,md,fresh,r,rules));
});
