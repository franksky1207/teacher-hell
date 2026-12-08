/** Deterministic career metadata from the approved T/G originals, never from AVG fixtures. */
import {createHash} from 'node:crypto';
import {readFile,readdir,writeFile,mkdir} from 'node:fs/promises';
import {dirname,join,relative,resolve,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {readStoryCatalog,isUnfinishedGStory,tableRows} from './story-catalog.js';
import {readTContextualNumericMigrations,restorePreCleanupSource} from './tg-contextual-numeric-migration.js';
import {readTOwnerQualificationSourceSync,restoreOwnerQualificationSource} from './tg-owner-qualification-source-sync.js';
import {readTopicWindows,storyPlaybackWindow} from './story-windows.js';
import {storySlotRows} from '../src/runtime/story-preview-content.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const originalDir='content/events-v1';
const filePath=(dir,name)=>resolve(dir,name);
const read=(dir,name)=>readFile(filePath(dir,name),'utf8');
const sha256=bytes=>createHash('sha256').update(bytes).digest('hex');
const generatedDir='src/runtime';
const filename=n=>`tg-career-catalog-${n}.generated.js`;
const expectedT=[174,42,90,54,138,150];
const expectedIds=()=>[...expectedT.flatMap((count,i)=>Array.from({length:count},(_,j)=>`T${i+1}-${String(j+1).padStart(3,'0')}`)),...Array.from({length:1752},(_,i)=>`G${String(i+1).padStart(4,'0')}`)];
const byteOrder=(a,b)=>Buffer.compare(Buffer.from(a),Buffer.from(b));

function gitObjectHash(type,body){
 return createHash('sha1').update(`${type} ${body.length}\0`).update(body).digest('hex');
}
async function gitTreeHash(dir,repoRoot,migrations,ownerSync){
 const entries=await readdir(dir,{withFileTypes:true});
 entries.sort((a,b)=>byteOrder(a.name+(a.isDirectory()?'/':''),b.name+(b.isDirectory()?'/':'')));
 const records=await Promise.all(entries.map(async entry=>{
  if (!entry.isDirectory()&&!entry.isFile()) throw new Error('Unexpected T approval tree entry: '+entry.name);
  const path=join(dir,entry.name);
  let hash;
  if(entry.isDirectory()) hash=await gitTreeHash(path,repoRoot,migrations,ownerSync);
  else {
   const key=relative(repoRoot,path).split(sep).join('/');
   const proof=migrations.get(key);
   let bytes=await readFile(path);
   const ownerRevision=ownerSync.get(key);
   if(ownerRevision){bytes=Buffer.from(restoreOwnerQualificationSource(bytes.toString('utf8'),ownerRevision));ownerSync.delete(key);}
   if(proof){bytes=Buffer.from(restorePreCleanupSource(bytes.toString('utf8'),proof)); migrations.delete(key);}
   hash=gitObjectHash('blob',bytes);
  }
  return Buffer.concat([Buffer.from(`${entry.isDirectory()?'40000':'100644'} ${entry.name}\0`),Buffer.from(hash,'hex')]);
 }));
 return gitObjectHash('tree',Buffer.concat(records));
}
async function verifyOwnerTApproval(repoRoot){
 const approval=JSON.parse(await read(repoRoot,'docs/t648-owner-acceptance-20261129.json'));
 const dirs=Object.entries(approval.tDirectories??{});
 if(approval.scope!=='T648'||approval.decision!=='approved'||dirs.length!==6||
    !/^[a-f0-9]{40}$/.test(approval.sourceCommit)||dirs.some(([name,sha],i)=>!name.startsWith(`T${i+1}-`)||!/^[a-f0-9]{40}$/.test(sha)))
  throw new Error('Invalid T648 current-version approval record.');
 const migrations=await readTContextualNumericMigrations(repoRoot);
 const ownerSync=await readTOwnerQualificationSourceSync(repoRoot);
 for(const [name,sha] of dirs){
  if(await gitTreeHash(filePath(repoRoot,`${originalDir}/T/${name}`),repoRoot,migrations,ownerSync)!==sha) throw new Error('T648 current-version approval does not match: '+name);
 }
 if(migrations.size)throw new Error('T648 numeric-only migration includes an unknown file');
 if(ownerSync.size)throw new Error('19-F owner source revision includes an unknown T story file');
}

function readSeeds(text){
 const rows=new Map(tableRows(text).filter(r=>/^S\d{4}$/.test(r[0])).map(([id,...codes])=>[id,codes]));
 if(rows.size!==2400) throw new Error('Incomplete official four-code seed register.');
 return rows;
}

export async function compileTGCareerCatalog({repoRoot=root}={}){
 await verifyOwnerTApproval(repoRoot);
 const [all,windows,seeds]=await Promise.all([
  readStoryCatalog(filePath(repoRoot,originalDir)),
  read(repoRoot,'docs/T1-T6-特定故事20主題與觸發日期.md').then(readTopicWindows),
  read(repoRoot,'docs/事件四數值三層平衡種子2400組.md').then(readSeeds)
 ]);
 const originals=[...all.filter(row=>row.type==='T'),...all.filter(row=>row.type==='G')];
 const ids=new Set(originals.map(row=>row.storyId));
 if(originals.length!==2400||ids.size!==2400||expectedIds().some(id=>!ids.has(id))) throw new Error('T/G catalog has missing, extra or duplicated official story IDs.');
 const usedSeeds=new Set(), rows=[];
 for(const entry of originals){
  const id=entry.storyId,type=id[0],sourcePath=relative(repoRoot,entry.path).split(sep).join('/');
  if(entry.declaredId!==id||entry.type!==type||!sourcePath.startsWith(`${originalDir}/${type}/`)||!entry.requiredConditions.trim()||!entry.tags.length||
     new Set(entry.tags).size!==entry.tags.length||entry.tags.some(tag=>!/^G(?:0[1-9]|1[01])$/.test(tag)))
   throw new Error('Invalid official T/G source metadata: '+id);
  if(type==='G'&&await isUnfinishedGStory(entry)) throw new Error('G current-version approved Evidence does not match: '+id);
  const section=entry.markdown.match(/^## 3｜[^\r\n]*\r?\n([\s\S]*?)(?=^## 4｜)/m)?.[1]??'';
  const roleSlots=storySlotRows(section).map(([key,qualification,conditions,participation,...extra])=>{
   if(!/^[a-z][a-z0-9_]*$/.test(key)||!qualification||!conditions||!participation||extra.length) throw new Error('Invalid formal role slot: '+id+'/'+key);
   return {key,qualification,conditions,participation};
  });
  if(!roleSlots.length||new Set(roleSlots.map(s=>s.key)).size!==roleSlots.length) throw new Error('Missing or duplicated formal role slots: '+id);
  const fourCodes=section.match(/^\s*-\s*\*\*本篇四碼\*\*：([^\r\n]*)/m)?.[1]?.replaceAll('`','').split(/[／/,，、]/).map(part=>part.trim());
  if(!fourCodes||fourCodes.length!==4||fourCodes.some(code=>! /^(?:[1-9]|1[0-2])-[1-4]$/.test(code))||
     !entry.seedId||usedSeeds.has(entry.seedId)||JSON.stringify([...fourCodes].sort())!==JSON.stringify([...(seeds.get(entry.seedId)??[])].sort()))
   throw new Error('Story four-code seed missing, duplicated or inconsistent: '+id);
  usedSeeds.add(entry.seedId);
  let window=null;
  if(type==='T'){
   const {phase,dates,phaseConfirmed,prerequisites}=storyPlaybackWindow(entry,windows);
   window={phase,dates,grade:Math.ceil(Number(id[1])/2),phaseConfirmed,prerequisites};
  }else if(entry.topicId!==null||entry.poolId!==null||entry.date!==null) throw new Error('G story may not borrow a T window: '+id);
  rows.push({id,type,title:entry.title,seedId:entry.seedId,topicId:entry.topicId,poolId:entry.poolId,
   quotaDate:entry.date,tags:entry.tags,requiredConditions:entry.requiredConditions,roleSlots,fourCodes,window,
   sourcePath,sha256:sha256(entry.markdown)});
 }
 return rows;
}

export function renderTGCareerCatalog(rows){
 const version=sha256(JSON.stringify(rows));
 // Split stable shards to keep module parsing and ordinary Git blob uploads manageable.
 return [rows.filter(row=>row.type==='T'),...Array.from({length:3},(_,i)=>rows.filter(row=>row.type==='G').slice(i*584,(i+1)*584))]
  .map((entries,i)=>[filename(i),[
   '/* Generated by scripts/tg-career-catalog.mjs; originals and approval evidence remain authoritative. */',
   ...(i===0?[`export const version = ${JSON.stringify(version)};`]:[]),
   'export const rows = [',entries.map(row=>' '+JSON.stringify(row)).join(',\n'),'];\n'
  ].join('\n')]);
}

export async function syncTGCareerCatalog({repoRoot=root,check=true}={}){
 const rows=await compileTGCareerCatalog({repoRoot});
 for(const [name,text] of renderTGCareerCatalog(rows)){
  const path=filePath(repoRoot,join(generatedDir,name));
  if(check){
   if(await readFile(path,'utf8')!==text) throw new Error('Stale T/G career catalog: '+name);
  }else await writeFile(path,text);
 }
 return rows;
}

export async function copyTGCareerOriginals(destination,{repoRoot=root}={}){
 const rows=await syncTGCareerCatalog({repoRoot});
 for(const row of rows){
  // Only approved original manuscripts: no reader-specific JSON, Evidence or test fixtures.
  const bytes=await readFile(filePath(repoRoot,row.sourcePath));
  if(sha256(bytes)!==row.sha256) throw new Error('T/G story source digest does not match: '+row.id);
  const target=filePath(destination,row.sourcePath);
  await mkdir(dirname(target),{recursive:true});
  await writeFile(target,bytes);
 }
 return rows.length;
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const rows=await syncTGCareerCatalog({check:process.argv.includes('--check')});
 console.log(`T/G career catalog: verified ${rows.length} official sources and distinct seed IDs.`);
}
