#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFile, writeFile} from 'node:fs/promises';
import {resolve, dirname, join} from 'node:path';
import {pathToFileURL} from 'node:url';

export const stateOrder = ['精神','熱忱','情緒','掌控'];
const vals = [-2,-1,0,1,2];
const value = v => Number.isInteger(v) && v >= -2 && v <= 2;
const index = v => Number.isInteger(v) && v >= 0 && v < 4;
const sha = v => typeof v === 'string' && /^[a-f0-9]{64}$/.test(v);
const compare = (a,b) => {
  for(let i=0;i<a.length;i++) if(a[i]!==b[i]) return a[i]-b[i];
  return 0;
};
export async function loadMatrices(path) {
  const p = resolve(path);
  assert(p.endsWith('/data/g1752-balanced-a-combinations-v1.json'), 'Expected canonical cache location (data/ with sibling scripts/)');
  const {loadG1752BalanceA,matrixAt} = await import(pathToFileURL(join(dirname(dirname(p)), 'scripts/g1752-balanced-a-cache.mjs')));
  const cache = await loadG1752BalanceA();
  assert.equal(cache.combinations.length,1466);
  return cache.combinations.flatMap((_,s) => Array.from({length:24},(_,o) => {
    const matrix = matrixAt(cache,s,o).map(x=>x.values);
    return {setIndex:s,orderIndex:o,matrix,flat:matrix.flat()};
  }));
}
function prepare(target) {
  const {id,sourceSha256,evidenceSha256,original,r,relations=[]}=target;
  assert(typeof id==='string' && /^G\d{4}$/.test(id) && +id.slice(1)>=1 && +id.slice(1)<=1752, 'Invalid G ID');
  assert(sha(sourceSha256)&&sha(evidenceSha256), id+': invalid source/evidence hash');
  assert(Array.isArray(original)&&original.length===4&&original.every(row=>Array.isArray(row)&&row.length===4&&row.every(value)), id+': invalid original matrix');
  assert(Array.isArray(r)&&r.length===4&&r.every(row=>typeof row.evidence==='string'&&row.evidence.trim()&&Array.isArray(row.cells)&&row.cells.length===4), id+': need 4 independently evidenced rows');
  assert(Array.isArray(relations)&&relations.every(x=>index(x.state)&&index(x.higher)&&index(x.lower)&&x.higher!==x.lower&&Number.isInteger(x.minGap)&&x.minGap>=0&&x.minGap<=4), id+': invalid relation');
  const cells=r.flatMap(row=>row.cells);
  const originalFlat=original.flat();
  const tables=cells.map((cell,z)=>{
    const {ideal,allow,soft,weight}=cell;
    assert([ideal,allow,soft].every(x=>Array.isArray(x) && x.every(value))&&ideal.length&&[1,2,3].includes(weight), id+': bad tier/weight cell '+z);
    return vals.map(v=>({
      tier:ideal.includes(v)?0:allow.includes(v)?1:soft.includes(v)?2:3,
      magnitude:Math.min(...ideal.map(i=>Math.abs(i-v)))*weight,
      originalDistance:Math.abs(v-originalFlat[z]),
      weight,
    }));
  });
  return {tables,relations,originalFlat};
}
function raw(prepared, m, details=false) {
  let major=0,strained=0,ordering=0,magnitude=0,originalDistance=0,nonIdeal=0;
  const {tables,relations,originalFlat}=prepared, {flat,setIndex,orderIndex}=m;
  const flaggedCells=[],flaggedRelations=[];
  for(let z=0;z<16;z++){
    const val=flat[z], entry=tables[z][val+2], {tier,weight}=entry;
    if(tier===3) major+=weight;
    if(tier===2) strained+=weight;
    if(tier>0){
      nonIdeal++;
      if(details) flaggedCells.push({r:'R'+(1+Math.floor(z/4)),state:stateOrder[z%4],value:val,severity:['ideal','allowed','strained','major'][tier],weight});
    }
    magnitude+=entry.magnitude;
    originalDistance+=entry.originalDistance;
  }
  for(const rel of relations){
    const gap=flat[4*rel.higher+rel.state]-flat[4*rel.lower+rel.state], shortfall=Math.max(0,rel.minGap-gap);
    ordering+=shortfall;
    if(details&&shortfall) flaggedRelations.push({...rel,actualGap:gap,shortfall});
  }
  const score=[major,strained,ordering,magnitude,originalDistance,setIndex,orderIndex];
  if(!details) return score;
  return {setIndex,orderIndex,matrix:m.matrix,delta:m.matrix.map((row,r)=>row.map((v,s)=>v-originalFlat[r*4+s])),
    grade:major?'minimum_conflict':strained?'compromise_fit':nonIdeal?'reasonable_fit':'high_fit',
    score,flaggedCells,flaggedRelations};
}
export function scoreMatrix(target,m) {
  return raw(prepare(target),{...m,flat:m.matrix.flat()},true);
}
export function rank(target,matrices) {
  const prepared=prepare(target),top=[];
  let scannedMatrices=0;
  for(const m of matrices){
    scannedMatrices++;
    const score=raw(prepared,m);
    if(top.length===3&&compare(score,top[2].score)>=0) continue;
    top.push({score,m});top.sort((a,b)=>compare(a.score,b.score));
    if(top.length>3)top.pop();
  }
  assert.equal(scannedMatrices,35184);
  assert.equal(new Set(top.map(({m})=>JSON.stringify(m.matrix))).size,3);
  const {id,sourceSha256,evidenceSha256,original}=target;
  return {id,sourceSha256,evidenceSha256,original,stateOrder,scannedMatrices,candidates:top.map(({m})=>raw(prepared,m,true))};
}
export const SCORE_VERSION='scheme-a-forced-fit-v2.1';
export function rankConsensus(a,b,matrices) {
  assert.equal(a.id,b.id);assert.equal(a.sourceSha256,b.sourceSha256);
  assert.equal(a.evidenceSha256,b.evidenceSha256);assert.deepEqual(a.original,b.original);
  const x=prepare(a),y=prepare(b),ranking=[];
  for(const m of matrices){
    const s=raw(x,m),t=raw(y,m);
    const joint=[Math.max(s[0],t[0]),s[0]+t[0],Math.max(s[1],t[1]),s[1]+t[1],
      Math.max(s[2],t[2]),s[2]+t[2],s[3]+t[3],s[4],m.setIndex,m.orderIndex];
    if(ranking.length===3&&compare(joint,ranking[2].joint)>=0)continue;
    ranking.push({m,joint});ranking.sort((p,q)=>compare(p.joint,q.joint));
    if(ranking.length>3)ranking.pop();
  }
  assert.equal(matrices.length,35184);
  return ranking.map(({m,joint})=>{
   const {matrix,delta,setIndex,orderIndex,grade:ag,...aScores}=raw(x,m,true);
   const {grade:bg,score,flaggedCells,flaggedRelations}=raw(y,m,true);
   // Relative-order conflict prevents a top-tier claim even if all cells are in isolation acceptable.
   const grade=joint[0]?'minimum_conflict':joint[2]||joint[4]?'compromise_fit':
     ag==='high_fit'&&bg==='high_fit'?'high_fit':'reasonable_fit';
   return {setIndex,orderIndex,matrix,delta,grade,score:joint,
    analyst:{grade:ag,...aScores},independent:{grade:bg,score,flaggedCells,flaggedRelations}};
  });
}
async function selfTest(cache) {
  const matrices=await loadMatrices(cache);
  assert.equal(new Set(matrices.map(x=>x.flat.join(','))).size,35184);
  const fixed=matrices[1234*24+17];
  const target={id:'G0001',sourceSha256:'1'.repeat(64),evidenceSha256:'a'.repeat(64),original:fixed.matrix,
    r:fixed.matrix.map(row=>({evidence:'fixture',cells:row.map(x=>({ideal:[x],allow:[x],soft:[],weight:3}))}))};
  const results=rank(target,matrices);
  assert.deepEqual(rankConsensus(target,target,matrices)[0].matrix,fixed.matrix);
  assert.deepEqual(results.candidates[0].score,[0,0,0,0,0,1234,17]);
  assert.equal(results.candidates[0].grade,'high_fit');
  assert(results.candidates[1].score[0]>0);
  assert.equal(results.candidates[1].grade,'minimum_conflict');
  const loose={...target,r:target.r.map(r=>({...r,cells:r.cells.map(c=>({...c,allow:vals}))})),relations:[{state:0,higher:0,lower:1,minGap:4}]};
  assert.equal(scoreMatrix(loose,matrices[0]).score[0],0);
  const strained={...target,r:target.r.map(r=>({...r,cells:r.cells.map(c=>({...c,soft:vals}))}))};
  assert.equal(scoreMatrix(strained,matrices[0]).grade,'compromise_fit');
  assert.throws(()=>rank({...target,evidenceSha256:'junk'},matrices));
  console.log('G1752 forced ranking self-test: 35184 unique canonical matrices; no-filter fallbacks, tiers, ties, exact fixture, schema passed');
}
async function main(args) {
  if(args[0]==='--self-test'&&args.length===2) return selfTest(args[1]);
  assert.equal(args.length,3,'Usage: node rank.mjs CACHE TARGETS.jsonl OUT.jsonl');
  const [cache,targets,out]=args;
  const matrices=await loadMatrices(cache), seen=new Set();
  const lines=(await readFile(targets,'utf8')).split(/\r?\n/).filter(l=>l.trim());
  assert(lines.length>0,'No targets');
  const output=lines.map((l,num)=>{
    try{
      const t=JSON.parse(l);
      assert(!seen.has(t.id),'duplicate ID '+t.id);
      seen.add(t.id);
      return JSON.stringify(rank(t,matrices));
    }catch(e){throw Error('Targets line '+(num+1)+': '+e.message,{cause:e});}
  });
  await writeFile(out,output.join('\n')+'\n',{flag:'wx'});
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) await main(process.argv.slice(2));
