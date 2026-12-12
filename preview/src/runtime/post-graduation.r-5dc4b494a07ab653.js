/** 22-A: a replayable, admissions-only section for the same v3 slot.
 * Date/qualification evidence belongs to a trusted 21-E transaction policy,
 * never to the caller or the serialized section. No teacher-world writes here.
 */
import {FROZEN_TEACHER_END as END} from "../calendar/post-graduation.r-5dc4b494a07ab653.js";
import {createId} from "../contracts/foundation.r-5dc4b494a07ab653.js";
import {canonicalData} from "../changes/settlement.r-5dc4b494a07ab653.js";
import {careerResult,readCareerCompletion} from "./career.r-5dc4b494a07ab653.js";
import {validateWorldState} from "./model.r-5dc4b494a07ab653.js";

export const POST_GRADUATION_VERSION=1;
const need=(ok,msg)=>{if(!ok)throw new RangeError('POST_GRADUATION: '+msg);};
const eq=(a,b)=>canonicalData(a)===canonicalData(b);
const shape=(value,fields)=>value&&typeof value==='object'&&!Array.isArray(value)&&
 Object.keys(value).sort().join(',')===fields.split(',').sort().join(',');
const hasId=s=>typeof s==='string'&&s.trim().length>0;
const admissionDay=d=>typeof d==='string'&&/^2029-(07|08)-(0[1-9]|[12][0-9]|3[01])$/.test(d);
const kinds=new Set(['exam','publication','offer','preference','allocation','confirmation','backup','seal']);
const copy=structuredClone;

export function frozenTeacherArchiveOfValidatedWorld(world){
 const receipt=careerResult(world),result=readCareerCompletion(world);
 need(receipt?.at?.date===END&&world.position.date===END&&result?.years===3&&
  result.rating?.status==='rated'&&Number.isFinite(result.rating.score),
 'a legal rated June 29 career completion is required');
 return {careerId:world.identity.careerId,completionId:receipt.id,at:END,
  teacherStates:copy(result.states),teacherAbilities:copy(result.abilities),rating:copy(result.rating)};
}

/** External callers validate the world; the save validator already did so. */
export function readFrozenTeacherArchive(world){
 validateWorldState(world);
 return frozenTeacherArchiveOfValidatedWorld(world);
}

/** The official June checkpoint of the v3 envelope, before any independent
 * summer admission receipts have been accepted. */
export function frozenTeacherSaveSection(anchor){
 checkAnchor(anchor);
 return {version:POST_GRADUATION_VERSION,stage:'teacher-frozen',anchor:copy(anchor),admissions:null};
}

function checkAnchor(anchor){
 need(shape(anchor,'careerId,completionId,at,teacherStates,teacherAbilities,rating')&&
  hasId(anchor.careerId)&&hasId(anchor.completionId)&&anchor.at===END&&anchor.rating?.status==='rated'&&
  Number.isFinite(anchor.rating.score),'frozen rating and completion anchor required');
}
function checkPolicy(policy){
 need(hasId(policy?.id)&&typeof policy.initial==='function'&&typeof policy.next==='function'&&
  typeof policy.apply==='function'&&typeof policy.canSeal==='function',
 'trusted legal admissions policy is not available');
}
function checkRequest(request){
 need(shape(request,'id,nodeId,kind,date,data')&&hasId(request.id)&&hasId(request.nodeId)&&
  kinds.has(request.kind)&&admissionDay(request.date),'invalid admissions-only request');
}
function initial(anchor,policy){
 checkAnchor(anchor);checkPolicy(policy);
 return {version:POST_GRADUATION_VERSION,policy:policy.id,anchor:copy(anchor),receipts:[]};
}
function apply(lane,projection,request,policy){
 checkRequest(request);
 const {state,status,date}=projection;
 need(status!=='sealed','the complete slot is read-only');
 const node=policy.next(copy(state));
 need(node&&node.id===request.nodeId&&node.kind===request.kind&&node.date===request.date&&request.date>=date,
 'incorrect date or out-of-order admissions node');
 need(!lane.receipts.some(r=>r.request.nodeId===request.nodeId),'admissions node already consumed');
 const sealed=request.kind==='seal';
 if(sealed)need(request.data===null&&policy.canSeal(copy(state))===true,'missing final verified outcomes');
 const change=sealed?{state,result:{status:'sealed'}}:policy.apply(copy(state),copy(node),copy(request.data));
 need(shape(change,'state,result')&&change.state!==undefined&&change.result!==undefined,'lawful admissions result required');
 const seq=lane.receipts.length+1;
 const receipt={id:createId('history',[lane.anchor.careerId,lane.anchor.completionId,policy.id,'admission',String(seq),request.id]),
  sequence:seq,previousId:lane.receipts.at(-1)?.id??lane.anchor.completionId,request:copy(request),result:copy(change.result)};
 return {receipt,projection:{status:sealed?'sealed':'admissions-pending',state:copy(change.state),date:request.date}};
}

/** Model-level API; caller must obtain its anchor from the validated world and
 * policy from official code. Do not instantiate this with save-supplied code. */
export function createPostGraduationSection(anchor,policy){return initial(anchor,policy);}

export function replayPostGraduationSection(saved,anchor,policy){
 const lane=initial(anchor,policy);
 need(shape(saved,'version,policy,anchor,receipts')&&saved.version===lane.version&&saved.policy===lane.policy&&
  eq(saved.anchor,lane.anchor)&&Array.isArray(saved.receipts),'version, archive identity or frozen teacher results differ');
 let projection={status:'teacher-frozen',state:copy(policy.initial(copy(lane.anchor))),date:END};
 const operations=new Set();
 for(const recorded of saved.receipts){
  need(recorded?.request&&!operations.has(recorded.request.id),'duplicate admissions request');
  const step=apply(lane,projection,recorded.request,policy);
  need(eq(recorded,step.receipt),'admissions receipt differs from legal replay');
  operations.add(recorded.request.id);lane.receipts.push(step.receipt);projection=step.projection;
 }
 return {section:lane,...projection};
}

export function applyPostGraduationSection(saved,anchor,request,policy){
 const {section,...projection}=replayPostGraduationSection(saved,anchor,policy);
 checkRequest(request);
 const prior=section.receipts.find(r=>r.request.id===request.id);
 if(prior){
  need(eq(prior.request,request),'admissions request ID reused with different contents');
  return {section,receipt:prior,duplicate:true,...projection};
 }
 const step=apply(section,projection,request,policy);
 section.receipts.push(step.receipt);
 return {section,receipt:step.receipt,duplicate:false,...step.projection};
}
