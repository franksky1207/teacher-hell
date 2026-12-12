#!/usr/bin/env node
/** Offline screen only. An entry that meets numerical constraints is NOT a semantic approval.
 * The analyst, not this tool, supplies result-by-result causal evidence and constraints. */
import assert from 'node:assert/strict';
import {readFile, writeFile, realpath} from 'node:fs/promises';
import {basename, dirname, resolve} from 'node:path';
import {fileURLToPath, pathToFileURL} from 'node:url';

const indices=[0,1,2,3];
const states=Object.freeze(['精神','熱忱','情緒','掌控']);
const integer=(x,lo,hi)=>Number.isInteger(x)&&x>=lo&&x<=hi;
const row=(r)=>Array.isArray(r)&&r.length===4&&r.every(n=>integer(n,-2,2));
const canonicalName='g1752-balanced-a-combinations-v1.json';
const vecEqual=(a,b)=>a.every((x,i)=>x===b[i]);
const equalPath=async(a,b)=>(await realpath(a))===(await realpath(b));
const rank=(a,b)=>{
 for(let i=0;i<a.length;i++)if(a[i]!==b[i])return a[i]-b[i];
 return 0;
};

async function loadPinned(cachePath){
 cachePath=resolve(cachePath);
 assert.equal(basename(cachePath),canonicalName,'Use the existing canonical Scheme A cache filename');
 const modulePath=resolve(dirname(cachePath),'../scripts/g1752-balanced-a-cache.mjs');
 const officialCache=resolve(dirname(modulePath),'../data',canonicalName);
 assert.ok(await equalPath(cachePath,officialCache),'Cache and official reader must retain their pinned layout');
 const api=await import(pathToFileURL(modulePath).href);
 const cache=await api.loadG1752BalanceA();
 const result=api.checkG1752BalanceA(cache);
 assert.ok(result.pass,JSON.stringify(result.errors));
 return {cache,matrixAt:api.matrixAt};
}
const hasAssignment=(masks)=>{
 const search=(i,used)=>{
  if(i===4)return true;
  let choices=masks[i]&~used;
  while(choices){
   const bit=choices&-choices;
   if(search(i+1,used|bit))return true;
   choices^=bit;
  }
  return false;
 };
 return search(0,0);
};
function validate(t,cache){
 assert.match(t.id??'',/^G(?:00[0-9][1-9]|00[1-9]0|0[1-9]\d{2}|1[0-6]\d{2}|17[0-4]\d|175[0-2])$/,'Invalid G1752 story ID');
 assert.match(t.sourceSha256??'',/^[a-f0-9]{64}$/,'Missing lowercase formal source SHA-256');
 assert.ok(Array.isArray(t.original)&&t.original.length===4&&t.original.every(v=>row(v)&&cache.rows.some(w=>vecEqual(v,w)))&&
  new Set(t.original.map(v=>v.join(','))).size===4,'Original must contain four distinct legal G result rows');
 assert.ok(Array.isArray(t.r)&&t.r.length===4,'Expected R1 through R4 in canonical order');
 for(const r of t.r){
  assert.ok(typeof r.evidence==='string'&&r.evidence.trim().length>0,'Each R needs manuscript-grounded evidence, not a mathematical label');
  assert.ok(Array.isArray(r.cells)&&r.cells.length===4,'Each R needs four assessed states');
  for(const c of r.cells){
   assert.ok(Array.isArray(c.allow)&&c.allow.length>0&&c.allow.every(v=>integer(v,-2,2))&&new Set(c.allow).size===c.allow.length,
    'Each state needs at least one distinct allowed integer from -2 to 2');
   assert.ok(Number.isFinite(c.target)&&c.target>=-2&&c.target<=2,'A target must be finite and in [-2,2]');
  }
 }
 assert.ok(t.relations===undefined||Array.isArray(t.relations),'Relative constraints must be an array');
 for(const q of t.relations??[]){
  assert.ok(integer(q.state,0,3)&&integer(q.higher,0,3)&&integer(q.lower,0,3)&&q.higher!==q.lower&&integer(q.minGap,0,4),
   'Relative constraints use zero-based state/result indexes; higher - lower >= minGap');
 }
}
export function searchFactory(cache,matrixAt){
 const first=cache.combinations[0],orders=Array.from({length:24},(_,index)=>matrixAt(cache,0,index)
  .map(({index})=>first.indexOf(index)));
 assert.ok(orders.every(v=>new Set(v).size===4&&v.every(x=>indices.includes(x))));
 return function screen(t){
  validate(t,cache);
  const wanted=t.r.map(r=>r.cells.map(c=>c.target));
  const accepts=t.r.map(r=>r.cells.map(c=>new Set(c.allow)));
  const rowMasks=cache.rows.map(v=>indices.reduce((mask,i)=>mask|Number(v.every((x,k)=>accepts[i][k].has(x)))<<i,0));
  const hard=t.relations??[];
  const relative=[];
  for(const state of indices)for(const higher of indices)for(let lower=0;lower<higher;lower++){
   const d=wanted[higher][state]-wanted[lower][state];
   if(d)relative.push({state,higher:d>0?higher:lower,lower:d>0?lower:higher});
  }
  const top=[],limit=8;
  let passingSets=0,passingMatrices=0,screenedOrders=0,cellCompatibleSets=0;
  for(const [setIndex,set] of cache.combinations.entries()){
   const masks=set.map(i=>rowMasks[i]);
   if(masks.some(x=>x===0)||(masks[0]|masks[1]|masks[2]|masks[3])!==15||!hasAssignment(masks))continue;
   cellCompatibleSets++;
   const values=set.map(i=>cache.rows[i]);
   let any=false;
   for(const [orderIndex,order] of orders.entries()){
    screenedOrders++;
    if(!order.every((place,r)=>masks[place]&(1<<r)))continue;
    const at=(r,k)=>values[order[r]][k];
    if(!hard.every(q=>at(q.higher,q.state)-at(q.lower,q.state)>=q.minGap))continue;
    any=true;passingMatrices++;
    let sign=0,magnitude=0,changedFields=0,originalDistance=0,relativePenalty=0;
    for(const {state,higher,lower} of relative){
     const d=at(higher,state)-at(lower,state);
     relativePenalty+=d<0?2:d===0?1:0;
    }
    for(const r of indices)for(const k of indices){
     const x=at(r,k),target=wanted[r][k],original=t.original[r][k];
     sign+=Number(Math.sign(x)!==Math.sign(target));
     magnitude+=Math.abs(x-target);
     originalDistance+=Math.abs(x-original);
     changedFields+=Number(x!==original);
    }
    // Hard semantic constraints are screened above. Soft direction precedes relative
    // ordering, magnitude, and change. Ties use the official stable indexes.
    const scores=[sign,relativePenalty,Math.round(magnitude*1e9)/1e9,originalDistance,changedFields];
    const sortKey=[...scores,setIndex,orderIndex];
    if(top.length===limit&&rank(sortKey,top.at(-1).sortKey)>=0)continue;
    const matrix=matrixAt(cache,setIndex,orderIndex).map(({values})=>values);
    assert.ok(matrix.every((r,j)=>r.every((x,k)=>x===at(j,k))),'Official ordered index map disagrees with screen');
    const difference=matrix.map((r,j)=>r.map((x,k)=>x-t.original[j][k]));
    top.push({setIndex,orderIndex,matrix,difference,scores:{sign,relative:relativePenalty,magnitude:scores[2],originalDistance,changedFields},sortKey});
    top.sort((a,b)=>rank(a.sortKey,b.sortKey));if(top.length>limit)top.pop();
   }
   passingSets+=Number(any);
  }
  return {id:t.id,sourceSha256:t.sourceSha256,original:t.original,stateOrder:states,
   math:{cellCompatibleSets,passingSets,passingMatrices,screenedOrders,candidates:top.map(({sortKey,...x})=>x)}};
 };
}
const fixture=(matrix,narrow)=>({id:'G0001',sourceSha256:'a'.repeat(64),original:matrix,
 r:matrix.map(values=>({evidence:'Synthetic fixture, not a story review.',cells:values.map(target=>({target,allow:narrow?[target]:[-2,-1,0,1,2]}))}))});
async function selfTest(cachePath){
 const {cache,matrixAt}=await loadPinned(cachePath),screen=searchFactory(cache,matrixAt);
 const target=matrixAt(cache,1234,17).map(r=>r.values);
 const t=fixture(target,true),exact=screen(t);
 assert.equal(exact.math.passingSets,1);
 assert.equal(exact.math.passingMatrices,1);
 assert.equal(exact.math.screenedOrders,24);
 assert.deepEqual(exact.math.candidates[0].matrix,target);
 assert.deepEqual([exact.math.candidates[0].setIndex,exact.math.candidates[0].orderIndex],[1234,17]);
 assert.equal(exact.math.candidates[0].scores.originalDistance,0);
 const impossible=structuredClone(t);
 impossible.relations=[{state:0,higher:0,lower:1,minGap:4},{state:0,higher:1,lower:0,minGap:4}];
 assert.equal(screen(impossible).math.passingMatrices,0);
 const open=screen(fixture(target,false));
 assert.equal(open.math.passingMatrices,35184);
 assert.equal(open.math.passingSets,1466);
 assert.equal(open.math.candidates.length,8);
 assert.equal(open.math.candidates[0].scores.magnitude,0);
 const malformed=structuredClone(t);
 malformed.r[0].cells[0].allow=[-3];
 assert.throws(()=>screen(malformed),/allowed integer/);
 console.log('Scheme A screen: official index round-trip, full count, hard rejection and input validation passed.');
}
async function main(){
 const [cachePath,input,out]=process.argv.slice(2);
 if(cachePath==='--self-test'&&input&&!out){await selfTest(input);return;}
 assert.ok(cachePath&&input&&out,'Usage: node SCREEN CACHE TARGETS.jsonl OUT.jsonl, or node SCREEN --self-test CACHE');
 assert.notEqual(resolve(input),resolve(out),'Never overwrite semantic inputs');
 const {cache,matrixAt}=await loadPinned(cachePath),screen=searchFactory(cache,matrixAt);
 const ids=new Set();
 const lines=(await readFile(input,'utf8')).split(/\r?\n/).filter(line=>line.trim());
 const results=lines.map((line,i)=>{
  try{
   const t=JSON.parse(line);assert.ok(!ids.has(t.id),'Duplicate story ID');ids.add(t.id);return screen(t);
  }catch(error){throw new Error('Invalid target line '+(i+1)+': '+error.message,{cause:error});}
 });
 assert.ok(results.length>0,'No semantic targets were supplied');
 await writeFile(out,results.map(x=>JSON.stringify(x)).join('\n')+'\n',{flag:'wx'});
 console.log(JSON.stringify({screened:results.length,mathematicalFits:results.filter(r=>r.math.passingMatrices>0).length}));
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))await main();
