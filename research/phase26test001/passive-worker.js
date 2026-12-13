// Localhost-only worker instrumentation; no game, IndexedDB or v3 data replaced.
{
 let trace=[];
 const tap=(stage,begin,fields={})=>trace.push({stage,ms:performance.now()-begin,...fields});
 self.phase26gPerf=tap;
 const send=self.postMessage.bind(self);
 self.postMessage=(obj,...args)=>{const t=trace;trace=[];send({...obj,phase26g:t},...args);};
 const tx=IDBDatabase.prototype.transaction;
 IDBDatabase.prototype.transaction=function(names,mode,...args){
  const start=performance.now(),out=tx.call(this,names,mode,...args),stores=typeof names==='string'?[names]:[...names];
  if(stores.includes('state')||stores.includes('pages')){
   out.addEventListener('complete',()=>tap('idb-transaction',start,{mode:mode??'readonly',stores}),{once:true});
   out.addEventListener('abort',()=>tap('idb-abort',start,{mode:mode??'readonly',stores}),{once:true});
  }
  return out;
 };
 const put=IDBObjectStore.prototype.put;
 IDBObjectStore.prototype.put=function(value,key){
  if(this.name==='state'&&key==='save'&&value?.token&&value?.sha256){
   const token=value.token,digest=value.sha256,rawBytes=value.rawBytes,start=performance.now();
   this.transaction.addEventListener('complete',()=>tap('committed-head',start,{revision:token.revision,generation:token.generation,physicalSha256:digest,rawBytes}),{once:true});
  }
  return put.apply(this,arguments);
 };
 const getAll=IDBObjectStore.prototype.getAll;
 IDBObjectStore.prototype.getAll=function(...args){
  const t=performance.now(),r=getAll.apply(this,args);
  const mode=this.transaction.mode;
  if(this.name==='pages')r.addEventListener('success',()=>tap('all-pages',t,{pages:r.result.length,mode,bytes:r.result.reduce((n,p)=>n+(p.byteLength??0),0)}),{once:true});
  return r;
 };
}
{
 const ids=new WeakMap();let i=0;
 globalThis.phase26iId=value=>{
  if(!value||typeof value!=='object')return null;
  const r=value.extensions?.['teacher-hell/world'];
  if(!r)return null;
  if(!ids.has(value))ids.set(value,++i);
  return {object:ids.get(value),revision:r.revision,history:r.history.length};
 };
 const sc=globalThis.structuredClone;
 globalThis.structuredClone=(x,...args)=>{
  const input=globalThis.phase26iId(x);
  if(!input)return sc(x,...args);
  const started=performance.now(),out=sc(x,...args);
  globalThis.phase26gPerf('structuredClone(world)',started,{input,output:globalThis.phase26iId(out)});
  return out;
 };
}
globalThis.phase26jReplay=(w,begin,start,replayed)=>{
 const finished=performance.now(),r=w.extensions['teacher-hell/world'],h=r.history,tail=h.at(-1);
 const caller=(new Error().stack??'').split('\n').slice(2,9).map(x=>x.trim().match(/^at ([\w.$]+) /)?.[1]??'(anonymous)');
 const fold=s=>{let hash=2166136261;for(const c of s){hash^=c.charCodeAt(0);hash=Math.imul(hash,16777619);}return (hash>>>0).toString(16).padStart(8,'0');};
 const changes=h.slice(53440).map(row=>[row.order,row.type,row.type==='academic'?row.data.input.action:null]);
 const reg=w.numeric.evolution.world.registry;
 const prefix=h.filter(row=>row.type==='academic');
 const rng=w.random.academics??w.random.events;
 globalThis.phase26gPerf('academicProjection',finished-(finished-begin),{...globalThis.phase26iId(w),start,replayed,academicTotal:prefix.length,
   lastOrder:tail?.order??null,lastIdFingerprint:fold(tail?.id??''),lastType:tail?.type??null,
   lastAcademicAction:prefix.at(-1)?.data.input.action??null,
   academicsRngTag:fold(JSON.stringify(rng)),registryRngIndependentTag:fold(JSON.stringify(reg?.enrollments??[])),changes,caller,replayMs:finished-begin});
};
