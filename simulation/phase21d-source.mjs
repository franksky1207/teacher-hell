/** Read-only T/G sources for headless numerical runs. The sparse claims below
 * represent every substantive student interaction on the committed branch,
 * just as the normal full read does; they are never facts or exposure writes.
 * Confirm/finish still re-verify each claim against the real world and source.
 */
import {readFile} from 'node:fs/promises';
import {tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import {loadTgCareerResultSource} from '../src/runtime/tg-career-result.js';
import {readStoryMetadata,parseReaderStory} from '../src/runtime/story-manuscript.js';
import {compileStoryPreview} from '../src/runtime/story-preview-content.js';
import {TG_ACTIVE_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';
import {tgInteractionPage} from '../src/runtime/tg-interaction-page.js';

const base=new URL('../',import.meta.url);
const MAX_CACHED_SOURCES=384;
const cache=new Map();
const decoder=new TextDecoder('utf-8',{fatal:true,ignoreBOM:true});

async function readPinned(reservation,meta){
 let bytes;
 const source=await loadTgCareerResultSource(reservation,async path=>{
  bytes=await readFile(new URL(path,base));
  return bytes;
 });
 // The transaction issued its handle only after digest and manuscript checks.
 // Compile exactly those captured bytes; there is no second mutable file read.
 const manuscript=decoder.decode(bytes);
 const detail=parseReaderStory(manuscript,readStoryMetadata(manuscript,meta.id,meta.sourcePath));
 const acting=compileStoryPreview(detail);
 const studentRoles=new Set(TG_ACTIVE_QUALIFICATIONS[meta.id].roles.filter(r=>r.kind==='student').map(r=>r.key));
 const evidenceActor={id:'headless-role-probe',kind:'student'};
 const firstByBranch=new Map();
 for(const [branch,group] of [['opening',acting.pages],...detail.results.map((r,i)=>[r.id,acting.resultPages[i]])]){
  if(!group?.length)throw new Error('Incomplete pinned T/G branch '+meta.id+'/'+branch);
  const first=new Map();
  for(const [index,page] of group.entries()){
   const role=page.speaker;
   // Probe only the shared page predicate; nothing with this probe actor is
   // returned or submitted. Retain the first valid page per formal slot.
   if(studentRoles.has(role)&&!first.has(role)&&tgInteractionPage(page,evidenceActor,source,branch,index))first.set(role,{page,index});
  }
  firstByBranch.set(branch,first);
 }
 return Object.freeze({
  source,
  claims(branch,reservation){
   branch??='opening';
   if(reservation?.storyId!==source.storyId||reservation.sourceSha256!==source.sourceSha256||reservation.type!==source.type)
    throw new RangeError('Headless T/G exposure claims require the pinned reservation');
   const first=firstByBranch.get(branch);
   if(!first)throw new RangeError('Unknown T/G evidence branch '+branch);
   const submitted=[];
   for(const [role,{page,index}] of first){
    const id=reservation.bindings?.[role];
    if(typeof id!=='string'||!id)throw new RangeError('Missing locked student binding '+role+' for '+source.storyId);
    submitted.push(tgInteractionPage(page,{id,kind:'student'},reservation,branch,index));
   }
   return submitted;
  }
 });
}

/** Per-process, bounded promise LRU. Worlds share immutable pinned source
 * handles only. Bindings and exposure proofs are generated per reservation.
 * Failed verifications do not poison future attempts or become cache hits.
 */
export async function sourceFor(reservation){
 const meta=tgCareerStory(reservation?.storyId);
 if(!meta||meta.sha256!==reservation.sourceSha256||meta.type!==reservation.type)
  throw new RangeError('Headless T/G reservation does not match pinned source');
 const key=meta.id;
 let job=cache.get(key);
 if(job)cache.delete(key);
 else job=readPinned(reservation,meta).catch(error=>{
  if(cache.get(key)===job)cache.delete(key);
  throw error;
 });
 cache.set(key,job);
 if(cache.size>MAX_CACHED_SOURCES)cache.delete(cache.keys().next().value);
 return job;
}
