import {baseParams,levels,sha} from './engine.mjs';
// Pressures are deterministic controls, not random guesses; each route builds
// afresh from baseline. Separate difficulty values permit fixing relative gaps.
export const routes=[
 {name:'mental-holiday',max:90,initial:[40,26,14],mechanism:'Reduce only mental holiday recovery to raise accumulated mental pressure.',set:(b,p)=>({...b,mentalHoliday:1-p/100})},
 {name:'mental-floor',max:39,initial:[25,14,7],mechanism:'Keep holiday recovery, reduce only the mental semester floor.',set:(b,p)=>({...b,mentalFloor:40-p})},
 {name:'mental-holiday-plus-floor',max:85,initial:[34,22,12],mechanism:'Use modest changes to both mental carry-over mechanisms.',set:(b,p)=>({...b,mentalHoliday:1-p/100,mentalFloor:40-p/5})},
 {name:'mental-opening-plus-holiday',max:70,initial:[31,20,11],mechanism:'Alter opening mental headroom in addition to mental holiday recovery; other states unchanged.',set:(b,p)=>({...b,mentalHoliday:1-p/100,openingMental:100-p/2})},
];
const bound=(p,max)=>Math.max(0,Math.min(max,Math.round(p*4)/4));
const near=(a,b)=>a&&b&&a>=2.7&&a<=3.3&&b>=2.7&&b<=3.3;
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
export function rank(history){
 return history.filter(x=>x.summary.eligible).sort((a,b)=>a.summary.error-b.summary.error||a.id.localeCompare(b.id));
}
export function choose(history,ids){
 const top=rank(history);
 // Demand five near candidates to stop; rankings include all eligible results.
 if(top.filter(x=>x.summary.near).length>=5)return null;
 // Recombine independent lane settings already measured on all original seeds.
 // The combination is only a proposal: every new candidate reruns all 300 lives.
 const measured=[];
 for(let route=0;route<routes.length;route++){
  const entries=history.filter(x=>x.route===route&&x.roundStatus==='COMPLETE_300');
  const choices=levels.map(d=>[...new Map(entries.map(x=>[x.pressure[levels.indexOf(d)],{
   p:x.pressure[levels.indexOf(d)], param:x.parameters[d], retries:x.summary.out[d].retries, source:x.id,
  }])).values()]);
  for(const e of choices[0])if(e.retries>100&&e.retries<500)
  for(const m of choices[1])for(const h of choices[2]){
   const r1=m.retries/e.retries,r2=h.retries/m.retries;
   if(!near(r1,r2))continue;
   const parameters={easy:e.param,normal:m.param,hard:h.param};
   const id=sha(JSON.stringify(parameters)).slice(0,20);if(ids.has(id))continue;
   measured.push({id,route,routeName:routes[route].name,pressure:[e.p,m.p,h.p],parameters,
    reason:'Recombine separately measured difficulty settings from fully run paired trials; rerun all 300 lives before eligibility.',
    targets:[e.retries,m.retries,h.retries].map(v=>v/100),proposalFrom:[e.source,m.source,h.source],
    previousId:history.at(-1)?.id??null,resetToBaseline:history.at(-1)?.route!==route,
    estimate:Math.abs(r1/3-1)+Math.abs(r2/3-1)});
  }
 }
 measured.sort((a,b)=>a.estimate-b.estimate||a.id.localeCompare(b.id));
 if(measured.length){const {estimate,...candidate}=measured[0];return candidate;}
 const last=history.at(-1),routeIndex=last?.route??0;
 let routeNo=routeIndex;
 const on=history.filter(x=>x.route===routeNo);
 // If there is no improvement after a sustained sequence, restore baseline
 // and switch to another mechanism; old experimental settings never carry over.
 const lastLocal=on.slice(-12);
 const localEligible=on.filter(x=>x.summary.eligible);
 if(on.length>=16&&on.length%8===0&&(!localEligible.length||lastLocal.every(x=>!x.summary.near))){
  routeNo=(routeNo+1)%routes.length;
 }
 for(let routeOffset=0;routeOffset<routes.length;routeOffset++){
  const rno=(routeNo+routeOffset)%routes.length,r=routes[rno],seen=history.filter(x=>x.route===rno);
  const targetEasy=[2.25,1.6,3,3.75,4.5][Math.floor(seen.length/10)%5];
  const targets=[targetEasy,targetEasy*3,targetEasy*9];
  const p=levels.map((d,i)=>{
   const all=seen.map(x=>({p:x.pressure[i],n:x.summary.out[d].completed,cap:x.summary.out[d].limit,v:x.summary.out[d].retries/100}));
   const complete=all.filter(x=>x.n===100),caps=all.filter(x=>x.cap).map(x=>x.p);
   const below=complete.filter(x=>x.v<targets[i]).sort((x,y)=>y.p-x.p)[0]??{p:0,v:[0,0,0.02][i]};
   const above=complete.filter(x=>x.v>=targets[i]&&x.p>below.p).sort((x,y)=>x.p-y.p)[0];
   const forbidden=Math.min(r.max+1,...caps.filter(x=>x>below.p));
   const nearest=complete.filter(x=>x.p<forbidden).sort((x,y)=>Math.abs(x.v-targets[i])-Math.abs(y.v-targets[i]))[0];
   if(!all.length)return r.initial[i];
   const ceil=Math.min(above?.p??r.max,forbidden);
   if(nearest&&Math.abs(nearest.v-targets[i])<=Math.max(.15,targets[i]*.08))return nearest.p;
   if(above&&above.p===ceil){
    const t=(Math.log1p(targets[i])-Math.log1p(below.v))/(Math.log1p(above.v)-Math.log1p(below.v)||1);
    return bound(below.p+(above.p-below.p)*Math.max(.16,Math.min(.84,t)),r.max);
   }
   if(forbidden<=r.max)return bound((below.p+forbidden)/2,r.max);
   const lastResult=all.at(-1);
   if(lastResult?.cap) return bound(lastResult.p*.65,r.max);
   return bound(Math.max(below.p+Math.max(1,r.max*.13),lastResult?.n===100?lastResult.p:below.p),r.max);
  });
  const points=[p];
  const best=top.find(x=>x.route===rno);
  if(best)points.push(best.pressure);
  // Fine coordinate perturbations around the calibration point and best known
  // valid point, before broad movements. No random draw or duplicate profile.
  for(const center of [...points]){
   for(const step of [.25,.5,1,2,4,8,12,16,24,32]){
    for(const j of [1,2,0]){
     for(const dir of [-1,1]){
      const q=[...center];q[j]=bound(q[j]+dir*step,r.max);
      if(!seen.some(x=>x.pressure[j]===q[j]&&x.summary.out[levels[j]].limit))points.push(q);
     }
    }
   }
   for(const step of [.5,-.5,2,-2,4,-4,8,-8])points.push(center.map(x=>bound(x+step,r.max)));
  }
  for(const pressure of points){
   const parameters=Object.fromEntries(levels.map((d,i)=>[d,r.set(baseParams,pressure[i])]));
   const id=sha(JSON.stringify(parameters)).slice(0,20);if(ids.has(id))continue;
   return {id,route:rno,routeName:r.name,pressure,parameters,reason:r.mechanism,
    targets,previousId:last?.id??null,resetToBaseline:!!last&&rno!==last.route};
  }
 }
 // Deterministic new neighborhood if the finite local proposals were consumed.
 throw Error('Directed neighborhoods exhausted; retain actual candidates for review, do not invent winners.');
}
