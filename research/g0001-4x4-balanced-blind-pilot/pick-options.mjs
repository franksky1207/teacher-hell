import { readFileSync, writeFileSync, mkdtempSync, mkdirSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import assert from 'node:assert/strict';

const h = b => createHash('sha256').update(b).digest('hex');
const read = name => readFileSync(new URL(name, import.meta.url));
const lock = new URL('selection.json', import.meta.url);
const poolBytes = read('pool.json');
const input = JSON.parse(poolBytes);
const { base } = JSON.parse(read('source.json'));
const mode = process.argv[2], repo = process.argv[3] || '.';
assert(['freeze','replay'].includes(mode), 'use freeze or replay');
const stage = mkdtempSync(join(tmpdir(), 'g1-choices-'));
try {
  writeFileSync(join(stage,'package.json'),'{"type":"module"}');
  for (const path of ['scripts/g1752-stage1.js','src/numeric/random.js','src/numeric/math.js']) {
    mkdirSync(join(stage,path.slice(0,path.lastIndexOf('/'))),{recursive:true});
    writeFileSync(join(stage,path),execFileSync('git',['show',base+':'+path],{cwd:repo}));
  }
  const { selectAndShuffleChoices, computeOptionsDigest } = await import(pathToFileURL(join(stage,'scripts/g1752-stage1.js')));
  const adapt = x => ({id:x.id,text:x.text,action:x.action,tradeoff:x.pro+'；'+x.con});
  const args = {ordinaryCandidates:input.slice(0,6).map(adapt),emotionalCandidate:adapt(input[6])};
  const run = seed => {
    const s = selectAndShuffleChoices({...args,seed});
    return {...s, optionsDigest:computeOptionsDigest(Object.values(s.choices))};
  };
  if (mode==='freeze') {
    // Exclusive creation before requesting randomness: a second draw cannot run in this directory.
    writeFileSync(lock,'locked\n',{flag:'wx'});
    const result=run(undefined);
    writeFileSync(lock,JSON.stringify({base,poolSHA256:h(poolBytes),result},null,2)+'\n');
    console.log(JSON.stringify(result.finalChoiceMap));
  } else {
    const {result,poolSHA256,base:lockedBase}=JSON.parse(read('selection.json'));
    assert.equal(base,lockedBase);
    assert.equal(h(poolBytes),poolSHA256);
    assert.deepEqual(run(result.rng.seed),result);
    console.log(JSON.stringify(result.finalChoiceMap));
  }
} finally {rmSync(stage,{recursive:true,force:true});}
