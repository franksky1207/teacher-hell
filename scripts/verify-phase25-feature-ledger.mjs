#!/usr/bin/env node
/** Read-only 25-E traceability check. It locates source but never marks a feature accepted. */
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';

const root = fileURLToPath(new URL('../', import.meta.url));
const ledger = 'docs/25-A-功能索引.tsv';
const git = (...args) => execFileSync('git', args, {cwd: root, encoding: 'utf8', maxBuffer: 64 * 1024 ** 2});
const counts = rows => Object.fromEntries([...new Set(rows)].map(x => [x, rows.filter(y => y === x).length]));
const known = {'未見異常':226,'已知待整合工程':61,'尚未驗證':8,'已證實缺陷':2,'歷史問題已修正':15,'非阻擋性改善':1};
const launchBase = '7f84e97519bda592cf619418b348ba75a62688a1';
const args = process.argv.slice(2);
const revision = args[0] ?? 'HEAD';
const tsv = args[1] === '--tsv';
const receiptsFile = args[2];
if (args.length > 3 || args.length > 1 && !tsv || !/^(?:HEAD|[a-f0-9]{7,40})$/.test(revision)) {
  throw new Error('Usage: node scripts/verify-phase25-feature-ledger.mjs [candidate commit SHA [--tsv [review receipts JSON]]]');
}
const candidate = git('rev-parse', '--verify', revision + '^{commit}').trim();
const raw = git('show', launchBase + ':' + ledger);
const [header, ...body] = raw.trimEnd().split(/\r?\n/).map(line => line.split('\t'));
const rows = body.map((cols, i) => {
  if (cols.length !== header.length) throw new Error(`Unexpected fields on source row ${i + 2}`);
  return Object.fromEntries(cols.map((text, j) => [header[j], text]));
});
if (rows.length !== 313 || new Set(rows.map(r => r.稽核ID)).size !== 313) throw new Error('Expected exactly 313 unique IDs');
const states = counts(rows.map(r => r.現況));
if (Object.keys(states).length !== Object.keys(known).length ||
    Object.entries(known).some(([key, count]) => states[key] !== count)) throw new Error('Unexpected handoff state counts');
for (const row of rows) {
  for (const key of ['稽核ID','功能','最新權威','位置及提交','合法觸發與結果或斷點','證據與限制','責任','範圍']) {
    if (!row[key]?.trim()) throw new Error(`Missing ${key} on ${row.稽核ID}`);
  }
}
const entries = new Map(git('ls-tree','-r','-z',candidate).split('\0').filter(Boolean).map(item => {
  const match = /^\d+ blob ([0-9a-f]{40})\t([\s\S]+)$/.exec(item);
  return match ? [match[2],match[1]] : [item, ''];
}));
const changed = new Set(git('diff','--name-only','-z',launchBase,candidate).split('\0').filter(Boolean));
const repaired = rows.filter(r => r.現況 === '歷史問題已修正' || r.現況 === '非阻擋性改善');
const repairLineage = repaired.map(row => {
  const short = row.修補SHA;
  if (!/^[a-f0-9]{7,40}$/.test(short)) throw new Error('Missing repair commit on ' + row.稽核ID);
  const commit = git('rev-parse','--verify', short+'^{commit}').trim();
  try { git('merge-base','--is-ancestor', commit, candidate); }
  catch { throw new Error(`Required 25-A repair lost from candidate: ${row.稽核ID} ${commit}`); }
  return {id:row.稽核ID, commit};
});
const protectedChanges = [...changed].filter(path => /^(?:content\/events-v1\/|src\/calendar\/|src\/academics\/|src\/storage\/)/.test(path));

function anchors(source) {
  const found = new Set();
  for (const token of source.match(/[\w.-]+\/[\w\p{L}./{}+,@-]+/gu) ?? []) {
    // Ledger pointers may be directories or abbreviated brace groups such as {fileA,fileB}.js.
    const expand = token.replace(/[,.;]+$/, '').match(/^(.*?)\{([^}]+)\}(.*)$/);
    if (expand) for (const choice of expand[2].split(',')) found.add(expand[1]+choice+expand[3]);
    else found.add(token);
  }
  return [...found].map(path => {
    const blob = entries.get(path);
    return {path, source: blob ? 'blob' : [...entries.keys()].some(p => p.startsWith(path.replace(/\/$/,'')+'/')) ? 'tree' : 'manual',
      ...(blob ? {blob} : {}), changedSinceBaseline: changed.has(path) || [...changed].some(p => p.startsWith(path.replace(/\/$/,'')+'/'))};
  });
}
const trace = rows.map((r,i) => ({id:r.稽核ID, ledgerLine:i+2, feature:r.功能, authority:r.最新權威, owner:r.責任, handoffState:r.現況,
  sourcePointers:r.位置及提交, observedPaths:anchors(r.位置及提交), trigger:r.合法觸發與結果或斷點, previousEvidence:r.證據與限制,
  originalStates:[r.製作,r.接入,r.部署,r.現有玩家發布,r.驗收], review:'not-executed-by-this-tool'}));
if (tsv) {
  // A receipt is deliberately supplied as input by the reviewer, never inferred from a filename.
  const receipts = receiptsFile ? JSON.parse(readFileSync(receiptsFile,'utf8')) : {candidate, rows:{}};
  if (receipts.candidate !== candidate) throw new Error('Review receipts do not name the candidate commit');
  const provided = new Map(Object.entries(receipts.rows ?? {}));
  if ([...provided.keys()].some(id => !trace.some(r => r.id === id))) throw new Error('Unknown receipt ID');
  const statesByCode = {
    'current-test':'候選同版定向通過','bounded':'定向已驗；限定範圍',
    'integrated':'已接入候選；無逐件完整實測','preserved':'既有補修保留；依證據界線',
    'workshop-only':'僅工作坊；正式觸發已撤銷','not-authorized':'未授權公開操作',
    'natural-gap':'部分／自然合法流程未驗','fixture-gap':'缺合法自然 v3；端到端未驗',
    'candidate-awaiting':'工程候選；待同版驗證','candidate-static':'同版候選靜態已驗；獨立瀏覽器證據另列',
  };
  const fields = ['稽核ID','25-A索引行','功能','正式規格錨點','起點接手狀態','責任','候選程式定位','候選對應錨點改動','合法觸發與結果或斷點','25-A製作','25-A接入','25-A部署','25-A既有頁發布','25-A驗收','正式根目錄發布','本次候選SHA','本次證據代碼','本次覆核狀態','本次證據或限制'];
  const cell = value => String(value ?? '').replace(/[\t\r\n]+/g,' ');
  const output = [fields];
  for (const row of trace) {
    const evidence = provided.get(row.id);
    const additionalPaths = evidence?.paths ?? [];
    if (!Array.isArray(additionalPaths) || additionalPaths.some(path => !entries.has(path))) {
      throw new Error('Unknown committed review source path on '+row.id);
    }
    const touched = [...new Set([...row.observedPaths.filter(p => p.changedSinceBaseline).map(p => p.path),
      ...additionalPaths.filter(p => changed.has(p))])];
    const pointers = [...new Set([...row.observedPaths.filter(p => p.source !== 'manual').map(p => p.path),...additionalPaths])];
    const originallyClear = row.handoffState === '未見異常';
    let basis = originallyClear ? (touched.length ? 'baseline-touched' : 'baseline-retained') : 'not-attested';
    let verdict = originallyClear ? (touched.length ? '沿用 25-A 歷史證據；候選相依有改動，未逐項重演' :
      '沿用 25-A 歷史證據；列示錨點未變，未重新驗收') : '已定位；本輪證據尚未合併';
    let note = row.previousEvidence;
    if (evidence) {
      if (!statesByCode[evidence.code] || !evidence.note?.trim()) throw new Error('Invalid review evidence for '+row.id);
      basis=evidence.code; verdict=statesByCode[basis]; note=evidence.note;
    }
    output.push([row.id,row.ledgerLine,row.feature,row.authority,row.handoffState,row.owner,
      pointers.join('、') || row.sourcePointers,touched.join('、') || '—',row.trigger,...row.originalStates,
      '未發布／未授權',candidate,basis,verdict,note]);
  }
  console.log(output.map(cols => cols.map(cell).join('\t')).join('\n'));
  process.exit(0);
}
console.log(JSON.stringify({
  kind:'phase25-e-feature-source-trace-v1', candidate, launchBase, sourceLedger:ledger,
  ledgerSha256:createHash('sha256').update(raw).digest('hex'), total:trace.length,
  handoffCounts:states, perOwner:counts(trace.map(r=>r.owner)), repairLineage, protectedChanges,
  sourceAnchored:trace.filter(r=>r.observedPaths.some(a=>a.source!=='manual')).length,
  needsManualSourceLocate:trace.filter(r=>!r.observedPaths.some(a=>a.source!=='manual')).map(r=>r.id),
  candidateChangedPointers:trace.filter(r=>r.observedPaths.some(a=>a.changedSinceBaseline)).map(r=>r.id),
  limitation:'Source hash/tree checks and handoff completeness only; no feature acceptance or browser result.',
  trace,
},null,2));
