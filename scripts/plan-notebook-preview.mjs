/**
 * Read-only dependency audit for the built game preview. Prints a candidate
 * inventory; never generates a public entry, uploads files or updates refs.
 * Run after npm run build: node scripts/plan-notebook-preview.mjs origin/gh-pages
 */
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {posix} from 'node:path';
const ref=process.argv[2]??'origin/gh-pages';
const git=(...args)=>execFileSync('git',args,{encoding:'utf8',maxBuffer:12*1024*1024});
const base=git('rev-parse','--verify',ref+'^{commit}').trim();
const tree=new Map(git('ls-tree','-rz',base,'--','preview','stories','studio','preview-p','three-page-release.json').split('\0').filter(Boolean).map(row=>{
 const [meta,path]=row.split('\t');return [path,meta.split(' ')[2]];
}));
const publicHtml=git('show',base+':preview/index.html');
const entry=publicHtml.match(/src="\.\/(release-entry-[a-f0-9]+\.js)"/)?.[1];
if(!entry||!tree.has('three-page-release.json'))throw Error('Expected common-source Pages preview is missing; inspect the release layout first');
const entryBody=git('show',base+':preview/'+entry);
if(!entryBody.includes('meta.commonSHA256!==await hex(common)')||!entryBody.includes('verified-source-public-layout'))throw Error('Common-source release gate has changed; inspect before planning');
const localHtml=readFileSync('dist/index.html','utf8');
const styles=[...localHtml.matchAll(/<link\s+rel="stylesheet"\s+href="\.\/(web\/[^"]+\.css)"/g)].map(m=>m[1]);
if(!styles.includes('web/phase20-notebook.css'))throw Error('Built preview does not load notebook styles');
const dependencies=new Set();
const outside=new Set();
function visit(path){
 if(dependencies.has(path))return;
 if(!/^(web|src)\/[\w./-]+\.(js|css)$/.test(path)||path.split('/').includes('..'))throw Error('Unexpected module path '+path);
 dependencies.add(path);
 const code=readFileSync('dist/'+path,'utf8');
 if(path.endsWith('.css'))return;
 const sources=[
  ...code.matchAll(/(?:^|\n)[ \t]*(?:import|export)\s+(?:(?:\{[^}]*\}|\*[^'";\n]*|[\w,$ ]+)\s+from\s*)?['"](\.[^'"]+?\.js)['"]/g),
  ...code.matchAll(/(?:import\(\s*|new URL\(\s*)['"](\.[^'"]+?\.js)['"]/g),
 ];
 for(const match of sources){
  const next=posix.normalize(posix.join(posix.dirname(path),match[1]));
  if(next.startsWith('src/')||next.startsWith('web/'))visit(next);
  else outside.add(next);
 }
}
visit('web/game.js');
for(const p of styles)visit(p);
for(const required of ['web/progress-worker.js','src/runtime/notebook-class-summary.js','src/storage/summer.js','src/academics/complete-records.js']){
 if(!dependencies.has(required))throw Error('Dependency audit missed '+required);
}
const changed=[];
for(const p of [...dependencies].sort()){
 const path='preview/'+p,body=readFileSync('dist/'+p);
 let wire=body;
 // Current public guard, window, and worker keep the same preview saves.
 if(p==='web/game.js'||p==='web/progress-worker.js'){
  const source=body.toString('utf8'),marker="testId:'preview-no-events'";
  if(source.split(marker).length!==2)throw Error('Unexpected preview save scope in '+p);
  wire=Buffer.from(source.replace(marker,"testId:'three-page-formal-v1'"));
 }
 const candidate=createHash('sha1').update('blob '+wire.length+'\0').update(wire).digest('hex');
 if(tree.get(path)!==candidate)changed.push({path,kind:tree.has(path)?'replace':'add',bytes:wire.length,blob:candidate});
}
const shared=[],uninspectedConsumers=[];
for(const p of ['stories/reader-core.js','stories/p-story-library.js','studio/index.html']){
 if(!tree.has(p))continue;
 let source;
 try{source=execFileSync('git',['cat-file','-p',tree.get(p)],{encoding:'utf8',stdio:['ignore','pipe','pipe'],env:{...process.env,GIT_NO_LAZY_FETCH:'1'}});}
 catch{uninspectedConsumers.push(p);continue;}
 for(const m of source.matchAll(/\.\.\/preview\/(?:src|web)\/[\w./-]+\.(?:js|css)/g)){
  const path=m[0].slice(3);
  if(changed.some(x=>x.path===path))shared.push({consumer:p,path});
 }
}
console.log(JSON.stringify({mode:'plan-only-no-deploy',base,existingPublicGate:'preview/'+entry,reachable:dependencies.size,
 changedCodeFiles:changed.length,changedCodeBytes:changed.reduce((n,x)=>n+x.bytes,0),outsideRelativeReferences:[...outside].sort(),shared,uninspectedConsumers,
 rules:['Keep the existing common story source validation intact','Preserve the preview save scope for both window and worker',
  'Re-audit the current Pages HEAD before any later publication; version the window/worker graph together',
  'Module inventory only: public wrapper and cache strategy still require an authorized public candidate check',
  'No assets, content, or non-preview paths are selected'],changed},null,2));
