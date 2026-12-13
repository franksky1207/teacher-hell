// Benchmark-only instrumentation. Perform every original operation once.
// Do not log raw data, keys, identifiers or names.
{
 const entries=[];
 const tp=(kind,start,attrs={})=>entries.push({kind,ms:performance.now()-start,...attrs});
 const nativePost=self.postMessage.bind(self);
 self.postMessage=(reply,...options)=>nativePost({...reply,phase26Timing:entries.slice()},...options);
 for(const method of ['parse','stringify']){
  const original=JSON[method];
  JSON[method]=function(value,...args){
   if(method==='parse'?typeof value==='string'&&value.length>1000000:value?.kind==='teacher-hell-save'){
    const t=performance.now();try{return original.call(this,value,...args);}finally{tp('JSON.'+method,t);}
   }
   return original.call(this,value,...args);
  };
 }
 const copy=structuredClone;
 self.structuredClone=function(value,...args){
  if(!['teacher-hell-foundation','teacher-hell-save'].includes(value?.kind))return copy(value,...args);
  const t=performance.now();try{return copy(value,...args);}finally{tp('structuredClone:'+value.kind,t);}
 };
 const blobText=Blob.prototype.text;
 Blob.prototype.text=async function(...args){
  if(this.size<1000000)return blobText.apply(this,args);
  const t=performance.now();try{return await blobText.apply(this,args);}finally{tp('Blob.text',t,{bytes:this.size});}
 };
 const digest=crypto.subtle.digest;
 crypto.subtle.digest=async function(algorithm,data){
  const t=performance.now();try{return await digest.call(this,algorithm,data);}finally{
   if(data?.byteLength>250000)tp('SHA-256',t,{bytes:data.byteLength});
  }
 };
 const open=IDBFactory.prototype.open;
 IDBFactory.prototype.open=function(...args){
  const t=performance.now(),req=open.apply(this,args);
  req.addEventListener('success',()=>tp('idb.open',t),{once:true});
  return req;
 };
 const txn=IDBDatabase.prototype.transaction;
 IDBDatabase.prototype.transaction=function(stores,mode,...args){
  const t=performance.now(),tx=txn.call(this,stores,mode,...args);
  tx.addEventListener('complete',()=>tp('idb.transaction.commit',t,{stores:Array.isArray(stores)?stores:[stores],mode:mode??'readonly'}),{once:true});
  return tx;
 };
 for(const method of ['get','getAll']){
  const original=IDBObjectStore.prototype[method];
  IDBObjectStore.prototype[method]=function(...args){
   const t=performance.now(),name=this.name,req=original.apply(this,args);
   if(['pages','state'].includes(name))req.addEventListener('success',()=>tp('idb.request.'+method,t,{store:name}),{once:true});
   return req;
  };
 }
}
