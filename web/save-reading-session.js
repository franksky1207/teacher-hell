// Display data only. No exports from this cache are accepted as inputs to a
// save, validator, or operation. The Worker owns at most one reading session.
export const READ_PROJECTION_LIMIT=24*1024*1024;
export const READ_PROJECTION_IDLE_MS=300_000;
export const READ_WORLD_LIMIT_MS=20_000;
export const READ_PRIME_DELAY_MS=7_000;

// Conservative accounting of retained display graphs, not a browser heap
// measurement. Charge containers, own keys, descriptors and strings (UTF-16).
// Stop traversal on budget overrun; WeakSet also handles shared references.
export function projectionCost(root,limit){
 let bytes=0;const seen=new WeakSet();
 function visit(value){
  if(value===null||typeof value!=='object'){
   bytes+=typeof value==='string'?32+2*value.length:16;return bytes<=limit;
  }
  if(seen.has(value))return true;
  const proto=Object.getPrototypeOf(value);
  if(proto!==Object.prototype&&proto!==Array.prototype&&proto!==null)return false;
  seen.add(value);bytes+=96;
  if(bytes>limit)return false;
  if(Array.isArray(value)){
   bytes+=value.length*16;
   if(bytes>limit)return false;
   for(const item of value)if(!visit(item))return false;
  }else for(const key in value)if(Object.hasOwn(value,key)){
   bytes+=48+2*key.length;
   if(bytes>limit||!visit(value[key]))return false;
  }
  return true;
 }
 return visit(root)?bytes:null;
}

export function displayProjectionCache(limit=READ_PROJECTION_LIMIT){
 const entries=new Map();let bytes=0;
 return {
  has:key=>entries.has(key),
  get:key=>entries.get(key)?.value,
  put(key,value){
   if(entries.has(key))return true;
   const charged=projectionCost(value,limit-bytes);
   if(charged===null)return false;
   entries.set(key,{value:structuredClone(value),charged});bytes+=charged;return true;
  },
  get bytes(){return bytes;},
  get count(){return entries.size;}
 };
}

import {sameToken} from '../src/storage/format.js';

export const storageAuthorityMatches=(saved,live)=>Array.isArray(saved)&&Array.isArray(live)&&
 saved.length===live.length&&saved.every((field,index)=>field===live[index]);

export function createSessionProjectionCache({maxEntries=12}={}){
 const entries=new Map();
 let owner=null,slot=null,token=null,authority=null;
 const clear=()=>{entries.clear();owner=null;slot=null;token=null;authority=null;};
 const matches=ctx=>!!ctx&&ctx.owner!=null&&owner===ctx.owner&&slot===ctx.slot&&
  sameToken(token,ctx.token)&&(ctx.authority?storageAuthorityMatches(authority,ctx.authority):authority===null);
 return {
  clear,
  get size(){return entries.size;},
  get(ctx,key){
   if(!matches(ctx)){clear();return undefined;}
   return entries.get(key);
  },
  set(ctx,key,value){
   if(!ctx||ctx.owner==null)return;
   if(!matches(ctx)){
    clear();
    owner=ctx.owner;slot=ctx.slot;
    token=ctx.token?structuredClone(ctx.token):null;
    authority=ctx.authority?[...ctx.authority]:null;
   }
   if(entries.has(key))entries.delete(key);
   else if(entries.size>=maxEntries)entries.delete(entries.keys().next().value);
   entries.set(key,value);
  }
 };
}
