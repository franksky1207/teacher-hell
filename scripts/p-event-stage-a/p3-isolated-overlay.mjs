/** Prepare pinned P3 loopback QA files; neither calls nor changes public deployment. */
import {execFileSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {P3_ART_APPROVAL_COMMIT,P3_ART_PAGES_COMMIT,P3_ISOLATED_BACKGROUNDS,p3IsolatedGroups} from './p3-isolated-backgrounds.mjs';

const hash=bytes=>createHash('sha256').update(bytes).digest('hex');
const hex=x=>/^[a-f0-9]{40}$/.test(x??'');
const git=(repo,...args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:120*1024*1024});
const at=(repo,rev,p)=>git(repo,'show',rev+':'+p);
const mainFromPages=(repo,pages)=>JSON.parse(at(repo,pages,'preview/preview-release.json')).backgroundRelease.main;
function need(ok,message){if(!ok)throw new RangeError(message);}
function once(source,needle,replacement){
  need(source.split(needle).length===2,'P3 overlay: source contract changed: '+needle);
  return source.replace(needle,replacement);
}
function avgSource(raw, moduleURL){
  const src="import {p3IsolatedEntries,p3IsolatedSeasonalVariant} from "+JSON.stringify(moduleURL)+";\n"+raw;
  return once(once(src,'const versions=scopedPBackgroundEntries(backgroundEntries,story).filter(entry=>entry.scene===background);',
    'const versions=[...p2Entries(backgroundEntries,story),...p3IsolatedEntries(story,P2_PREVIEW_BACKGROUNDS)].filter(entry=>entry.scene===background);'),
  'const variant=authoredVariant??p2SeasonalVariant(story,background,light)??p3SeasonalVariant(story,background,light);',
  'const variant=authoredVariant??p2SeasonalVariant(story,background,light)??p3IsolatedSeasonalVariant(story,background,light);')
  .replace('{p2SeasonalVariant}','{p2Entries,p2SeasonalVariant,P2_PREVIEW_BACKGROUNDS}');
}
export async function loadP3Isolated({root,repo,pagesSha,mainSha}){
  need(path.isAbsolute(root)&&path.isAbsolute(repo)&&hex(mainSha)&&pagesSha===P3_ART_PAGES_COMMIT,
    'P3 overlay: explicit absolute roots, main SHA, and pinned reviewed Pages snapshot required');
  need(mainFromPages(repo,pagesSha)===mainSha,'P3 overlay: main differs from the Pages snapshot');
  const approval=JSON.parse(at(repo,P3_ART_APPROVAL_COMMIT,'docs/art/p-backgrounds/p34-progress.json'));
  const preview=JSON.parse(at(repo,pagesSha,'preview-p/p-preview-background-index.json'));
  const v1Assets=new Set(git(repo,'ls-tree','-rz','--name-only',pagesSha,'--','preview/web/assets').toString().split('\0').filter(Boolean).map(p=>p.slice(8)));
  const artPaths=new Set();
  const pin=async(candidate,orientation,sha,proof=null)=>{
    const rel='web/assets/backgrounds/'+orientation+'/'+candidate.filename;
    const published=at(repo,pagesSha,'preview-p/'+rel);
    need(hash(published)===sha&&preview.candidateProof[rel]===sha,'P3 overlay: pinned preview bytes changed for '+rel);
    if(proof) need(hash(at(repo,proof,rel))===sha&&hash(at(repo,candidate.assetCommit,rel))===sha,
      'P3 overlay: approval/source bytes changed for '+rel);
    need(!v1Assets.has(rel),'P3 overlay: art candidate collides with formal asset '+rel);
    artPaths.add(rel);
  };
  for(const row of P3_ISOLATED_BACKGROUNDS){
    const rec=approval.groups.find(r=>r.code===row.code);
    need(rec?.status==='user_approved'&&rec.userApproval==='approved'&&rec.assetCommit===row.assetCommit,'P3 overlay: missing fixed user approval '+row.code);
    const details=JSON.parse(at(repo,P3_ART_APPROVAL_COMMIT,rec.record));
    need(details.status==='user_approved'&&details.storyIds.join()===row.storyIds.join(),'P3 overlay: approval/story scope changed '+row.code);
    for(const o of ['desktop','mobile']){
      need(details.files[o].status==='user_approved'&&details.files[o].sha256===row.isolatedArtProof[o],'P3 overlay: unapproved asset '+row.code+' '+o);
      await pin(row,o,row.isolatedArtProof[o],P3_ART_APPROVAL_COMMIT);
    }
  }
  const importLocal=p=>import(pathToFileURL(path.join(root,p)));
  const {P2_PREVIEW_BACKGROUNDS:p2}=await importLocal('web/p2-story-backgrounds.js');
  for(const row of p2.filter(r=>['leisure-hot-spring','travel-ferry-terminal'].includes(r.scene)||r.variant==='winter')){
    need(preview.approvedCandidateFilenames.includes(row.filename),'P3 overlay: P2 shared scene not approved '+row.filename);
    for(const o of ['desktop','mobile'])await pin(row,o,row.p2Proof[o]);
  }
  const {BACKGROUND_GROUPS:mainGroups,BACKGROUND_ENTRIES:entries}=await import('data:text/javascript;base64,'+
    at(repo,pagesSha,'preview/web/background-scenes.js').toString('base64'));
  const raw=await fs.readFile(path.join(root,'web/p-story-avg.js'),'utf8');
  const catalogURL=new URL('./p3-isolated-backgrounds.mjs',import.meta.url).href;
  const nodeSource=avgSource(raw,catalogURL).replace(/from (['"])(\.\.?\/[^'"]+)\1/g,(_,q,rel)=>
    'from '+JSON.stringify(pathToFileURL(path.resolve(root,'web',rel)).href));
  const {projectPPage}=await import('data:text/javascript;base64,'+Buffer.from(nodeSource).toString('base64'));
  const projectPage=(story,i)=>{
    need(story.category==='P3','P3 loopback overlay is P3-only');
    return projectPPage(story,i,{backgroundEntries:entries});
  };
  return {projectPage,backgroundGroups:p3IsolatedGroups(mainGroups,p2),assets:new Set([...v1Assets,...artPaths]),artPaths};
}
export async function buildP3Isolated({root,repo,pagesSha,mainSha,sourceSha,out,ids}){
  need(path.isAbsolute(out)&&hex(sourceSha)&&ids.every(id=>/^P3-\d{3}$/.test(id))&&ids.length>0,'P3 overlay: missing fixed source or story IDs');
  const {projectPage,backgroundGroups,assets,artPaths}=await loadP3Isolated({root,repo,pagesSha,mainSha});
  const {preparePRelease}=await import(pathToFileURL(path.join(root,'scripts/p-event-stage-a/release.mjs')));
  const inputs=await Promise.all(ids.map(async id=>({
    bytes:await fs.readFile(path.join(root,'content/events-v1/P/P3',id+'.json')),
    evidence:JSON.parse(await fs.readFile(path.join(root,'content/events-v1/P/P3/evidence',id+'.json'),'utf8'))})));
  const {files,audits,manifest}=await preparePRelease(inputs,{mode:'production',sourceCommit:sourceSha,backgroundCommit:mainSha,
    assetCommit:pagesSha,backgroundGroups,assets,projectPage});
  const preview=JSON.parse(at(repo,pagesSha,'preview/preview-release.json'));
  const base='preview/assets/'+preview.previewVersion+'/web/';
  const name='p3-isolated-backgrounds.js';
  const write=async(p,b)=>{const dst=path.join(out,p); await fs.mkdir(path.dirname(dst),{recursive:true});await fs.writeFile(dst,b);};
  for(const [p,b] of files)await write('stories/p-data/'+p,b);
  await write(base+name,await fs.readFile(new URL('./p3-isolated-backgrounds.mjs',import.meta.url)));
  const modules=new Set(['game.js','story-preview-picker.js','story-view.js','p-story-library.js','p-story-avg.js','p2-story-backgrounds.js','p3-story-backgrounds.js','p4-story-backgrounds.js','scene-background.js']);
  const suffix=n=>n.replace(/\.js$/,'-p3-loopback.js');
  for(const n of modules){
    let src=await fs.readFile(path.join(root,'web',n),'utf8');
    if(n==='p-story-avg.js')src=avgSource(src,'./'+name);
    if(n==='scene-background.js')src=once(once(src,'const base=document.baseURI;',"const base=proof?new URL('../preview-p/',document.baseURI):document.baseURI;"),'item.entry.p2Proof?.[orientation]',
      'item.entry.p2Proof?.[orientation] ?? (["127.0.0.1","localhost","[::1]"].includes(location.hostname) ? item.entry.isolatedArtProof?.[orientation] : null)');
    await write(base+suffix(n),src.replace(/(['"])\.\/([a-zA-Z0-9-]+\.js)\1/g,(whole,q,key)=>modules.has(key)?q+'./'+suffix(key)+q:whole));
  }
  const anchor=/<script type="module" src="\.\/assets\/[a-f0-9]+\/web\/game(?:-p-[0-9a-f]{20})?\.js"><\/script>/;
  const html=at(repo,pagesSha,'preview/index.html').toString();
  need(anchor.test(html),'P3 overlay: pinned preview entrypoint changed');
  await write('preview/index.html',html.replace(anchor,'<script type="module" src="./assets/'+preview.previewVersion+'/web/'+suffix('game.js')+'"></script>'));
  return {sourceSha,pagesSha,mainSha,artApproval:P3_ART_APPROVAL_COMMIT,ids,audits,artPaths:[...artPaths],releaseId:manifest.releaseId};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const [root,repo,pagesSha,mainSha,sourceSha,out,...ids]=process.argv.slice(2);
  console.log(JSON.stringify(await buildP3Isolated({root,repo,pagesSha,mainSha,sourceSha,out,ids}),null,2));
}
