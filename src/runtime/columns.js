// Lossless partitioning and keyed rows for the TEST-004 materialized slot.
export const K='teacher-hell/world';
const name=p=>JSON.stringify(p);
const own=(x,k)=>x!==null&&typeof x==='object'&&Object.hasOwn(x,k);
const paths={
 events:['world','events'],facts:['world','extensions',K,'facts'],
 effects:['world','extensions',K,'effects'],stages:['world','extensions',K,'stages'],
 history:['world','extensions',K,'history'],commits:['world','extensions',K,'commits'],
 numericReceipts:['world','numeric','receipts'],
};
const splitPaths=[[],['world'],['world','extensions'],['world','extensions',K],['world','numeric'],
 ['world','numeric','evolution'],['world','numeric','evolution','world'],['world','numeric','evolution','world','people']];
const branches=new Set(splitPaths.map(name)),streams=new Map(Object.entries(paths).map(([k,v])=>[name(v),k]));
export const stream=name=>paths[name];
const stable=(series,row)=>{
 if(!row||typeof row.id!=='string')throw Error('Missing formal row identity in '+series);
 return series==='commits'?JSON.stringify([row.attemptId,row.id]):row.id;
};
const rowKey=(p,series,r)=>name(['row',p,stable(series,r)]);
const vKey=p=>name(['v',p]);
const layoutKey=p=>name(['layout',p]);
const lengthKey=p=>name(['length',p]);
const assert=(x,m)=>{if(!x)throw Error(m);};
function read(root,path){let r=root;for(const key of path){if(!own(r,key))return {exists:false};r=r[key];}return {exists:true,value:r};}
function all(result,p,v){
 const code=name(p),kind=streams.get(code);
 if(kind){
  assert(Array.isArray(v),'Invalid ledger');
  result.set(lengthKey(p),v.length);
  const seen=new Set();
  for(let i=0;i<v.length;i++){
   const key=rowKey(p,kind,v[i]);assert(!seen.has(key),'Duplicate formal row identity');seen.add(key);
   result.set(key,{i,value:v[i]});
  }
 }else if(branches.has(code)&&v&&typeof v==='object'&&!Array.isArray(v)){
  const keys=Object.keys(v);result.set(layoutKey(p),keys);
  for(const k of keys)all(result,[...p,k],v[k]);
 }else result.set(vKey(p),v);
}
export function split(payload){const result=new Map();all(result,[],payload);return result;}
const setEq=(a,b)=>a?.length===b?.length&&a.every((x,i)=>x===b[i]);
// Apply the compiler's exact write set to physical rows. Order arrays are
// never emitted en bloc for a routine append, and position is separate from ID.
export function recordChanges(previous,next,patch){
 const replace=new Map(),drop=new Set(),byStream=new Map(),releasedRows=new Set();
 function remove(key){replace.delete(key);drop.add(key);}
 function put(key,value){drop.delete(key);replace.set(key,value);}
 function putTree(path,old,n){
  if(old.exists&&n.exists&&old.value===n.value)return;
  const left=new Map(),right=new Map();
  if(old.exists)all(left,path,old.value);
  if(n.exists)all(right,path,n.value);
  for(const k of left.keys())if(!right.has(k))remove(k);
  for(const [k,v] of right)if(left.get(k)!==v)put(k,v);
 }
 for(const [op,path,value,oldLen] of patch){
  let partition=path;
  while(partition.length&&!streams.has(name(partition))&&!branches.has(name(partition.slice(0,-1))))partition=partition.slice(0,-1);
  const code=name(partition),series=streams.get(code);
  if(series){
   let info=byStream.get(code);
   if(!info)byStream.set(code,info={p:partition,series,i:new Set(),wide:false});
   if(typeof path[partition.length]==='number')info.i.add(path[partition.length]);
   else if(op==='append'&&path.length===partition.length){
    for(let j=0;j<value.length;j++)info.i.add(oldLen+j);
   } else if(op==='rows'&&path.length===partition.length){
    for(const [j] of value.rows)info.i.add(j);
    for(let j=value.length;j<oldLen;j++)info.i.add(j);
   } else info.wide=true;
   continue;
  }
  // Shape changes are infrequent (initialization / semester transitions).
  const a=read(previous,partition),b=read(next,partition);
  if(a.exists!==b.exists){
   const parent=partition.slice(0,-1),old=read(previous,parent).value,cur=read(next,parent).value;
   if(cur&&typeof cur==='object'&&!setEq(Object.keys(old??{}),Object.keys(cur)))put(layoutKey(parent),Object.keys(cur));
  }
  if(branches.has(code))putTree(partition,a,b);
  else if(b.exists)put(vKey(partition),b.value);
  else remove(vKey(partition));
 }
 for(const {p,series,i,wide} of byStream.values()){
  const a=read(previous,p),b=read(next,p);
  if(!a.exists||!b.exists){putTree(p,a,b);continue;}
  const before=a.value,after=b.value;
  if(wide)for(let j=0;j<Math.max(before.length,after.length);j++)i.add(j);
  if(before.length!==after.length)put(lengthKey(p),after.length);
  // Process removals first (moving one ID should not delete its new position).
  for(const j of i)if(j<before.length){const key=rowKey(p,series,before[j]);releasedRows.add(key);remove(key);}
  const inserted=new Set();
  for(const j of i)if(j<after.length){
   const key=rowKey(p,series,after[j]);assert(!inserted.has(key),'Duplicate formal id in row update');
   inserted.add(key);put(key,{i:j,value:after[j]});
  }
 }
 return {replace,drop,releasedRows};
}
export function createPartitionAssembly(){
 const map=new Map(),data=new Map();
 function append(rec){
  assert(typeof rec.key==='string'&&!map.has(rec.key),'Duplicate stored partition');
  const [type,p,id]=JSON.parse(rec.key);const value=JSON.parse(rec.body);
  map.set(rec.key,value);
  if(type==='row'){
   const sk=name(p),kind=streams.get(sk),idx=value?.i;
   assert(kind&&stable(kind,value.value)===id&&Number.isSafeInteger(idx)&&idx>=0,'Invalid saved row identity/position');
   const rows=data.get(sk)??new Map();
   assert(!rows.has(idx),'Duplicate saved row position');rows.set(idx,value.value);data.set(sk,rows);
  }
 }
 function finish(){
  const used=new Set();
  const take=key=>{assert(map.has(key),'Missing saved partition '+key);used.add(key);return map.get(key);};
  function restore(p){
   const code=name(p),series=streams.get(code);
   if(series){
    const len=take(lengthKey(p)),found=data.get(code)??new Map();
    assert(Number.isSafeInteger(len)&&len>=0&&len===found.size,'Saved row count invalid');
    return Array.from({length:len},(_,i)=>{
     assert(found.has(i),'Discontinuous saved row positions');const value=found.get(i);
     used.add(rowKey(p,series,value));return value;
    });
   }
   if(!map.has(layoutKey(p)))return take(vKey(p));
   const keys=take(layoutKey(p));
   assert(Array.isArray(keys)&&new Set(keys).size===keys.length&&keys.every(k=>typeof k==='string'&&!['__proto__','constructor','prototype'].includes(k)),'Invalid partition layout');
   return Object.fromEntries(keys.map(k=>[k,restore([...p,k])]));
  }
  const out=restore([]);
  assert(used.size===map.size,'Unreferenced saved fragments');
  return out;
 }
 return {append,finish};
}
export function assemble(records,{consume=false}={}){
 const assembly=createPartitionAssembly();
 for(let at=0;at<records.length;at++){
  const rec=records[at];
  if(consume)records[at]=null;
  assembly.append(rec);
 }
 return assembly.finish();
}
