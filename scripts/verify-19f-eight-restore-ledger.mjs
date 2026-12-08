/** Rehydrate only archived historical passes. No temporary fixture metadata or
 * unexecuted outcomes are inferred from an evidence archive. */
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gunzipSync} from 'node:zlib';
const [dir,out]=process.argv.slice(2);
assert.ok(dir&&out,'Usage: node scripts/verify-19f-eight-restore-ledger.mjs path/to/docs out.json');
const expectedFingerprint='13c84e3e76d2f0dd93f1bb1379b92e409079b077a518493fe934c7fc1fd70956';
const files=[
 ['19-F-P606-逐篇驗收.ndjson.gz','b1b8096541ba00d17921497072162d271e93d8d67a11e08ac5b205a00fe90e16',606],
 ['19-F-TG-98pct-驗收.ndjson.gz','f863128c712ae8ebe750066f108c530b4db81f78c7f0b80103155ec7958a90f7',12060],
 ['19-F-TG-罕見資格補驗-驗收.ndjson.gz','fbb3d6c4dba93bb2d8b070d3cb6b800eb317d469c4488dfd7906410b650a4c3e',73]
];
const byId=new Map();
for(const [name,expectedDigest,expectedPass] of files){
 const bytes=await readFile(dir+'/'+name);
 assert.equal(createHash('sha256').update(bytes).digest('hex'),expectedDigest,name+' altered');
 let passes=0;
 for(const l of gunzipSync(bytes).toString('utf8').trim().split('\n')){
  if(!l)continue;
  const v=JSON.parse(l);
  if(v.status!=='pass')continue;
  const label=v.result??'linear';
  assert.equal(v.fingerprint,expectedFingerprint);
  assert.ok(v.saved&&(label==='linear'?v.validDraw&&v.replayRejected:v.receipt&&v.completed));
  if(!byId.has(v.id))byId.set(v.id,{id:v.id,sha:v.sha,results:{}});
  const d=byId.get(v.id);assert.equal(d.sha,v.sha);assert.ok(!Object.hasOwn(d.results,label),v.id+'|'+label);
  d.results[label]=v;
  passes++;
 }
 assert.equal(passes,expectedPass,name+' count');
}
await writeFile(out,JSON.stringify({fingerprint:expectedFingerprint,details:[...byId.values()]})+'\n');
console.log(JSON.stringify({originalFingerprint:expectedFingerprint,TG:12133,P:606,distinct:byId.size}));
