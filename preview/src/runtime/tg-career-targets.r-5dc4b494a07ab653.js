import {isDirectCareer} from './phase20-rules.js';
import {TEACHER_STORY_CODES,TOWARD_TEACHER_CODES} from '../world/story-value-contract.js';
import {usesFormalStoryPersonValue,missingFormalStoryRelationshipCode} from '../world/formal-story-values.js';
/** Resolve authored T/G effect slots to existing authoritative holders.
 * Nothing here writes values, initializes a missing field, chooses a new
 * person, interprets a same-number legacy field as a new concept, or settles
 * a partial list of effects when one required input cannot be resolved. */
import {directedKey} from '../world/relationships.js';
import {targetRecord} from '../changes/targets.js';
import {TG_ACTIVE_QUALIFICATIONS} from "./tg-eligibility.r-5dc4b494a07ab653.js";

const personal=new Set(TEACHER_STORY_CODES),formalEdges=new Set(TOWARD_TEACHER_CODES);
const error=(code,message)=>{throw Object.assign(new RangeError(message),{code});};

export function bindTgCareerEffects(world,reservation,result){
 if(reservation.storyId!==result.storyId||reservation.sourceSha256!==result.sourceSha256||reservation.type!==result.type||
    world.position.date!==reservation.date||world.position.slotId!==reservation.slotId)
  error('TG_RESULT_RESERVATION','正式結果與當前預約不一致');
 const rules=TG_ACTIVE_QUALIFICATIONS[reservation.storyId];
 if(!rules||rules.sha256!==reservation.sourceSha256)error('TG_RESULT_RESERVATION','正式角色資格與原稿版本不一致');
 const n=world.numeric.evolution.world,teacher=world.identity.playerId;
 const roles=new Map(rules.roles.map(r=>[r.key,r.kind]));
 const actorIds=reservation.bindings;
 if(Object.keys(actorIds).length!==roles.size||new Set(Object.values(actorIds)).size!==roles.size)
  error('TG_RESULT_ROLE','正式角色綁定缺漏或重複');
 for(const [role,kind] of roles){
  const id=actorIds[role];
  if(kind==='npc'?id!==`tg-local:${reservation.storyId}:${role}`:kind==='player'?id!==teacher:n.people[id]?.kind!==kind)
   error('TG_RESULT_ROLE','正式角色身分與預約不符');
 }
 const direct=isDirectCareer(world),changes=[],teacherRaw=[],seen=new Set(),unresolved=[];
 const hold=(role,code,reason)=>unresolved.push({role,code,reason});
 for(const {role,code,delta} of result.input.deltas){
  const kind=role==='teacher'?'player':roles.get(role),id=role==='teacher'?teacher:actorIds[role];
  if(!kind||kind==='npc'||!id)error('TG_RESULT_ROLE',`${role} 不是正式數值持有者`);
  if(!Number.isSafeInteger(delta)||Math.abs(delta)>8)error('TG_RESULT_VALUE','正式原稿數值超出界限');
  const personalCode=personal.has(code),edge=formalEdges.has(code);
  if(kind==='player'&&!personalCode||kind==='caregiver'&&['9-3','9-4'].includes(code)||!personalCode&&!edge)
   error('TG_RESULT_ROLE',`${role} 無權持有 ${code}`);
  if(direct&&id===teacher){
   if(kind!=='player'||!personalCode)error('TG_RESULT_ROLE','教師效果的持有人不符');
   if(seen.has(code))error('TG_RESULT_VALUE','正式結果對同一教師碼重複結算');
   seen.add(code);
   teacherRaw.push({code,delta});
   continue;
  }
  if(delta===0)continue;
  let target;
  if(personalCode){
   target=usesFormalStoryPersonValue(kind,code)?{kind:'formal-story-person',id}:
    {kind:kind==='player'?(code.startsWith('7-')?'player-life':code.startsWith('11-')?'player-work':'player-person'):'person',id};
  }else{
   target=missingFormalStoryRelationshipCode(code)?{kind:'formal-story-relationship',id}:
    {kind:code.startsWith('5-')?'relationship':'reputation',id:directedKey(id,teacher)};
  }
  let record;
  try{record=targetRecord(n,target);}catch{hold(role,code,'missing-holder');continue;}
  if(!Object.hasOwn(record,code)||!Number.isFinite(record[code])){
   hold(role,code,'missing-initial-value');continue;
  }
  const key=JSON.stringify([target,code]);
  if(seen.has(key))error('TG_RESULT_VALUE','正式結果對同一欄位重複結算');
  seen.add(key);
  changes.push({target,code,delta});
 }
 return unresolved.length?{status:'blocked',unresolved}:{status:'ready',changes,...(direct?{teacherRaw}:{}),states:structuredClone(result.input.states)};
}
