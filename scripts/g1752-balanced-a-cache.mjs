#!/usr/bin/env node
/**
 * Read precomputed G1752 scheme-A sets, without enumerating C(58,4).
 * Data is research-only; never rewrites formal G stories or settlement rules.
 *
 * Usage:
 *   node scripts/g1752-balanced-a-cache.mjs --check
 *   node scripts/g1752-balanced-a-cache.mjs --matrix 0 0
 *   node scripts/g1752-balanced-a-cache.mjs --matrix 1465 23
 */
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';

const dataUrl=new URL('../data/g1752-balanced-a-combinations-v1.json',import.meta.url);
const states=['精神','熱忱','情緒','掌控'];
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const assert=(ok,msg)=>{if(!ok)throw Error(msg);};

export async function loadG1752BalanceA(){
 const data=JSON.parse(await readFile(dataUrl,'utf8'));
 assert(data.schema==='G1752-balanced-A-v1','Unexpected cache schema');
 assert(same(data.stateOrder,states),'State order changed');
 const alphabet=data.encoding.alphabet;
 assert(alphabet.length===58&&new Set(alphabet).size===58,'Invalid alphabet');
 const rows=data.stateRows58.map(code=>{
  assert(/^[0-4]{4}$/.test(code),'Invalid state row');
  return [...code].map(d=>Number(d)-2);
 });
 assert(rows.length===58&&new Set(rows.map(r=>r.join(','))).size===58,'Invalid 58-row catalog');
 const combinations=data.combinationCodes1466.map(code=>{
  assert(typeof code==='string'&&code.length===4,'Invalid combination code');
  const ids=[...code].map(c=>alphabet.indexOf(c));
  assert(ids.every((id,i)=>id>=0&&(i===0||id>ids[i-1])),'Bad or unsorted row index');
  return ids;
 });
 assert(combinations.length===1466&&new Set(data.combinationCodes1466).size===1466,'Invalid combination catalog');
 assert(data.counts.stateRows===58&&data.counts.unordered===1466&&data.counts.ordered===35184,'Count mismatch');
 return {rows,combinations,counts:data.counts};
}

/** A single ordered 4x4 R1..R4 matrix: setIndex 0..1465, orderIndex 0..23.
 * Uses 4-element factoradic permutation, not exhaustive four-row search.
 */
export function matrixAt(cache,setIndex,orderIndex){
 assert(Number.isInteger(setIndex)&&setIndex>=0&&setIndex<cache.combinations.length,'Bad set index');
 assert(Number.isInteger(orderIndex)&&orderIndex>=0&&orderIndex<24,'Bad permutation index');
 const pool=[...cache.combinations[setIndex]],output=[];
 let rank=orderIndex;
 for(const factor of [6,2,1,1]){
  const place=Math.floor(rank/factor);rank%=factor;
  output.push(pool.splice(place,1)[0]);
 }
 return output.map(index=>({index,values:[...cache.rows[index]]}));
}

export function checkG1752BalanceA(cache){
 const errors=[];
 const valid=row=>row.length===4&&row.every(v=>Number.isInteger(v)&&v>=-2&&v<=2)&&
  row.reduce((s,v)=>s+v,0)===-2&&row.some(v=>v>0)&&row.some(v=>v<0)&&row.filter(v=>v===0).length<=1;
 for(let k=0;k<cache.rows.length;k++)if(!valid(cache.rows[k]))errors.push('Invalid basic row '+k);
 for(let n=0;n<cache.combinations.length;n++){
  const rows=cache.combinations[n].map(i=>cache.rows[i]);
  if(!states.every((_,j)=>rows.reduce((sum,row)=>sum+row[j],0)===-2))
   errors.push('Invalid column sums in set '+n);
 }
 return {pass:errors.length===0,errors,counts:cache.counts};
}

if(process.argv[1]&&fileURLToPath(import.meta.url)===process.argv[1]){
 const cache=await loadG1752BalanceA(),[option,a,b]=process.argv.slice(2);
 if(option==='--check'){
  const result=checkG1752BalanceA(cache);
  console.log(JSON.stringify(result,null,2));if(!result.pass)process.exitCode=1;
 }else if(option==='--matrix'){
  const matrix=matrixAt(cache,Number(a),Number(b));
  console.log(JSON.stringify({setIndex:Number(a),orderIndex:Number(b),stateOrder:states,R:matrix},null,2));
 }else{
  console.error('Usage: --check OR --matrix <setIndex:0..1465> <orderIndex:0..23>');
  process.exitCode=2;
 }
}
