import {baseParams,levels,sha,validate,retryCap} from './engine.mjs';
const near=(a,b)=>a!==null&&b!==null&&a>=2.7&&a<=3.3&&b>=2.7&&b<=3.3;
const round=(p,step)=>Math.round(p/step)*step;
function weights(p){
 // Integer points move from low workload days to busier days, without altering slot or story draws.
 const w=[...baseParams.eventWeights];
 for(let n=0;n<p;n++){const from=[0,1,2].find(i=>w[i]>0);w[from]--;w[3+n%3]++;}
 return w;
}
const tuned=(p,extra)=>({...baseParams,negativeCenter:60+p,...extra});
export const factors=p=>[
 ['故事倍率',['negativeCenter','negativeDenominator','positiveCenter','positiveDenominator']],
 ['四狀態初值',['opening']],['四狀態學期保底',['floor']],
 ['救命卡',['cardHeal','cardThreshold']],['每日事件負擔',['eventWeights']]
].filter(([,ks])=>ks.some(k=>JSON.stringify(p[k])!==JSON.stringify(baseParams[k]))).map(([k])=>k);
export const routes=[
 {name:'story-multiplier',reason:'提高故事負效倍率的參考中心，其他恢復保持基準。',min:0,max:95,step:.25,start:[30,27,24],pace:9,set:p=>({...baseParams,negativeCenter:60+p})},
 {name:'semester-headroom',reason:'固定負效參考中心 92 作為背景，改變學期保底與四狀態起始緩衝，檢驗跨學期風險（初值與保底都同步調四項）。',min:0,max:58,step:.25,start:[24,27,30],pace:8,set:p=>({...baseParams,negativeCenter:92,floor:[65-p,65-p,65-p,65-p],opening:Array(4).fill(100-p/2)})},
 {name:'rescue-policy',reason:'固定負效參考中心 107 作為背景，改變單卡恢復量，檢驗日末救援強弱。',min:0,max:16,step:.125,start:[8,8.75,9.5],pace:2,set:p=>({...baseParams,negativeCenter:107,cardHeal:16-p})},
 {name:'daily-event-load',reason:'把低件數日的部分機率轉到 3～5 件，不改原日期、故事、結局抽選或任何恢復。',min:0,max:32,step:1,start:[7,6,5],pace:4,set:p=>({...baseParams,eventWeights:weights(p)})},
 {name:'combined-floor-rescue',reason:'固定負效參考中心 102，同步調整四狀態保底與單卡補量，探索兩種保護的交互作用。',min:0,max:40,step:.25,start:[14,17,20],pace:5,set:p=>({...baseParams,negativeCenter:102,floor:Array(4).fill(52-p),cardHeal:10-p/5})},
 {name:'three-factor-tail-guard',reason:'沿用倍率主路線實測壓力，四項保底 43、救命卡 +6；檢驗能否壓低第 5 學期及個別高重跑值。',min:1,max:65,step:.25,start:[35,26,16],pace:4,set:p=>tuned(p,{floor:Array(4).fill(43),cardHeal:6})},
 {name:'four-factor-opening-guard',reason:'三因子尾端保護加上同步初值 98；檢驗開局少量壓力能否補足簡單重跑而不拉高困難尾端。',min:1,max:65,step:.25,start:[35,26,16],pace:4,set:p=>tuned(p,{floor:Array(4).fill(43),cardHeal:6,opening:Array(4).fill(98)})},
 {name:'five-factor-load-guard',reason:'四因子組合加少量事件負擔（轉移 1 個百分點），倍率各降 1 作補償，再以 100 次上限實測。',min:1,max:65,step:.25,start:[34,25,15],pace:4,set:p=>tuned(p,{floor:Array(4).fill(43),cardHeal:6,opening:Array(4).fill(98),eventWeights:weights(1)})},

];
export function summarize(pairs){
 const out=Object.fromEntries(levels.map(k=>[k,{completed:0,limit:0,cancelled:0,retries:0,zeros:[0,0,0,0],semesters:[0,0,0,0,0,0],zeroRetries:0}]));
 for(const pair of pairs) for(const row of pair.rows){
  const a=out[row.difficulty];
  if(row.status==='CANCELLED_AFTER_PEER_CAP'){a.cancelled++;continue;}
  if(row.status==='COMPLETED')a.completed++;else a.limit++;
  a.retries+=row.retries;a.zeroRetries+=+(row.retries===0);
  row.zeros.forEach((v,i)=>a.zeros[i]+=v);row.semesters.forEach((v,i)=>a.semesters[i]+=v);
 }
 const [E,M,H]=levels.map(k=>out[k].retries);
 const eligible=levels.every(k=>out[k].completed===100&&out[k].limit===0)&&E>100&&E<500;
 const r1=E?M/E:null,r2=M?H/M:null;
 return {out,E,M,H,N:E/100,r1,r2,eligible,near:eligible&&near(r1,r2),error:eligible?Math.abs(r1/3-1)+Math.abs(r2/3-1):null};
}
export const fourStatesTogether=trial=>levels.every(k=>['opening','floor'].every(field=>{
 const values=trial.parameters?.[k]?.[field];
 return values?.length===4&&values.every(v=>v===values[0]);
}));
export function rank(history){
 const items=history.filter(x=>x.retryCap===retryCap&&fourStatesTogether(x)&&x.summary.near).sort((a,b)=>a.summary.error-b.summary.error||a.round-b.round), kept=[];
 for(const x of items)if(kept.filter(y=>y.route===x.route).length<2)kept.push(x);
 return kept;
}
export const enough=h=>[3,4,5].every(n=>h.some(x=>x.retryCap===retryCap&&x.testedPairs>0&&x.factorCount===n))&&rank(h).length>=5;
const minimumPerRoute=3;
export function choose(h,ids){
 if(enough(h))return null;
 h=h.filter(fourStatesTogether);
 const ordered=routes.map((_,i)=>i).sort((a,b)=>{
  const n=i=>h.filter(x=>x.route===i&&x.retryCap===retryCap).length;
  const c=i=>rank(h).filter(x=>x.route===i&&x.summary.near).length;
  return ((a>=5&&!n(a))?-2:0)-((b>=5&&!n(b))?-2:0)||(n(a)<minimumPerRoute?0:c(a)>=2?2:1)-(n(b)<minimumPerRoute?0:c(b)>=2?2:1)||n(a)-n(b)||a-b;
 });
 for(const i of ordered){
  const r=routes[i],prior=h.filter(x=>x.route===i&&x.retryCap===retryCap);
  const bound=p=>Math.max(r.min,Math.min(r.max,round(p,r.step)));
  const points=levels.map((d,j)=>[...new Map(prior.map(x=>[x.pressure[j],x.summary.out[d].completed===100?{p:x.pressure[j],v:x.summary.out[d].retries,from:x.id}:null]).filter(x=>x[1])).values()]);
  function make(pressure,proposalFrom,reason=r.reason){
   const parameters=Object.fromEntries(levels.map((d,j)=>[d,r.set(pressure[j])]));
   for(const p of Object.values(parameters))validate(p);
   if(!fourStatesTogether({parameters}))throw Error("Four teacher states must move together");
   const id=sha(JSON.stringify({parameters,retryCap})).slice(0,20);
   if(ids.has(id))return null;
   const factorNames=[...new Set(Object.values(parameters).flatMap(factors))];
   return {id,route:i,routeName:r.name,pressure,parameters,retryCap,factorNames,factorCount:factorNames.length,reason,proposalFrom,previousId:h.at(-1)?.id??null,resetToBaseline:h.at(-1)?.route!==i};
  }
  if(prior.length>=minimumPerRoute){
   const combin=[];
   for(const e of points[0].filter(x=>x.v>100&&x.v<500)) for(const m of points[1]) for(const z of points[2]){
    if(!near(m.v/e.v,z.v/m.v))continue;
    combin.push({p:[e.p,m.p,z.p],from:[e.from,m.from,z.from],err:Math.abs(m.v/(3*e.v)-1)+Math.abs(z.v/(3*m.v)-1)});
   }
   combin.sort((a,b)=>a.err-b.err);
   for(const c of combin){
    const candidate=make(c.p,c.from,r.reason+' 依已測泳道組合提案，再完整重跑 300 筆。');
    if(candidate)return candidate;
   }
  }
  const targetE=[125,150,190,225][Math.floor(prior.length/6)%4],targets=[targetE,3*targetE,9*targetE];
  const center=levels.map((d,j)=>{
   const pp=points[j],target=targets[j];
   // A capped lane is diagnostic evidence, never a sample average. Even a lane
   // stopped by another worker can supply a lower bound from its observed total.
   const capped=prior.filter(x=>x.summary.out[d].limit).map(x=>x.pressure[j]);
   const cap=Math.min(Infinity,...capped);
   const partialTooHigh=prior.filter(x=>x.summary.out[d].completed<100&&!x.summary.out[d].limit&&x.summary.out[d].retries>=target).map(x=>x.pressure[j]);
   const danger=Math.min(cap,...partialTooHigh);
   const valid=pp.filter(x=>x.p<danger);
   const lo=valid.filter(x=>x.v<target).sort((a,b)=>b.p-a.p)[0];
   const hi=valid.filter(x=>x.v>=target&&(!lo||x.p>lo.p)).sort((a,b)=>a.p-b.p)[0];
   const nearest=[...valid].sort((a,b)=>Math.abs(a.v-target)-Math.abs(b.v-target))[0];
   if(nearest&&Math.abs(nearest.v-target)<target*.055)return nearest.p;
   if(lo&&hi){
    const t=(Math.log1p(target)-Math.log1p(lo.v))/(Math.log1p(hi.v)-Math.log1p(lo.v));
    return bound(lo.p+(hi.p-lo.p)*Math.max(.12,Math.min(.88,t)));
   }
   if(hi)return bound(hi.p-r.pace);
   if(danger<Infinity)return bound(((lo?.p??Math.max(r.min,danger-2*r.pace))+danger)/2);
   return lo?bound(lo.p+r.pace):r.start[j];
  });
  const nearPoints=[center];
  const best=rank(h).find(x=>x.route===i)??prior.filter(x=>x.summary.eligible).sort((a,b)=>a.summary.error-b.summary.error)[0];
  if(best)nearPoints.push(best.pressure);
  for(const c of [...nearPoints])for(const step of [r.step,2*r.step,4*r.step,r.pace/2,r.pace,2*r.pace])
   for(const sign of [1,-1])for(const j of [1,2,0,-1])nearPoints.push(c.map((x,k)=>j===-1||j===k?bound(x+sign*step):x));
  // Expand a directed neighborhood when previous proposals repeat. No fixed
  // global round limit: an individual safety cap cannot terminate the search.
  for(const d of [3,4,6,8])for(const sign of [-1,1])for(const j of [0,1,2,-1])
   nearPoints.push(center.map((x,k)=>j===-1||j===k?bound(x+sign*d*r.pace):x));
  for(const p of nearPoints){
   if(levels.some((d,j)=>prior.some(x=>x.pressure[j]===p[j]&&x.summary.out[d].limit)))continue;
   const candidate=make(p);if(candidate)return candidate;
  }
 }
 return null;
}
