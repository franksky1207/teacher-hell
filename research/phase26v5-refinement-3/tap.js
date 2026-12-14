// External acceptance probe. No rules, choices, saves or RNG altered.
(()=>{
const K='teacher-hell/world', Native=Worker;
let seq=0, click=null;
window.yy={done:[],pending:0,last:null};
document.addEventListener('click',e=>{if(e.target.closest('button,[data-story-action]'))click={id:++seq,t:performance.now()};},true);
window.Worker=class extends Native{
 constructor(url,...args){
  super(url,...args);
  if(!String(url).includes('/progress-worker.js'))return;
  window.yy.progressUrl=String(url);
  const q=[],post=this.postMessage.bind(this),end=this.terminate.bind(this),state=window.yy;
  this.postMessage=(p,...rest)=>{
   const ops=p.request?.operations?.map(o=>o.type)??(p.summerAdvance?['summer:'+p.summerAdvance]:p.initialize?['initialize']:p.retry?['retry']:[]);
   const row={t:performance.now(),ops,operationId:p.request?.id??null,plainToken:p.expectedToken??null,request:p.request??null,click};
   if(ops.length)state.pending++;
   q.push(row);return post(p,...rest);
  };
  const abandon=reason=>{while(q.length){const r=q.shift();if(r.ops.length)state.pending--;state.done.push({...r,ok:false,error:reason});}};
  this.terminate=()=>{abandon('worker-terminated');return end()};
  this.addEventListener('error',()=>abandon('worker-error'));
  this.addEventListener('message',e=>{
   const r=q.shift();if(!r)return;
   const a=e.data, w=a.record?.payload?.world, ledger=w?.extensions?.[K], delta=a.worldDelta??[];
   const position=delta.find(row=>row[0]==='set'&&row[1].join('.')==='position')?.[2];
   const r0=state.last;
   const loc=w?.position??position??r0?.position??null;
   const merged=loc?{...loc}:null;
   for(const [op,p,v] of delta)if(merged&&p[0]==='position'&&p.length===2){if(op==='set')merged[p[1]]=v;else if(op==='del')delete merged[p[1]];}
   const entries=delta.find(row=>row[0]==='rows'&&row[1].join('.')==='extensions.'+K+'.history')?.[2];
   const commits=delta.find(row=>row[0]==='rows'&&row[1].join('.')==='extensions.'+K+'.commits')?.[2];
   const growth=ledger?(r0?.history!==undefined?ledger.history.slice(r0.history):[]):(entries?.rows??[]).map(z=>z[1]);
   const token=a.record?.token??a.token??null;
   if(a.ok&&token&&(w||delta.length||r.ops.length)){
     state.last={token,position:merged,history:ledger?.history.length??entries?.length??r0?.history??null,
       commits:ledger?.commits.length??commits?.length??r0?.commits??null,
       graduationStage:a.record?.payload?.graduationStage??r0?.graduationStage??null,
       nextSummer:a.record?.payload?.summer?.next?.id??null};
   }
   if(r.ops.length)state.pending--;
   state.done.push({...r,elapsed:performance.now()-r.t,ok:a.ok,error:a.code??a.message??null,
    token:a.ok?token:null, at:state.last,
    historyAdded:growth.map(h=>({type:h.type,date:h.at?.date,id:h.id,eventId:h.eventId,
       story:h.data?.storyId??h.data?.plan?.storyId??h.data?.record?.storyId??null,
       occurrence:h.data?.occurrenceKey, action:h.data?.input?.action??null})),
    stages:a.phase26g??[]});
  });
 }
};
})();
