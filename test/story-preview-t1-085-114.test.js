import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { validateStoryDraft, seedCodesFromMarkdown, topicIdsFromMarkdown } from '../scripts/story-draft-validator.js';
import { readTopicWindows } from '../scripts/story-windows.js';
import { compileStoryPreview } from '../src/runtime/story-preview-content.js';
import { storyVisibleLength, storyAvgVisibleLength } from '../scripts/story-visible-length.js';
import { reviewEvidence, validateCausalEvidence } from '../scripts/story-review-evidence.js';

const root = process.cwd();
const baseDir = path.join(root, 'content/events-v1/T/T1-高一上/T1-4-日本學校參訪前後');
const storyDir = path.join(baseDir, '活動前');
const evidencePath = path.join(baseDir, '驗收紀錄/活動前-085-114-逐格因果核對.json');

const seedText = fs.readFileSync(path.join(root, 'docs/事件四數值三層平衡種子2400組.md'), 'utf8');
const topicText = fs.readFileSync(path.join(root, 'docs/T1-T6-特定故事20主題與觸發日期.md'), 'utf8');
const seeds = seedCodesFromMarkdown(seedText);
const topics = topicIdsFromMarkdown(topicText);
const windows = readTopicWindows(topicText);

const evidenceAll = JSON.parse(fs.readFileSync(evidencePath, 'utf8'));
const storyIds = Array.from({ length: 30 }, (_, i) => `T1-${String(85 + i).padStart(3, '0')}`);

const forbiddenWorldRegex = /(出國|赴日|出發前|飛去|日本教室|沒有參訪資格|沒有資格|少數人接待|幾位外賓)/;
const dualOngoingIds = ['T1-087', 'T1-094', 'T1-099', 'T1-103', 'T1-106', 'T1-108'];

test('T1-085~114: all 30 stories pass draft validator, compileStoryPreview, AVG parity, and world-setting checks', () => {
  for (const id of storyIds) {
    const md = fs.readFileSync(path.join(storyDir, `${id}.md`), 'utf8');
    assert.equal(forbiddenWorldRegex.test(md), false, `${id} contains forbidden old-setting keyword`);

    const val = validateStoryDraft(md, { stateRulesVersion: 3, stage: 'full', seeds, topics, windows });
    assert.deepEqual(val.errors, [], `${id} validateStoryDraft errors: ${JSON.stringify(val.errors)}`);

    const music = md.match(/\| `music`｜事件配樂 \| (\S+) \|/)?.[1] || 'school';
    const openLines = [...md.matchAll(/^- \*\*(P\d+｜[^*]+\*\*：.+)$/gm)].map(m => `- **${m[1]}`).join('\n');
    const openText = [...md.matchAll(/^- \*\*P\d+｜[^*]+\*\*：(.+)$/gm)].map(m => m[1]).join('');
    const openLen = storyVisibleLength(openText);
    // 140 is a preferred writing target, not a hard maximum. Keep this batch's low-length regression check only.
    assert.ok(openLen >= 110, `${id} opening length ${openLen} < 110; review narrative completeness`);

    const rBlocks = [...md.matchAll(/### (R[1-8])｜([^\n]+)\n\n([\s\S]*?)(?=\n### |\n$)/g)];
    assert.equal(rBlocks.length, 8, `${id} must have 8 results`);

    const avgJson = JSON.parse(md.match(/```avg\n([\s\S]*?)\n```/)[1]);
    // Students have six facial expressions; adults use pose, never expression.
    for (const page of [...Object.values(avgJson.opening), ...Object.values(avgJson.results).flatMap(result => result.pages)]) {
      for (const actor of Object.keys(page.expression || {})) {
        assert.ok(actor.startsWith('student_'), `${id} adult/non-student ${actor} cannot use expression; use pose instead`);
      }
    }

    const results = rBlocks.map(([, rid, title, body]) => {
      const pt = body.match(/- \*\*玩家可見結果\*\*：(.+)/)[1];
      const rLen = storyVisibleLength(pt);
      assert.ok(rLen >= 110, `${id} ${rid} regression: outcome length ${rLen} < 110; review narrative completeness (not a global SOP minimum)`);
      const pages = avgJson.results[rid].pages;
      assert.ok(pages.length >= 2, `${id} ${rid} AVG must have naturally paced pages`);
      assert.equal(pages.map(p => p.text).join(''), pt, `${id} ${rid} AVG text must equal Section 5`);
      assert.equal(storyAvgVisibleLength(pages), rLen, `${id} ${rid} AVG visible length mismatch`);
      return { id: rid, title, text: pt };
    });

    const preview = compileStoryPreview({
      storyId: id,
      music,
      title: id,
      opening: openLines,
      options: ['A', 'B', 'C', 'D'].map(o => ({ id: o, text: o })),
      results,
      sourceMarkdown: md
    });
    assert.equal(preview.pages.length, 3, `${id} compiled opening must have 3 pages`);
    assert.equal(preview.resultPages.length, 8, `${id} compiled results must have 8 entries`);
    assert.ok(preview.resultPages.every((r, i) => r.length === avgJson.results[`R${i+1}`].pages.length), `${id} compiled pages must match each story-specific AVG result`);
  }
});

test('T1-085~114: contextual staff remain in AVG; only ongoing roles enter numeric audits', () => {
  for (const id of ['T1-104', 'T1-105']) {
    const md = fs.readFileSync(path.join(storyDir, `${id}.md`), 'utf8');
    const avgJson = JSON.parse(md.match(/```avg\n([\s\S]*?)\n```/)[1]);
    assert.equal(avgJson.opening.P01.scene, 'school:administration', `${id} must use school:administration`);
    const cues = [...Object.values(avgJson.opening), ...Object.values(avgJson.results).flatMap(result => result.pages)];
    assert.ok(cues.some(page => page.speaker === 'staff_a'), `${id} contextual speaker must remain in AVG`);
    const val = validateStoryDraft(md, { stateRulesVersion: 3, stage: 'full', seeds, topics, windows });
    assert.deepEqual(val.errors, []);
    assert.deepEqual(Object.keys(val.details.npcAudit.byActor), ['student_a']);
  }

  for (const id of dualOngoingIds) {
    const md = fs.readFileSync(path.join(storyDir, `${id}.md`), 'utf8');
    const val = validateStoryDraft(md, { stateRulesVersion: 3, stage: 'full', seeds, topics, windows });
    assert.deepEqual(val.errors, []);
    assert.equal(val.details.npcAudit.actorCount, 2, `${id} must retain both ongoing NPCs`);
    assert.equal(val.details.npcAudit.activeActorCount, 2, `${id} must retain both ongoing NPC numeric patterns`);
  }
});

test('T1-085~114: formal evidence JSON covers all 30 stories and 960 causal cells matching live matrices', () => {
  assert.equal(Object.keys(evidenceAll).length, 30);
  let totalCells = 0;
  for (const id of storyIds) {
    const ev = evidenceAll[id];
    assert.ok(ev, `Missing evidence for ${id}`);
    const md = fs.readFileSync(path.join(storyDir, `${id}.md`), 'utf8');
    const matrixLines = [...md.matchAll(/^\| ([A-D]) \| ([0124]) \| ([0124]) \| ([0124]) \| ([0124]) \| ([0124]) \| ([0124]) \| ([0124]) \| ([0124]) \|$/gm)];
    const matrix = Object.fromEntries(matrixLines.map(m => [m[1], [2, 3, 4, 5, 6, 7, 8, 9].map(i => Number(m[i]))]));

    assert.equal(ev.causal32Evidence.length, 32, `${id} must have 32 causal cells`);
    totalCells += ev.causal32Evidence.length;
    for (const cell of ev.causal32Evidence) {
      const rIdx = Number(cell.result.slice(1)) - 1;
      assert.equal(cell.weight, matrix[cell.choice][rIdx], `${id} ${cell.choice}-${cell.result} weight mismatch`);
    }

    const val = validateStoryDraft(md, { stateRulesVersion: 3, stage: 'full', seeds, topics, windows });
    reviewEvidence(ev, val.details.choiceFlags, val.details.npcAudit, 3);
    validateCausalEvidence(ev, matrix);
  }
  assert.equal(totalCells, 960);
});



test('T1-085~114: R1-R8 stage playback retains student faces and adult poses', () => {
  const allowedExpressions = new Set(['calm', 'happy', 'angry', 'sad', 'surprised', 'embarrassed']);
  const allowedPoses = new Set(['neutral', 'side', 'hand-on-hip', 'arms-open', 'gesture', 'weight-shift']);
  for (const id of storyIds) {
    const md = fs.readFileSync(path.join(storyDir, id + '.md'), 'utf8');
    const cues = JSON.parse(md.match(/\x60{3}avg\n([\s\S]*?)\n\x60{3}/)[1]);
    const results = [...md.matchAll(/### (R[1-8])｜([^\n]+)\n\n([\s\S]*?)(?=\n### |\n$)/g)]
      .map(([,rid,title,body]) => ({id:rid, title, text:body.match(/- \*\*玩家可見結果\*\*：(.+)/)[1]}));
    assert.equal(results.length, 8, id + ' must contain 8 results');
    const opening = [...md.matchAll(/^- \*\*(P\d+｜[^*]+\*\*：.+)$/gm)]
      .map(m => '- **' + m[1]).join('\n');
    const music = md.match(/事件配樂 \| (\S+) \|/)?.[1] || 'school';
    const preview = compileStoryPreview({
      storyId: id, title: id, music, opening,
      options: ['A','B','C','D'].map(c => ({id:c,text:c})),
      results, sourceMarkdown: md,
    });
    for (let i = 0; i < 8; i++) {
      const rid = 'R' + (i + 1), authored = cues.results[rid].pages[0];
      const staged = preview.resultPages[i][0];
      const speaker = authored.speaker;
      if (speaker?.startsWith('student_')) {
        const expected = authored.expression?.[speaker];
        assert.ok(allowedExpressions.has(expected), id + ' ' + rid + ' lacks legal student expression');
        assert.equal(staged.cast.find(a => a.role === speaker)?.expression, expected,
          id + ' ' + rid + ' student expression differs from actual stage');
      }
      if (speaker?.startsWith('staff_')) {
        const expected = authored.pose?.[speaker];
        assert.ok(allowedPoses.has(expected), id + ' ' + rid + ' lacks legal adult pose');
        assert.equal(staged.cast.find(a => a.role === speaker)?.pose, expected,
          id + ' ' + rid + ' adult pose differs from actual stage');
      }
      for (const role of Object.keys(authored.expression || {}))
        assert.ok(role.startsWith('student_'), id + ' ' + rid + ' adult must not use expression');
    }
  }
});
