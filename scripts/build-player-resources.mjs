// Read final versioned bytes from staging, immutable data from the verified candidate.
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {dirname,join,relative,sep} from 'node:path';
import {registerMedia,registerStories} from './player-catalogs.mjs';
import {playerAssets,verifyClosure,playerDeltaBaseline,transitionNarrationPaths} from './player-dependencies.mjs';
import {resourcesFor,compareResources} from './player-resources.mjs';

import {PRIVATE_TIME_MODULE_FILES,PRIVATE_TIME_ASSET_FILES} from '../web/private-time-assets.js';
import {studentAppearanceNarrationRows} from '../web/player-resource-store.js';
import {buildPlayerPacks} from './player-download-packs.mjs';

const [stage,candidate,legacy]=process.argv.slice(2);
const {paths,edges,previous,animation,rootCanonical=false}=JSON.parse(readFileSync(0));
const read=p=>readFileSync(join(stage,p));
const digest=b=>createHash('sha256').update(b).digest('hex');
const seal='three-page-release.json', meta='preview/release.json', html='preview/index.html';
const tg='stories/formal-data/index.json', old='stories/data/index.json', pi='stories/p-data/index.json';
const common=JSON.parse(read(seal)), release=JSON.parse(read(meta));
const {releaseId,sourceCommit,moduleManifest}=common;
const contractBytes=readFileSync(join(candidate,'source-contract.json'));
assert.equal(digest(contractBytes),common.sourceContractSHA256,'source-contract.json');
const contract=JSON.parse(contractBytes);
for(const data of [release,contract]){
 assert.equal(data.releaseId,releaseId);
 assert.equal(data.sourceCommit,sourceCommit);
}
const rows=new Map();
function add(path,category,dependencies=[],expected,bytes=read(path),background='all'){
 assert(!rows.has(path),path);
 const sha256=digest(bytes);
 if(expected!==undefined) assert.equal(sha256,expected,path);
 rows.set(path,{path,category,size:bytes.length,sha256,required:true,background,dependencies:[...new Set(dependencies)]});
 return bytes;
}
function asset(path,category,expected,background){
 add(path,category,[],expected,readFileSync(join(candidate,path)),background);
 return path;
}
add(meta,'release',[seal]);
add(seal,'release',[moduleManifest,tg,old,pi],release.commonSHA256);
const modules=JSON.parse(add(moduleManifest,'release',[],common.moduleManifestSHA256));
const entry='preview/release-entry-'+releaseId.slice(0,16)+'.js';
const links=playerAssets(html,read(html).toString());
assert(links.includes(entry));
// The temporary online preview landing page is not an offline dependency
// of the canonical root and can be withdrawn after live acceptance.
if(rootCanonical) assert(existsSync(join(stage,'index.html')),'Missing canonical player entry');
else add(html,'entry',links);
if(existsSync(join(stage,'index.html'))){
 const rootLinks=playerAssets('index.html',read('index.html').toString());
 assert.deepEqual(rootLinks,links,'Root and preview must use the same sealed bootstrap/assets');
 add('index.html','entry',rootLinks);
}
const game=paths['preview/web/game.js'];
const launcher=paths['preview/web/player-download-ui.js'];
const gate=add(entry,'entry',[meta,game,launcher]).toString();
assert(gate.includes(JSON.stringify('./'+launcher.slice(8))));
assert(gate.includes(JSON.stringify('./'+game.slice(8))));
for(const p of [seal,moduleManifest,old,tg,pi]) assert(gate.includes(p),p);

const media=new Map();
function visit(logical){
 assert(/^preview\/(?:src|web)\//.test(logical)&&!/(?:^|\/)(?:studio\.js|health[^/]*|test|tests|fixtures|research|docs|simulation)(?:\/|$)/i.test(logical),'Non-player module '+logical);
 const path=paths[logical];
 assert(path && modules[path],logical);
 if(rows.has(path)) return;
 const category=logical.includes('/career-guide.')?'guide':logical.endsWith('.css')?'style':
  logical.endsWith('/progress-worker.js')?'worker':'module';
 const refs=edges[logical]??[];
 const bytes=add(path,category,refs.map(p=>paths[p]),modules[path]);
 for(const ref of playerAssets(logical,bytes.toString())){
  media.set(ref,logical);
  rows.get(path).dependencies.push(ref);
 }
 refs.forEach(visit);
}
visit('preview/web/game.js');
visit('preview/web/player-download-ui.js');
for(const p of links.filter(p=>p!==entry)){
 if(p.startsWith('preview/web/assets/')) media.set(p,html);
 else visit(Object.keys(paths).find(k=>paths[k]===p));
}
function register(owner,dependencies){
 const row=rows.get(paths['preview/'+owner]);
 assert(row,owner);
 row.dependencies.push(...dependencies);
}

if(animation){
 const {owner,files}=animation;
 const pack='preview/releases/'+releaseId+'/animation-player/';
 assert.equal(owner,'preview/web/career-animation-player.js');
 const {careerAnimationRendererFiles} = await import('../web/career-animation-player.js');
 assert.deepEqual(files,[...careerAnimationRendererFiles].sort().map(f=>pack+f),'Renderer dynamically requested package differs from the offline seal');
 assert.deepEqual(files,['cues.js','encounters.js','moments.js','player.js','program.js','scene.js','style.css'].map(f=>pack+f));
 assert(read(paths[owner]).toString().includes('../releases/'+releaseId+'/animation-player/'));
 register(owner.slice('preview/'.length),files);
 for(const p of files){
  assert(modules[p],p);
  add(p,p.endsWith('.css')?'style':'module',[],modules[p]);
 }
 // Backgrounds, student sheets, and music are already selected from the
 // official device-aware catalogs. No demo records or gallery control are copied.
}
registerMedia(register,asset);
const privateTimeOwner='preview/web/private-time-assets.js';
const privateTimeSeal=common.privateTimeAssets;
if(rows.has(paths[privateTimeOwner])){
 const shotModules=PRIVATE_TIME_MODULE_FILES.map(p=>'preview/'+p).sort();
 assert.deepEqual([...(edges[privateTimeOwner]??[])].filter(p=>p.startsWith('preview/web/studio-animations/player/private-time/')).sort(),
  shotModules,'P-23 literal import graph must contain exactly the sixteen declared modules');
 for(const logical of shotModules)assert(rows.has(paths[logical]),'Missing P-23 module '+logical);
 assert.deepEqual(Object.keys(privateTimeSeal??{}).sort(),[...PRIVATE_TIME_ASSET_FILES].sort(),'P-23 seal must match the exact source image inventory');
 const used=new Set();
 for(const logical of PRIVATE_TIME_ASSET_FILES){
  const descriptor=privateTimeSeal[logical];
  assert(descriptor&&typeof descriptor==='object',logical);
  const {path,sha256,size}=descriptor;
  assert.match(sha256,/^[a-f0-9]{64}$/,logical);
  assert.equal(path,'preview/private-time/'+sha256+'.webp',logical);
  assert(Number.isSafeInteger(size)&&size>0,logical);
  if(!used.has(path)){
   const bytes=add(path,'asset',[],sha256);
   assert.equal(bytes.length,size,logical);
   used.add(path);
  }else assert.equal(rows.get(path).size,size,logical);
 }
 register(privateTimeOwner.slice('preview/'.length),[...used]);
}else assert.equal(privateTimeSeal,undefined,'P-23 seal has no player owner');
const appearanceOwner='preview/web/student-appearance-view.js';
if(rows.has(paths[appearanceOwner])){
 const appearance=studentAppearanceNarrationRows(common);
 assert(appearance,'Invalid student appearance narration seal');
 const used=[];
 for(const [logical,row] of appearance){
  const bytes=add(row.path,'narration',[],row.sha256);
  assert.equal(bytes.length,row.size,logical);
  assert.deepEqual(bytes,readFileSync(join(candidate,'preview',logical)),logical);
  used.push(row.path);
 }
 register(appearanceOwner.slice('preview/'.length),used);
}else assert.equal(common.studentAppearanceNarrations,undefined,'Student appearance seal has no player owner');
const records=JSON.parse(add(old,'index',[],common.tgBaseIndexSHA256,readFileSync(legacy))).stories;
const delta=JSON.parse(add(tg,'index',[old],common.tgIndexSHA256));
const pIndex=JSON.parse(add(pi,'index',[],common.pIndexSHA256));
registerStories({asset,register,rows,contract,records,delta,digest,common,tg,pi,pIndex});
if(common.transitionNarration){
 const paths=transitionNarrationPaths.map(([,target])=>'preview/'+target);
 assert.deepEqual(Object.keys(common.transitionNarration).sort(),paths.sort());
 for(const path of paths){
  assert.equal(media.get(path),'preview/web/transition-narration.js');
  assert.match(common.transitionNarration[path],/^[a-f0-9]{64}$/);
  asset(path,'narration',common.transitionNarration[path]);
 }
}
for(const [path,owner] of media){
 if(rows.has(path))continue;
 try{asset(path,'asset');}catch(error){throw Error(owner+' -> '+path+': '+error.message);}
}
// Every approved media file must have an owner. Reject new unregistered
// formats or dynamic references instead of silently shipping an incomplete set.
for(const file of readdirSync(join(candidate,'preview/web/assets'),{recursive:true,withFileTypes:true})){
 if(!file.isFile() || ['README.md','.gitkeep'].includes(file.name)) continue;
 const path=relative(candidate,join(file.parentPath,file.name)).split(sep).join('/');
 const privateTime=common.privateTimeAssets?.[path.slice('preview/'.length)];
 if(privateTime){
  const staged=rows.get(privateTime.path);
  assert(staged?.sha256===privateTime.sha256&&staged.size===privateTime.size,
   'P-23 source asset has no verified published content address '+path);
 }else if(common.studentAppearanceNarrations?.[path.slice('preview/'.length)]){
  const descriptor=common.studentAppearanceNarrations[path.slice('preview/'.length)],staged=rows.get(descriptor.path);
  assert(staged?.sha256===descriptor.sha256&&staged.size===descriptor.size,'Missing sealed appearance narration '+path);
 }else assert(rows.has(path),'Unregistered media '+path);
}
const files=[...rows.keys()].sort().map(p=>rows.get(p));
for(const row of files) row.dependencies=[...new Set(row.dependencies)].sort();
const packs=buildPlayerPacks(files,path=>{
 const staged=join(stage,path);
 return readFileSync(existsSync(staged)?staged:path===old?legacy:join(candidate,path));
},(path,bytes)=>{
 const target=join(stage,path);mkdirSync(dirname(target),{recursive:true});writeFileSync(target,bytes);
});
const manifest={schema:'player-resources/1',releaseId,sourceCommit,files,...(packs.length?{packs}:{})};
const changes={},baseline=playerDeltaBaseline(previous);
for(const userAgent of ['iPhone','iPad','Desktop']){
 const device={userAgent};
 verifyClosure(resourcesFor(manifest,device));
 if(baseline) verifyClosure(resourcesFor(baseline,device));
 const {added,changed,metadata,removed,unchanged}=compareResources(baseline,manifest,{device});
 changes[userAgent]={added,changed,metadata,removed,unchanged:unchanged.length};
}
if(process.argv[5])writeFileSync(process.argv[5],JSON.stringify(changes));
process.stdout.write(JSON.stringify(manifest)+'\n');
