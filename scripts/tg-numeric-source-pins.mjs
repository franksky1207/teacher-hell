import {historicalGSource} from './tg-historical-source.mjs';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {readTContextualNumericMigrations,restorePreCleanupSource} from './tg-contextual-numeric-migration.js';

const sha=bytes=>createHash('sha256').update(bytes).digest('hex');
export const numericEvidencePath=story=>join(dirname(story.sourcePath),'驗收紀錄','evidence',story.id+'.json');
export function numericSourcePins(repo){
 const proofs=new Map();
 let tProofs;
 async function lookup(story){
  let proof;
  if(story.type==='T')proof=(await (tProofs??=readTContextualNumericMigrations(repo))).get(story.sourcePath);
  else{
   const item=JSON.parse(await readFile(join(repo,numericEvidencePath(story)),'utf8'));
   proof=item.contextualNpcNumericMigration;
   if(proof&&item.directStateBalanceMigration){
    await historicalGSource(repo,story,proof.beforeSHA256);
    return proof; // Original signed contextual proof remains unchanged; lineage verified above.
   }
  }
  if(!proof)return null;
  if(proof.storyId!==story.id||proof.sourcePath!==story.sourcePath||proof.afterSHA256!==story.sha256)
   throw Error('Numeric-only source pin does not identify '+story.id);
  const raw=await readFile(join(repo,story.sourcePath),'utf8');
  const old=restorePreCleanupSource(raw,proof);
  if(sha(raw)!==story.sha256||sha(old)!==proof.beforeSHA256)
   throw Error('Numeric-only source pin cannot reconstruct '+story.id);
  return proof;
 }
 return story=>{
  if(!proofs.has(story.id))proofs.set(story.id,lookup(story));
  return proofs.get(story.id);
 };
}
