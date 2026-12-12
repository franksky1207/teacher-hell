/** Verify the narrow 19-F owner revisions while preserving historical
 * qualification packets and their original manuscript / Evidence digests. */
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {numericEvidencePath} from './tg-numeric-source-pins.mjs';
import {hasOwnerQualificationGApproval,readTOwnerQualificationSourceSync,
 restoreOwnerQualificationSource} from './tg-owner-qualification-source-sync.js';

export function ownerQualificationPins(root){
 let tProofs;
 return async story=>{
  if(!['G0904','T6-015','T6-144'].includes(story.id))return null;
  const raw=await readFile(join(root,story.sourcePath),'utf8');
  if(story.type==='G'){
   const evidence=JSON.parse(await readFile(join(root,numericEvidencePath(story)),'utf8'));
   return hasOwnerQualificationGApproval({storyId:story.id,markdown:raw},evidence,story.sha256)?
    evidence.owner19FQualificationSourceSync:null;
  }
  const proof=(await (tProofs??=readTOwnerQualificationSourceSync(root))).get(story.sourcePath);
  if(!proof||proof.storyId!==story.id||proof.afterSHA256!==story.sha256)return null;
  restoreOwnerQualificationSource(raw,proof);
  return proof;
 };
}
