import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { draw, ids, model, pickIndex } from './draw.mjs';

const fromHere = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const story = fromHere('G0001-pilot.md'), causal = fromHere('causal.md');
const base = 'be190c3122fd55838e0f72bdd5dafd54d2960d89';
const storyDir = 'content/events-v1/G/G0001-G0024';
const git = (...args) => execFileSync('git', args, {cwd: process.argv[2] || '.', encoding:'utf8', maxBuffer: 2_000_000});
const source = path => git('show', `${base}:${path}`);
const sourceStory = source(storyDir+'/G0001.md');
const evidence = JSON.parse(source(storyDir+'/驗收紀錄/evidence/G0001.json'));
function gitHash(s) {return createHash('sha1').update(`blob ${Buffer.byteLength(s)}\0`).update(s).digest('hex');}
assert.equal(gitHash(sourceStory), '64c11f61a98a0d500d6049073e639cedc358a4c0');
assert.equal(gitHash(source(storyDir+'/驗收紀錄/evidence/G0001.json')), 'bca54cdd76465016bb3bf7bca9927f01afbef31f');
assert.deepEqual([evidence.storyId,evidence.seedId,...evidence.codes], ['G0001','S0002','2-3','4-4','6-2','10-2']);
assert.deepEqual(evidence.stages.stage1.ordinaryChoiceSelection.finalChoiceMap, {A:3,B:4,C:'emotional',D:2});
const first4 = text => text.slice(text.indexOf('# 黑板'),text.indexOf('## 5｜')).replace(/```avg\n[\s\S]*?\n```\n\n/,'');
assert.equal(first4(story), first4(sourceStory));
assert(!story.includes('```avg'));
assert.deepEqual(ids, ['R1','R2','R3','R4']);
const cache = JSON.parse(source('data/g1752-balanced-a-combinations-v1.json'));
assert.equal(cache.stateRows58.length,58);
const codes = {teacher:['2-3','4-4','6-2'],student_a:evidence.codes};
const lengths = {};
for (const [id,r] of Object.entries(model.results)) {
  const tuple = r.states;
  assert(tuple.length===4 && tuple.every(v=>Number.isInteger(v) && v >= -2 && v <= 2));
  assert(tuple.reduce((a,b)=>a+b,0)===-2 && tuple.some(v=>v>0) && tuple.some(v=>v<0) && tuple.filter(v=>v===0).length<=1);
  assert(cache.stateRows58.includes(tuple.map(v=>v+2).join('')));
  const chunk = story.split(`### ${id}｜`)[1].split(/\n### R[1-4]｜/)[0];
  const printed = chunk.match(/\*\*試配四狀態：\*\* (.*?)。/)[1].split('／').map(t=>Number(t.replace('−','-')));
  assert.deepEqual(printed,tuple);
  const printedEffects = [...chunk.matchAll(/(teacher|student_a) (\d+-\d+) ([+−]\d+)/g)]
    .map(([,slot,code,delta])=>[slot,code,Number(delta.replace('−','-'))]);
  assert.deepEqual(printedEffects,r.effects);
  const seen = new Set();
  for (const [actor,code,amount] of r.effects) {
    assert(codes[actor]?.includes(code));
    assert(Number.isInteger(amount) && amount!==0 && Math.abs(amount)<=8);
    assert(!seen.has(actor+':'+code)); seen.add(actor+':'+code);
  }
  assert(r.effects.filter(([actor])=>actor==='teacher').length>=1);
  assert(r.effects.filter(([actor])=>actor==='student_a').length>=2);
  lengths[id] = (chunk.split('\n\n')[1].match(/[\p{Script=Han}A-Za-z0-9]/gu)||[]).length;
}
assert.equal(new Set(Object.values(model.results).map(r=>r.states.join())).size,4);
const total = row=>row.reduce((a,b)=>a+b,0);
const rows = Object.values(model.weights);
assert.equal(model.choices.length,4);
assert.deepEqual(Object.keys(model.weights),model.choices);
const evidenceCells = [...causal.matchAll(/^\| ([ABCD])→(R[1-4]) \|.*? (促進|中性|抑制|互斥)／([4210]) \|$/gm)]
  .map(([,choice,id,d,w])=>[choice,id,d,Number(w)]);
assert.equal(evidenceCells.length,16);
assert.equal(new Set(evidenceCells.map(([c,r])=>c+r)).size,16);
const mapping = {'促進':4,'中性':2,'抑制':1,'互斥':0};
for (const [choice,id,d,w] of evidenceCells) {
  assert.equal(mapping[d],w); assert.equal(model.weights[choice][ids.indexOf(id)],w);
}
for (const row of rows) {
  assert(row.length===4 && row.every(w=>[4,2,1,0].includes(w)));
  assert(row.filter(w=>w===0).length<=2 && row.filter(w=>w>0).length>=2);
  let hist = [0,0,0,0]; for (let ticket=0;ticket<total(row);ticket++) hist[pickIndex(row,ticket)]++;
  assert.deepEqual(hist,row);
}
for (let i=0;i<4;i++) {
  assert(rows.filter(r=>r[i]===0).length<=1 && rows.some(r=>r[i]>0));
}
const g = (a,b) => b ? g(b,a%b) : a, q=(n,d)=>{const h=g(Math.abs(n),d);return [n/h,d/h];};
const distribution = row=>row.map(w=>q(w,total(row)));
assert.equal(new Set(rows.map(row=>JSON.stringify(distribution(row)))).size,4);
assert.throws(()=>draw('F',1),RangeError); assert.throws(()=>draw('A',-1),RangeError);
const zeroRow = [4,0,2,1]; // synthetic, not a G0001 claim
let zeroCounts=[0,0,0,0];
for (let i=0;i<7;i++) zeroCounts[pickIndex(zeroRow,i)]++;
assert.deepEqual(zeroCounts,zeroRow);
for (let i=0;i<1024;i++) assert.notEqual(draw('A',i,{A:zeroRow}).outcome,'R2');
let choices = {}, sampleSize=60000;
for (const choice of model.choices) {
  let row=model.weights[choice], n=total(row), sample=[0,0,0,0];
  const replaySeeds=[0,1,17,42,20261210,0xffffffff];
  const replays=replaySeeds.map(seed=>{const x=draw(choice,seed); assert.deepEqual(x,draw(choice,seed)); return x;});
  const witnesses={};
  for (let s=0;s<sampleSize;s++) {
    const {outcome,states,effects}=draw(choice,s);
    assert.deepEqual(states,model.results[outcome].states);
    assert.deepEqual(effects,model.results[outcome].effects);
    sample[ids.indexOf(outcome)]++;
    witnesses[outcome] ??= s;
  }
  const deviation = sample.map((count,i)=>100*(count/sampleSize-row[i]/n));
  assert(Math.max(...deviation.map(Math.abs)) < 1);
  const expected=model.stateOrder.map((_,i)=>q(ids.reduce((sum,id,j)=>sum+row[j]*model.results[id].states[i],0),n));
  choices[choice]={weights:row, normalizedFractions:distribution(row), expectedFractions:expected, sample, deviationPoints:deviation, witnesses, replays};
}
const dominance=[];
for(const a of model.choices) for(const b of model.choices) {
  if (a===b) continue;
  const f=choices[a].expectedFractions.map(([n,d],i)=>{const [m,e]=choices[b].expectedFractions[i];return n*e-m*d;});
  if (f.every(x=>x>=0)&&f.some(x=>x>0)) dominance.push([a,b]);
}
assert.deepEqual(dominance,[]);
const equalMean=model.stateOrder.map((_,i)=>q(ids.reduce((sum,id)=>sum+model.results[id].states[i],0),4));
console.log(JSON.stringify({base,storyBlob:gitHash(sourceStory),evidenceBlob:gitHash(source(storyDir+'/驗收紀錄/evidence/G0001.json')),
  positiveCells:evidenceCells.filter(x=>x[3]>0).length,lengthsNoPunctuation:lengths,equalMean,sampleSizePerChoice:sampleSize,
  smokeThresholdPoints:1,zeroTicketHistogram:zeroCounts,zeroSeedTrials:1024,paretoDominance:dominance,choices},null,2));
