/** Build an isolated, allowlisted Pages delta. Never commits, pushes or runs legacy deployers. */
import { execFileSync } from 'node:child_process';
import { mkdtemp, mkdir, rm, stat, writeFile, rename } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import { sha256 } from './contract.mjs';
import { CAPS, planTaxonomy } from './taxonomy.mjs';
import { prepareV1P, verifyV1Backgrounds } from './v1-release.mjs';
import { P2_ART_COMMIT, P2_ART_PAGES_COMMIT, P2_PREVIEW_BACKGROUNDS, p2AssetPath } from '../../web/p2-story-backgrounds.js';
import { P3_ART_APPROVAL_COMMIT, P3_ART_PAGES_COMMIT, P3_PREVIEW_BACKGROUNDS, p3AssetPath } from '../../web/p3-story-backgrounds.js';
import { P4_ART_APPROVAL_COMMIT, P4_ART_PAGES_COMMIT, P4_PREVIEW_BACKGROUNDS, p4AssetPath } from '../../web/p4-story-backgrounds.js';
import { validatePIndex } from '../../web/p-story-library.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const hash=/^[0-9a-f]{40}$/;
const allowed=new Set(Object.keys(CAPS));
const need=(test,message)=>{if(!test)throw new Error('P Pages: '+message);};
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
/** Verify a separate, reviewed V1 frontend deployment supports this data-only plan.
 * Legacy overlays cannot be silently upgraded by replacing an entrypoint in a data release.
 * They must undergo the separate V1 frontend review and publication first.
 */
export function verifyV1PagesShells(preview,reader,canonicalBackground){
 need(preview.canonicalBackgroundRelease?.main===canonicalBackground.main&&
  preview.canonicalBackgroundRelease?.pictures===canonicalBackground.pictures&&
  preview.canonicalBackgroundRelease?.versions===canonicalBackground.versions,
  'published assets do not declare the canonical V1 revision');
 for(const [where,release] of [['AVG',preview],['reader',reader]]){
  need(release.pIndexProtocol==='v1-canonical'&&
   release.sourceBranch==='content/events-production-v1'&&hash.test(release.sourceCommit??''),
   where+' has not been independently published and reviewed as a V1 canonical P consumer');
 }
}

async function main(){
 const [repo,sourceSHA,pagesSHA,selection,output,...extra]=process.argv.slice(2);
 need(output&&!extra.length&&hash.test(sourceSHA)&&hash.test(pagesSHA),
  'Usage: pages-plan.mjs PAGES_REPO V1_SOURCE_SHA PAGES_SHA P1[,P2...] NEW_OUTPUT_DIR; run from exact clean V1 checkout');
 need(git(root,['rev-parse','HEAD']).toString().trim()===sourceSHA,'source checkout must equal the fixed SHA');
 need(!git(root,['status','--porcelain','--untracked-files=all']).length,'source checkout must be clean');
 const requested=new Set(selection.split(','));
 need(requested.size>0&&requested.size===selection.split(',').length&&[...requested].every(c=>allowed.has(c)),
  'explicit list of distinct P categories required');
 const dest=resolve(output);
 need(!(await stat(dest).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;})),'output already exists');
 const tree=new Map(git(repo,['ls-tree','-rlz','--full-tree',pagesSHA]).toString().split('\0').filter(Boolean).map(line=>{
  const m=/^(\d+) blob ([0-9a-f]{40}) +(\d+)\t([\s\S]+)$/.exec(line);
  need(m&&m[1]==='100644','unexpected published file type: '+line);
  return [m[4],{blob:m[2],size:Number(m[3])}];
 }));
 const at=path=>{need(tree.has(path),'missing published file: '+path);return git(repo,['cat-file','blob',tree.get(path).blob]);};
 const json=path=>JSON.parse(at(path));
 const preview=json('preview/preview-release.json'), reader=json('stories/release.json');
 const canonical=await verifyV1Backgrounds();
 verifyV1PagesShells(preview,reader,canonical);
 const tg=json('stories/data/index.json');
 need(tg.count===2400&&reader.count===tg.count&&reader.sourceCommit===tg.sourceCommit,'T/G published index mismatch');
 await verifyV1Backgrounds(path=>at('preview/'+path));
 const indexPath='stories/p-data/index.json';
 const old=tree.has(indexPath)?json(indexPath):null;
 if(old){
  validatePIndex(old);
  const {releaseId,...unsigned}=old;
  need(sha256(JSON.stringify(unsigned))===releaseId,'existing P index hash mismatch');
  for(const row of old.stories)need(sha256(at('stories/p-data/'+row.file))===row.sha256,'existing story bytes mismatch: '+row.id);
 }
 const result=await prepareV1P({sourceCommit:sourceSHA,categories:[...requested]});
 const additions=result.manifest.stories;
 const preserved=(old?.stories??[]).filter(row=>!requested.has(row.category));
 const stories=[...preserved,...additions].sort((a,b)=>a.id.localeCompare(b.id,'en'));
 const {releaseId:ignore,...unsigned}=result.manifest;
 const data={...unsigned,assetCommit:pagesSHA,groups:incrementTaxonomy(old,planTaxonomy(),requested),stories};
 const next={...data,releaseId:sha256(JSON.stringify(data))};
 validatePIndex(next);validateIncrement(old,next,requested);
 const writes=new Map();
 for(const [name,bytes] of result.files)if(name!=='index.json'){
  const path='stories/p-data/'+name;
  if(tree.has(path))need(at(path).equals(bytes),'different bytes at immutable path: '+path);
  else writes.set(path,bytes);
 }
 writes.set(indexPath,Buffer.from(JSON.stringify(next)+'\n'));
 const before={files:tree.size,bytes:[...tree.values()].reduce((n,f)=>n+f.size,0)};
 const after={...before};
 for(const [path,bytes] of writes){
  if(!tree.has(path))after.files++;
  after.bytes+=bytes.length-(tree.get(path)?.size??0);
 }
 need(after.bytes<1_000_000_000,'Pages at or above 1 GB: '+after.bytes);
 const plan={sourceSHA,pagesSHA,backgroundSHA:canonical.main,tgSourceSHA:reader.sourceCommit,
  releaseId:next.releaseId,authorized:[...requested].sort(),stories:stories.length,
  before,after,entries:[...writes].map(([path,b])=>({path,sha256:sha256(b),bytes:b.length,previousBlob:tree.get(path)?.blob??null}))};
 await mkdir(dirname(dest),{recursive:true});
 const stage=await mkdtemp(resolve(dirname(dest),'.v1-p-pages-'));
 try {
  for(const [path,bytes] of writes){
   const file=resolve(stage,'changes',path);
   await mkdir(dirname(file),{recursive:true});await writeFile(file,bytes,{flag:'wx'});
  }
  await writeFile(resolve(stage,'plan.json'),JSON.stringify(plan,null,2)+'\n');
  await rename(stage,dest);
 } finally {await rm(stage,{recursive:true,force:true});}
 console.log(JSON.stringify({...plan,entries:plan.entries.length},null,2));
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
 main().catch(e=>{console.error(e.message);process.exitCode=1;});
