import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {sha,seedFor,levels,retryCap,validate} from './engine.mjs';
import {journal} from './journal.mjs';
import {summarize,rank,changed,controlNames,anchor,originSha,origin,fourStatesTogether,enough,mayExpand} from './search-policy.mjs';
const [dir,out]=process.argv.slice(2);mkdirSync(out,{recursive:true});
const j=journal(join(dir,'events'));let baseline,current=null,ps=[],done=null;
const history=[],ids=new Set();
for(const e of j.events){
 if(e.type==='baseline'){assert.equal(baseline,undefined);baseline=e.study;assert.equal(baseline.originSha,originSha);assert.equal(baseline.modelSha,origin.activeModelSha);continue;}
 if(e.type==='candidate'){
  assert.equal(current,null);current=e.candidate;assert.ok(!ids.has(current.id));
  assert.equal(current.label,'79-'+(history.length+1));assert.equal(current.retryCap,retryCap);
  assert.equal(current.activeModelSha,origin.activeModelSha);
  assert.equal(sha(JSON.stringify({parameters:current.parameters,retryCap})).slice(0,20),current.id);
  assert.ok(fourStatesTogether(current));assert.deepEqual(current.factorNames,changed(current.parameters));
  for(const p of Object.values(current.parameters))validate(p);
  ids.add(current.id);ps=[];continue;
 }
 if(e.type==='pair'){
  assert.equal(e.id,current.id);const p=e.pair;
  assert.equal(p.index,ps.length+1);assert.equal(p.seed,seedFor(p.index));assert.ok(!ps.at(-1)?.capped);
  assert.deepEqual(p.rows.map(r=>r.difficulty),levels);
  for(const r of p.rows){
   assert.equal(r.seed,p.seed);assert.equal(r.index,p.index);
   if(r.status==='CANCELLED_AFTER_PEER_CAP'){assert.ok(p.capped);continue;}
   assert.equal(r.retries,r.semesters.reduce((a,b)=>a+b,0));assert.ok(r.zeros.reduce((a,b)=>a+b,0)>=r.retries);
   assert.ok(r.retries<retryCap&&r.status==='COMPLETED'||r.retries===retryCap&&r.status==='FAILED_RETRY_LIMIT_'+retryCap);
  }
  if(!p.capped)assert.ok(Math.min(...p.rows.map(r=>r.end))>Math.max(...p.rows.map(r=>r.start)));
  else assert.ok(p.rows.some(r=>r.status==='FAILED_RETRY_LIMIT_'+retryCap&&r.lastFailedSemester));
  ps.push(p);continue;
 }
 if(e.type==='round'){
  assert.equal(e.report.id,current.id);assert.equal(e.report.label,current.label);
  assert.equal(e.report.testedPairs,ps.length);assert.ok(ps.length===100||ps.at(-1)?.capped||e.report.roundStatus==="SUPERSEDED_PROCEDURE"&&current.phase==="expanded"&&!mayExpand(history));
  assert.deepEqual(e.report.summary,summarize(ps));history.push(e.report);current=null;ps=[];continue;
 }
 if(e.type==='technical'){assert.equal(e.id,current.id);assert.equal(e.index,ps.length+1);continue;}
 if(e.type==='finished'){assert.equal(current,null);assert.equal(e.goalMet,enough(history));done=e;continue;}
 throw Error('Unknown event '+e.type);
}
const leaders=rank(history).slice(0,5);
const report={status:done?(done.goalMet?'COMPLETE':'SEARCH_EXHAUSTED'):'IN_PROGRESS',baseline,current,pairs:ps.length,completedRounds:history.length,full:history.filter(x=>x.summary.full).length,capped:history.filter(x=>x.roundStatus==='REJECTED_RETRY_LIMIT').length,near:leaders.filter(x=>x.summary.near).length,leaders,history};
writeFileSync(join(out,'verified-progress.json'),JSON.stringify(report,null,2)+'\n');
const lines=['# 第 79 輪衍生策略前五名','',`狀態：**${report.status}**；已結算 ${history.length} 輪。`,'原第 79 輪僅標為 79-0：簡單／普通／困難 109／227／232。基準不排行。各新輪仍為 100 組三難度同時運算；單筆上限 100，觸頂只作診斷。'];
lines.push('','| 名次 | 輪次與機制 | 簡單平均 | 普通平均 | 困難平均 | 以簡單為 1 | 接近目標 |','|---|---|---:|---:|---:|---|---|');
for(const [i,r] of leaders.entries()){
 const {E,M,H,near}=r.summary;
 lines.push(`| ${i+1} | [${r.label}](round-${r.label}-${r.id}.json)：${r.routeName} | ${(E/100).toFixed(2)} | ${(M/100).toFixed(2)} | ${(H/100).toFixed(2)} | 1:${(M/E).toFixed(3)}:${(H/E).toFixed(3)} | ${near?'是':'否'} |`);
}
if(leaders.length<5)lines.push('',`只列 ${leaders.length} 組通過完整性和簡單平均門檻且結果有差異的候選，沒有補入半途樣本。`);
for(const r of leaders){
 lines.push('',`## ${r.label}：${r.reason}`,'| 難度 | 相對 79-0 變更 | 重跑總數 | 歸零 精／熱／情／掌 | 六學期重跑 | 零重跑率 |','|---|---|---:|---|---|---:|');
 levels.forEach((d,i)=>{
   const a=r.summary.out[d];
   const ch=Object.entries(r.baselineChanges[d]).map(([k,v])=>controlNames[k]+JSON.stringify(v.before)+'→'+JSON.stringify(v.after)).join('；')||'不變';
   lines.push(`| ${['簡單','普通','困難'][i]} | ${ch} | ${a.retries} | ${a.zeros.join('／')} | ${a.semesters.join('／')} | ${a.zeroRetries}% |`);
 });
}
lines.push('','### 各輪紀錄','較早的新因子探索因前置五因子樣本仍不足，只保留診斷、不列排行。後續至少完成 15 次既有因子的組合或難度定向調整嘗試，才可擴充。');
for(const r of history)lines.push(`- [${r.label}](round-${r.label}-${r.id}.json)：${r.phase}，${r.routeName}；重跑 ${r.summary.E}／${r.summary.M}／${r.summary.H}；${r.roundStatus}。`);
j.close();writeFileSync(join(out,done?'top-five-report.md':'progress-report.md'),lines.join('\n')+'\n');
