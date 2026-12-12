import {pNarrationPaths} from './player-dependencies.mjs';
/** Assemble only a localhost/isolated Pages candidate. Never writes Git or deploys. */
import {createHash} from 'node:crypto';
import {cp,link,lstat,mkdir,readFile,readdir,writeFile} from 'node:fs/promises';
import {basename,dirname,join,resolve,relative,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {prepareV1P,writeV1PData} from './p-event-stage-a/v1-release.mjs';
import {verifyThreePageReferences} from './three-page-release.mjs';

const root=fileURLToPath(new URL('../',import.meta.url));
const hash=b=>createHash('sha256').update(b).digest('hex');
const need=(ok,msg)=>{if(!ok)throw Error('Three-page isolated candidate: '+msg);};
const readJSON=async p=>JSON.parse(await readFile(p,'utf8'));
function workPath(p){
 need(typeof p==='string'&&/^work\/[^/.][^\\]*$/.test(p)&&!p.split('/').some(s=>s==='.'||s==='..'||s===''),'expected a work/ path');
 const p2=resolve(root,p);need(relative(root,p2).split(sep)[0]==='work','unsafe paths');return p2;
}
async function mkdirFor(p){await mkdir(dirname(p),{recursive:true});}
async function patternFile(from,to,old,next){
 const s=await readFile(from,'utf8');
 need(s.split(old).length===2,'expected a single adapter anchor in '+from);
 await mkdirFor(to);await writeFile(to,s.replace(old,next),{flag:'wx'});
}
async function hardlinkTree(src,dest,skip=()=>false,path=''){
 await mkdir(dest,{recursive:true});
 for(const e of await readdir(src,{withFileTypes:true})){
  const rel=path+e.name;if(skip(rel))continue;
  const a=join(src,e.name),b=join(dest,e.name);
  if(e.isDirectory())await hardlinkTree(a,b,skip,rel+'/');
  else{
   need(e.isFile(),'non-regular input '+a);
   try{await link(a,b);}catch(err){if(err.code!=='EXDEV')throw err;await cp(a,b,{errorOnExist:true,force:false});}
  }
 }
}

export function candidatePageEntry(page,releaseId,entry){
 need(['preview','stories','studio'].includes(page)&&/^[a-f0-9]{64}$/.test(releaseId)&&/^\.\.?\/[a-zA-Z0-9./-]+\.js$/.test(entry),'invalid entry');
 // Compare bytes from the URLs the reader and studio actually use, not just
 // labels. Game/story loading also performs its own per-story SHA checks.
 const releasePath=page==='studio'?'../studio/release.json':'./release.json';
 return `const load=async p=>{const r=await fetch(new URL(p,document.baseURI),{cache:'no-store'});if(!r.ok)throw Error(p+' '+r.status);return r;};
const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(v=>v.toString(16).padStart(2,'0')).join('');
try{
 if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname))throw Error('隔離候選版不得在公開站啟用');
 const meta=await(await load(${JSON.stringify(releasePath)})).json();
 const common=await load('../three-page-release.json').then(r=>r.arrayBuffer());
 if(meta.releaseId!==${JSON.stringify(releaseId)}||meta.page!==${JSON.stringify(page)}||meta.commonSHA256!==await hex(common))throw Error('頁面發布版本不符');
 const r=JSON.parse(new TextDecoder().decode(common));
 if(r.releaseId!==meta.releaseId||r.sourceCommit!==meta.sourceCommit)throw Error('共用正式來源版本不符');
 const loads=[['../stories/data/index.json',r.tgIndexSHA256],['../stories/p-data/index.json',r.pIndexSHA256]];
 for(const [p,h] of loads)if(await hex(await (await load(p)).arrayBuffer())!==h)throw Error('索引與共用來源不符 '+p);
 document.documentElement.dataset.releaseId=r.releaseId;
 await import(new URL(${JSON.stringify(entry)},document.baseURI).href);
}catch(e){document.documentElement.dataset.releaseError='true';const target=document.getElementById('app')??document.body;target.textContent='候選版本驗證未通過：'+e.message;}
`;
}
// Engineering smoke fixtures and asset documentation stay in the local build only.
const localOnly=new Set(['health.html','health.css','health.js','assets/README.md']);
export function skipWebCopy(path){
 return basename(path)==='.gitkeep'||localOnly.has(path)||['index.html','studio.html','game.js','studio.js','progress-worker.js'].includes(path);
}

export async function assembleThreePageCandidate(dataDir,output){
 const a=workPath(dataDir), b=workPath(output);
 need(!(await lstat(b).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;})),'destination already exists');
 const contract=await readJSON(join(a,'source-contract.json'));
 const receipt=await readJSON(join(a,'candidate-receipt.json'));
 need(contract.schema==='teacher-hell-three-page-source/1'&&receipt.status==='candidate-data-only'&&receipt.releaseId===contract.releaseId,'source receipt mismatch');
 const expected=new Map(contract.stories.map(r=>[r.id,r]));
 need(expected.size===3018,'canonical sources missing');
 const p=await prepareV1P({sourceCommit:contract.sourceCommit,categories:['P1','P2','P3','P4','P5','P6']});
 need(p.manifest.stories.length===618&&p.manifest.stories.every(r=>expected.get(r.id)?.sha256===r.sha256),'P release differs from canonical P source');
 const preview=join(b,'preview'),stories=join(b,'stories'),studio=join(b,'studio');
 await hardlinkTree(join(root,'src'),join(preview,'src'));
 await hardlinkTree(join(root,'web'),join(preview,'web'),skipWebCopy);
 await hardlinkTree(join(root,'story-reader'),stories,r=>r==='index.html'||r==='reader-core.js');
 await hardlinkTree(join(a,'tg-reader'),join(stories,'data'));
 await writeV1PData(p,join(stories,'p-data'));
 for(const r of expected.values()){
  const from=join(root,r.path),to=join(preview,r.path);
  need(hash(await readFile(from))===r.sha256,'candidate content drift '+r.id);
  await mkdirFor(to);await link(from,to);
 }
 for(const s of pNarrationPaths){
  const to=join(preview,s);
  await mkdirFor(to);await link(join(root,s),to);
 }
 // Candidate namespace is stable across tabs/workers and does not touch
 // legacy preview saves. Do not export this candidate as a live page.
 for(const f of ['game.js','progress-worker.js']){
  const txt=await readFile(join(root,'web',f),'utf8');
  need(txt.split("testId:'preview-no-events'").length===2,'preview save namespace anchor moved');
  await writeFile(join(preview,'web',f),txt.replace("testId:'preview-no-events'","testId:'three-page-formal-candidate-v1'"),{flag:'wx'});
 }
 const fallback=`  catch(error){
   if(avgPreview.isolated||!localPreview)throw error;
   const hosted=new URL('data/',hostedStoryReaderUrl);
   avgPreview.index=await loadStoryIndex(hosted);avgPreview.base=hosted;
  }`;
 await patternFile(join(root,'web/studio.js'),join(preview,'web/studio.js'),fallback,'  catch(error){throw error;}');
 await patternFile(join(root,'story-reader/reader-core.js'),join(stories,'reader-core.js'),
  '../src/runtime/story-text.js','../preview/src/runtime/story-text.js');
 await writeFile(join(stories,'p-story-library.js'),"export * from '../preview/web/p-story-library.js';\n",{flag:'wx'});
 const common={schema:'teacher-hell-three-page-isolated/1',status:'isolated-candidate-do-not-publish',releaseId:contract.releaseId,sourceCommit:contract.sourceCommit,
  fingerprints:contract.fingerprints,tgIndexSHA256:hash(await readFile(join(stories,'data/index.json'))),
  pIndexSHA256:hash(await readFile(join(stories,'p-data/index.json'))),pReleaseId:p.manifest.releaseId,
  backgrounds:p.info,sourceContractSHA256:hash(await readFile(join(a,'source-contract.json')))};
 const commonText=JSON.stringify(common,null,2)+'\n',commonSHA256=hash(commonText);
 await writeFile(join(b,'three-page-release.json'),commonText,{flag:'wx'});
 await link(join(a,'source-contract.json'),join(b,'source-contract.json'));
 // The existing studio polls this preview endpoint for the runtime version.
 await writeFile(join(preview,'preview-release.json'),JSON.stringify({
  sourceCommit:contract.sourceCommit,sourceBranch:'isolated-candidate',previewVersion:contract.releaseId.slice(0,12),
  releaseId:contract.releaseId,canonicalBackgroundRelease:p.info,pRelease:{sourceCommit:contract.sourceCommit,releaseId:p.manifest.releaseId,count:618},
 },null,2)+'\n',{flag:'wx'});
 const r=[];
 for(const [page,folder,template,entry] of [
  ['preview',preview,'web/index.html','./web/game.js'],
  ['stories',stories,'story-reader/index.html','./reader.js'],
  ['studio',studio,'web/studio.html','./web/studio.js']]){
  await mkdir(folder,{recursive:true});
  const meta={page,releaseId:contract.releaseId,sourceCommit:contract.sourceCommit,fingerprints:contract.fingerprints,commonSHA256};
  await writeFile(join(folder,'release.json'),JSON.stringify(meta,null,2)+'\n',{flag:'wx'});
  const gate=page==='studio'?'../studio/candidate-entry.js':'./candidate-entry.js';
  await patternFile(join(root,template),join(folder,'index.html'),`src="${entry}"`,`src="${gate}"`);
  await writeFile(join(folder,'candidate-entry.js'),candidatePageEntry(page,contract.releaseId,entry),{flag:'wx'});
  r.push(meta);
 }
 verifyThreePageReferences(contract,r);
 return {status:common.status,counts:contract.counts,releaseId:contract.releaseId,commonSHA256,pReleaseId:p.manifest.releaseId};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [data,output,...rest]=process.argv.slice(2);
 need(data&&output&&!rest.length,'usage: node scripts/assemble-three-page-candidate.mjs work/INPUTS work/NEW_CANDIDATE');
 console.log(JSON.stringify(await assembleThreePageCandidate(data,output),null,2));
}
