import {createId} from '../contracts/foundation.js';
import {canonicalData} from '../changes/settlement.js';
import {applyPostGraduationSection,createPostGraduationSection,replayPostGraduationSection} from '../runtime/post-graduation.js';
import {officialSummerOfValidatedWorld} from '../runtime/official-summer.js';
import {publicSummerAdmissionView,distributionCapacityAudit} from '../runtime/summer-admissions.js';

function project(payload,anchor=payload.postGraduation.anchor){
 const context=officialSummerOfValidatedWorld(payload.world,anchor);
 const lane=payload.postGraduation.admissions??createPostGraduationSection(anchor,context.policy);
 return {...context,...replayPostGraduationSection(lane,anchor,context.policy)};
}
export function validateSummerSection(payload,anchor){
 const frozen=payload.postGraduation;
 const result=project(payload,anchor);
 const correct={version:1,anchor,stage:result.status,admissions:result.section};
 if(!correct.admissions.receipts.length||canonicalData(correct)!==canonicalData(frozen))
  throw new RangeError('POST_GRADUATION: invalid summer save envelope');
 return correct;
}
export function summerState(payload){
 if(!payload?.postGraduation)return null;
 const p=project(payload),next=p.status==='sealed'?null:p.policy.next(p.state)??null;
 return {stage:p.status,date:p.date,next,...publicSummerAdmissionView(p.state),
  capacityAudit:distributionCapacityAudit({candidates:p.candidates,...p.state,
   seats:p.section.receipts.find(r=>r.request.nodeId==='distribution-result-release')?.result.seats}),
  unresolved:structuredClone(p.unresolved),excluded:structuredClone(p.excluded)};
}
export function advanceSummer(payload,nodeId){
 const anchor=payload.postGraduation.anchor,p=project(payload);
 const prior=p.section.receipts.find(r=>r.request.nodeId===nodeId);
 if(prior)return {duplicate:true,settled:{nodeId,date:prior.request.date}};
 const node=p.status==='sealed'?null:p.policy.next(p.state);
 if(!node||node.id!==nodeId)throw new RangeError('POST_GRADUATION: the displayed summer milestone is not available');
 const request={id:createId('operation',[anchor.careerId,anchor.completionId,'summer',nodeId]),
  nodeId,kind:node.kind,date:node.date,data:node.kind==='seal'?null:{evidenceId:p.authority(nodeId,p.state)?.id}};
 const next=applyPostGraduationSection(p.section,anchor,request,p.policy);
 return {duplicate:false,settled:{nodeId,date:node.date},
  payload:{...payload,postGraduation:{version:1,stage:next.status,anchor,admissions:next.section}}};
}
