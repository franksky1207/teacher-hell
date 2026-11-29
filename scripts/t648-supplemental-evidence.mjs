#!/usr/bin/env node
// The historic signed JSON files are never rewritten. This is a separate mechanical audit.
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import {execFileSync} from 'node:child_process';
const root='content/events-v1/T',stories=new Map(),evidences=[];
const blobSha=raw=>crypto.createHash('sha1').update('blob '+raw.length+'\0').update(raw).digest('hex');
const normalize=s=>s.replace(/(^- \*\*合法底層增減\*\*：)[^\r\n]*/gm,'$1__NUMERIC_ONLY__');
function walk(dir){
 for(const item of fs.readdirSync(dir,{withFileTypes:true})){
  const p=path.join(dir,item.name);
  if(item.isDirectory()){walk(p);continue;}
  const id=item.name.match(/^(T[1-6]-\d{3})\.md$/)?.[1];
  if(id){
   if(stories.has(id))throw Error('duplicate story '+id);
   const raw=fs.readFileSync(p);
   stories.set(id,{path:p,sha:blobSha(raw),raw});
  }
  if(item.name.endsWith('.json')&&item.name.startsWith('T')){
   let j;try{j=JSON.parse(fs.readFileSync(p,'utf8'));}catch{continue;}
   if(typeof j.sourceBlobSha==='string')
    evidences.push({storyId:item.name.match(/T[1-6]-\d{3}/)?.[0],path:p,oldSha:j.sourceBlobSha});
  }
 }
}
walk(root);
const results=[];
for(const e of evidences){
 const current=stories.get(e.storyId);
 let status='blocked',reason=null;
 if(!current)reason='story absent';
 else if(!/^[a-f0-9]{40}$/.test(e.oldSha))reason='invalid original SHA';
 else {
  try{
   const original=execFileSync('git',['cat-file','blob',e.oldSha],{maxBuffer:8*1024*1024});
   if(blobSha(original)!==e.oldSha)throw Error('Git blob hash mismatch');
   const oldText=original.toString('utf8'),newText=current.raw.toString('utf8');
   const count=s=>[...s.matchAll(/^- \*\*合法底層增減\*\*：[^\r\n]*/gm)].length;
   if(normalize(oldText)!==normalize(newText))reason='historical text differs outside numeric result lines';
   else if(count(oldText)!==8||count(newText)!==8)reason='numeric result-line count is not eight';
   else status=e.oldSha===current.sha?'unchanged':'numeric-only';
  }catch(err){reason='historical Git blob unavailable: '+String(err.message).slice(0,180);}
 }
 results.push({storyId:e.storyId,historicalEvidencePath:e.path,historicalSourceBlobSha:e.oldSha,currentSourceBlobSha:current?.sha??null,status,reason});
}
const blocked=results.filter(x=>x.status==='blocked');
const summary={stories:stories.size,results:stories.size*8,legacyEvidenceFiles:results.length,evidenceStoryCount:new Set(results.map(x=>x.storyId)).size,unchanged:results.filter(x=>x.status==='unchanged').length,numericOnly:results.filter(x=>x.status==='numeric-only').length,blocked:blocked.length,scope:'T648 only',historicalEvidenceUntouched:true,isHumanReapproval:false};
const manuscripts=[...stories].map(([storyId,v])=>({storyId,path:v.path,currentSourceBlobSha:v.sha})).sort((a,b)=>a.storyId.localeCompare(b.storyId));
fs.mkdirSync('work',{recursive:true});
fs.writeFileSync('work/t648-supplemental-evidence.json',JSON.stringify({schemaVersion:1,description:'Mechanical comparison of historical source blobs to current T manuscripts; not new independent human approval',summary,manuscripts,evidence:results},null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
for(const x of blocked.slice(0,25))console.error('BLOCKED',JSON.stringify(x));
if(stories.size!==648||results.length!==300||blocked.length)process.exitCode=1;
