import assert from 'node:assert/strict';
import {readFile, readdir, stat} from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';

const DIFFICULTIES = ['easy', 'normal', 'hard'];
const AUDIT = ['position', 'history', 'random', 'numeric', 'people', 'registry', 'academics', 'rating', 'cards', 'opening'];
const GAME_FIELDS = ['outcome', 'error', 'terminal', 'retries', 'semesters', 'finalStates', 'finalAbilities', 'cards', 'metrics', 'fingerprint'];
const TIMINGS = ['elapsedMs', 'cpuMs', 'peakRssBytes'];
const quant = (sorted, p) => {
  const i = (sorted.length - 1) * p, lo = Math.floor(i), hi = Math.ceil(i);
  return sorted[lo] + (sorted[hi] - sorted[lo]) * (i - lo);
};
const validMeasurement = n => Number.isFinite(n) && n >= 0;
const evidenceDigest = s => typeof s === 'string' && /^[a-f0-9]{64}$/i.test(s);
const same = (a,b) => a === b || (typeof a === 'number' && typeof b === 'number' && Number.isNaN(a) && Number.isNaN(b));
function distribution(values) {
  const sorted = values.filter(validMeasurement).sort((a,b) => a - b);
  if (!sorted.length) return {n:0, min:null, mean:null, p50:null, p95:null, max:null};
  return {n:sorted.length, min:sorted[0], mean:sorted.reduce((sum,n) => sum + n, 0)/sorted.length,
    p50:quant(sorted,.5), p95:quant(sorted,.95), max:sorted.at(-1)};
}
function differences(a,b,prefix,output,counts) {
  if (same(a,b)) return;
  if (a && b && typeof a === 'object' && typeof b === 'object' && Array.isArray(a) === Array.isArray(b)) {
    for (const key of [...new Set([...Object.keys(a), ...Object.keys(b)])].sort())
      differences(a[key],b[key],prefix+'/'+key,output,counts);
    return;
  }
  counts.total++;
  if (output.length < 50) output.push({field:prefix, baseline:a ?? null, optimized:b ?? null, ...(a === undefined ? {baselineMissing:true} : {}), ...(b === undefined ? {optimizedMissing:true} : {})});
}
const probeOf = row => {
  const descriptor = row.probe ?? row.descriptor ?? row.diagnostic ?? {};
  const stopDate = row.stopDate ?? row.prefixDate ?? row.targetDate ?? descriptor.stopDate ?? descriptor.prefixDate ?? descriptor.targetDate;
  // Old diagnostic rows lack explicit descriptors. Match them only as unknown prefix, never a full sample.
  return stopDate ? 'prefix:'+stopDate : row.outcome === 'diagnostic-prefix' || descriptor.kind === 'prefix' || row.mode === 'prefix' ? 'prefix:unspecified' : 'full';
};
function key(row) {
  return JSON.stringify([row.difficulty,row.seedIndex,row.seed,row.round ?? 1,row.strategy ?? null,probeOf(row)]);
}
async function load(input) {
  const entries = [], issues = [];
  for (const target of input) {
    let files;
    try {
      const s = await stat(target);
      files = s.isDirectory() ? (await readdir(target)).filter(name => name.endsWith('.jsonl')).sort().map(name => path.join(target,name)) : [target];
    } catch (e) {
      issues.push({file:target, reason:e.code ?? e.message});
      continue;
    }
    if (!files.length) issues.push({file:target, reason:'no-jsonl'});
    for (const file of files) {
      let contents;
      try { contents = await readFile(file,'utf8'); }
      catch (e) { issues.push({file,reason:e.code ?? e.message}); continue; }
      for (const [i,line] of contents.split(/\r?\n/).entries()) {
        if (!line.trim()) continue;
        try { entries.push({row:JSON.parse(line),file,line:i+1}); }
        catch { issues.push({file,line:i+1,reason:'malformed-json'}); }
      }
    }
  }
  return {entries,issues};
}
function index(entries) {
  const items = new Map(), duplicates = new Set(), rejected = [];
  for (const {row,file,line} of entries) {
    if (!row || !DIFFICULTIES.includes(row.difficulty) || !Number.isInteger(row.seedIndex) ||
        !['number','string'].includes(typeof row.seed) ||
        !['complete','game-failure','technical-failure','diagnostic-prefix'].includes(row.outcome)) {
      rejected.push({file,line,reason:'unknown-or-incomplete-row'}); continue;
    }
    const k=key(row);
    if (items.has(k)) duplicates.add(k);
    else items.set(k,{row,file,line});
  }
  return {items,duplicates,rejected};
}
function pair(k,left,right) {
  const baseline=left.row, optimized=right.row, changes=[], counts={total:0};
  for(const f of GAME_FIELDS) differences(baseline[f],optimized[f],'/'+f,changes,counts);
  const audit = {};
  for (const f of AUDIT) {
    const a=baseline.audit?.[f], b=optimized.audit?.[f];
    const status=!evidenceDigest(a)||!evidenceDigest(b)?'missing':a===b?'matched':'different';
    audit[f]={status,baseline:a??null,optimized:b??null};
    if (status==='different') differences(a,b,'/audit/'+f,changes,counts);
  }
  const version = {
    baseline: {engineBase:baseline.engineBase??null,runnerVersion:baseline.runnerVersion??null,manifestSha:baseline.manifestSha??null},
    optimized: {engineBase:optimized.engineBase??null,runnerVersion:optimized.runnerVersion??null,manifestSha:optimized.manifestSha??null},
  };
  const pinned = ['engineBase','manifestSha'].every(f => typeof baseline[f] === 'string' && baseline[f].length > 0 && baseline[f] === optimized[f])
    && [baseline,optimized].every(row => typeof row.runnerVersion === 'string' && row.runnerVersion.length > 0);
  const matched = counts.total===0 && Object.values(audit).every(v => v.status==='matched') && pinned;
  const measures = {};
  for(const f of TIMINGS) {
    const a=baseline[f],b=optimized[f];
    measures[f]={baseline:validMeasurement(a)?a:null,optimized:validMeasurement(b)?b:null,
      ratio:validMeasurement(a)&&validMeasurement(b)&&b>0?a/b:null};
  }
  const genuinelyComplete = row => row.outcome==='complete' && row.terminal && Array.isArray(row.semesters)
    && row.semesters.filter(term=>term?.result==='complete').length===6;
  return {key:JSON.parse(k),baseline:{file:left.file,line:left.line,outcome:baseline.outcome},optimized:{file:right.file,line:right.line,outcome:optimized.outcome},
    probe:probeOf(baseline), audit,version,pinned,matched, changes, totalDifferences:counts.total, measures,
    complete:probeOf(baseline)==='full'&&Boolean(genuinelyComplete(baseline)&&genuinelyComplete(optimized))};
}
function measured(pairs) {
  return Object.fromEntries(TIMINGS.map(f=>[f,Object.fromEntries(['baseline','optimized','ratio'].map(side=>[side,distribution(pairs.map(p=>p.measures[f][side]))]))]));
}
export function compare(baselineInput,optimizedInput,{requiredPerDifficulty=1}={}) {
  const l=index(baselineInput.entries),r=index(optimizedInput.entries),pairs=[],unmatched=[];
  for (const k of new Set([...l.items.keys(),...r.items.keys()])) {
    const a=l.items.get(k),b=r.items.get(k);
    if (l.duplicates.has(k)||r.duplicates.has(k)||!a||!b) {
      unmatched.push({key:JSON.parse(k),reason:l.duplicates.has(k)||r.duplicates.has(k)?'ambiguous-duplicate':a?'missing-optimized':'missing-baseline'});
    } else pairs.push(pair(k,a,b));
  }
  const diagnostics = pairs.filter(p=>p.probe.startsWith('prefix:'));
  const complete = pairs.filter(p=>p.complete&&p.matched&&TIMINGS.every(f=>p.measures[f].baseline!==null&&p.measures[f].optimized!==null));
  const byDifficulty=Object.fromEntries(DIFFICULTIES.map(d=>{
    const samples=complete.filter(p=>p.key[0]===d);
    return [d,{matchedCompleteSamples:samples.length, timings:measured(samples)}];
  }));
  const project=side=>{
    const stats=DIFFICULTIES.map(d=>byDifficulty[d].timings);
    if (stats.some(s=>!s.elapsedMs[side].n)) return null;
    const byLane=Object.fromEntries(DIFFICULTIES.map((d,i)=>[d,{
      estimatedWallMs:300*stats[i].elapsedMs[side].mean,
      estimatedCpuMs:300*stats[i].cpuMs[side].mean,
      observedPeakRssBytes:stats[i].peakRssBytes[side].max,
    }]));
    const lanes=Object.values(byLane);
    return {byLane, parallelWallMsIfUncontended:Math.max(...lanes.map(v=>v.estimatedWallMs)),
      totalCpuMs:lanes.reduce((sum,v)=>sum+v.estimatedCpuMs,0),
      sumOfLanePeakRssBytes:lanes.reduce((sum,v)=>sum+v.observedPeakRssBytes,0)};
  };
  const integrityIssues=[...baselineInput.issues.map(v=>({...v,side:'baseline'})),...optimizedInput.issues.map(v=>({...v,side:'optimized'})),
    ...l.rejected.map(v=>({...v,side:'baseline'})),...r.rejected.map(v=>({...v,side:'optimized'}))];
  const reasons=[];
  if (integrityIssues.length) reasons.push('input-integrity');
  if (unmatched.length) reasons.push('unpaired-or-ambiguous-evidence');
  if (pairs.some(p=>!p.matched)) reasons.push('fingerprints-missing-or-different');
  if (pairs.some(p=>p.baseline.outcome==='technical-failure'||p.optimized.outcome==='technical-failure')) reasons.push('technical-failure');
  for(const d of DIFFICULTIES) if(byDifficulty[d].matchedCompleteSamples<requiredPerDifficulty) reasons.push('complete-samples-needed:'+d);
  return {schema:'phase21d-performance-comparison-v1',admission:{comparable:reasons.length===0,requiredPerDifficulty,reasons,
    note:'Comparison admission only; not approval to launch formal samples. Prefix and game-failure timings are excluded from complete-sample estimates.'},
    counts:{matchedPairs:pairs.filter(p=>p.matched).length, pairs:pairs.length, completeForTiming:complete.length,
      prefixPairs:diagnostics.length, unmatched:unmatched.length,inputIssues:integrityIssues.length},
    byDifficulty, extrapolation:{assumption:'300 per lane × observed matched complete-sample mean; excludes failures, retries beyond those sampled, startup, and extra contention. Not a time or memory bound.',baseline:project('baseline'),optimized:project('optimized')},
    completeTimings:measured(complete),prefixTimings:measured(diagnostics.filter(p=>p.matched)),
    pairs,unmatched,integrityIssues};
}
function selfTest() {
  const hex = 'a'.repeat(64), row={difficulty:'easy',seed:11,seedIndex:1,outcome:'complete',terminal:{ok:true},
    semesters:Array.from({length:6},()=>({result:'complete'})),fingerprint:hex,elapsedMs:20,cpuMs:10,peakRssBytes:300,
    engineBase:'base',runnerVersion:'runner',manifestSha:hex,audit:Object.fromEntries(AUDIT.map(f=>[f,hex]))};
  const wrap=rows=>({entries:rows.map((r,i)=>({row:r,file:'fixture',line:i+1})),issues:[]});
  const all=DIFFICULTIES.map(d=>({...row,difficulty:d}));
  const clean=compare(wrap(all),wrap(all.map(r=>({...r,elapsedMs:10}))));
  assert.equal(clean.admission.comparable,true);
  assert.equal(clean.completeTimings.elapsedMs.ratio.p50,2);
  const prefix={...row,stopDate:'2027-01-01',outcome:'diagnostic-prefix'};
  assert.equal(compare(wrap([prefix]),wrap([prefix])).counts.completeForTiming,0);
  assert.equal(compare(wrap([prefix]),wrap([prefix])).counts.prefixPairs,1);
  assert.equal(compare(wrap([row,row]),wrap([row])).unmatched[0].reason,'ambiguous-duplicate');
  assert.equal(compare(wrap([row]),wrap([{...row,audit:{}}])).pairs[0].audit.position.status,'missing');
  const changed=compare(wrap([row]),wrap([{...row,audit:{...row.audit,random:'b'.repeat(64)}}])).pairs[0];
  assert.equal(changed.changes[0].field,'/audit/random');
  assert.equal(compare(wrap([]),wrap([])).admission.comparable,false);
}
async function main(args) {
  if(args.length===1&&args[0]==='--self-test') { selfTest(); console.log('phase21d performance comparison self-test passed'); return; }
  const paths={baseline:[],optimized:[]}; let strict=false, requiredPerDifficulty=1;
  for(let i=0;i<args.length;i++) {
    const option=args[i];
    if(option==='--strict') strict=true;
    else if (option==='--baseline'||option==='--optimized') {
      assert.ok(args[i+1]&&!args[i+1].startsWith('--'),'Missing path for '+option);
      paths[option.slice(2)].push(args[++i]);
    } else if(option==='--required-per-difficulty') {
      requiredPerDifficulty=Number(args[++i]); assert.ok(Number.isInteger(requiredPerDifficulty)&&requiredPerDifficulty>0);
    } else throw new Error('Unknown option '+option);
  }
  assert.ok(paths.baseline.length&&paths.optimized.length,
    'Usage: node simulation/phase21d-perf-compare.mjs --baseline JSONL|DIR --optimized JSONL|DIR [--strict] [--required-per-difficulty N] (repeat path options)');
  const result=compare(await load(paths.baseline),await load(paths.optimized),{requiredPerDifficulty});
  console.log(JSON.stringify(result,null,2));
  if(strict&&!result.admission.comparable) process.exitCode=2;
}
if(process.argv[1]&&pathToFileURL(path.resolve(process.argv[1])).href===import.meta.url) await main(process.argv.slice(2));
