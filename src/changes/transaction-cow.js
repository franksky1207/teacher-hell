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
  set(_,k,v){
   if(Array.isArray(base)&&k==='length'&&Number(v)<base.length)r.prefixTruncated=true;
   r.children.delete(k);r.dirty.add(k);return Reflect.set(modify(),k,v);},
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
// Only the actual compiler array proxy rooted at this exact immutable ledger
// gets a prefix witness. Any old-index write, truncation or array replacement
// invalidates it, even if length/revision happen to coincide.
export function hasAppendOnlyPrefix(value,base){
 const d=drafts.get(value);
 if(!d||d.prefixTruncated||d.base!==base||!Object.isFrozen(base)||value.length<base.length)return false;
 return [...d.dirty].every(k=>k==='length'||typeof k==='string'&&
   /^(0|[1-9][0-9]*)$/.test(k)&&Number(k)>=base.length);
}
// A child row can change value while preserving its indexed identity. Reject
// array rewrites or any edit to a key field; do not infer anything from length.
export function preservesReferenceKeys(value,base,fields){
 if(value===base)return Object.isFrozen(base);
 if(!hasAppendOnlyPrefix(value,base))return false;
 const d=drafts.get(value);
 for(const [i,child] of d.children)if(typeof i==='string'&&/^(0|[1-9][0-9]*)$/.test(i)&&Number(i)<base.length)
  if(fields.some(key=>child.proxy[key]!==child.base[key]))return false;
 return true;
}
// Rows possibly changed in this COW draft (not the entire immutable prefix).
// An unknown, replaced or truncated collection does not get a cheap witness.
export function draftReferenceChanges(value,base){
 if(value===base&&Object.isFrozen(base))return [];
 const d=drafts.get(value);
 if(!d||d.base!==base||d.prefixTruncated||value.length<base.length)return null;
 const index=k=>typeof k==='string'&&/^(0|[1-9][0-9]*)$/.test(k)&&Number(k)<value.length;
 return [...new Set([...d.dirty,...d.children.keys()].filter(index).map(Number))];
}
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
