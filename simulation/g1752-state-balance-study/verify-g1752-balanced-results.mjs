import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

const resultFile = new URL('./g1752-balanced-results.json', import.meta.url);
const input = readFileSync(resultFile);
const data = JSON.parse(input);
const base = process.argv[2] ?? data.sourceHead; // optionally verify against the current tree
assert.match(base, /^(?:[a-f0-9]{40}|HEAD)$/);
assert.match(data.sourceHead, /^[a-f0-9]{40}$/);
const git = (args, stdin) => execFileSync('git', args, { input: stdin, maxBuffer: 256 * 1024 * 1024 });
const pathList = git(['ls-tree','-r','--name-only','-z',base,'content/events-v1/G']).toString().split('\0')
  .filter(p => /\/G\d{4}\.md$/.test(p))
  .map(p => [p.match(/(G\d{4})\.md$/)[1],p]).sort(([a],[b])=>a.localeCompare(b));
assert.deepEqual(pathList.map(([k])=>k),Array.from({length:1752},(_,i)=>'G'+String(i+1).padStart(4,'0')));

const blobs = git(['cat-file','--batch'],pathList.map(([,p])=>base+':'+p).join('\n')+'\n');
const originals = new Map();
let pos = 0;
for (const [id] of pathList) {
  const end = blobs.indexOf(10,pos);
  const info = /^([\da-f]{40}) blob (\d+)$/.exec(blobs.toString('ascii',pos,end));
  assert.ok(info,id);
  const stop = end+1+Number(info[2]);
  const rowIds = [];
  let active;
  for (const line of blobs.toString('utf8',end+1,stop).split(/\r?\n/)) {
    const heading = /^#{1,6}\s+R([1-4])(?:[｜|:：\s]|$)/.exec(line);
    if (heading) { active = id+'/R'+heading[1]; rowIds.push(active); }
    if (!/\*\*玩家四狀態\*\*/.test(line)) continue;
    const prefix = /^\s*-\s*\*\*玩家四狀態\*\*\s*[（(]精神、熱忱、情緒、掌控[）)]\s*[：:]/;
    assert.ok(active && prefix.test(line) && !originals.has(active),id);
    const fields=line.replace(prefix,'').trim().replace(/^`(.*)`$/,'$1').split(/\s*[,，、]\s*/);
    assert.equal(fields.length,4,active);
    assert.ok(fields.every(s=>/^[+−-]?[012]$/.test(s)),active);
    originals.set(active,fields.map(s=>Number(s.replace('−','-'))));
  }
  assert.deepEqual(rowIds,[1,2,3,4].map(i=>id+'/R'+i));
  assert.equal(blobs[stop],10);
  pos = stop+1;
}
assert.equal(pos,blobs.length);
assert.equal(originals.size,7008);
assert.equal(data.outcomes.length,7008);
assert.deepEqual(data.states,['精神','熱忱','情緒','掌控']);
const seen = new Map();
const arrays = (w)=>Array.from({length:4},()=>Array(w).fill(0));
const before=arrays(5),after=arrays(5),counts=arrays(4);
const beforeSums=[0,0,0,0],afterSums=[0,0,0,0],unchanged=[0,0,0,0];
const rowSums={'-3':0,'-2':0,'-1':0};
const sign=[1,-1,1,-1], sum=a=>a.reduce((s,x)=>s+x,0);
let changedRows=0;
for (const row of data.outcomes) {
  const key=row.storyId+'/'+row.resultId;
  assert.ok(originals.has(key) && !seen.has(key),key);
  seen.set(key,row);
  assert.deepEqual(row.original,originals.get(key),key);
  for (const list of [row.original,row.balanced,row.priority,row.delta]) assert.equal(list.length,4,key);
  assert.equal(sum(row.original),-2,key);
  assert.equal(row.originalSum,-2,key);
  assert.equal(row.balancedSum,sum(row.balanced),key);
  assert.ok(Object.hasOwn(rowSums,row.balancedSum),key);
  rowSums[row.balancedSum]++;
  changedRows+=Number(row.delta.some(x=>x!==0));
  for (let i=0;i<4;i++) {
    const a=row.original[i], b=row.balanced[i], diff=b-a;
    assert.ok(Number.isInteger(b) && Math.abs(b)<=2,key);
    assert.equal(diff,row.delta[i],key);
    assert.ok(diff===0 || diff===sign[i],key);
    const tier=3+sign[i]*a;
    assert.equal(row.priority[i],diff ? tier : null,key);
    if (diff) { assert.ok(tier>=1 && tier<=4,key); counts[i][tier-1]++; }
    else unchanged[i]++;
    before[i][a+2]++; after[i][b+2]++;
    beforeSums[i]+=a; afterSums[i]+=b;
  }
}
assert.equal(seen.size,originals.size);
assert.deepEqual(before,[[3520,3198,133,154,3],[343,2500,1652,2404,109],[1212,3578,1155,1041,22],[337,1625,1600,3050,396]]);
assert.deepEqual(beforeSums,[-10078,-564,-4917,1543]);
assert.deepEqual(afterSums,Array(4).fill(-3504));
assert.equal(sum(afterSums),-14016);
assert.ok(after.every(hist=>sum(hist)===7008));
assert.equal(rowSums[-3],rowSums[-1]);
const tiers=counts[0].map((_,i)=>sum(counts.map(row=>row[i])));
assert.deepEqual(data.optimization.tierCounts,tiers);
const independentBounds=before.map((hist,i)=>{
  let n=Math.abs(afterSums[i]-beforeSums[i]);
  const capped=[];
  for (let t=1;t<=4;t++) {
    const a=sign[i]*(t-3);
    const take=Math.min(n,hist[a+2]); capped.push(take); n-=take;
  }
  assert.equal(n,0);
  return capped;
});
const bound=tiers.map((_,i)=>sum(independentBounds.map(b=>b[i])));
assert.deepEqual(tiers,bound,'Does not attain every marginal lexicographic tier bound');
assert.deepEqual(counts,independentBounds);
assert.deepEqual(data.optimization.marginalBoundTierCounts,bound);
assert.equal(data.status,'OPTIMAL');
const [left,right]=data.optimization.alternateBySwappingPair.map(k=>seen.get(k));
assert.notEqual(left,right);
assert.deepEqual(left.original,right.original);
assert.notDeepEqual(left.balanced,right.balanced);
console.log(JSON.stringify({
  status:'OPTIMAL',verifiedAgainst:git(['rev-parse',base]).toString().trim(),sourceHead:data.sourceHead,
  stories:pathList.length,outcomes:seen.size,cells:seen.size*4,
  sha256:createHash('sha256').update(input).digest('hex'),
  originalTotals:beforeSums,balancedTotals:afterSums,before,after,counts,tierTotals:tiers,
  unchanged,changedCells:sum(tiers),changedRows,rowSums,alternateBySwappingPair:data.optimization.alternateBySwappingPair
},null,2));
