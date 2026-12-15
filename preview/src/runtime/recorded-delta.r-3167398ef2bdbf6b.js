// One compiler-originated mutation list feeds validation, durable rows and the
// page. For an opaque formal engine replacement (numeric snapshots) the
// fallback compares only that replaced value, not all unrelated branches.
import {changeKeys} from "./tracked-cow.r-3167398ef2bdbf6b.js";
import {applyDelta} from "./delta.r-3167398ef2bdbf6b.js";
import {K} from "./columns.r-3167398ef2bdbf6b.js";
const object=x=>x!==null&&typeof x==='object';
const own=(x,k)=>Object.hasOwn(x,k),bad=new Set(['__proto__','constructor','prototype']);
const streams=new Set([JSON.stringify(['events']),...['facts','effects','stages','history','commits'].map(k=>JSON.stringify(['extensions',K,k])),JSON.stringify(['numeric','receipts'])]);
const getStable=(path,row)=>path.at(-1)==='commits'?[row.attemptId,row.id]:row?.id??null;
const sameId=(x,y)=>JSON.stringify(x)===JSON.stringify(y);
const direct=new WeakMap(),published=new WeakMap();
// Compare only a compiler-replaced row. Retain JSON property ordering and
// distinguish holes/undefined; unchanged reference values exit immediately.
function sameValue(a,b){
 if(a===b)return true;
 if(!object(a)||!object(b)||Array.isArray(a)!==Array.isArray(b))return false;
 if(Array.isArray(a)&&a.length!==b.length)return false;
 const ak=Object.keys(a),bk=Object.keys(b);
 return ak.length===bk.length&&ak.every((k,i)=>k===bk[i]&&sameValue(a[k],b[k]));
}

export function recordDelta(old,current){
 const patch=[];let visited=0,opaqueBranches=0,rows=0,identicalCandidates=0;
 function walk(a,b,path){
  if(a===b)return;
  visited++;
  if(!object(a)||!object(b)||Array.isArray(a)!==Array.isArray(b)){
   patch.push(['set',path,b]);return;
  }
  const hints=changeKeys(a,b);
  if(!hints)opaqueBranches++;
  if(Array.isArray(b)){
   if(streams.has(JSON.stringify(path))){
    const keys=hints?new Set([...hints].filter(k=>/^\d+$/.test(String(k))).map(Number)):
      new Set(Array.from({length:b.length},(_,i)=>i));
    for(let i=a.length;i<b.length;i++)keys.add(i);
    const changed=[];
    for(const ix of keys){
     if(ix>=b.length)continue;
     const next=b[ix],prior=a[ix];
     if(next===prior)continue;
     if(prior&&sameValue(next,prior)){identicalCandidates++;continue;}
     changed.push([ix,next,ix<a.length?getStable(path,prior):null]);
    }
    if(changed.length||b.length!==a.length){rows+=changed.length;patch.push(['rows',path,{length:b.length,rows:changed},a.length]);}
    return;
   }
   if(a.length!==b.length){patch.push(['set',path,b]);return;}
   if(hints){for(const k of hints)if(/^\d+$/.test(String(k)))walk(a[k],b[k],[...path,Number(k)]);}
   else for(let i=0;i<b.length;i++)walk(a[i],b[i],[...path,i]);
   return;
  }
  let keys=hints;
  // Preserve deterministic property order, including rare dictionary shape
  // changes. Existing keys on normal updates don't need enumeration.
  const needsLayout=!hints||[...hints].some(k=>own(a,k)!==own(b,k));
  if(needsLayout){
   const first=Object.keys(a),next=Object.keys(b);
   if(next.some(k=>bad.has(k))){patch.push(['set',path,b]);return;}
   const expected=[...first.filter(k=>own(b,k)),...next.filter(k=>!own(a,k))];
   if(expected.some((k,i)=>k!==next[i])){patch.push(['set',path,b]);return;}
   keys=new Set([...first,...next]);
  }
  for(const k of keys){
   if(bad.has(k))throw Error('Illegal delta key');
   if(!own(b,k)){if(own(a,k))patch.push(['del',[...path,k]]);}
   else if(!own(a,k))patch.push(['set',[...path,k],b[k]]);
   else walk(a[k],b[k],[...path,k]);
  }
 }
 walk(old,current,[]);
 return {patch,visited,opaqueBranches,rows,identicalCandidates};
}
export function applyRecorded(root,patch){
 for(const row of patch){
  const [op,p,value,prev]=row;
  if(op!=='rows'){root=applyDelta(root,[row]);continue;}
  if(!streams.has(JSON.stringify(p)))throw Error('Unknown keyed stream');
  let arr=root;for(const key of p){if(!own(arr,key))throw Error('Missing keyed stream');arr=arr[key];}
  if(!Array.isArray(arr)||arr.length!==prev||!Number.isSafeInteger(value.length)||value.length<0)throw Error('Row delta base mismatch');
  for(const [ix,next,oldId] of value.rows){
   if(!Number.isSafeInteger(ix)||ix<0||ix>=value.length||ix<prev&&!sameId(getStable(p,arr[ix]),oldId))throw Error('Row preimage mismatch');
   arr[ix]=next;
  }
  arr.length=value.length;
 }
 return root;
}
export function emitCompilerDelta(next,prior){
 const tick=performance.now(),summary=recordDelta(prior,next);
 direct.set(next,{start:new WeakRef(prior),summary});
 globalThis.phase26gPerf?.('compiler-delta',tick,{visited:summary.visited,opaque:summary.opaqueBranches,rows:summary.rows,identicalCandidates:summary.identicalCandidates,edits:summary.patch.length});
 return summary;
}
export function beginValidation(next,prior){const ref=direct.get(next);return ref?.start.deref()===prior?ref.summary:null;}
export function publishDelta(next,prior,delta){direct.delete(next);published.set(next,{start:new WeakRef(prior),patch:delta.patch});}
export function committedWorldDelta(next,prior){
 const r=published.get(next);published.delete(next);
 return r?.start.deref()===prior?r.patch:null;
}
