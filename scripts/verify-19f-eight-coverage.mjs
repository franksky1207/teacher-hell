/** Strict cross-version proof union for the authorized eight-story revision.
 * Never modifies/re-fingerprints inherited proof rows.
 * Run verify-19f-eight-compat first with the exact previous checkout/ledger.
 * --previous old-coverage.json --compat proof.json --new path1,path2 --out totals.json
 */
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {gunzipSync} from 'node:zlib';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';
const args=process.argv.slice(2),option=name=>args.includes(name)?args[args.indexOf(name)+1]:null;
const load=async f=>JSON.parse(await readFile(f,'utf8'));
const old=await load(option('--previous')),pieces=await Promise.all(option('--compat').split(',').map(load));
const [compat]=pieces;
const allCarry=new Map(), flagged=new Set();
for(const part of pieces){
 assert.equal(part.baseFingerprint,compat.baseFingerprint);
 assert.equal(part.currentFingerprint,compat.currentFingerprint);
 assert.deepEqual(part.affectedRules,compat.affectedRules);
 for(const v of part.replayNeeded)flagged.add(v.id+'|'+v.result);
 for(const row of [...part.retainedDirect,...part.retainedCompared]){
  const key=row.id+'|'+row.label;
  if(allCarry.has(key))assert.deepEqual(allCarry.get(key),row,'conflicting carry proof '+key);
  else allCarry.set(key,row);
 }
}
for(const key of flagged)assert.ok(!allCarry.has(key),'a case cannot be both inherited and marked for rerun: '+key);
assert.equal(old.fingerprint,compat.baseFingerprint);
assert.notEqual(compat.baseFingerprint,compat.currentFingerprint);
const modified=new Set(compat.affectedRules.map(x=>x.id));assert.deepEqual([...modified].sort(),
 ['G0904','T6-013','T6-015','T6-035','T6-039','T6-101','T6-105','T6-144'].sort());
const catalog=new Map([
 ...TG_CAREER_CATALOG.map(s=>[s.id,{sha:s.sha256,cat:s.type,labels:Array.from({length:s.type==='T'?8:4},(_,i)=>'R'+(i+1))}]),
 ...P_CAREER_STORIES.map(s=>[s.id,{sha:s.sha256,cat:s.category,labels:['linear']}])
]);assert.equal(catalog.size,3006);
const oldById=new Map(old.details.map(d=>[d.id,d]));
const passes=(v,label)=>v.status==='pass'&&v.saved&&(label==='linear'?v.validDraw&&v.replayRejected:v.receipt&&v.completed);
const proof=new Map();
for(const row of allCarry.values()){
 const {id,label}=row,v=oldById.get(id)?.results[label],formal=catalog.get(id);
 assert.ok(!modified.has(id)&&formal?.labels.includes(label));
 assert.equal(v.sha,formal.sha);assert.ok(passes(v,label)&&v.fingerprint===compat.baseFingerprint);
 const key=id+'|'+label;assert.ok(!proof.has(key),key);
 proof.set(key,{evidence:'unchanged-historical',fingerprint:v.fingerprint,date:v.date,slot:v.slot,reason:row.reason});
}
for(const f of (option('--new')??'').split(',').filter(Boolean)){
 const bytes=await readFile(f),raw=(f.endsWith('.gz')?gunzipSync(bytes):bytes).toString('utf8');
 for(const line of raw.trim().split('\n').filter(Boolean)){
  const row=JSON.parse(line),label=row.result??'linear',formal=catalog.get(row.id);
  assert.equal(row.fingerprint,compat.currentFingerprint,'foreign proof fingerprint in '+f);
  assert.ok(formal?.labels.includes(label),row.id+' '+label);
  if(row.status==='pass'){
   assert.equal(row.sha,formal.sha);assert.ok(passes(row,label));
   assert.ok(typeof row.date==='string'&&typeof row.slot==='string');
   proof.set(row.id+'|'+label,{evidence:'current-transaction',fingerprint:row.fingerprint,sha:row.sha,date:row.date,slot:row.slot});
  }else if(row.status==='fail'&&!proof.has(row.id+'|'+label)){
   proof.set(row.id+'|'+label,{evidence:'failed',error:row.error??row.reason??null});
  }
 }
}
const totals={},pending=[],eight={};
for(const [id,formal] of catalog)for(const label of formal.labels){
 const t=totals[formal.cat]??={expected:0,historical:0,current:0,failed:0,unexecuted:0};t.expected++;
 const e=proof.get(id+'|'+label);
 if(e?.evidence==='unchanged-historical')t.historical++;
 else if(e?.evidence==='current-transaction')t.current++;
 else {e?.evidence==='failed'?t.failed++:t.unexecuted++;pending.push({id,label,...e});}
 if(modified.has(id))(eight[id]??={})[label]=e??{evidence:'unexecuted'};
}
const status=pending.length===0?'complete':'incomplete';
const output={status,originalFingerprint:old.fingerprint,currentFingerprint:compat.currentFingerprint,totals,eight,pending};
await writeFile(option('--out'),JSON.stringify(output,null,2)+'\n');
console.log(JSON.stringify({status,totals,missing:pending.length,changedStoriesCurrent:Object.values(eight).flatMap(Object.values).filter(x=>x.evidence==='current-transaction').length}));
if(pending.length)process.exitCode=1;
