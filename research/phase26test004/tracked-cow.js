// Plain-JSON copy-on-write used only inside a synchronous trusted compiler.
// Draft proxies never cross a Worker port or enter IndexedDB.
const drafts=new WeakMap(),edits=new WeakMap();
export const changeKeys=(old,current)=>{const x=edits.get(current);return x?.base===old?x.keys:null;};
const plain=v=>v!==null&&typeof v==='object'&&(Array.isArray(v)||Object.getPrototypeOf(v)===Object.prototype);
const copy=v=>Array.isArray(v)?v.slice():{...v};
function draft(base,ledgerRows=false){
 const target=Array.isArray(base)?[]:{};
 const r={base,copy:null,children:new Map(),dirty:new Set()};
 const object=()=>r.copy??r.base;
 const modify=()=>r.copy??=copy(r.base);
 const proxy=new Proxy(target,{
  get(_,k){
   const v=Reflect.get(object(),k);
   // Formal canonical ledgers append owned records, and prior rows are frozen.
   // Return actual rows so the academic verifier can retain frozen witnesses.
   if(ledgerRows||!plain(v)||drafts.has(v)||k==='__proto__')return v;
   const prev=r.children.get(k);
   if(prev&&prev.base===v)return prev.proxy;
   const nested=draft(v,Array.isArray(v)&&['history','commits'].includes(k));r.children.set(k,{base:v,proxy:nested});return nested;
  },
  set(_,k,v){r.children.delete(k);r.dirty.add(k);return Reflect.set(modify(),k,v);},
  deleteProperty(_,k){r.children.delete(k);r.dirty.add(k);return Reflect.deleteProperty(modify(),k);},
  has:(_,k)=>Reflect.has(object(),k),
  ownKeys:()=>Reflect.ownKeys(object()),
  getOwnPropertyDescriptor(_,k){
   if(Array.isArray(target)&&k==='length')return {value:object().length,writable:true,enumerable:false,configurable:false};
   const d=Reflect.getOwnPropertyDescriptor(object(),k);
   return d&&{...d,writable:true,configurable:true};
  }
 });
 drafts.set(proxy,r);return proxy;
}
export const beginDraft=draft;
export function finishDraft(v){
 const memo=new Map();
 function visit(x,force=false){
  if(!plain(x))return x;
  const r=drafts.get(x);
  if(!r){
   if(!force)return x;
   if(memo.has(x))return memo.get(x);
   if(Object.isFrozen(x))return x;
   let result=x;memo.set(x,x);
   for(const k of Object.keys(x)){
    const old=x[k],next=visit(old,true);
    if(old!==next){if(result===x){result=copy(x);memo.set(x,result);}result[k]=next;}
   }
   return result;
  }
  if(memo.has(x))return memo.get(x);
  const changed=new Set(r.dirty);
  let result=r.copy??r.base;
  memo.set(x,result);
  // Unmodified leaves are not revisited. Changes are limited to keys the
  // compiler actually accessed or explicitly assigned.
  for(const [k,c] of r.children){
   if(result[k]!==c.base)continue;
   const next=visit(c.proxy);
   if(next!==c.base){if(result===r.base){result=copy(r.base);memo.set(x,result);}result[k]=next;changed.add(k);}
  }
  if(r.copy)for(const k of r.dirty){
   const val=r.copy[k];
   if(!plain(val)||Object.isFrozen(val))continue;
   const next=visit(val,true);if(next!==val)result[k]=next;
  }
  if(result!==r.base){
   const identical=(!Array.isArray(result)||result.length===r.base.length)&&[...changed].every(k=>
    Object.hasOwn(result,k)===Object.hasOwn(r.base,k)&&Object.is(result[k],r.base[k]));
   if(identical)return r.base;
   edits.set(result,{base:r.base,keys:changed});
  }
  return result;
 }
 return visit(v,true);
}
export function runCompilerWithDraftClones(fn){
 const native=globalThis.structuredClone;
 globalThis.structuredClone=function(value,options){
  if(drafts.has(value))return native(finishDraft(value),options);
  try{return native(value,options);}
  catch(e){if(e.name!=='DataCloneError')throw e;return native(finishDraft(value),options);}
 };
 try{return fn();}finally{globalThis.structuredClone=native;}
}
