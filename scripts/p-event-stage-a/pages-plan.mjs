/** Build an isolated, allowlisted Pages delta. Never commits, pushes or runs legacy deployers. */
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, readFile, readdir, rm, stat, writeFile, rename } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { isDeepStrictEqual } from 'node:util';
import { sha256 } from './contract.mjs';
import { CAPS, planTaxonomy } from './taxonomy.mjs';
import { inputsFrom, preparePRelease, isPStorySourceFile } from './release.mjs';
import { projectPPage } from '../../web/p-story-avg.js';
import { P2_ART_COMMIT, P2_ART_PAGES_COMMIT, P2_PREVIEW_BACKGROUNDS, p2AssetPath } from '../../web/p2-story-backgrounds.js';
import { P3_ART_APPROVAL_COMMIT, P3_ART_PAGES_COMMIT, P3_PREVIEW_BACKGROUNDS, p3AssetPath } from '../../web/p3-story-backgrounds.js';
import { P4_ART_APPROVAL_COMMIT, P4_ART_PAGES_COMMIT, P4_PREVIEW_BACKGROUNDS, p4AssetPath } from '../../web/p4-story-backgrounds.js';
import { parseP2Itineraries, checkP2Itinerary } from './p2-itinerary.mjs';
import { validatePIndex } from '../../web/p-story-library.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const hash=/^[0-9a-f]{40}$/;
const version=/^[0-9a-f]{7,40}$/;
const allowed=new Set(Object.keys(CAPS));
const need=(test,message)=>{if(!test)throw new Error('P Pages: '+message);};
// The existing V1 and Reader shells were reviewed against these original modules.
// A newly published T/G baseline must be compared before updating these pins.
const reviewed={
 'game.js':'f04d9b3daa3816018b4badd2c9a5b2639bc5ab0538d03a7973415f87bf4540c5',
 'story-view.js':'ff3fa8360f8ebf09cfa88769a0994b0ae6a19a2d6f9e688319d7c2e9ecffdf2b',
 'scene-background.js':'ccc50c564f9caa631b80baf0c2d4f0d56e5c056d88fcd2194fb12f3945222373',
 'story-preview-picker.js':'db44a04757090e0324060a9431599eb0b126dd5e784e081d70593527bd6fc12e',
 'reader.js':'2d7898f66e47a716d01c966b8ffa0356999be12f2a53bb780d475290327f6c1a',
 'reader-core.js':'f5cc62442373ee7494b3b3cc330395ec36311afb43a1a0b45a39b634fcbf8007',
 'reader.css':'cca80582157a44783ade5d53a688dc51e276bdea852b1ca75bc86d331579a758',
};
export function incrementTaxonomy(old, current, requested) {
 return current.map(group=>!old||requested.has(group.category)
  ?group:old.groups.find(section=>section.category===group.category));
}
export function validateIncrement(old,next,requested) {
 for(const group of old?.groups??[])if(!requested.has(group.category))
  need(isDeepStrictEqual(group,next.groups.find(x=>x.category===group.category)),'unapproved taxonomy update: '+group.category);
 const prior=new Map((old?.stories??[]).map(row=>[row.id,row]));
 const newer=new Map(next.stories.map(row=>[row.id,row]));
 for(const row of prior.values()){
  need(newer.has(row.id),'would remove an already published story: '+row.id);
  if(!requested.has(row.category)){
   need(isDeepStrictEqual(row,newer.get(row.id)),'unapproved update: '+row.id);
  }
 }
 for(const row of newer.values())need(prior.has(row.id)||requested.has(row.category),'unapproved addition: '+row.id);
 for(const category of requested){
  const ids=next.stories.filter(row=>row.category===category).map(row=>row.id).sort();
  const expected=Array.from({length:CAPS[category]},(_,i)=>category+'-'+String(i+1).padStart(3,'0'));
  need(isDeepStrictEqual(ids,expected),'requested category is incomplete: '+category);
 }
}
function backgroundSnapshot(at, mainSHA) {
 const index=JSON.parse(at('preview-p/p-preview-background-index.json'));
 const manifest=JSON.parse(at('preview-p/manifest.json'));
 const source=JSON.parse(at('preview-p/p-preview-background-source.json'));
 need(index.pPreview===true&&source.scope==='background-art-qa-only'&&
  index.mainCommit===mainSHA&&source.mainCommit===mainSHA&&index.artCommit===source.artCommit,
  'background preview manifest has inconsistent source');
 return {index,manifest,source};
}
function matchArtProof(snapshot, path, filename, checksum) {
 const relative=path.slice('preview-p/'.length);
 need(snapshot.index.availableCandidateFilenames.includes(filename)&&
  snapshot.index.candidateProof[relative]===checksum&&snapshot.manifest[relative]===checksum,
  'published background hash proof mismatch: '+path);
 return relative;
}
/** A newer art QA snapshot may add groups, but pinned and current P2 proofs must agree per file. */
export function verifyP2PagesAssets(repo, pagesSHA, mainSHA, at) {
 const pinned=backgroundSnapshot(path=>git(repo,['show',P2_ART_PAGES_COMMIT+':'+path]), mainSHA);
 const actual=backgroundSnapshot(at, mainSHA);
 need(pinned.index.artCommit===P2_ART_COMMIT,'P2 background approval pin mismatch');
 const paths=[];
 for(const entry of P2_PREVIEW_BACKGROUNDS){
  need([pinned,actual].every(x=>x.index.approvedCandidateFilenames.includes(entry.filename)),
   'P2 background not approved: '+entry.filename);
  for(const orientation of ['desktop','mobile']){
   const path=p2AssetPath(entry,orientation), checksum=entry.p2Proof[orientation];
   const relative=matchArtProof(pinned,path,entry.filename,checksum);
   matchArtProof(actual,path,entry.filename,checksum);
   need(sha256(at(path))===checksum&&sha256(git(repo,['show',P2_ART_PAGES_COMMIT+':'+path]))===checksum&&
    sha256(git(repo,['show',P2_ART_COMMIT+':'+relative]))===checksum,'P2 background bytes changed: '+path);
   paths.push(path);
  }
 }
 return {artCommit:P2_ART_COMMIT, verifiedPagesCommit:pagesSHA, assetPinCommit:P2_ART_PAGES_COMMIT, paths};
}
/** Only known, approved P3 revisions may use shared art paths. Approval was recorded after the initial art preview. */
export function verifyP3PagesAssets(repo, pagesSHA, mainSHA, at, publishedPaths) {
 const pinned=backgroundSnapshot(path=>git(repo,['show',P3_ART_PAGES_COMMIT+':'+path]),mainSHA);
 const actual=backgroundSnapshot(at,mainSHA);
 const artwork=path=>git(repo,['show',P3_ART_APPROVAL_COMMIT+':'+path]);
 const approvals=JSON.parse(artwork('docs/art/p-backgrounds/p34-progress.json'));
 const paths=[];
 for(const entry of P3_PREVIEW_BACKGROUNDS){
  const row=approvals.groups.find(x=>x.code===entry.code);
  need(row?.id===entry.scene&&row.variant===entry.variant&&row.assetCommit===entry.assetCommit&&
   row.status==='user_approved'&&row.userApproval==='approved','P3 art approval entry mismatch: '+entry.code);
  const details=JSON.parse(artwork(row.record));
  need(details.status==='user_approved'&&details.userApproval==='approved'&&
   isDeepStrictEqual(details.storyIds,entry.storyIds),'P3 art approval scope mismatch: '+entry.code);
  for(const orientation of ['desktop','mobile']){
   const path=p3AssetPath(entry,orientation), checksum=entry.p3Proof[orientation], file=details.files[orientation];
   const relative=matchArtProof(pinned,path,entry.filename,checksum);
   matchArtProof(actual,path,entry.filename,checksum);
   need(!publishedPaths.has('preview/'+relative),'P3 background duplicates/replaces a V1 asset: '+path);
   need(file?.path===relative&&file.status==='user_approved'&&file.decoded===true&&file.sha256===checksum&&
    file.remoteSHA256===checksum&&file.bytes===at(path).length,'P3 art file approval mismatch: '+path);
   need(sha256(at(path))===checksum&&sha256(git(repo,['show',P3_ART_PAGES_COMMIT+':'+path]))===checksum&&
    sha256(artwork(relative))===checksum&&sha256(git(repo,['show',entry.assetCommit+':'+relative]))===checksum,
    'P3 background bytes changed: '+path);
   paths.push(path);
  }
 }
 return {artCommit:P3_ART_APPROVAL_COMMIT, verifiedPagesCommit:pagesSHA, assetPinCommit:P3_ART_PAGES_COMMIT, paths};
}
/** Verify the P4 approval records and exact assets in both the pinned and active background preview. */
export function verifyP4PagesAssets(repo, pagesSHA, mainSHA, at, publishedPaths) {
 const pinned=backgroundSnapshot(path=>git(repo,['show',P4_ART_PAGES_COMMIT+':'+path]),mainSHA);
 const actual=backgroundSnapshot(at,mainSHA);
 const artwork=path=>git(repo,['show',P4_ART_APPROVAL_COMMIT+':'+path]);
 const approvals=JSON.parse(artwork('docs/art/p-backgrounds/p34-progress.json'));
 const paths=[];
 for(const entry of P4_PREVIEW_BACKGROUNDS){
  const row=approvals.groups.find(x=>x.code===entry.code);
  need(row?.id===entry.scene&&row.variant===entry.variant&&row.assetCommit===entry.assetCommit&&
   row.status==='user_approved'&&row.userApproval==='approved','P4 art approval entry mismatch: '+entry.code);
  const details=JSON.parse(artwork(row.record));
  need(details.status==='user_approved'&&details.userApproval==='approved'&&
   isDeepStrictEqual(details.storyIds,entry.storyIds),'P4 art approval scope mismatch: '+entry.code);
  for(const orientation of ['desktop','mobile']){
   const path=p4AssetPath(entry,orientation), checksum=entry.p4Proof[orientation], file=details.files[orientation];
   const relative=matchArtProof(pinned,path,entry.filename,checksum);
   matchArtProof(actual,path,entry.filename,checksum);
   need(!publishedPaths.has('preview/'+relative),'P4 background duplicates/replaces a V1 asset: '+path);
   need(file?.path===relative&&file.status==='user_approved'&&file.decoded===true&&file.sha256===checksum&&
    file.remoteSHA256===checksum&&file.bytes===at(path).length,'P4 art file approval mismatch: '+path);
   need(sha256(at(path))===checksum&&sha256(git(repo,['show',P4_ART_PAGES_COMMIT+':'+path]))===checksum&&
    sha256(artwork(relative))===checksum&&sha256(git(repo,['show',entry.assetCommit+':'+relative]))===checksum,
    'P4 background bytes changed: '+path);
   paths.push(path);
  }
 }
 return {artCommit:P4_ART_APPROVAL_COMMIT, verifiedPagesCommit:pagesSHA, assetPinCommit:P4_ART_PAGES_COMMIT, paths};
}
function git(repo,args){return execFileSync('git',['-C',repo,...args],{maxBuffer:120*1024*1024});}
function replaceOnce(source,from,to){
 need(source.split(from).length===2,'integration anchor missing/ambiguous: '+from);
 return source.replace(from,()=>to);
}
function onceRegex(source,from,to){
 need((source.match(new RegExp(from.source,'g'))??[]).length===1,'HTML integration anchor missing/ambiguous: '+from);
 return source.replace(from,()=>to);
}
async function main(){
 const [repo,sourceSHA,pagesSHA,selection,output,...extra]=process.argv.slice(2);
 need(output&&!extra.length&&hash.test(sourceSHA)&&hash.test(pagesSHA),'Usage: pages-plan.mjs PAGES_REPO P_SOURCE_SHA PAGES_SHA P1[,P2...] NEW_OUTPUT_DIR; run from exact clean source checkout');
 need(git(root,['rev-parse','HEAD']).toString().trim()===sourceSHA,'source checkout must equal the fixed SHA');
 need(!git(root,['status','--porcelain','--untracked-files=all']).length,'source checkout must be clean');
 const requested=new Set(selection.split(','));
 need(requested.size>0&&requested.size===selection.split(',').length&&[...requested].every(c=>allowed.has(c)),'explicit list of distinct P categories required');
 const dest=resolve(output);
 need(!(await stat(dest).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;})),'output already exists');
 const tree=new Map(git(repo,['ls-tree','-rlz','--full-tree',pagesSHA]).toString().split('\0').filter(Boolean).map(line=>{
  const m=/^(\d+) (blob|commit) ([0-9a-f]{40}) +(-|\d+)\t([\s\S]+)$/.exec(line);
  need(m&&m[2]==='blob'&&m[1]==='100644','unexpected file type: '+line);
  return [m[5],{blob:m[3],size:Number(m[4])}];
 }));
 const at=path=>{need(tree.has(path),'missing published file: '+path);return git(repo,['cat-file','blob',tree.get(path).blob]);};
 const txt=path=>at(path).toString('utf8');
 const local=async path=>(await readFile(resolve(root,path))).toString('utf8');
 const preview=JSON.parse(txt('preview/preview-release.json'));
 const reader=JSON.parse(txt('stories/release.json'));
 need(version.test(preview.previewVersion)&&hash.test(preview.backgroundRelease?.main)&&hash.test(reader.sourceCommit),'unrecognized official snapshot');
 const tg=JSON.parse(txt('stories/data/index.json'));
 need(tg.count===2400&&reader.count===tg.count&&reader.sourceCommit===tg.sourceCommit,'T/G published index mismatch');
 const av='preview/assets/'+preview.previewVersion+'/web/';
 const catalogBytes=at(av+'background-scenes.js');
 need(catalogBytes.equals(at('preview/web/background-scenes.js'))&&sha256(catalogBytes)===preview.backgroundRelease.catalogSHA256,'official background catalog differs from release metadata');
 const token=sha256(JSON.stringify([sourceSHA,preview.previewVersion,reader.sourceCommit])).slice(0,20);
 const suffix=name=>name.replace(/\.(js|css)$/,'-p-'+token+'.$1');
 const indexPath='stories/p-data/index.json';
 const old=tree.has(indexPath)?JSON.parse(txt(indexPath)):null;
 if(old){
  validatePIndex(old);
  const {releaseId,...unsigned}=old;
  need(sha256(JSON.stringify(unsigned))===releaseId,'existing P index hash mismatch');
  for(const row of old.stories)need(sha256(at('stories/p-data/'+row.file))===row.sha256,'existing story bytes mismatch: '+row.id);
 }
 for(const [name,digest] of Object.entries(reviewed))
  need(sha256(at((name.startsWith('reader')?'stories/':av)+name))===digest,'official integration baseline changed: '+name);
 const assets=new Set([...tree.keys()].filter(x=>x.startsWith('preview/web/assets/')).map(x=>x.slice(8)));
 const scratch=await mkdtemp(resolve(tmpdir(),'p-pages-'));
 try{
  const catalog=resolve(scratch,'catalog.mjs');
  await writeFile(catalog,catalogBytes);
  const {BACKGROUND_GROUPS, BACKGROUND_ENTRIES}=await import(pathToFileURL(catalog));
  const categories=[...new Set([...requested,...(old?.stories??[]).map(row=>row.category)])].sort();
  const p2Backgrounds=categories.some(c=>c==='P2'||c==='P3')?verifyP2PagesAssets(repo,pagesSHA,preview.backgroundRelease.main,at):null;
  const p3Backgrounds=categories.includes('P3')?verifyP3PagesAssets(repo,pagesSHA,preview.backgroundRelease.main,at,tree):null;
  const p4Backgrounds=categories.includes('P4')?verifyP4PagesAssets(repo,pagesSHA,preview.backgroundRelease.main,at,tree):null;
  for(const proof of [p2Backgrounds,p3Backgrounds,p4Backgrounds])if(proof)for(const path of proof.paths)assets.add(path);
  // Enumerate only tracked source JSONs: reject ignored/untracked or shadow inputs.
  const pRoot='content/events-v1/P';
  const expected=new Set(git(root,['ls-tree','-rz','--name-only',sourceSHA,'--',pRoot]).toString().split('\0'));
  for(const category of categories){
   for(const entry of await readdir(resolve(root,pRoot,category),{withFileTypes:true})){
    if(!entry.name.endsWith('.json'))continue;
    need(entry.isFile(),'JSON source must be a regular file: '+category+'/'+entry.name);
    if(!isPStorySourceFile(category,entry.name))continue;
    const rel=pRoot+'/'+category+'/'+entry.name;
    for(const p of [rel,pRoot+'/'+category+'/evidence/'+entry.name]){
     need(expected.has(p),'untracked source: '+p);
     need((await readFile(resolve(root,p))).equals(git(root,['show',sourceSHA+':'+p])),'source bytes differ from pinned Git: '+p);
    }
   }
   for(const p of expected)if(p.startsWith(pRoot+'/'+category+'/')&&p.endsWith('.json')){
    const info=await stat(resolve(root,p));need(info.isFile(),'tracked input missing: '+p);
   }
  }
  const inputs=await inputsFrom(resolve(root,pRoot),'production',categories);
  if(categories.includes('P2')){
   const itineraries=new Map(parseP2Itineraries().map(row=>[row.id,row]));
   for(const {bytes} of inputs){
    const story=JSON.parse(bytes);
    if(story.category==='P2')checkP2Itinerary(story,itineraries.get(story.id));
   }
  }
  const result=await preparePRelease(inputs,{
   mode:'production',sourceCommit:sourceSHA,backgroundCommit:preview.backgroundRelease.main,assetCommit:pagesSHA,
   backgroundGroups:BACKGROUND_GROUPS,taxonomy:incrementTaxonomy(old,planTaxonomy(),requested),assets,projectPage:(story,page)=>projectPPage(story,page,{backgroundEntries:BACKGROUND_ENTRIES})});
  validateIncrement(old,result.manifest,requested);
  const writes=new Map();
  const writable=new Set(['preview/index.html','stories/index.html',indexPath]);
  function add(path,bytes){
   const b=Buffer.from(bytes);
   if(tree.has(path)&&at(path).equals(b))return;
   need(!tree.has(path)||writable.has(path),'attempted overwrite of immutable file: '+path);
   need(!writes.has(path),'duplicated output: '+path);
   writes.set(path,b);
  }
  const gameFiles=new Set(['game.js','story-preview-picker.js','story-view.js','p-story-library.js','p-story-avg.js','p2-story-backgrounds.js','p3-story-backgrounds.js','p4-story-backgrounds.js','scene-background.js']);
  for(const name of gameFiles){
   let source=await local('web/'+name);
   source=source.replace(/(['"])\.\/([a-zA-Z0-9-]+\.js)\1/g,(all,q,dep)=>
    gameFiles.has(dep)?q+'./'+suffix(dep)+q:all);
   add(av+suffix(name),source);
  }
  add('preview/index.html',onceRegex(txt('preview/index.html'),
    /<script type="module" src="\.\/assets\/[a-f0-9]+\/web\/game(?:-p-[0-9a-f]{20})?\.js"><\/script>/,
    '<script type="module" src="./assets/'+preview.previewVersion+'/web/'+suffix('game.js')+'"></script>'));
  // Keep existing T/G reader-core and its versioned shared data imports byte-identical.
  let readerJs=replaceOnce(await local('story-reader/reader.js'),'./reader-core.js','./reader-core.js?v='+reader.sourceCommit);
  readerJs=replaceOnce(readerJs,"'./p-reader.js'","'./"+suffix('p-reader.js')+"'");
  add('stories/'+suffix('reader.js'),readerJs);
  add('stories/'+suffix('reader.css'),await local('story-reader/reader.css'));
  add('stories/'+suffix('p-reader.js'),replaceOnce(await local('story-reader/p-reader.js'),"'./p-story-library.js'","'./"+suffix('p-story-library.js')+"'"));
  add('stories/'+suffix('p-story-library.js'),await local('web/p-story-library.js'));
  let readerHTML=await local('story-reader/index.html');
  readerHTML=replaceOnce(readerHTML,'./reader.css','./'+suffix('reader.css'));
  readerHTML=replaceOnce(readerHTML,'./reader.js','./'+suffix('reader.js'));
  add('stories/index.html',readerHTML);
  for(const [path,b] of result.files){
   const out='stories/p-data/'+path;
   if(path!=='index.json'&&!tree.has(out)){
    const id=path.slice('story/'.length).split('.')[0];
    need(requested.has(result.manifest.stories.find(row=>row.id===id)?.category),'unapproved immutable file addition: '+path);
   }
   add(out,b);
  }
  const BEFORE=[...tree.values()].reduce((s,b)=>s+b.size,0);
  let bytes=BEFORE, count=tree.size;
  for(const [p,b] of writes){bytes+=b.length-(tree.get(p)?.size??0);if(!tree.has(p))count++;}
  need(bytes<1_000_000_000,'Pages at or above 1 GB: '+bytes);
  const plan={sourceSHA,pagesSHA,backgroundSHA:preview.backgroundRelease.main,tgSourceSHA:reader.sourceCommit,
   releaseId:result.manifest.releaseId,...(p2Backgrounds?{p2Backgrounds}:{}),...(p3Backgrounds?{p3Backgrounds}:{}),...(p4Backgrounds?{p4Backgrounds}:{}),authorized:[...requested].sort(),categories,stories:result.manifest.stories.length,
   before:{files:tree.size,bytes:BEFORE},after:{files:count,bytes},
   entries:[...writes].map(([path,b])=>({path,sha256:sha256(b),bytes:b.length,previousBlob:tree.get(path)?.blob??null}))};
  const stage=resolve(scratch,'changes');
  for(const [p,b] of writes){const f=resolve(stage,p);await mkdir(dirname(f),{recursive:true});await writeFile(f,b,{flag:'wx'});}
  await writeFile(resolve(scratch,'plan.json'),JSON.stringify(plan,null,2)+'\n');
  await mkdir(dirname(dest),{recursive:true});
  await rename(scratch,dest);
  console.log(JSON.stringify({...plan,entries:plan.entries.length},null,2));
 } finally {await rm(scratch,{recursive:true,force:true});}
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
 main().catch(e=>{console.error(e.message);process.exitCode=1;});
