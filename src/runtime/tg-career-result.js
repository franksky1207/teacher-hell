/** Read the pinned formal source before interpreting or drawing an outcome.
 * Pure with respect to the world: the transaction owner must commit the returned
 * random state and effects together; this module never writes a save. */
import {tgCareerStory,loadTGCareerManuscript} from './tg-career-catalog.js';
import {parseReaderStory,readStoryMetadata} from './story-manuscript.js';
import {restoreRandom} from '../numeric/random.js';

const verified=new WeakMap();
const fail=message=>{throw new RangeError(message);};
async function sha256(bytes){
 const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
 return [...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
}
export async function loadTgCareerResultSource(reservation,readBytes){
 const meta=tgCareerStory(reservation?.storyId);
 if(!meta||meta.sha256!==reservation.sourceSha256||meta.type!==reservation.type)fail('正式結果原稿與預約版本不符');
 const source=await loadTGCareerManuscript(meta.id,{readBytes,sha256});
 const entry=readStoryMetadata(source,meta.id,meta.sourcePath);
 if(entry.declaredId!==meta.id||entry.type!==meta.type||entry.seedId!==meta.seedId)fail('正式結果原稿基本資料不符');
 const story=parseReaderStory(source,entry);
 if(story.fourCodes.join('|')!==meta.fourCodes.join('|'))fail('正式結果四碼與目錄不符');
 if(meta.type==='T'&&Object.values(story.matrix).some(weights=>!weights.some(weight=>weight>0)))fail('正式 T 選項沒有合法結果');
 const handle=Object.freeze({storyId:meta.id,sourceSha256:meta.sha256,type:meta.type});
 verified.set(handle,story);
 return handle;
}

/** Issue the candidate receipt from an already owned RNG snapshot. No RNG
 * draws at all for G, and no selection/actor weights are consulted here. */
export function drawTgCareerResult(handle,optionId,randomBefore){
 const story=verified.get(handle);
 if(!story)fail('正式結果來源尚未核驗');
 const option=story.options.findIndex(entry=>entry.id===optionId);
 if(option<0)fail('未知正式故事選項');
 const rng=restoreRandom(randomBefore);
 const index=handle.type==='T'?rng.weightedIndex(story.matrix[optionId]):option;
 const outcome=story.results[index];
 return {storyId:handle.storyId,sourceSha256:handle.sourceSha256,type:handle.type,
  optionId,resultId:outcome.id,randomAfter:rng.snapshot(),
  authored:{consequence:outcome.consequence,deltas:outcome.deltas,playerStates:outcome.playerStates}};
}
