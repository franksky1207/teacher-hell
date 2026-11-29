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
const historicUnverifiable=blocked.filter(x=>x.reason?.startsWith('historical Git blob unavailable')||x.reason==='invalid original SHA'||x.reason==='story absent');
const editorialRevisions=blocked.filter(x=>x.reason==='historical text differs outside numeric result lines');
const checkedEvidence=results.filter(x=>x.status==='numeric-only'||x.status==='unchanged');
// Project-owner acceptance is a new version-scoped signoff, not a rewrite of old evidence.
const acceptance=JSON.parse(fs.readFileSync('docs/t648-owner-acceptance-20261129.json','utf8'));
if(acceptance.schemaVersion!==1||acceptance.scope!=='T648'||acceptance.decision!=='approved'||acceptance.reviewBasis!=='project-owner-user-confirmation'||acceptance.independentReviewerReapprovalClaimed!==false)throw Error('Invalid T648 owner acceptance');
if(!/^[a-f0-9]{40}$/.test(acceptance.sourceCommit))throw Error('Invalid accepted source commit');
const tDirs=Object.entries(acceptance.tDirectories??{});
if(tDirs.length!==6)throw Error('Owner acceptance requires exactly six semester directories');
for(const [name,expected] of tDirs){
 if(!/^T[1-6]-/.test(name)||!/^[a-f0-9]{40}$/.test(expected))throw Error('Invalid semester acceptance entry '+name);
 const got=execFileSync('git',['rev-parse','HEAD:content/events-v1/T/'+name],{encoding:'utf8'}).trim();
 if(got!==expected)throw Error('T648 manuscript changed after owner acceptance: '+name);
 const source=execFileSync('git',['rev-parse',acceptance.sourceCommit+':content/events-v1/T/'+name],{encoding:'utf8'}).trim();
 if(source!==expected)throw Error('Accepted source commit mismatch: '+name);
}
if(acceptance.historicalEvidenceFiles!==results.length||acceptance.historicalEvidenceWithEditorialChanges!==editorialRevisions.length)throw Error('Evidence inventory changed after owner acceptance');

const currentSourceCommit=process.env.GITHUB_SHA??null;
const currentSourceBranch=process.env.GITHUB_REF_NAME??null;
const summary={stories:stories.size,results:stories.size*8,legacyEvidenceFiles:results.length,evidenceStoryCount:new Set(results.map(x=>x.storyId)).size,unchanged:results.filter(x=>x.status==='unchanged').length,numericOnly:results.filter(x=>x.status==='numeric-only').length,blocked:blocked.length,editorialRevisionEvidence:editorialRevisions.length,historicalSourceErrors:historicUnverifiable.length,currentSourceCommit,currentSourceBranch,currentMechanicalReviewCompleted:true,historicalHumanApprovalsRenewed:0,currentProjectOwnerAcceptance:'approved',currentProjectOwnerAcceptanceDate:acceptance.reviewDate,currentAcceptanceSourceCommit:acceptance.sourceCommit,scope:'T648 only',historicalEvidenceUntouched:true,isHumanReapproval:false};
const manuscripts=[...stories].map(([storyId,v])=>({storyId,path:v.path,currentSourceBlobSha:v.sha})).sort((a,b)=>a.storyId.localeCompare(b.storyId));
fs.mkdirSync('work',{recursive:true});
fs.writeFileSync('work/t648-supplemental-evidence.json',JSON.stringify({schemaVersion:1,description:'Current-version project-owner signoff and mechanical verification; historical third-party approvals remain unchanged',summary,currentOwnerAcceptance:{...acceptance,verifiedSemesters:tDirs.length},manuscripts,evidence:results},null,2)+'\n');
console.log(JSON.stringify(summary,null,2));
for(const x of blocked.slice(0,12))console.log('HISTORICAL_REVIEW_REQUIRED',JSON.stringify(x));
if(stories.size!==648||results.length!==300||historicUnverifiable.length)process.exitCode=1;
