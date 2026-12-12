/** Assemble an additive /notebook-preview/ Pages overlay. Never writes Pages or player data. */
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {dirname,posix,resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {parse} from 'acorn';

const root=fileURLToPath(new URL('../',import.meta.url));
const [output,pagesRef,sourceRef]=process.argv.slice(2);
if(!output||!/^[a-f0-9]{40}$/.test(pagesRef??'')||!/^[a-f0-9]{40}$/.test(sourceRef??''))throw Error('Usage: node scripts/build-notebook-preview.mjs NEW_OUTPUT PAGES_SHA SOURCE_SHA');
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:16*1024*1024});
const localDraft=process.env.NOTEBOOK_PREVIEW_DRAFT==='1';
const sourceRead=async path=>localDraft?readFile(resolve(root,path)):Buffer.from(git('show',sourceRef+':'+path));
const digest=b=>createHash('sha256').update(b).digest('hex');
const seal=JSON.parse(git('show',pagesRef+':three-page-release.json'));
const sealedText=git('show',pagesRef+':'+seal.moduleManifest);
if(digest(sealedText)!==seal.moduleManifestSHA256)throw Error('Formal module-manifest seal mismatch');
const sealed=JSON.parse(sealedText),publicModules=new Map();
for(const path of Object.keys(sealed).filter(x=>x.startsWith('preview/src/')&&x.endsWith('.js'))){
 const key=path.slice('preview/'.length).replace(/\.r-[a-f0-9]+(?=\.js$)/,'');
 if(publicModules.has(key))throw Error('Ambiguous sealed formal module: '+key);
 publicModules.set(key,path);
}
// The borrowed src graph must be identical to the sealed source; no subset is guessed.
if(git('diff','--name-only',seal.sourceCommit,sourceRef,'--','src').trim())throw Error('Current src differs from sealed release; isolated preview cannot safely borrow it.');
const dir=resolve(output);
await mkdir(dir); // refuses an existing destination; safe by default
const prefix='notebook-preview/',files={},borrowed={},visited=new Set();
const shared=new Set(['preview/web/portrait-calibration.json']);
const stylePaths=['web/game.css','web/phase20-ui.css','web/phase20-responsive.css','web/phase20-notebook.css'];
const forbidden=path=>path.endsWith('/game.js')||path.split('/').includes('..')||['studio-animations','prototypes','progress-worker','player-resource-sw','save-recovery'].some(word=>path.includes(word));
const leaf=['index.html','preview.css','demo.js','demo-data.js'];
const verifiedSource=git('rev-parse',sourceRef+'^{tree}').trim();
async function emit(path,bytes){
 if(!path.startsWith(prefix)||forbidden(path)||Object.hasOwn(files,path))throw Error('Unsafe/duplicate output '+path);
 const target=resolve(dir,path);
 await mkdir(dirname(target),{recursive:true});
 await writeFile(target,bytes,{flag:'wx'});
 files[path]=digest(bytes);
}
function references(js){
 const ast=parse(js,{ecmaVersion:'latest',sourceType:'module'}),out=[];
 const walk=n=>{
  if(!n||typeof n!=='object')return;
  if(['ImportDeclaration','ExportNamedDeclaration','ExportAllDeclaration','ImportExpression'].includes(n.type)&&n.source){
   const item=n.source;if(item.type!=='Literal'||typeof item.value!=='string')throw Error('Nonliteral import in preview closure');
   out.push({path:item.value,start:item.start,end:item.end});
  }
  for(const v of Object.values(n))if(Array.isArray(v))v.forEach(walk);else if(v&&typeof v==='object')walk(v);
 };walk(ast);return out.sort((a,b)=>b.start-a.start);
}
const normal=p=>posix.normalize(p);
async function module(path){
 if(visited.has(path))return;
 visited.add(path);
 if(forbidden('/'+path)||!path.endsWith('.js'))throw Error('Prohibited preview dependency: '+path);
 const rootLeaf=leaf.includes(path);
 if(!rootLeaf&&!path.startsWith('web/'))throw Error('Unexpected preview-local module '+path);
 let js=(await sourceRead(rootLeaf?prefix+path:path)).toString('utf8');
 for(const row of references(js)){
  if(!/^\.{1,2}\//.test(row.path))throw Error('External preview dependency: '+row.path);
  const next=normal(posix.join(posix.dirname(path),row.path));
  if(next.startsWith('src/')){
   const pinned=publicModules.get(next);if(!pinned)throw Error('Unsealed and nonlocal module: '+next);
   borrowed[pinned]=sealed[pinned];
   const relative=posix.relative(posix.dirname(prefix+path),pinned);
   js=js.slice(0,row.start)+JSON.stringify(relative)+js.slice(row.end);
  }else await module(next);
 }
 await emit(prefix+path,js);
}
for(const path of ['index.html','preview.css'])await emit(prefix+path,await sourceRead(prefix+path));
for(const path of stylePaths)await emit(prefix+path,await sourceRead(path));
await module('demo.js');
const pagesFiles=new Set(git('ls-tree','-r','--name-only',pagesRef,'--','preview/web','preview/src').trim().split('\n'));
for(const p of [...Object.keys(borrowed),...shared])if(!pagesFiles.has(p))throw Error('Unavailable formal asset '+p);
const preview={kind:'notebook-v1-isolated-preview/1',sourceCommit:localDraft?null:sourceRef,sourceTree:localDraft?null:verifiedSource,baseCommit:sourceRef,
 formalReleaseId:seal.releaseId,formalModuleManifestSHA256:seal.moduleManifestSHA256,
 playerState:'no-worker-no-save-no-progression; only display projections and shared portrait art',files,borrowed,
 sharedAssets:'Read only: preview/web/portrait-calibration.json and existing approved uniform sprite sheets under preview/web/assets/characters/students/'};
await emit(prefix+'preview-manifest.json',JSON.stringify({...preview,files:{...files}},null,2)+'\n');
console.log(JSON.stringify({files:Object.keys(files).length,borrowed:Object.keys(borrowed).length,sourceRef,formalReleaseId:seal.releaseId}));
