#!/usr/bin/env node
/** Validate pinned assets and produce the exact, background-only Pages manifest. */
import {readFile,readdir,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';
import {parseRoster,entriesFor,imagePath,dimensions,statuses} from './p-preview-catalog.mjs';
const [out,mainSha,artSha='none']=process.argv.slice(2);
const pagesSha=process.env.P_SHARED_PAGES_SHA,pSha=process.env.V1_PREVIEW_COMMIT??process.env.P_PREVIEW_COMMIT;
if(!out||![mainSha,pagesSha,pSha].every(v=>/^[a-f0-9]{40}$/.test(v??''))||(artSha!=='none'&&!/^[a-f0-9]{40}$/.test(artSha)))throw Error('Missing fixed P, main, art or baseline Pages source');
const root=resolve(out);
const git=(...args)=>execFileSync('git',args,{maxBuffer:32*1024*1024});
const tree=(ref,prefix)=>new Map(git('ls-tree','-rz',ref,'--',prefix).toString().split('\0').filter(Boolean).map(line=>{
 const [meta,p]=line.split('\t');return [p,meta.split(' ')[2]];
}));
const named=['index.html','web/p-background-preview.css','web/background-preview.js','web/background-scenes.js','p-preview-background-index.json','manifest.json'];
const {BACKGROUND_GROUPS:groups,BACKGROUND_ENTRIES:entries,BACKGROUND_PREVIEW_STATES:states,backgroundVariantLabel,backgroundUrl}=await import(pathToFileURL(join(root,'web/background-scenes.js')).href);
const index=JSON.parse(await readFile(join(root,'p-preview-background-index.json'),'utf8'));
const roster=parseRoster(git('show',pSha+':docs/story-production-v1/P背景素材-候選名冊.md').toString());
if(!isDeepStrictEqual(entries,entriesFor(groups))||!isDeepStrictEqual([index.mainCommit,index.artCommit,index.sharedPagesCommit,index.pCommit,index.pCandidateCount],[mainSha,artSha,pagesSha,pSha,roster.length]))throw Error('Preview catalog/index source mismatch');
if(groups.length!==8||new Set(entries.map(e=>e.filename)).size!==entries.length)throw Error('Invalid group count or duplicate entry');
for(const r of roster)if(!entries.some(e=>e.filename===r.filename&&e.scene===r.id&&e.group===r.group))throw Error('Roster entry missing: '+r.filename);
const main=tree(mainSha,'web/assets/backgrounds'),pages=tree(pagesSha,'preview/web/assets/backgrounds');
const candidates=new Set(),approved=new Set(),manifest={},complete=[],proof=new Set();
const sha256=b=>createHash('sha256').update(b).digest('hex');
const formalFiles=new Set();
let shared=0,pending=0,officialPCount=0;
const allowed=new Set(named);
const decodeChecks=[];
for(const e of entries){
 const state=states[e.filename];
 if(!Object.values(statuses).includes(state)||(!e.seasonal&&e.variant==='winter'))throw Error('Invalid preview entry: '+e.filename);
 const expectedLabel=e.variant==='winter'?'冬季':e.variant==='day'&&e.seasonal?'夏季':e.variant==='day'?'白天':null;
 if(expectedLabel&&backgroundVariantLabel(e)!==expectedLabel)throw Error('Wrong season label: '+e.filename);
 const dirs=Object.keys(dimensions),paths=dirs.map(d=>imagePath(d,e.filename));
 if(state===statuses.pending){if(!roster.some(r=>r.filename===e.filename)||paths.some(p=>main.has(p)))throw Error('Incorrect pending version');pending++;continue;}
 if(state===statuses.formal){shared++;if(roster.some(r=>r.filename===e.filename))officialPCount++;}
 else {candidates.add(e.filename);if(state===statuses.approved)approved.add(e.filename);}
 for(const [i,p] of paths.entries()){
  const dir=dirs[i],[w,h]=dimensions[dir];
  let bytes,key;
  if(state===statuses.formal){
   const b=main.get(p);
   if(!b||b!==pages.get('preview/'+p))throw Error('Main/V1 shared asset mismatch: '+p);
   formalFiles.add(p);
   bytes=git('cat-file','blob',b);key='../preview/'+p;
   // Store only byte-metadata for shared assets, not a duplicate background inside the deliverable.
  }else{
   if(main.has(p))throw Error('Art must never override main: '+p);
   bytes=await readFile(join(root,p));key=p;allowed.add(p);proof.add(p);
   if(sha256(bytes)!==index.candidateProof[p])throw Error('Candidate proof differs: '+p);
  }
  if(bytes.subarray(0,4).toString()!=='RIFF'||bytes.subarray(8,12).toString()!=='WEBP')throw Error('Not WebP: '+p);
  const practice=backgroundUrl(e,dir,'https://example.test/teacher-hell/preview-p/');
  if(new URL(practice).pathname!=='/teacher-hell/'+(state===statuses.formal?'preview/':'preview-p/')+p)throw Error('Incorrect asset source URL: '+p);
  decodeChecks.push({key,p,w,h,oid:state===statuses.formal?main.get(p):null});
  manifest[key]=sha256(bytes);
 }
 complete.push(e.filename);
}
if([...main.keys()].filter(p=>/^web\/assets\/backgrounds\/(desktop|mobile)\/[^/]+\.webp$/.test(p)&&!formalFiles.has(p)).length)throw Error('An existing main background would disappear');
if(index.sharedBackgroundPairs!==shared||index.officialPCount!==officialPCount||index.availableCandidatePairs!==candidates.size||
 !isDeepStrictEqual(index.availableCandidateFilenames,[...candidates])||!isDeepStrictEqual(index.approvedCandidateFilenames,[...approved])||
 Object.keys(index.candidateProof).some(p=>!proof.has(p)))throw Error('Incorrect source totals');
if(process.env.P_REQUIRE_COMPLETE==='1'&&pending)throw Error('Complete publication required, but '+pending+' scene versions still missing');
async function list(rel=''){
 const paths=[];
 for(const item of await readdir(join(root,rel),{withFileTypes:true})){
  const p=rel+item.name;
  if(item.isDirectory())paths.push(...await list(p+'/'));else if(item.isFile())paths.push(p);else throw Error('Unexpected non-file: '+p);
 }
 return paths;
}
const actual=await list();
if(actual.some(p=>!allowed.has(p))||actual.length!==allowed.size)throw Error('Unexpected or missing background-only deployment files');
const fullDecode=`
import io,json,subprocess,sys
from pathlib import Path
from PIL import Image
root=Path(sys.argv[1]); files=json.load(sys.stdin)
for f in files:
    data=(subprocess.check_output(['git','cat-file','blob',f['oid']]) if f['oid'] else (root/f['p']).read_bytes())
    with Image.open(io.BytesIO(data)) as im:
        im.load()
        if (im.format,im.mode,im.size)!=('WEBP','RGB',(f['w'],f['h'])):
            raise ValueError(f['key']+' wrong format/opacity/size: '+str((im.format,im.mode,im.size)))
print(len(files))
`;
if(Number(execFileSync('python3',['-c',fullDecode,root],{input:JSON.stringify(decodeChecks),encoding:'utf8'}))!==decodeChecks.length)throw Error('Incomplete image decoding');
for(const f of named.filter(f=>f!=='manifest.json'))manifest[f]=sha256(await readFile(join(root,f)));
const report={pPreview:true,scope:'background-art-qa-only',groups:groups.length,scenes:new Set(entries.map(e=>e.scene)).size,
 sceneVersions:entries.length,availableScenePairs:complete.length,imagesDecoded:decodeChecks.length,sharedBackgroundPairs:shared,localCandidatePairs:candidates.size,
 approvedCandidatePairs:approved.size,pendingScenePairs:pending,seasonalScenes:[...new Set(entries.filter(e=>e.seasonal).map(e=>e.scene))],pCommit:pSha,mainCommit:mainSha,artCommit:artSha,sharedPagesCommit:pagesSha};
const reportText=JSON.stringify(report,null,2)+'\n';
await writeFile(join(root,'p-preview-background-source.json'),reportText);
manifest['p-preview-background-source.json']=sha256(reportText);
await writeFile(join(root,'manifest.json'),JSON.stringify(manifest,null,2)+'\n');
console.log(JSON.stringify(report));
