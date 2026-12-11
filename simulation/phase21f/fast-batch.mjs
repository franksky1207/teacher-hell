/** 21-F isolated pilot. No formal progression, UI, or full-world saves. */
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {readFileSync,writeFileSync,renameSync,appendFileSync,existsSync} from 'node:fs';
import {buildFast} from './fast-model.mjs';
import {officialOpening,readRoster} from './fast-cast.mjs';
import {OPENING_21D,FLOOR_21D} from '../../src/player/phase21d-balance.js';
export const nine=Object.freeze([['SSS',95],['SS',90],['S',85],['A',80],['B',70],['C',60],['D',50],['E',40],['F',0]]);
const oldFive=nine.filter(([g])=>['A','B','C','D','E'].includes(g)).map(([g,t])=>[g,g==='E'?0:t]);
const clamp=n=>Math.min(100,Math.max(0,n));
const avg=a=>a.reduce((s,x)=>s+x,0)/a.length;
const cap=(r,k3,k4)=>[50+k3*r.delta3,50+k4*r.delta4];
export const score=(r,k3,k4)=>{
 const [s3,s4]=cap(r,k3,k4).map(clamp);
 return .35*r.s1+.10*r.s2+.30*s3+.25*s4;
};
export const grade=(s,table=nine)=>table.find(([,min])=>s>=min)[0];
const stat=list=>{
 if(!list.length)return null;
 const v=[...list].sort((a,b)=>a-b),q=p=>{const j=p*(v.length-1),i=Math.floor(j);return v[i]+(j-i)*(v[Math.ceil(j)]-v[i]);};
 return {n:v.length,min:v[0],p10:q(.1),median:q(.5),mean:avg(v),p90:q(.9),max:v.at(-1)};
};
const levels=['easy','normal','hard'];
const dist=(x,table=nine)=>Object.fromEntries(table.map(([g])=>[g,x.filter(v=>grade(v,table)===g).length]));
export function summary(rows,formal){
 const stats={};
 for(const d of levels){
  const all=rows.filter(x=>x.difficulty===d),valid=all.filter(x=>x.rating);
  stats[d]={attempted:all.length,complete:valid.length,retryLimit:all.filter(x=>x.status==='FAILED_RETRY_LIMIT_100').length,
   technical:all.filter(x=>x.status==='TECHNICAL').length,elapsedMs:stat(all.map(x=>x.ms)),
   ...Object.fromEntries(['s1','s2','delta3','delta4Students','delta4Caregivers','delta4'].map(k=>[k,stat(valid.map(r=>r.rating[k]))]))};
 }
 const valid=rows.filter(x=>x.rating),matches=formal.scores.filter(x=>x.score!==null).map(({difficulty,score:p})=>{
  const inputs={s1:p.components.s1,s2:p.components.s2,delta3:p.classManagement.delta,delta4:p.relationships.delta};
  const lane=valid.filter(x=>x.difficulty===difficulty);
  const paired=lane.find(x=>x.seed===formal.lanes.find(v=>v.difficulty===difficulty).seed);
  if(!paired)return {difficulty,status:'no-complete-matched-proxy',formal:inputs};
  const proxy=paired.rating;
  assert.equal(score(inputs,4,4),p.score);
  const fields=['s1','s2','delta3','delta4Students','delta4Caregivers','delta4'],reference={...inputs,
   delta4Students:p.relationships.students.delta,delta4Caregivers:p.relationships.caregivers.delta};
  return {difficulty,seed:paired.seed,formal:reference,proxy,
   proxyMinusFormal:Object.fromEntries(fields.map(k=>[k,proxy[k]-reference[k]])),
   formalNineGrade:grade(p.score),proxyNineGrade:grade(score(proxy,4,4)),
   formalScore:p.score,proxyScore:score(proxy,4,4),proxyScoreMinusFormal:score(proxy,4,4)-p.score};
 });
 const trials=[[3,3],[4,4],[5,5],[4,5],[5,4],[6,6],[8,8]].map(([k3,k4])=>{
  return {k3,k4,groups:Object.fromEntries([...levels,'all'].map(d=>{
   const items=valid.filter(r=>d==='all'||d===r.difficulty),totals=items.map(x=>score(x.rating,k3,k4));
   return [d,{n:items.length,total:stat(totals),nine:dist(totals),fiveHistory:dist(totals,oldFive),
    s3Clipped:items.filter(x=>cap(x.rating,k3,k4)[0]<0||cap(x.rating,k3,k4)[0]>100).length,
    s4Clipped:items.filter(x=>cap(x.rating,k3,k4)[1]<0||cap(x.rating,k3,k4)[1]>100).length}];
  }))};
 });
 const interesting=nine.slice(0,3);
 const upper=interesting.map(([g,t])=>({grade:g,threshold:t,minWeightedS3S4AtPerfectPanels:t-45,
  minEqualS3S4AtPerfectPanels:(t-45)/.55,minEqualDeltaAtK4:((t-45)/.55-50)/4}));
 return {stats,pairedFormalContrast:matches,thresholds:nine,pastThresholds:oldFive,coefficientTrials:trials,upper,
  structuralCaps:{theoretical:100,neutralClassAndRelationships:72.5,
   observedMaxS1PlusS2Weighted:valid.length?Math.max(...valid.map(({rating:r})=>.35*r.s1+.10*r.s2)):null}};
}
export async function pilot(historical,out){
 assert(historical&&out,'node simulation/phase21f/fast-batch.mjs /path/to/unchanged-21d-baseline output.json');
 const begin=performance.now(),model=await buildFast(historical);
 const startupMs=performance.now()-begin;
 const journal=out+'.rows.jsonl';
 const rows=existsSync(journal)?readFileSync(journal,'utf8').trim().split('\n').filter(Boolean).map(JSON.parse):[];
 const seeds=[3948848584,...Array.from({length:9},(_,i)=>model.seedFor(101+i))];
 const key=r=>r.difficulty+':'+r.seed;
 const done=new Set(rows.map(key));assert.equal(done.size,rows.length);
 for(const r of rows)assert.ok(levels.includes(r.difficulty)&&seeds.includes(r.seed)&&r.fastSha===model.reference.fastSha&&r.node===process.version);
 assert.equal(new Set(seeds).size,10);
 try{
  for(const difficulty of levels){
   assert.equal(model.parameters[difficulty].opening[0],OPENING_21D[difficulty]);
   assert.equal(model.parameters[difficulty].floor[0],FLOOR_21D[difficulty]);
   for(const seed of seeds){
    if(done.has(key({difficulty,seed})))continue;
    const start=performance.now(),world=officialOpening(seed,difficulty),roster=readRoster(world);
    const openingMs=performance.now()-start,runStart=performance.now();
    const r=model.trajectory(seed,difficulty,{paired:true,strategy:'lowest',experiment:model.parameters[difficulty],roster});
    assert.ok(r.status==='COMPLETED'||r.status==='FAILED_RETRY_LIMIT_100');
    if(r.status==='COMPLETED')assert.equal(r.lastDate,'2029-06-29');
    assert.equal(Object.values(r.retriesBySemester).reduce((a,b)=>a+b,0),r.retryCount);
    const row={seed,difficulty,fastSha:model.reference.fastSha,node:process.version,model:'21f-fast-proxy-v1',rules:'79-15-52 / paired-21d / supported formal roles',strategy:'lowest-once',
     status:r.status,date:r.lastDate,retries:r.retryCount,retriesBySemester:r.retriesBySemester,lastFailedSemester:r.lastFailedSemester,
     rating:r.rawRating,cards:r.cards,endOfCalendar:r.status==='COMPLETED',openingMs,ms:performance.now()-runStart,
     rssBytes:process.memoryUsage.rss()};
    appendFileSync(journal,JSON.stringify(row)+'\n',{flush:true});
    rows.push(row);
   }
   console.log(difficulty,rows.filter(x=>x.difficulty===difficulty&&x.rating).length);
  }
  const formal=JSON.parse(readFileSync(new URL('./formal-pair-results.json',import.meta.url)));
  const results={source:model.reference,calendarPool:model.dateCoverage,proxyPool:model.proxyCoverage,seeds,
   experiment:model.parameters,node:process.version,schedule:model.saturdaySchedule.planned,startupMs,
   wallMs:performance.now()-begin,peakRssBytes:process.resourceUsage().maxRSS*1024,
   note:'Calendar end proxy, never a formal completion receipt. No technical error is scored as F.',
   summary:summary(rows,formal),rows};
  writeFileSync(out+'.partial',JSON.stringify(results,null,2)+'\n');renameSync(out+'.partial',out);
 }finally{model.cleanup();}
}
if(process.argv[1]&&pathToFileURL(process.argv[1]).href===import.meta.url){
 if(process.argv[2]==='--score'){
  const batch=JSON.parse(readFileSync(process.argv[3],'utf8'));
  const formal=JSON.parse(readFileSync(new URL('./formal-pair-results.json',import.meta.url)));
  console.log(JSON.stringify(summary(batch.rows,formal),null,2));
 }else await pilot(...process.argv.slice(2));
}
