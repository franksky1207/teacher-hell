import {createId} from "../contracts/foundation.r-3167398ef2bdbf6b.js";
import {canonicalData} from "../changes/settlement.r-3167398ef2bdbf6b.js";
import {applyPostGraduationSection,createPostGraduationSection,replayPostGraduationSection} from "../runtime/post-graduation.r-46636d3fc51078bd.js";
import {officialSummerOfValidatedWorld} from "../runtime/official-summer.r-46636d3fc51078bd.js";
import {publicSummerAdmissionView,distributionCapacityAudit} from "../runtime/summer-admissions.r-3167398ef2bdbf6b.js";

const summerOperationId=(anchor,nodeId)=>createId('operation',[anchor.careerId,anchor.completionId,'summer',nodeId]);

function project(payload,anchor=payload.postGraduation.anchor,academicProof){
 const context=officialSummerOfValidatedWorld(payload.world,anchor,academicProof);
 const lane=payload.postGraduation.admissions??createPostGraduationSection(anchor,context.policy);
 // The generic reducer accepts caller-owned operation IDs. A formal v3
 // envelope has exactly the deterministic same-slot IDs issued below.
 if(!Array.isArray(lane?.receipts)||lane.receipts.some(r=>typeof r?.request?.nodeId!=='string'||
    r.request.id!==summerOperationId(anchor,r.request.nodeId)))
  throw new RangeError('POST_GRADUATION: invalid summer operation identity');
 return {...context,...replayPostGraduationSection(lane,anchor,context.policy)};
}
export function validateSummerSection(payload,anchor,onVerifiedView,academicProof){
 const frozen=payload.postGraduation;
 const result=project(payload,anchor,academicProof);
 const correct={version:1,anchor,stage:result.status,admissions:result.section};
 if(!correct.admissions.receipts.length||canonicalData(correct)!==canonicalData(frozen))
  throw new RangeError('POST_GRADUATION: invalid summer save envelope');
 onVerifiedView?.(()=>summerViewFromProjection(result));
 return correct;
}
/** Read the next displayed milestone without building the full admissions view. */
export function summerNextId(payload){
 if(payload?.postGraduation?.stage!=='admissions-pending')return null;
 const p=project(payload);return p.policy.next(p.state)?.id??null;
}
export function summerState(payload){
 if(!payload?.postGraduation)return null;
 return summerViewFromProjection(project(payload));
}
function summerViewFromProjection(p){
 const next=p.status==='sealed'?null:p.policy.next(p.state)??null;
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
 const request={id:summerOperationId(anchor,nodeId),
  nodeId,kind:node.kind,date:node.date,data:node.kind==='seal'?null:{evidenceId:p.authority(nodeId,p.state)?.id}};
 const next=applyPostGraduationSection(p.section,anchor,request,p.policy);
 return {duplicate:false,settled:{nodeId,date:node.date},
  payload:{...payload,postGraduation:{version:1,stage:next.status,anchor,admissions:next.section}}};
}
