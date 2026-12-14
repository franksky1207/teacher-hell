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
 const getAll=IDBObjectStore.prototype.getAll;
 IDBObjectStore.prototype.getAll=function(...args){
  const t=performance.now(),r=getAll.apply(this,args);
  if(this.name==='pages')r.addEventListener('success',()=>tap('all-pages',t,{pages:r.result.length}),{once:true});
  return r;
 };
}
