#!/usr/bin/env node
/**
 * Apply Stage 3 music + AVG JSON to G1752 story Markdown files and update stage3 evidence
 * (avgValidated: true, semanticApproved: false — never fakes formal approval).
 *
 * Usage:
 *   node scripts/g1752-apply-stage3-avg.mjs <input.json>
 */
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gBatchInfo } from './story-catalog.js';
import { validateG1752Stage3Story } from './g1752-stage3.js';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const G_ROOT = join(ROOT, 'content', 'events-v1', 'G');
const SEEDS_PATH = join(ROOT, 'data', 'g1752-fixed-seed-assignments.json');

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
  if (!inputPath) {
    console.error('用法：node scripts/g1752-apply-stage3-avg.mjs <input.json>');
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
    const { music, avg } = payload[storyId] ?? {};
    const info = gBatchInfo(storyId);
    if (!info) {
      failures.push({ storyId, errors: [{ storyId, location: 'id', detail: '無效的 G ID' }] });
      continue;
    }
    const mdPath = join(G_ROOT, info.folder, `${storyId}.md`);
    const evPath = join(G_ROOT, info.folder, '驗收紀錄', 'evidence', `${storyId}.json`);
    try {
      const mdText = await readFile(mdPath, 'utf8');
      const evidence = JSON.parse(await readFile(evPath, 'utf8'));
      const newMd = updateMarkdown(mdText, music, avg);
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

main().catch(err => {
  console.error(err);
  process.exitCode = 2;
});
