import {validateTgTeacherDelta} from "../player/p-state.r-5dc4b494a07ab653.js";
/** Read the pinned formal source before interpreting or drawing an outcome.
 * Pure with respect to the world: the transaction owner must commit the returned
 * random state and effects together; this module never writes a save. */
import {tgCareerStory,loadTGCareerManuscript} from './tg-career-catalog.js';
import {parseReaderStory,readStoryMetadata} from './story-manuscript.js';
import {restoreRandom} from '../numeric/random.js';
import {STATE_NAMES} from '../player/panel.js';
import {isCode} from '../numeric/dictionary.js';
import {canonicalData} from "../changes/settlement.r-5dc4b494a07ab653.js";
import {tgCurrentCareerReservation} from "./tg-career-state.r-5dc4b494a07ab653.js";
import {compileStoryPreview} from './story-preview-content.js';
import {tgInteractionPage} from "./tg-interaction-page.r-5dc4b494a07ab653.js";
import {TG_ACTIVE_QUALIFICATIONS} from "./tg-eligibility.r-5dc4b494a07ab653.js";
import {bindTgCareerEffects} from "./tg-career-targets.r-5dc4b494a07ab653.js";

const verified=new WeakMap();
const fail=message=>{throw new RangeError(message);};
async function sha256(bytes){
 const digest=await globalThis.crypto.subtle.digest('SHA-256',bytes);
 return [...new Uint8Array(digest)].map(byte=>byte.toString(16).padStart(2,'0')).join('');
}
function outcomeInput(outcome,story,actorKeys){
 const clean=value=>value.replaceAll(String.fromCharCode(96),'').trim();
 const rawDeltas=clean(outcome.deltas), seen=new Set();
 const deltas=rawDeltas==='無'?[]:rawDeltas.split(/[;；]/).map(token=>{
  const match=clean(token).match(/^([a-z][a-z0-9_]*):(\d{1,2}-[1-4]):([+-]?\d+)$/);
  if(!match)fail('正式結果增減格式錯誤');
  const [,role,code,text]=match,key=role+':'+code,delta=Number(text);
  if(!actorKeys.has(role)||!isCode(code)||!story.fourCodes.includes(code)||
    seen.has(key)||!Number.isSafeInteger(delta)||Math.abs(delta)>8)fail('正式結果人物或數值碼不合法');
  seen.add(key);
  return Object.freeze({role,code,delta});
 });
 const parts=outcome.playerStates.split(/[,，]/).map(clean);
 if(parts.length!==4||parts.some(text=>!/^[-+]?\d+$/.test(text)))fail('正式結果四狀態格式錯誤');
 const states=Object.fromEntries(STATE_NAMES.map((name,i)=>[name,Number(parts[i])]));
 validateTgTeacherDelta(story.type,states);
 if(!outcome.consequence.trim())fail('正式結果缺少客觀後果');
 return {deltas,states};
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
 const actorKeys=new Set(['teacher',...meta.roleSlots.map(role=>role.key)]);
 const outcomes=story.results.map(outcome=>outcomeInput(outcome,story,actorKeys));
 verified.set(handle,{story,outcomes});
 return handle;
}

/** Issue the candidate receipt from an already owned RNG snapshot. No RNG
 * draws at all for G, and no selection/actor weights are consulted here. */
export function drawTgCareerResult(handle,optionId,randomBefore){
 const source=verified.get(handle);
 if(!source)fail('正式結果來源尚未核驗');
 const {story,outcomes}=source;
 const option=story.options.findIndex(entry=>entry.id===optionId);
 if(option<0)fail('未知正式故事選項');
 const rng=restoreRandom(randomBefore);
 const index=handle.type==='T'?rng.weightedIndex(story.matrix[optionId]):option;
 const outcome=story.results[index];
 return {storyId:handle.storyId,sourceSha256:handle.sourceSha256,type:handle.type,
  optionId,resultId:outcome.id,randomAfter:rng.snapshot(),
  authored:{consequence:outcome.consequence,deltas:outcome.deltas,playerStates:outcome.playerStates},
  input:structuredClone(outcomes[index])};
}

/** Prepare the authoritative result/effect plan without committing or rerolling
 * around an unresolved field. The caller must discard it on any failed write. */
export function planTgCareerResult(world,reservation,handle,optionId,randomBefore){
 const current=tgCurrentCareerReservation(world);
 if(!current||canonicalData(current)!==canonicalData(reservation))fail('正式結果不是目前生涯已鎖定的預約');
 const result=drawTgCareerResult(handle,optionId,randomBefore);
 const outcome=bindTgCareerEffects(world,reservation,result);
 return outcome.status==='blocked'?outcome:{...outcome,result};
}

/** Resolve exactly the evidence of presented pages, never an entire path by
 * assumption. Reuse the protected source and match locked students, not caller
 * counts or actor IDs. Only the later owned world transaction can persist it. */
export function verifyTgCareerPresentedPages(world,reservation,handle,presented,{branch='opening'}={}){
 const current=tgCurrentCareerReservation(world),source=verified.get(handle);
 if(!current||!source||handle.storyId!==current.storyId||handle.sourceSha256!==current.sourceSha256||
    canonicalData(current)!==canonicalData(reservation))fail('正式互動不是目前生涯已鎖定的預約');
 if(!Array.isArray(presented))fail('正式互動證據格式錯誤');
 const acting=compileStoryPreview(source.story),index=source.story.results.findIndex(r=>r.id===branch);
 const group=branch==='opening'?acting.pages:acting.resultPages[index];
 if(!group||presented.length>group.length)fail('正式互動不屬已核可的演出分支');
 const student=new Set(TG_ACTIVE_QUALIFICATIONS[reservation.storyId].roles.filter(r=>r.kind==='student').map(s=>s.key));
 const indexed=new Map();
 for(const claim of presented){
  if(!claim||!Number.isInteger(claim.page)||claim.page<0||claim.page>=group.length)fail('正式互動頁碼不合法');
  const page=group[claim.page],id=reservation.bindings[page.speaker];
  const actor=student.has(page.speaker)&&world.numeric.evolution.world.people[id]?.kind==='student'?{id,kind:'student'}:null;
  const verified=tgInteractionPage(page,actor,reservation,branch,claim.page);
  if(!verified||canonicalData(claim)!==canonicalData(verified))fail('正式互動證據與已鎖原稿不符');
  if(!indexed.has(id))indexed.set(id,verified);
 }
 return [...indexed.values()];
}

export function tgCareerVerifiedEventOptions(handle){
 const verifiedSource=verified.get(handle);
 if(!verifiedSource)fail('正式結果來源尚未核驗');
 return verifiedSource.story.options.map(({id,text,emotional})=>({id,text,emotional}));
}
export function tgOutcomeWeights(handle,optionId){
 const data=verified.get(handle);
 if(!data||!data.story.options.some(o=>o.id===optionId))fail('正式結果選項不符');
 return data.story.matrix?data.story.matrix[optionId].slice():null;
}
