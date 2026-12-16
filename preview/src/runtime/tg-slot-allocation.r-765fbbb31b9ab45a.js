// P-02/P-06: maximum-cardinality allocation over already selected story/cast pairs.
// Bound at 32P5 < 2^32: all maximizer ranks fit the formal integer RNG.
export function allocationPlan(picks,slots){
 if(picks.length>5||slots.length>32)throw new RangeError('outside bounded daily graph');
 if(new Set(slots.map(s=>s.id)).size!==slots.length)throw new RangeError('duplicate calendar slot');
 const memo=new Map(), limit=1<<picks.length;
 const edge=slots.map(s=>picks.reduce((mask,p,i)=>mask|(!s.protected&&p.legalSlotIds.includes(s.id)?1<<i:0),0));
 const step=(i,mask,night)=>{
  const s=slots[i], out=[[-1,mask,night]];
  if(s.nightStudy&&night)return out;
  for(let j=0;j<picks.length;j++)if((edge[i]&(1<<j))&&!(mask&(1<<j)))out.push([j,mask|(1<<j),night||!!s.nightStudy]);
  return out;
 };
 function count(i,mask,night){
  if(i===slots.length)return {best:0,total:1};
  const k=(i*limit+mask)*2+Number(night);
  if(memo.has(k))return memo.get(k);
  let best=-1,total=0;
  for(const [j,m,n] of step(i,mask,night)){
   const v=count(i+1,m,n), vBest=v.best+Number(j>=0);
   if(vBest>best){best=vBest;total=v.total;}
   else if(vBest===best)total+=v.total;
  }
  if(!Number.isSafeInteger(total)||total<1)throw new RangeError('allocation count overflow');
  const v={best,total};memo.set(k,v);return v;
 }
 const {best,total}=count(0,0,false);
 function at(rank){
  if(!Number.isSafeInteger(rank)||rank<0||rank>=total)throw new RangeError('allocation rank out of range');
  let mask=0,night=false;const result=[];
  for(let i=0;i<slots.length;i++){
   const top=count(i,mask,night).best;
   for(const [j,m,n] of step(i,mask,night)){
    const v=count(i+1,m,n);
    if(v.best+Number(j>=0)!==top)continue;
    if(rank>=v.total){rank-=v.total;continue;}
    if(j>=0)result.push({pickIndex:j,slotId:slots[i].id});
    mask=m;night=n;break;
   }
  }
  return result.sort((a,b)=>a.pickIndex-b.pickIndex);
 }
 return {best,total,visited:memo.size,at};
}
