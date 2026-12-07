#!/usr/bin/env node
/** P-only catalog and candidate materialization from fixed Git commits. */
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {parseRoster,mergeCatalog,entriesFor,imagePath,dimensions,statuses,labelFor} from './p-preview-catalog.mjs';
const [out,mainSha,artSha='none']=process.argv.slice(2);
const pSha=process.env.V1_PREVIEW_COMMIT??process.env.P_PREVIEW_COMMIT, pagesSha=process.env.P_SHARED_PAGES_SHA;
const hex=x=>/^[a-f0-9]{40}$/.test(x??'');
if(!out||![mainSha,pSha,pagesSha].every(hex)||artSha!=='none'&&!hex(artSha))throw Error('Expected DIST, MAIN_SHA, ART_SHA and pinned V1_PREVIEW_COMMIT/P_SHARED_PAGES_SHA');
const git=(...args)=>execFileSync('git',args,{maxBuffer:32*1024*1024});
const read=(id,p)=>git('show',id+':'+p);
const dir=resolve(out);
const source=await import(pathToFileURL(join(dir,'web/background-scenes.js')).href);
const roster=parseRoster(read(pSha,'docs/story-production-v1/P背景素材-候選名冊.md').toString());
const groups=mergeCatalog(source.BACKGROUND_GROUPS,roster);
const formal=new Set(source.BACKGROUND_ENTRIES.map(e=>e.filename));
if(formal.size!==source.BACKGROUND_ENTRIES.length)throw Error('Duplicate main version filename');
const artTree=new Set(artSha==='none'?[]:git('ls-tree','-rz','--name-only',artSha).toString().split('\0'));
const artGroups=new Map();
for(const [batch,first,last] of [['p2',33,41],['p34',42,50],['p5',51,67]]){
 const progressPath='docs/art/p-backgrounds/'+batch+'-progress.json';
 if(!artTree.has(progressPath))continue;
 const {groups:records}=JSON.parse(read(artSha,progressPath));
 if(!Array.isArray(records))throw Error('Invalid art progress: '+batch);
 for(const group of records){
  const f=group.id+'-'+group.variant+'.webp';
  const row=roster.find(r=>r.filename===f&&r.number>=first&&r.number<=last);
  const recordPath='docs/art/p-backgrounds/';
  const recordName=batch==='p2'?/^p2-[a-z0-9-]+\.json$/:batch==='p34'?/^p[34]-n0[1-7]-[a-z0-9-]+\.json$/:/^p5-(?:5[1-9]|6[0-7])-[a-z0-9-]+\.json$/;
  if(artGroups.has(f)||!row||typeof group.record!=='string'||!group.record.startsWith(recordPath)||
    !recordName.test(group.record.slice(recordPath.length)))throw Error('Invalid art evidence registration: '+f);
  if(batch!=='p2'&&!((group.status==='uploaded_verified_pending_user_review'&&group.userApproval==='pending')||
    (group.status==='user_approved'&&group.userApproval==='approved')))
   throw Error('Invalid '+batch+' art review status: '+f);
  if(batch==='p5'&&(group.number!==row.number||group.category!==row.group||
    group.record!==recordPath+'p5-'+row.number+'-'+row.id+'-'+row.variant+'.json'))
   throw Error('P5 record does not match the named roster entry: '+f);
  artGroups.set(f,group);
 }
}
const states={},available=[],approved=[],candidateProof={};
const sha256=b=>createHash('sha256').update(b).digest('hex');
let officialPCount=0;
for(const entry of entriesFor(groups)){
 const filename=entry.filename;
 if(formal.has(filename)){states[filename]=statuses.formal;if(roster.some(r=>r.filename===filename))officialPCount++;continue;}
 const dirs=Object.keys(dimensions);
 const paths=dirs.map(d=>imagePath(d,filename));
 const hits=paths.filter(p=>artTree.has(p)).length;
 if(hits===1)throw Error('Incomplete art pair: '+filename);
 const a=artGroups.get(filename);
 if(!hits){if(a)throw Error('Recorded art pair missing: '+filename);states[filename]=statuses.pending;continue;}
 if(!a&&roster.some(r=>r.filename===filename&&r.number>=33))throw Error('Missing technical evidence for candidate: '+filename);
 const evidence=a?JSON.parse(read(artSha,a.record)):null;
 if(evidence&&(evidence.id+'-'+evidence.variant+'.webp'!==filename||!hex(evidence.assetCommit)||a.assetCommit!==evidence.assetCommit||a.status!==evidence.status))throw Error('Art approval or version conflict: '+filename);
 if(a?.number>=51&&(evidence?.batch!=='p5'||evidence.number!==a.number||evidence.category!==a.category||evidence.userApproval!==a.userApproval))throw Error('Invalid P5 art evidence: '+filename);
 const userApproved=evidence?.status==='user_approved'&&evidence?.userApproval==='approved'&&a?.userApproval==='approved';
 if(a?.status==='user_approved'&&!userApproved)throw Error('Inconsistent art approval: '+filename);
 for(const [i,path] of paths.entries()){
  const bytes=read(artSha,path),sha=sha256(bytes);
  if(evidence){
   const f=evidence.files[dirs[i]],[w,h]=dimensions[dirs[i]];
   if((evidence.batch==='p34'||evidence.batch==='p5')&&(!f||f.assetCommit!==evidence.assetCommit||
     sha256(read(evidence.assetCommit,path))!==sha||f.remoteReadback!=='byte_sha256_and_decode_match'))
      throw Error('Candidate diverges from its fixed source: '+path);
   if(!f||f.path!==path||f.width!==w||f.height!==h||f.mode!=='RGB'||f.format.toLowerCase()!=='webp'||f.bytes!==bytes.length||f.sha256!==sha||f.remoteSHA256!==sha||f.decoded!==true)throw Error('Art verification record mismatch: '+path);
  }
  candidateProof[path]=sha;
  await mkdir(dirname(join(dir,path)),{recursive:true});await writeFile(join(dir,path),bytes,{flag:'wx'});
 }
 states[filename]=userApproved?statuses.approved:statuses.candidate;
 available.push(filename);if(userApproved)approved.push(filename);
}
const variantLabels={...source.BACKGROUND_VARIANT_LABELS,winter:'冬季'};
const cache=[mainSha.slice(0,12),artSha.slice(0,12)];
await writeFile(join(dir,'web/background-scenes.js'),[
 '// Generated for P background preview, not the production AVG.',
 'export const BACKGROUND_GROUPS=Object.freeze('+JSON.stringify(groups)+');',
 'export const BACKGROUND_VARIANT_LABELS=Object.freeze('+JSON.stringify(variantLabels)+');',
 'export const BACKGROUND_ENTRIES=Object.freeze(('+entriesFor.toString()+')(BACKGROUND_GROUPS));',
 'export const BACKGROUND_PREVIEW_STATES=Object.freeze('+JSON.stringify(states)+');',
 'export const backgroundVariantLabel=entry=>('+labelFor.toString()+')(entry,BACKGROUND_VARIANT_LABELS);',
 "export function backgroundUrl(entry,orientation,baseUrl){const formal=BACKGROUND_PREVIEW_STATES[entry.filename]==='正式素材';const u=new URL((formal?'../preview/':'./')+'web/assets/backgrounds/'+(orientation==='mobile'?'mobile':'desktop')+'/'+entry.filename,baseUrl);u.searchParams.set('v',("+JSON.stringify(cache)+")[formal?0:1]);return u.href;}",
 ''
].join('\n'));
const index={pPreview:true,mainCommit:mainSha,artCommit:artSha,pCommit:pSha,sharedPagesCommit:pagesSha,
 pCandidateCount:roster.length,officialPCount,sharedBackgroundPairs:formal.size,availableCandidatePairs:available.length,
 availableCandidateFilenames:available,approvedCandidateFilenames:approved,candidateProof};
await writeFile(join(dir,'p-preview-background-index.json'),JSON.stringify(index,null,2)+'\n');
