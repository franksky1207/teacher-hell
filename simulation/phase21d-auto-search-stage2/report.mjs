import assert from 'node:assert/strict';
import {readFileSync,mkdirSync,writeFileSync,readdirSync} from 'node:fs';
import {join} from 'node:path';
import {seedFor,levels,validate,baseParams,sha,retryCap} from './engine.mjs';
import {journal} from './journal.mjs';
import {summarize,rank,enough,routes,fourStatesTogether} from './search-policy.mjs';
const [dir,out]=process.argv.slice(2);const j=journal(join(dir,'events'));
mkdirSync(out,{recursive:true});
const history=[],seen=new Set();let current=null,pairs=[],study=null,final=null;
for(const e of j.events){
 if(e.type==='baseline'){assert.equal(study,null);study=e.study;continue;}
 if(e.type==='candidate'){
  assert.equal(current,null);current=e.candidate;assert.ok(!seen.has(current.id));
  assert.equal(sha(JSON.stringify(current.retryCap?{parameters:current.parameters,retryCap:current.retryCap}:current.parameters)).slice(0,20),current.id);
  for(const p of Object.values(current.parameters))validate(p);
  seen.add(current.id);pairs=[];continue;
 }
 if(e.type==='pair'){
  const cap=current.retryCap??2000;
  assert.equal(e.id,current.id);const p=e.pair;
  assert.equal(p.index,pairs.length+1);assert.equal(p.seed,seedFor(p.index));
  assert.deepEqual(p.rows.map(r=>r.difficulty),levels);
  for(const r of p.rows){
   assert.equal(r.seed,p.seed);assert.equal(r.index,p.index);
   if(r.status==='CANCELLED_AFTER_PEER_CAP'){assert.ok(p.capped);continue;}
   assert.equal(r.semesters.length,6);assert.equal(r.zeros.length,4);
   assert.equal(r.retries,r.semesters.reduce((x,y)=>x+y,0));assert.ok(r.zeros.reduce((x,y)=>x+y,0)>=r.retries);
   assert.ok(r.retries<cap&&r.status==='COMPLETED'||r.retries===cap&&r.status==='FAILED_RETRY_LIMIT_'+cap);
  }
  if(!p.capped)assert.ok(Math.min(...p.rows.map(r=>r.end))>Math.max(...p.rows.map(r=>r.start)));
  else assert.ok(p.rows.some(r=>r.status==='FAILED_RETRY_LIMIT_'+cap));
  assert.ok(!pairs.at(-1)?.capped);pairs.push(p);continue;
 }
 if(e.type==='round'){
  assert.equal(e.report.id,current.id);assert.equal(e.report.round,history.length+1);
  assert.deepEqual(e.report.summary,summarize(pairs));
  assert.ok(pairs.length===100||pairs.at(-1)?.capped||e.report.roundStatus==="SUPERSEDED_FOUR_STATES"&&!fourStatesTogether(current)||e.report.roundStatus==="SUPERSEDED_RETRY_CAP"&&!current.retryCap);
  history.push(e.report);current=null;pairs=[];continue;
 }
 if(e.type==='technical'){assert.equal(e.id,current.id);assert.equal(e.index,pairs.length+1);continue;}
 if(e.type==='finished'){assert.equal(current,null);assert.equal(e.goalMet,enough(history));final=e;continue;}
 throw Error('Unknown event: '+e.type);
}
const verified={status:final?(final.goalMet?'COMPLETE':'SEARCH_EXHAUSTED'):'IN_PROGRESS',study,verifiedEvents:j.events.length,rounds:history.length,factorCoverage:Object.fromEntries([1,2,3,4,5].map(n=>[n,history.filter(x=>x.retryCap===retryCap&&x.factorCount===n).length])),current,pairs:pairs.length,baseParams,leaders:rank(history).slice(0,5),finished:final?.reason??null,routeCounts:Object.fromEntries(routes.map((r,i)=>[r.name,history.filter(x=>x.route===i).length]))};
const put=(name,data)=>writeFileSync(join(out,name),JSON.stringify(data,null,2)+'\n');
put('verified-progress.json',verified);
const unread=new Set((()=>{try{return readFileSync(join(dir,'notified.txt'),'utf8').trim().split(/\s+/).map(Number);}catch(e){if(e.code==='ENOENT')return [];throw e;}})());
const fmt=v=>JSON.stringify(v);
const zh={opening:'初值',floor:'學期保底',negativeCenter:'負效參考中心',negativeDenominator:'負效分母',positiveCenter:'正效中心',positiveDenominator:'正效分母',cardHeal:'救命卡恢復量',cardThreshold:'救命卡門檻',eventWeights:'0～5 件機率'};
const fmtChanges=(r,i)=>Object.entries(r.baselineChanges[levels[i]]).map(([k,v])=>zh[k]+' '+fmt(v.before)+'→'+fmt(v.after)).join('、')||'基準';
const names=['簡單','普通','困難'];
if(process.argv.includes('--unnotified'))console.log(JSON.stringify(history.filter(r=>!unread.has(r.round)).map(r=>({
 round:r.round,message:`第 ${r.round} 輪｜${r.roundStatus==='COMPLETE_300'?'300 筆完成':r.roundStatus==='SUPERSEDED_FOUR_STATES'?'依四狀態同步新規則提前結算':r.roundStatus==='SUPERSEDED_RETRY_CAP'?'切換 100 次上限，舊輪提前結算':'觸及 '+(r.retryCap??2000)+' 次上限，提前停止'}\n`+names.map((n,i)=>{const a=r.summary.out[levels[i]];
 return `${n}：${fmtChanges(r,i)}。重跑 ${a.retries.toLocaleString('en-US')} 次${r.roundStatus==='COMPLETE_300'?'':`（完成 ${a.completed}/100，觸頂 ${a.limit}）`}。`;}).join('\n')+(!fourStatesTogether(r)?'\n此為舊規則紀錄，不列排名。':'')
}))));
const lines=['# 21-D 第二階段：假日恢復固定 +1，多變因搜尋前五名','',
 `狀態：**${verified.status}**。已結算 ${history.length} 輪。基準：\`${study.baseline}\`。第一階段未納入。`,
 '所有難度的四狀態假日恢復均採用原始實作 +1；保留日期與觸發條件。現行榜只列採 100 次上限、300 筆全部完成、無觸頂且 1 < N < 5 的實測候選；舊上限實測原樣保存；同機制最多 2 名。','',
 '| 排名 | 機制（輪次） | 簡單平均 | 普通平均 | 困難平均 | 以簡單為 1 |','|---|---|---:|---:|---:|---|'];
for(const [i,r] of verified.leaders.entries()){
 const {E,M,H}=r.summary;
 lines.push(`| ${i+1} | ${r.routeName}（${r.round}） | ${(E/100).toFixed(2)} | ${(M/100).toFixed(2)} | ${(H/100).toFixed(2)} | 1:${(M/E).toFixed(3)}:${(H/E).toFixed(3)} |`);
}
if(verified.leaders.length<5)lines.push('',`目前僅有 ${verified.leaders.length} 組符合正式排名條件，沒有以中止樣本補名次。`);
for(const r of verified.leaders){
 lines.push('',`## 第 ${r.round} 輪：${r.routeName}`,r.reason,'',
 '| 難度 | 相對基準變因 | 重跑總數 | 歸零（精／熱／情／掌） | 六學期重跑 | 零重跑比例 |',
 '|---|---|---:|---|---|---:|');
 for(const [i,k] of levels.entries()){
  const a=r.summary.out[k];
  lines.push(`| ${names[i]} | ${fmtChanges(r,i)} | ${a.retries} | ${a.zeros.join('／')} | ${a.semesters.join('／')} | ${a.zeroRetries}% |`);
 }
}
lines.push('','## 路線與回退');
for(const [k,n] of Object.entries(verified.routeCounts))lines.push(`- ${k}：${n} 輪。`);
lines.push('','每輪參數、相對前輪與基準的差異、排除原因和下一步，見各輪 JSON。校驗日誌保留 100 個原配對種子、三個 Worker 重疊時間、各筆數值統計；達上限的輪次即時停止，不列入排行。未修改正式遊戲。');
writeFileSync(join(out,final?'top-five-report.md':'progress-report.md'),lines.join('\n')+'\n');
j.close();
