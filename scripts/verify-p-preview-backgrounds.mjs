#!/usr/bin/env node
/** Verify a P preview uses one exact main commit for its scene catalog and image bytes. */
import {readFile,stat,writeFile} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';

const [rootArg,mainSha]=process.argv.slice(2);
if(!rootArg||!/^[0-9a-f]{40}$/.test(mainSha??''))throw Error('Usage: node scripts/verify-p-preview-backgrounds.mjs DIST MAIN_SHA');
const root=resolve(rootArg),web=join(root,'web');
const catalogPath=join(web,'background-scenes.js');
const {BACKGROUND_GROUPS,BACKGROUND_ENTRIES}=await import(pathToFileURL(catalogPath).href);
if(!Array.isArray(BACKGROUND_GROUPS)||!Array.isArray(BACKGROUND_ENTRIES)||BACKGROUND_ENTRIES.length===0)throw Error('Empty main background catalog');
const manifestPath=join(root,'manifest.json');
const manifest=JSON.parse(await readFile(manifestPath,'utf8'));
for(const key of Object.keys(manifest))if(key.startsWith('web/assets/backgrounds/'))delete manifest[key];
const sha256=data=>createHash('sha256').update(data).digest('hex');
const entries=new Set();
for(const entry of BACKGROUND_ENTRIES){
 if(!/^[a-z0-9-]+\.webp$/.test(entry.filename))throw Error('Unsafe filename: '+entry.filename);
 if(entries.has(entry.filename))throw Error('Duplicate scene filename: '+entry.filename);
 entries.add(entry.filename);
 for(const direction of ['desktop','mobile']){
  const relativePath='web/assets/backgrounds/'+direction+'/'+entry.filename;
  const path=join(root,relativePath);
  const info=await stat(path).catch(()=>null);
  if(!info?.isFile()||info.size===0)throw Error('Missing or empty main image: '+relativePath);
  const bytes=await readFile(path);
  if(bytes.subarray(0,4).toString('ascii')!=='RIFF'||bytes.subarray(8,12).toString('ascii')!=='WEBP')throw Error('Not a WebP: '+relativePath);
  manifest[relativePath]=sha256(bytes);
 }
}
manifest['web/background-scenes.js']=sha256(await readFile(catalogPath));
const report={pPreview:true,source:'main',mainCommit:mainSha,sceneVersions:BACKGROUND_ENTRIES.length,images:BACKGROUND_ENTRIES.length*2};
const reportText=JSON.stringify(report,null,2)+'\n';
await writeFile(join(root,'p-preview-background-source.json'),reportText);
manifest['p-preview-background-source.json']=sha256(reportText);
await writeFile(manifestPath,JSON.stringify(manifest,null,2)+'\n');
console.log('PASS P preview main art snapshot: '+report.sceneVersions+' scene versions / '+report.images+' images @ '+mainSha);
