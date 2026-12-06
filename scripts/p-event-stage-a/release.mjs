import { readFile, readdir, mkdir, mkdtemp, rename, writeFile, rm, stat } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { catalogFromGroups } from '../p-event-pilot/contract.mjs';
import { CAPS, planTaxonomy, classificationIn } from './taxonomy.mjs';
import { sha256, validatePStory } from './contract.mjs';
import { validatePStoryEvidence } from './evidence.mjs';
import { p2AssetPath } from '../../web/p2-story-backgrounds.js';
import { storyFile, validatePIndex } from '../../web/p-story-library.js';

const gitHex=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
function need(ok,message){if(!ok)throw new RangeError(message);}
function pushCount(map,key,quota) {
  const next=(map.get(key)??0)+1;
  need(!quota||next<=quota,'P release: story quota exceeded: '+key);
  map.set(key,next);
}
/** Read-only inspection of a draft, including the first gate that blocks it. */
export function auditPStory(story,bytes,{mode,taxonomy,backgrounds,assets,projectPage,evidence}) {
  const audit={id:story?.id??null,status:'draft',formatPassed:false,avgTechnicalPassed:false,
    semanticStatus:'not-reviewed',isolatedPlayable:false,eligibleForReleaseRequest:false,error:null};
  try { validatePStory(story,{mode,taxonomy,backgrounds,assets}); }
  catch(e){return {...audit,error:e.message};}
  audit.formatPassed=true; audit.status='format-verified';
  try {
    need(typeof projectPage==='function','P release: technical AVG projection required');
    for(let i=0;i<story.pages.length;i++){
      const screen=projectPage(story,i);
      if(screen.scene?.background) {
        const {background,variant}=screen.scene;
        need(!!variant,story.id+' page '+(i+1)+': unresolved background light/variant');
        if(assets)for(const orientation of ['desktop','mobile'])
          need(assets.has(screen.scene.entry?.p2Proof?p2AssetPath(screen.scene.entry,orientation):
            'web/assets/backgrounds/'+orientation+'/'+background+'-'+variant+'.webp'),
            story.id+': missing published background file');
      }
    }
  } catch(e){return {...audit,error:e.message};}
  audit.avgTechnicalPassed=true; audit.status='avg-technical-verified';
  if (evidence) {
    try {
      const review=validatePStoryEvidence(story,{storySha256:sha256(bytes),evidence,projectPage,mode});
      audit.semanticStatus=review.status;
      if(review.discrepancies.length)return {...audit,error:'independent semantic evidence has unresolved differences'};
      audit.status='semantic-verified';
    } catch(e){return {...audit,error:e.message};}
  }
  if(mode==='synthetic-test'||audit.semanticStatus==='semantic-verified'){
    audit.isolatedPlayable=true; audit.status='isolated-playable';
  }
  if(mode==='production'&&assets instanceof Set&&audit.semanticStatus==='semantic-verified'){
    audit.eligibleForReleaseRequest=true; audit.status='release-request-eligible';
  }
  return audit;
}

export async function preparePRelease(inputs,{mode,sourceCommit,backgroundCommit,assetCommit,backgroundGroups,assets,taxonomy=planTaxonomy(),
    projectPage}) {
  need(['production','synthetic-test'].includes(mode),'P release: unknown mode');
  need([sourceCommit,backgroundCommit,assetCommit].every(gitHex),'P release: pin story, background and published asset snapshots');
  need(mode!=='production'||assets instanceof Set,'P release: production requires pinned V1 asset inventory');
  need(typeof projectPage==='function','P release: technical AVG projection required');
  const needsProof=mode==='production';
  const backgrounds=catalogFromGroups(backgroundGroups), stories=[], files=new Map(), counts=new Map(), audits=[];
  for(const {bytes,evidence} of inputs){
    const story=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes));
    const audit=auditPStory(story,bytes,{mode,taxonomy,backgrounds,assets,projectPage,evidence});
    need(!audit.error, (story.id??'draft')+': '+audit.error);
    need(needsProof?audit.eligibleForReleaseRequest:audit.isolatedPlayable,
      story.id+': exact-revision semantic evidence missing or not approved');
    const {id,category,classification:{groupId,topicId},title}=story;
    const {group,topic}=classificationIn(taxonomy,category,story.classification);
    need(!stories.some(row=>row.id===id),'P release: duplicate story ID '+id);
    pushCount(counts,category,CAPS[category]); pushCount(counts,category+'/'+groupId,group.quota);
    pushCount(counts,category+'/'+groupId+'/'+topicId,topic.quota);
    const sha=sha256(bytes),file=storyFile(id,sha);
    audits.push(audit);
    stories.push({id,category,groupId,topicId,title,file,sha256:sha}); files.set(file,bytes);
  }
  need(mode!=='production'||inputs.length>0,'P release: no production stories');
  stories.sort((a,b)=>a.category.localeCompare(b.category)||a.id.localeCompare(b.id,'en'));
  const unsigned={kind:'teacher-hell-p-release',version:1,mode,sourceCommit,backgroundCommit,assetCommit,groups:taxonomy,stories};
  const manifest={...unsigned,releaseId:sha256(JSON.stringify(unsigned))};
  validatePIndex(manifest,{allowSynthetic:mode==='synthetic-test'});
  files.set('index.json',Buffer.from(JSON.stringify(manifest)+'\n'));
  return {manifest,files,audits};
}

// Only the known narration sidecar is excluded; unknown JSON still fails closed.
export function isPStorySourceFile(category,name) {
  if(!name.endsWith('.json'))return false;
  if(['P1','P4'].includes(category)&&name==='零事件旁白.json')return false;
  need(new RegExp('^'+category+'-\\d{3}\\.json$').test(name),'P release: unexpected JSON source: '+category+'/'+name);
  return true;
}
export async function inputsFrom(directory,mode,categories=Object.keys(CAPS)) {
  if(mode==='synthetic-test'){
    const raw=JSON.parse(await readFile(directory,'utf8'));
    need(raw.purpose==='synthetic-test'&&Array.isArray(raw.stories),'P release: synthetic fixture envelope required');
    return raw.stories.map(story=>({bytes:Buffer.from(JSON.stringify(story)+'\n')}));
  }
  const inputs=[];
  for(const category of categories){
    const dir=resolve(directory,category);
    for(const file of (await readdir(dir,{withFileTypes:true})).filter(x=>x.isFile()&&isPStorySourceFile(category,x.name)).map(x=>x.name).sort()){
      const bytes=await readFile(resolve(dir,file));
      need(JSON.parse(bytes).id+'.json'===file,'P release: formal filename must match story ID');
      const evidence=JSON.parse(await readFile(resolve(dir,'evidence',file),'utf8'));
      inputs.push({bytes,evidence});
    }
  }
  return inputs;
}
// Outputs only to a new local directory. Never runs deploy scripts, Git or a network request.
async function main() {
  const [mode,source,out,catalog,sourceCommit,backgroundCommit,assetCommit,inventory,...extra]=process.argv.slice(2);
  need(!extra.length&&inventory,'Usage: release.mjs MODE SOURCE OUTPUT CATALOG SOURCE_SHA BACKGROUND_SHA PAGES_SHA ASSET_PATH_LIST');
  const dest=resolve(out);
  const exists=await stat(dest).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;});
  need(!exists,'P release: output must be a new directory');
  const {BACKGROUND_GROUPS, BACKGROUND_ENTRIES}=await import(pathToFileURL(resolve(catalog)));
  const {projectPPage}=await import('../../web/p-story-avg.js');
  const assets=new Set((await readFile(inventory,'utf8')).split(/\r?\n/).filter(Boolean));
  const projectPage=(story,index)=>projectPPage(story,index,{backgroundEntries:BACKGROUND_ENTRIES});
  const result=await preparePRelease(await inputsFrom(resolve(source),mode),
    {mode,sourceCommit,backgroundCommit,assetCommit,backgroundGroups:BACKGROUND_GROUPS,assets,projectPage});
  const parent=dirname(dest); await mkdir(parent,{recursive:true});
  const stage=await mkdtemp(resolve(parent,'.p-release-'));
  try {
    await mkdir(resolve(stage,'story'));
    for(const [file,bytes] of result.files)await writeFile(resolve(stage,file),bytes,{flag:'wx'});
    await rename(stage,dest);
  } finally { await rm(stage,{recursive:true,force:true}); }
  console.log(JSON.stringify({releaseId:result.manifest.releaseId,mode,count:result.manifest.stories.length,audits:result.audits},null,2));
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
  main().catch(e=>{console.error(e.message);process.exitCode=1;});
).test(name),'P release: unexpected JSON source: '+category+'/'+name);
  return true;
}
export async function inputsFrom(directory,mode,categories=Object.keys(CAPS)) {
  if(mode==='synthetic-test'){
    const raw=JSON.parse(await readFile(directory,'utf8'));
    need(raw.purpose==='synthetic-test'&&Array.isArray(raw.stories),'P release: synthetic fixture envelope required');
    return raw.stories.map(story=>({bytes:Buffer.from(JSON.stringify(story)+'\n')}));
  }
  const inputs=[];
  for(const category of categories){
    const dir=resolve(directory,category);
    for(const file of (await readdir(dir,{withFileTypes:true})).filter(x=>x.isFile()&&x.name.endsWith('.json')).map(x=>x.name).sort()){
      const bytes=await readFile(resolve(dir,file));
      need(JSON.parse(bytes).id+'.json'===file,'P release: formal filename must match story ID');
      const evidence=JSON.parse(await readFile(resolve(dir,'evidence',file),'utf8'));
      inputs.push({bytes,evidence});
    }
  }
  return inputs;
}
// Outputs only to a new local directory. Never runs deploy scripts, Git or a network request.
async function main() {
  const [mode,source,out,catalog,sourceCommit,backgroundCommit,assetCommit,inventory,...extra]=process.argv.slice(2);
  need(!extra.length&&inventory,'Usage: release.mjs MODE SOURCE OUTPUT CATALOG SOURCE_SHA BACKGROUND_SHA PAGES_SHA ASSET_PATH_LIST');
  const dest=resolve(out);
  const exists=await stat(dest).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;});
  need(!exists,'P release: output must be a new directory');
  const {BACKGROUND_GROUPS, BACKGROUND_ENTRIES}=await import(pathToFileURL(resolve(catalog)));
  const {projectPPage}=await import('../../web/p-story-avg.js');
  const assets=new Set((await readFile(inventory,'utf8')).split(/\r?\n/).filter(Boolean));
  const projectPage=(story,index)=>projectPPage(story,index,{backgroundEntries:BACKGROUND_ENTRIES});
  const result=await preparePRelease(await inputsFrom(resolve(source),mode),
    {mode,sourceCommit,backgroundCommit,assetCommit,backgroundGroups:BACKGROUND_GROUPS,assets,projectPage});
  const parent=dirname(dest); await mkdir(parent,{recursive:true});
  const stage=await mkdtemp(resolve(parent,'.p-release-'));
  try {
    await mkdir(resolve(stage,'story'));
    for(const [file,bytes] of result.files)await writeFile(resolve(stage,file),bytes,{flag:'wx'});
    await rename(stage,dest);
  } finally { await rm(stage,{recursive:true,force:true}); }
  console.log(JSON.stringify({releaseId:result.manifest.releaseId,mode,count:result.manifest.stories.length,audits:result.audits},null,2));
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
  main().catch(e=>{console.error(e.message);process.exitCode=1;});
