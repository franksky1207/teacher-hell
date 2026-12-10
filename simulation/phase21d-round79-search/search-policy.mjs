import {readFileSync} from 'node:fs';
import {levels,sha,validate,retryCap} from './engine.mjs';
export const origin=JSON.parse(readFileSync(new URL('./79-0.original.json',import.meta.url)));
export const originSha=sha(readFileSync(new URL('./79-0.original.json',import.meta.url)));
export const originRef='af57017f88751563049594427f2c082220d47974';
export const anchor=origin.parameters;
export const controlNames={negativeCenter:'負效中心',floor:'四項保底',opening:'四項初值',cardHeal:'卡恢復',eventWeights:'每日件數',cardThreshold:'卡門檻',positiveDenominator:'正效分母'};
export const fields=Object.keys(controlNames);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const fmt=(x,d)=>fields.filter(k=>!same(x[k],anchor[d][k]));
export const changed=p=>[...new Set(levels.flatMap(d=>fmt(p[d],d)))];
const score=(E,M,H)=>Math.abs(M/(3*E)-1)+Math.abs(H/(9*E)-1);
export function fourStatesTogether(x){
 return levels.every(d=>x.parameters[d].opening.length===4&&x.parameters[d].floor.length===4&&['opening','floor'].every(k=>x.parameters[d][k].every(v=>v===x.parameters[d][k][0])));
}
const near=(E,M,H)=>E>100&&E<500&&M/E>=2.7&&M/E<=3.3&&H/M>=2.7&&H/M<=3.3&&H/E>=8.1&&H/E<=9.9;
export function summarize(pairs){
 const out=Object.fromEntries(levels.map(k=>[k,{completed:0,limit:0,cancelled:0,retries:0,zeros:[0,0,0,0],semesters:[0,0,0,0,0,0],zeroRetries:0,maxRetries:0}]));
 for(const pair of pairs)for(const row of pair.rows){
  const a=out[row.difficulty];
  if(row.status==='CANCELLED_AFTER_PEER_CAP'){a.cancelled++;continue;}
  if(row.status==='COMPLETED')a.completed++;else a.limit++;
  a.retries+=row.retries;a.zeroRetries+=+(row.retries===0);a.maxRetries=Math.max(a.maxRetries,row.retries);
  row.zeros.forEach((v,i)=>a.zeros[i]+=v);row.semesters.forEach((v,i)=>a.semesters[i]+=v);
 }
 const [E,M,H]=levels.map(k=>out[k].retries);
 const full=levels.every(k=>out[k].completed===100&&out[k].limit===0);
 const eligible=full&&E>100&&E<500;
 return {out,E,M,H,full,N:full?E/100:null,r1:full&&E?M/E:null,r2:full&&M?H/M:null,eligible,near:full&&near(E,M,H),
  error:eligible?score(E,M,H):null,improvement:eligible?score(origin.summary.E,origin.summary.M,origin.summary.H)-score(E,M,H):null};
}
const broadKey=t=>t.factorNames?.join('+')??changed(t.parameters).join('+');
export const mayExpand=h=>h.filter(r=>r.phase==='joint'||r.phase==='lane'||r.phase==='recombine').length>=15;
export function rank(h){
 const winners=[],seen=new Map();
 for(const x of h.filter((x,i)=>x.summary.eligible&&(x.phase!=="expanded"||mayExpand(h.slice(0,i)))).sort((a,b)=>a.summary.error-b.summary.error||a.round-b.round)){
  const k=broadKey(x);
  if((seen.get(k)??0)>=2)continue;
  const s=x.summary;
  // Do not fill the board with variants whose three measured totals are practically identical.
  if(winners.some(w=>['E','M','H'].every(d=>Math.abs(w.summary[d]-s[d])<=Math.max(5,.035*s[d]))))continue;
  winners.push(x);seen.set(k,(seen.get(k)??0)+1);
 }
 return winners;
}
export const enough=h=>rank(h).filter(x=>x.summary.near).length>=5;
const scalar=(p,k)=>['opening','floor'].includes(k)?p[k][0]:k==='eventWeights'?p[k][3]:p[k];
function shift(p,k,delta){
 const v=scalar(p,k)+delta,q=structuredClone(p);
 const clamp=(a,lo,hi)=>Math.max(lo,Math.min(hi,a));
 if(k==='opening')q.opening=Array(4).fill(clamp(v,91,100));
 else if(k==='floor')q.floor=Array(4).fill(clamp(v,38,49));
 else if(k==='eventWeights'){
  const n=clamp(Math.round(v),28,35)-31;
  q.eventWeights=[9-n,15,25,31+n,15,5];
 }else{
  const bounds={negativeCenter:[71,105],cardHeal:[4.75,7.5],cardThreshold:[8,15],positiveDenominator:[270,560]};
  q[k]=clamp(v,...bounds[k]);
 }
 return q;
}
const change=(p,diffs)=>Object.entries(diffs).reduce((a,[k,v])=>shift(a,k,v),p);
const plan=[
 ['negativeCenter',.75,1.5,'略提高普通／困難負效，估算重跑對倍率的反應，簡單保持不變。'],
 ['floor',-1,-1,'同步降低普通／困難的四項學期保底，觀察第五學期是否更容易失敗。'],
 ['opening',-1,-1,'同步降低普通／困難的四項開局值，檢驗效果能否延續到高三。'],
 ['cardHeal',-.25,-.5,'小幅降低普通／困難的救命卡恢復，檢驗難度反應及單筆尾端風險。'],
 ['eventWeights',1,1,'普通／困難各移 1 個百分點從 0 件至 3 件，檢驗事件負擔敏感度。'],
];
export function choose(h,ids){
 if(enough(h))return null;
 function proposal(p,reason,phase,from=[]){
  const id=sha(JSON.stringify({parameters:p,retryCap})).slice(0,20);
  if(ids.has(id))return null;
  for(const x of Object.values(p))validate(x);
  const factorNames=changed(p);if(!factorNames.length||!fourStatesTogether({parameters:p}))throw Error('Invalid proposal');
  return {id,parameters:p,retryCap,route:factorNames.join('+'),routeName:factorNames.map(x=>controlNames[x]).join('＋'),factorNames,
   phase,reason,proposalFrom:from,previousId:h.at(-1)?.id??null};
 }
 for(const [k,m,z,why] of plan){
  const p={...anchor,normal:shift(anchor.normal,k,m),hard:shift(anchor.hard,k,z)};
  const a=proposal(p,why,'sensitivity');if(a)return a;
 }
 // Never estimate a hundred-lane total from partial outcomes. Recombine only independently measured lanes.
 const lanes=levels.map(d=>{
  const m=new Map([[JSON.stringify(anchor[d]),{p:anchor[d],n:origin.summary.out[d].retries,id:'79-0'}]]);
  for(const r of h){
   const a=r.summary.out[d];if(a.completed===100&&!a.limit)m.set(JSON.stringify(r.parameters[d]),{p:r.parameters[d],n:a.retries,id:r.label});
  }
  return [...m.values()];
 });
 const recomb=[];
 for(const e of lanes[0].filter(x=>x.n>100&&x.n<500)){
  const close=(arr,target)=>[...arr].sort((a,b)=>Math.abs(a.n-target)-Math.abs(b.n-target)).slice(0,8);
  for(const m of close(lanes[1],3*e.n))for(const z of close(lanes[2],9*e.n)){
   const err=score(e.n,m.n,z.n);if(err>.65||!m.n||z.n/m.n<1.6)continue;
   recomb.push({err,from:[e.id,m.id,z.id],p:{easy:e.p,normal:m.p,hard:z.p}});
  }
 }
 recomb.sort((a,b)=>a.err-b.err);
 for(const c of recomb.slice(0,90)){
  const a=proposal(c.p,'由已完成各難度的輪次重組；這只是提案，再完整實跑 300 筆驗證。','recombine',c.from);if(a)return a;
 }
 const best=h.filter(r=>r.summary.eligible).sort((a,b)=>a.summary.error-b.summary.error);
 const centers=[{parameters:anchor,label:'79-0'},...best.slice(0,5)];
 const guards=[
  [ {negativeCenter:1.25},{negativeCenter:3,cardHeal:.25} ],
  [ {negativeCenter:1.25},{negativeCenter:3.25,floor:1} ],
  [ {negativeCenter:.75,eventWeights:1},{negativeCenter:2,eventWeights:1,cardHeal:.25} ],
  [ {negativeCenter:1,floor:-.5},{negativeCenter:2.25,floor:-.5,cardHeal:.25} ],
  [ {negativeCenter:1.25,opening:-1},{negativeCenter:3,opening:-1,floor:1} ],
  [ {negativeCenter:1,cardHeal:-.25},{negativeCenter:3,cardHeal:.5,floor:1} ],
  [ {negativeCenter:1},{negativeCenter:2.5,opening:-1,floor:1,cardHeal:.25,eventWeights:1} ],
 ];
 const trials=[];
 // Opening sensitivity already located a normal lane near its target. Hold
 // it (and the qualifying easy lane) while stepping hard's multiplier gently.
 const goodHard=lanes[2].filter(v=>v.n>0).sort((a,b)=>Math.abs(a.n-981)-Math.abs(b.n-981)).slice(0,3);
 const goodNormal=[...lanes[1]].sort((a,b)=>Math.abs(a.n-327)-Math.abs(b.n-327))[0];
 for(const q of goodHard){
  const direction=q.n<981?1:-1;
  for(const step of [.25,.5,.75,1,1.25,1.5,2.5,3]){
   for(const protection of [{},{floor:.5},{cardHeal:.25},{floor:1,cardHeal:.25}]){
    const p={easy:anchor.easy,normal:goodNormal.p,hard:change(q.p,{negativeCenter:direction*step,...protection})};
    if(!h.some(r=>r.summary.out.hard.limit&&same(r.parameters.hard,p.hard)))
     trials.push({p,reason:'固定簡單與最接近 327 的普通設定，只對困難分小步改倍率；觸頂時試四項保底或卡量保護。',phase:'lane',from:[goodNormal.id,q.id]});
   }
  }
 }
 
 for(const c of centers){
  for(const [m,z] of guards){
   for(const scale of [1,.5,1.5,.25,2]){
    const scaled=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,v*scale]));
    const p={easy:c.parameters.easy,normal:change(c.parameters.normal,scaled(m)),hard:change(c.parameters.hard,scaled(z))};
    const cap=levels.some(d=>h.some(r=>r.summary.out[d].limit&&same(r.parameters[d],p[d])));
    if(!cap)trials.push({p,reason:'同時微調倍率與保護，依完成和觸頂紀錄收斂；維持簡單的有效組合。',phase:'joint',from:[c.label]});
   }
  }
 }
 // Use lane-specific results to close the remaining gaps. Guards prevent using caps as qualifying measurements.
 for(const d of ['normal','hard']){
  const j=levels.indexOf(d),target=origin.summary.E*(d==='normal'?3:9);
  const pool=[...lanes[j]].sort((a,b)=>Math.abs(a.n-target)-Math.abs(b.n-target)).slice(0,4);
  for(const q of pool){
   for(const step of [.25,.5,1,1.5,2,3,4,6]){
    const sign=q.n<target?1:-1;
    for(const extra of [{},{cardHeal:.25},{floor:.5},{cardHeal:.25,floor:.5},{negativeCenter:0,eventWeights:1}]){
     const adj=change(q.p,{negativeCenter:sign*step,...extra});
     const other=d==='hard'?'normal':'hard',oi=levels.indexOf(other);
     const v=[...lanes[oi]].sort((a,b)=>Math.abs(a.n-(other==='hard'?981:327))-Math.abs(b.n-(other==='hard'?981:327)))[0];
     const p={easy:anchor.easy,[d]:adj,[other]:v.p};
     if(!levels.some(k=>h.some(r=>r.summary.out[k].limit&&same(r.parameters[k],p[k]))))trials.push({p,reason:'依該難度完整實測的差距微調，必要時用同步保底或卡量保護尾端。',phase:'lane',from:[q.id,v.id]});
    }
   }
  }
 }
 // On repeated setbacks return to 79-0 and pick another mechanism, rather than keep modifying the latest loss.
 const last=h.slice(-6), recent=h.some(x=>x.summary.eligible&&x.summary.improvement>0);
 if(mayExpand(h)&&h.length%4===0&&(!recent||last.every(x=>!x.summary.near))){
  for(const k of ['cardThreshold','positiveDenominator']){
   const moves=k==='cardThreshold'?[1,2,3,-1]:[30,65,-35,-70];
   for(const x of moves)for(const hard of [2,3,4,1.5,5]){
    const p={easy:anchor.easy,normal:change(anchor.normal,{negativeCenter:1,[k]:x}),hard:change(anchor.hard,{negativeCenter:hard,[k]:x})};
    if(!levels.some(d=>h.some(r=>r.summary.out[d].limit&&same(r.parameters[d],p[d]))))
      trials.unshift({p,reason:'回到 79-0；既有五項微調近期沒有達標，測已核准的新控制因子。',phase:'expanded',from:['79-0']});
   }
  }
 }
 for(const t of trials){const a=proposal(t.p,t.reason,t.phase,t.from);if(a)return a;}
 return null;
}
