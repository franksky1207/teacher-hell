/** Validate the scoped NPC-result cleanup without re-signing historical reviews. */
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {storySlotRows} from '../src/runtime/story-preview-content.js';
import {storySettlementRole,isContextualStoryRole} from './story-settlement-roles.js';

const prefix='- **合法底層增減**：';
const hash=value=>createHash('sha256').update(value).digest('hex');
const sourceField=/^([a-z][a-z0-9_]*):((?:[1-9]|1[0-2])-[1-4]):([+-]?\d+)$/;
const idPattern=/^(?:T[1-6]-\d{3}|G\d{4})$/;

function tokens(value){
 const text=value.trim();
 if(text==='無')return [];
 return text.replaceAll('`','').split(/[;；]/).map(piece=>{
  const match=piece.trim().match(sourceField);
  if(!match)throw new Error('Unrecognized numeric cleanup entry');
  return {slot:match[1],code:match[2],delta:Number(match[3])};
 });
}
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);

export function restorePreCleanupSource(markdown,proof){
 const bad=()=>new Error('Invalid contextual NPC numeric-only migration: '+proof?.storyId);
 if(!proof||!idPattern.test(proof.storyId)||proof.afterSHA256!==hash(markdown)||
    !/^[a-f0-9]{64}$/.test(proof.beforeSHA256)||proof.beforeSHA256===proof.afterSHA256||
    !Array.isArray(proof.results)||!proof.results.length)throw bad();
 const section=markdown.match(/^## 3｜[^\r\n]*\r?\n([\s\S]*?)(?=^## 4｜)/m)?.[1]??'';
 const roles=new Map(storySlotRows(section).map(([key,description,qualification])=>[key,storySettlementRole(description,qualification)]));
 const lines=markdown.split('\n');
 let previous=0;
 const headingByLine=[];
 const allContextResults=[];
 let resultId=null,inResults=false;
 for(let i=0;i<lines.length;i++){
  const row=lines[i];
  if(row.startsWith('## ')){
   inResults=row.startsWith('## 5｜');
   resultId=null;
  }
  if(inResults){
   resultId=row.match(/^### (R[1-8])｜/)?.[1]??resultId;
   if(row.startsWith(prefix)){
    if(!resultId||tokens(row.slice(prefix.length)).some(entry=>isContextualStoryRole(roles.get(entry.slot))))throw bad();
    allContextResults.push(i+1);
    headingByLine[i]=resultId;
   }
  }
 }
 if(allContextResults.length!==(proof.storyId[0]==='T'?8:4))throw bad();
 for(const row of proof.results){
  const {line,before,after,removed}=row;
  if(!Number.isInteger(line)||line<=previous||headingByLine[line-1]!==row.resultId||
     [before,after].some(value=>typeof value!=='string'||/[\r\n]/.test(value))||before===after||
     lines[line-1].replace(/\r$/,'')!==prefix+after)throw bad();
  const old=tokens(before);
  const toRemove=old.filter(entry=>isContextualStoryRole(roles.get(entry.slot)));
  if(!toRemove.length||!same(toRemove,removed)||
     !same(old.filter(entry=>!isContextualStoryRole(roles.get(entry.slot))),tokens(after)))throw bad();
  lines[line-1]=prefix+before+(lines[line-1].endsWith('\r')?'\r':'');
  previous=line;
 }
 const restored=lines.join('\n');
 if(hash(restored)!==proof.beforeSHA256)throw bad();
 return restored;
}

export async function readTContextualNumericMigrations(repoRoot){
 let document;
 try{document=JSON.parse(await readFile(join(repoRoot,'docs','t648-contextual-npc-numeric-migration.json'),'utf8'))}
 catch(error){if(error.code==='ENOENT')return new Map();throw error}
 if(document.schemaVersion!==1||document.scope!=='T648-contextual-npc-numeric-only'||!Array.isArray(document.stories))throw new Error('Invalid T648 numeric-only migration manifest');
 const byPath=new Map();
 for(const story of document.stories){
  const match=story.storyId?.match(/^T([1-6])-\d{3}$/);
  if(!match||typeof story.sourcePath!=='string'||!story.sourcePath.startsWith('content/events-v1/T/T'+match[1]+'-')||
     !story.sourcePath.endsWith('/'+story.storyId+'.md')||story.sourcePath.split('/').some(part=>part==='.'||part==='..')||byPath.has(story.sourcePath))
   throw new Error('Invalid or duplicate T648 migration path: '+story.sourcePath);
  byPath.set(story.sourcePath,story);
 }
 return byPath;
}

export function hasContextualNumericOnlyGApproval(entry,evidence,digest){
 const proof=evidence.contextualNpcNumericMigration;
 if(!proof||proof.storyId!==entry.storyId||proof.beforeSHA256!==evidence.stages?.stage3?.sourceVersion||
    proof.afterSHA256!==digest||proof.sourcePath!==evidence.sourcePath||
    !/^[a-f0-9]{64}$/.test(proof.previousEvidenceSHA256))return false;
 restorePreCleanupSource(entry.markdown,proof);
 return true;
}
