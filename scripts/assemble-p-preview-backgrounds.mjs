#!/usr/bin/env node
/** Build P-only scene catalog from pinned main catalog + approved P planning table.
 * Candidate pairs are read from the optional art branch separately by deploy script.
 * Do not write anything to main, to P tracked web assets, or to the candidate branch.
 */
import {readFile,writeFile,stat} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';

const [distArg,mainSha,artSha='none']=process.argv.slice(2);
if(!distArg||!/^[0-9a-f]{40}$/.test(mainSha??'')||(artSha!=='none'&&!/^[0-9a-f]{40}$/.test(artSha)))throw Error('Usage: node scripts/assemble-p-preview-backgrounds.mjs DIST MAIN_SHA [ART_SHA|none]');
const dist=resolve(distArg);
const source=await import(pathToFileURL(join(dist,'web/background-scenes.js')).href);
const groups=structuredClone(source.BACKGROUND_GROUPS);
const rows=(await readFile('docs/story-production-v1/P背景素材-候選名冊.md','utf8')).split(/\r?\n/).filter(x=>/^\|\s*\d{2}\s*\|/.test(x));
if(rows.length!==32)throw Error('Expected exactly 32 approved P catalog records; got '+rows.length);
const approvedGroupIds=['home','outside','leisure','travel','overseas'];
const labels={home:'私人居家',outside:'一般校外',leisure:'休閒與娛樂',travel:'交通與國內旅遊',overseas:'海外旅遊'};
const candidates=[];const seen=new Set(groups.flatMap(g=>g.scenes.map(s=>s.id)));
const official=new Set(source.BACKGROUND_ENTRIES.map(e=>e.filename));
for(const row of rows){
 const cells=row.split('|').slice(1,-1).map(c=>c.trim().replace(/^\x60|\x60$/g,''));
 if(cells.length!==8)throw Error('Malformed P catalog row: '+row);
 const [number,groupLabel,label,id,key,variant,filename]=cells;
 const groupId=id.split('-')[0];
 if(!approvedGroupIds.includes(groupId)||groupLabel!==labels[groupId])throw Error('Invalid P group: '+id);
 if(!/^\d{2}$/.test(number)||!/^[a-z0-9-]+$/.test(id)||!['day','night','shared'].includes(variant))throw Error('Invalid scene row: '+row);
 if(key!==groupId+':'+id.slice(groupId.length+1)||filename!==id+'-'+variant+'.webp')throw Error('P scene mapping conflict: '+id);
 if(seen.has(id)&&!official.has(filename))throw Error('P scene ID collision: '+id);
 if(!seen.has(id)){
  seen.add(id);
  let group=groups.find(g=>g.id===groupId);
  if(!group){group={id:groupId,label:labels[groupId],scenes:[]};groups.push(group);}
  group.scenes.push({id,label,variants:[variant]});
 }
 candidates.push({id,key,variant,filename});
}
if(candidates.length!==32)throw Error('Unexpected candidate count');
const order=['school','home','outside','leisure','travel','overseas','fieldtrip','graduation'];
groups.sort((a,b)=>order.indexOf(a.id)-order.indexOf(b.id));
groups.find(g=>g.id==='home').label='私人居家';
const cafe=groups.find(g=>g.id==='outside').scenes.find(s=>s.id==='outside-cafe');if(cafe)cafe.label='咖啡廳';
const states={};
for(const g of groups)for(const s of g.scenes)for(const v of s.variants)states[s.id+'-'+v+'.webp']='正式素材';
const published=[];let officialPCount=0;
for(const entry of candidates){
 if(official.has(entry.filename)){states[entry.filename]='正式素材';officialPCount++;continue;}
 const paths=['desktop','mobile'].map(dir=>join(dist,'web/assets/backgrounds',dir,entry.filename));
 const exists=await Promise.all(paths.map(p=>stat(p).then(s=>s.isFile()&&s.size>0).catch(()=>false)));
 if(exists[0]!==exists[1])throw Error('Partial candidate pair: '+entry.filename);
 states[entry.filename]=exists[0]?'候選測試（未核准）':'尚未製作';
 if(exists[0])published.push(entry.id);
}
const out=[
 '// Auto-generated for isolated /preview-p/ only; do not commit into main.',
 'export const BACKGROUND_GROUPS=Object.freeze('+JSON.stringify(groups)+');',
 'export const BACKGROUND_VARIANT_LABELS=Object.freeze('+JSON.stringify(source.BACKGROUND_VARIANT_LABELS)+');',
 'export const BACKGROUND_ENTRIES=Object.freeze(BACKGROUND_GROUPS.flatMap(g=>g.scenes.flatMap(s=>s.variants.map(variant=>Object.freeze({group:g.id,groupLabel:g.label,scene:s.id,sceneLabel:s.label,variant,filename:s.id+\'-\'+variant+\'.webp\'})))));',
 'export const BACKGROUND_PREVIEW_STATES=Object.freeze('+JSON.stringify(states)+');',
 'export function backgroundUrl(entry,orientation,baseUrl){const formal=BACKGROUND_PREVIEW_STATES[entry.filename]===\'正式素材\';const u=new URL((formal?\'../preview/\':\'./\')+\'web/assets/backgrounds/\'+(orientation===\'mobile\'?\'mobile\':\'desktop\')+\'/\'+entry.filename,baseUrl);if(formal)u.searchParams.set(\'v\','+JSON.stringify(mainSha.slice(0,12))+');return u.href;}',
 ''
].join('\n');
await writeFile(join(dist,'web/background-scenes.js'),out);
const index={pPreview:true,mainCommit:mainSha,artCommit:artSha,pCandidateCount:candidates.length,availableCandidatePairs:published.length,availableCandidateIds:published,officialPCount,sharedBackgroundPairs:official.size,sharedPagesCommit:process.env.P_SHARED_PAGES_SHA??null};
await writeFile(join(dist,'p-preview-background-index.json'),JSON.stringify(index,null,2)+'\n');
console.log('PASS assembled '+groups.length+' groups, '+candidates.length+' P candidates, '+published.length+' complete candidate pairs');
