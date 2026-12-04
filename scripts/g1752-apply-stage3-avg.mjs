#!/usr/bin/env node
/**
 * Apply Stage 3 music + AVG JSON to G1752 story Markdown files and update stage3 evidence
 * (avgValidated: true, semanticApproved: false — never fakes formal approval).
 *
 * Usage:
 *   node scripts/g1752-apply-stage3-avg.mjs --repair <plan.json> [--write]
 * Legacy <input.json> accepts creation only, never replacement of existing AVG.
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileStoryPreview } from '../src/runtime/story-preview-content.js';
import { parseReaderStory } from './export-story-reader.mjs';
import { readStoryMetadata } from './story-catalog.js';
import { gBatchInfo } from './story-catalog.js';
import { validateG1752Stage3Story } from './g1752-stage3.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const G_ROOT = join(ROOT, 'content', 'events-v1', 'G');
const SEEDS_PATH = join(ROOT, 'data', 'g1752-fixed-seed-assignments.json');

/** Reviewed, exact source ranges. No inferred identities, invented lines or fixed template.
 * Each part ends at a UTF-16 source offset; cue is the existing AVG page contract.
 * An empty part is rejected. The authoritative compiler checks local cast / capacity.
 */
export function reviewedSourcePages(text, parts) {
  if (!Array.isArray(parts) || !parts.length) throw Error('需要已核讀的來源分頁');
  let start = 0;
  const pages = parts.map(({end, ...cue}) => {
    if (!Number.isInteger(end) || end <= start || end > text.length) throw Error('來源範圍錯誤');
    // Do not split surrogate pairs or an open quotation across pages.
    const fragment = text.slice(start, end);
    if (/[\uD800-\uDBFF]$/.test(fragment)) throw Error('不可拆開 Unicode 字元');
    let depth = 0;
    for (const c of fragment) { if ('「『'.includes(c)) depth++; if ('」』'.includes(c)) depth--; }
    if (depth !== 0) throw Error('不可拆開原文引語');
    start = end;
    return {...cue, text: fragment};
  });
  if (start !== text.length || pages.map(p => p.text).join('') !== text) throw Error('來源未完整保留');
  return pages;
}

// In-memory preparation for the existing apply path, also usable by regression fixtures.
export function prepareReviewedAvg(mdText, storyId, avg, resultPlans = {}) {
  if (!/^[ \t]*```avg[ \t]*$/m.test(mdText)) throw Error('已核讀補修需要既有AVG來源');
  const detail = parseReaderStory(mdText, readStoryMetadata(mdText, storyId, storyId+'.md'));
  const prepared = structuredClone(avg);
  for (const [id, parts] of Object.entries(resultPlans)) {
    const result = detail.results.find(r => r.id === id);
    if (!result) throw Error('未知結果 '+id);
    prepared.results[id] = {pages: reviewedSourcePages(result.text, parts)};
  }
  const sourceMarkdown = mdText.replace(/^[ \t]*```avg[ \t]*\r?\n[\s\S]*?^[ \t]*```[ \t]*$/m,
    () => '```avg\n'+JSON.stringify(prepared)+'\n```');
  compileStoryPreview({...detail, sourceMarkdown});
  return prepared;
}

function updateMarkdown(mdText, music, avg) {
  let out = mdText;
  const musicLineRe = /^(\|[ \t]*`?music`?[ \t]*(?:｜[^|]*)?\|)[ \t]*[^|\r\n]*\|[ \t]*$/m;
  if (!musicLineRe.test(out)) {
    throw new Error('找不到第1區 music 欄位列');
  }
  out = out.replace(musicLineRe, `$1 ${music} |`);

  const avgBlock = '```avg\n' + JSON.stringify(avg, null, 2) + '\n```';
  const placeholderRe = /【待填：階段三AVG】/;
  const existingAvgRe = /^[ \t]*```avg[ \t]*\r?\n[\s\S]*?^[ \t]*```[ \t]*$/m;

  if (placeholderRe.test(out)) {
    out = out.replace(placeholderRe, avgBlock);
  } else if (existingAvgRe.test(out)) {
    out = out.replace(existingAvgRe, avgBlock);
  } else {
    throw new Error('找不到【待填：階段三AVG】佔位或既有 avg 區塊');
  }
  return out;
}

async function main() {
  const inputPath = process.argv[2];
  if (inputPath === '--repair' || inputPath === '--recover') {
    const args = process.argv.slice(3);
    if (!args[0] || args.slice(1).some(arg => arg !== '--write')) throw Error('用法：--repair plan.json [--write] 或 --recover Gxxxx --write');
    const { applyStage3Repair, recoverStage3Repair } = await import('./g1752-repair-stage3.js');
    if (inputPath === '--recover') {
      if (!args.includes('--write')) throw Error('復原會寫入檔案，需要 --write；先確認先前程序已停止');
      console.log(JSON.stringify(await recoverStage3Repair({root:ROOT,storyId:args[0]}),null,2));
    } else {
      const plan = JSON.parse(await readFile(resolve(args[0]),'utf8'));
      const result = await applyStage3Repair({root:ROOT,plan,write:args.includes('--write')});
      console.log(JSON.stringify({storyId:plan.storyId,changed:result.changed,written:result.written,sourceSha256:result.sourceSha256,planSha256:result.planSha256},null,2));
    }
    return;
  }
  if (!inputPath) {
    console.error('用法：node scripts/g1752-apply-stage3-avg.mjs --repair plan.json [--write]；舊input.json僅供歷史首次建立');
    process.exitCode = 2;
    return;
  }

  const payload = JSON.parse(await readFile(resolve(inputPath), 'utf8'));
  const seedData = JSON.parse(await readFile(SEEDS_PATH, 'utf8'));
  const assignmentMap = new Map(seedData.assignments.map(a => [a.storyId, a]));

  const ids = Object.keys(payload).sort();
  let applied = 0;
  const failures = [];

  for (const storyId of ids) {
    const { music, avg, resultPlans } = payload[storyId] ?? {};
    const info = gBatchInfo(storyId);
    if (!info) {
      failures.push({ storyId, errors: [{ storyId, location: 'id', detail: '無效的 G ID' }] });
      continue;
    }
    const mdPath = join(G_ROOT, info.folder, `${storyId}.md`);
    const evPath = join(G_ROOT, info.folder, '驗收紀錄', 'evidence', `${storyId}.json`);
    try {
      const mdText = await readFile(mdPath, 'utf8');
      if (/^[ \t]*```avg[ \t]*$/m.test(mdText)) throw Error('既有G AVG只能使用統一 --repair 計畫局部補修，禁止舊整篇payload覆寫');
      const evidence = JSON.parse(await readFile(evPath, 'utf8'));
      const prepared = resultPlans ? prepareReviewedAvg(mdText, storyId, avg, resultPlans) : avg;
      const newMd = updateMarkdown(mdText, music, prepared);
      const checkEv = {
        ...evidence,
        stages: {
          ...evidence.stages,
          stage3: {
            status: 'in_progress',
            sourceVersion: null,
            checkedAt: null,
            avgValidated: false,
            semanticApproved: false,
            reviewer: null,
            approvedAt: null,
          },
        },
      };
      const res = validateG1752Stage3Story({
        mdText: newMd,
        evidence: checkEv,
        filePath: mdPath,
        expectedAssignment: assignmentMap.get(storyId),
      });
      if (res.errors.length > 0) {
        failures.push({ storyId, errors: res.errors });
        continue;
      }
      evidence.status = 'stage3-validated';
      evidence.stages.stage3 = {
        status: 'validated',
        sourceVersion: res.sourceSha256,
        checkedAt: new Date().toISOString(),
        avgValidated: true,
        semanticApproved: false,
        reviewer: null,
        approvedAt: null,
      };
      await writeFile(mdPath, newMd, 'utf8');
      await writeFile(evPath, JSON.stringify(evidence, null, 2) + '\n', 'utf8');
      applied++;
    } catch (err) {
      failures.push({ storyId, errors: [{ storyId, location: 'apply', detail: err.message }] });
    }
  }

  console.log(JSON.stringify({ total: ids.length, applied, failed: failures.length, failures }, null, 2));
  if (failures.length > 0) process.exitCode = 1;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main().catch(err => {
  console.error(err);
  process.exitCode = 2;
});
