#!/usr/bin/env node
/** Verify isolated P preview art and its provenance. Pending candidates are allowed. */
import {readFile,stat,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';

const [rootArg,mainSha,artSha='none']=process.argv.slice(2);
if(!rootArg||!/^[0-9a-f]{40}$/.test(mainSha??'')||(artSha!=='none'&&!/^[0-9a-f]{40}$/.test(artSha)))throw Error('Usage: node scripts/verify-p-preview-backgrounds.mjs DIST MAIN_SHA [ART_SHA|none]');
const root=resolve(rootArg),catalogPath=join(root,'web/background-scenes.js');
const pagesSha=process.env.P_SHARED_PAGES_SHA;
if(!/^[0-9a-f]{40}$/.test(pagesSha??''))throw Error('P_SHARED_PAGES_SHA is required for shared assets');
const {BACKGROUND_GROUPS,BACKGROUND_ENTRIES,BACKGROUND_PREVIEW_STATES}=await import(pathToFileURL(catalogPath).href);
const index=JSON.parse(await readFile(join(root,'p-preview-background-index.json'),'utf8'));
const sceneCount=BACKGROUND_GROUPS.reduce((n,g)=>n+g.scenes.length,0);
if(BACKGROUND_GROUPS.length!==8||sceneCount!==59||BACKGROUND_ENTRIES.length!==73||index.mainCommit!==mainSha||index.artCommit!==artSha)throw Error('P background catalog/index mismatch');
const manifestPath=join(root,'manifest.json'),manifest=JSON.parse(await readFile(manifestPath,'utf8'));
for(const key of Object.keys(manifest))if(key.startsWith('web/assets/backgrounds/'))delete manifest[key];
const sha256=data=>createHash('sha256').update(data).digest('hex');
let available=0,pending=0,candidatePairs=0;
const filenames=new Set();
for(const entry of BACKGROUND_ENTRIES){
 if(!/^[a-z0-9-]+\.webp$/.test(entry.filename)||filenames.has(entry.filename))throw Error('Invalid or duplicate filename: '+entry.filename);
 filenames.add(entry.filename);
 const status=BACKGROUND_PREVIEW_STATES[entry.filename];
 if(!['正式素材','候選測試（未核准）','尚未製作'].includes(status))throw Error('Unknown preview status: '+entry.filename);
 if(status==='尚未製作'){pending++;continue;}
 for(const direction of ['desktop','mobile']){
  const relativePath='web/assets/backgrounds/'+direction+'/'+entry.filename;
  const full=join(root,relativePath);
  let bytes,manifestKey=relativePath;
  if(status==='正式素材'){
   const mainBlob=execFileSync('git',['rev-parse',mainSha+':'+relativePath],{encoding:'utf8'}).trim();
   const pagesBlob=execFileSync('git',['rev-parse',pagesSha+':preview/'+relativePath],{encoding:'utf8'}).trim();
   if(mainBlob!==pagesBlob)throw Error('Main/V1 shared asset mismatch: '+relativePath);
   bytes=execFileSync('git',['show',pagesSha+':preview/'+relativePath],{maxBuffer:8*1024*1024});
   manifestKey='../preview/'+relativePath;
  }else{
   const size=await stat(full).catch(()=>null);
   if(!size?.isFile()||size.size===0)throw Error('Missing or empty candidate image: '+relativePath);
   bytes=await readFile(full);
  }
  if(bytes.subarray(0,4).toString('ascii')!=='RIFF'||bytes.subarray(8,12).toString('ascii')!=='WEBP')throw Error('Not WebP: '+relativePath);
  manifest[manifestKey]=sha256(bytes);
 }
 available++;
 if(status==='候選測試（未核准）')candidatePairs++;
}
if(index.sharedPagesCommit!==pagesSha||index.sharedBackgroundPairs!==available-candidatePairs||pending+candidatePairs+index.officialPCount!==32||candidatePairs!==index.availableCandidatePairs)throw Error('Candidate count mismatch');
manifest['web/background-scenes.js']=sha256(await readFile(catalogPath));
for(const f of ['index.html','web/p-background-preview.css','web/background-preview.js'])manifest[f]=sha256(await readFile(join(root,f)));
const report={pPreview:true,scope:'background-art-qa-only',groups:BACKGROUND_GROUPS.length,scenes:sceneCount,pCommit:process.env.P_PREVIEW_COMMIT??null,mainCommit:mainSha,artCommit:artSha,sharedPagesCommit:pagesSha,sharedBackgroundPairs:available-candidatePairs,sceneVersions:BACKGROUND_ENTRIES.length,availableScenePairs:available,pendingScenePairs:pending,candidateScenePairs:candidatePairs};
const reportText=JSON.stringify(report,null,2)+'\n';
await writeFile(join(root,'p-preview-background-source.json'),reportText);
manifest['p-preview-background-source.json']=sha256(reportText);
manifest['p-preview-background-index.json']=sha256(await readFile(join(root,'p-preview-background-index.json')));
await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
console.log('PASS P preview art: '+available+' ready scene pairs, '+pending+' pending, '+candidatePairs+' candidates / main '+mainSha+' / art '+artSha);
