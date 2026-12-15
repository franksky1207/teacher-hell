// Pure, browser-compatible contract. No slot, storage or network access.
import {validatePlayerPacks} from "./player-resource-packs.r-663cc8d9281e8544.js";
import {classifyGameDevice} from "./device-profile.r-5dc4b494a07ab653.js";

const hash = /^[a-f0-9]{64}$/;
const categories = new Set(['entry','release','module','worker','style','guide','index','T','G','P','P-detail','narration','student','npc','calibration','background','music','asset']);
function check(ok, message) {
 if (!ok) throw new Error('Invalid player manifest: '+message);
}
function safe(path) {
 return typeof path==='string' && !/[\\:%?#\s\x00-\x1f]/.test(path) &&
  path.split('/').every(part=>part && part!=='.' && part!=='..');
}
export function validateManifest(m) {
 check(m?.schema==='player-resources/1' && typeof m.releaseId==='string' && hash.test(m.releaseId) &&
  typeof m.sourceCommit==='string' && /^[a-f0-9]{40}$/.test(m.sourceCommit) &&
  Array.isArray(m.files) && m.files.length,'header');
 const paths=new Set();
 for(const f of m.files){
  check(safe(f?.path) && !paths.has(f.path),f?.path);
  paths.add(f.path);
  const variant=f.path.match(/^preview\/web\/assets\/backgrounds\/(mobile|desktop)\/[^/]+\.webp$/)?.[1];
  check(categories.has(f.category) && (f.category==='background')===Boolean(variant) &&
   f.background===(variant??'all') && f.required===true && Number.isSafeInteger(f.size) && f.size>=0 &&
   typeof f.sha256==='string' && hash.test(f.sha256) && Array.isArray(f.dependencies) &&
   f.dependencies.every(p=>safe(p)&&p!==f.path) && new Set(f.dependencies).size===f.dependencies.length,f.path);
 }
 validatePlayerPacks(m.packs,m.files);
 return m;
}

export function resourcesFor(m,navigatorInfo) {
 const {background}=classifyGameDevice(navigatorInfo);
 const files=validateManifest(m).files;
 const excluded=new Set(files.filter(f=>f.background!=='all'&&f.background!==background).map(f=>f.path));
 const selected=files.filter(f=>!excluded.has(f.path)).map(f=>({...f,dependencies:f.dependencies.filter(p=>!excluded.has(p))}));
 const paths=new Set(selected.map(f=>f.path));
 const missing=selected.flatMap(f=>f.dependencies.filter(p=>!paths.has(p)).map(path=>({from:f.path,path})));
 return {files:selected,missing,bytes:selected.reduce((n,f)=>n+f.size,0)};
}

const same=(a,b)=>a?.size===b.size && a.sha256===b.sha256;
// observed, when provided, is a complete Map of measured local {size,sha256}.
export function compareResources(previous,next,{device,previousDevice=device,observed}={}) {
 const old=previous?resourcesFor(previous,previousDevice).files:[];
 const {files,missing}=resourcesFor(next,device);
 const before=new Map(old.map(f=>[f.path,f])), current=new Set(files.map(f=>f.path));
 const result={added:[],changed:[],metadata:[],unchanged:[],hashMismatch:[],missing,
  removed:old.filter(f=>!current.has(f.path)).map(f=>f.path),download:[],repair:[],keep:[]};
 for(const f of files){
  const p=f.path, prior=before.get(p);
  if(!prior) result.added.push(p);
  else if(!same(prior,f)){
   result.changed.push(p);
   if(prior.sha256!==f.sha256) result.hashMismatch.push(p);
  } else if(prior.category!==f.category || prior.background!==f.background ||
    JSON.stringify([...prior.dependencies].sort())!==JSON.stringify([...f.dependencies].sort())) result.metadata.push(p);
  else result.unchanged.push(p);
  const local=observed?observed.get(p):prior;
  if(same(local,f)) result.keep.push(p);
  else if(observed && (same(prior,f) || (local && (!prior || !same(local,prior))))) result.repair.push(p);
  else result.download.push(p);
 }
 return result;
}
