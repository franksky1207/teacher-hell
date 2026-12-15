// Delta codes contain engine-owned values only; not accepted as user input.
const object=v=>v!==null&&typeof v==='object';
const own=(o,k)=>Object.hasOwn(o,k);
const safe=k=>typeof k==='number'||typeof k==='string'&&!['__proto__','constructor','prototype'].includes(k);
const appendKeys=new Set(['history','commits','receipts']);
export function deltaBetween(old,current,{ledger=false}={}){
 const edits=[];let visited=0;
 function walk(a,b,path){
  if(a===b)return;
  visited++;
  if(!object(a)||!object(b)||Array.isArray(a)!==Array.isArray(b)){
   edits.push(['set',path,b]);return;
  }
  if(Array.isArray(b)){
   // The formal compiler owns the immutable history/commit prefix. Other
   // receipt arrays whose contents aren't proven remain exact checked here.
   const leaf=path.at(-1),certified=ledger&&['history','commits'].includes(leaf)&&path.at(-2)==='teacher-hell/world';
   if(appendKeys.has(leaf)&&b.length>=a.length&&(certified||
     a.every((x,i)=>x===b[i]||JSON.stringify(x)===JSON.stringify(b[i])))){
    if(b.length>a.length)edits.push(['append',path,b.slice(a.length),a.length]);return;
   }
   if(a.length!==b.length){edits.push(['set',path,b]);return;}
   for(let i=0;i<b.length;i++)walk(a[i],b[i],[...path,i]);
   return;
  }
  const oldKeys=Object.keys(a),next=Object.keys(b);
  const kept=oldKeys.filter(k=>own(b,k)),predicted=[...kept,...next.filter(k=>!own(a,k))];
  if(predicted.some((k,i)=>k!==next[i])||next.some(k=>!safe(k))){edits.push(['set',path,b]);return;}
  for(const k of oldKeys)if(!own(b,k))edits.push(['del',[...path,k]]);
  for(const k of next)if(!own(a,k))edits.push(['set',[...path,k],b[k]]);else walk(a[k],b[k],[...path,k]);
 }
 walk(old,current,[]);return {edits,visited};
}
// Applied in place only by cold, exclusively owned readback / UI projection.
// Do not give its output trust until the correct revision chain is verified.
export function applyDelta(root,edits){
 for(const [kind,path,value,length] of edits){
  if(!Array.isArray(path)||path.some(k=>!safe(k)))throw Error('Invalid stored delta path');
  if(!path.length){if(kind!=='set')throw Error('Invalid root delta');root=value;continue;}
  let parent=root;
  for(const k of path.slice(0,-1)) {
   if(!object(parent)||!own(parent,k))throw Error('Delta path is not present');
   parent=parent[k];
  }
  const k=path.at(-1);
  if(!object(parent))throw Error('Invalid delta parent');
  if(kind==='set')parent[k]=value;
  else if(kind==='del'){if(!own(parent,k))throw Error('Invalid delta deletion');delete parent[k];}
  else if(kind==='append'){
   if(!Array.isArray(parent[k])||parent[k].length!==length||!Array.isArray(value))throw Error('Delta prefix mismatch');
   for(const item of value)parent[k].push(item);
  }else throw Error('Unknown delta');
 }
 return root;
}
