/** Classify a result from an already validated same-slot v3 read. Never writes. */
import {sameToken} from "../src/storage/format.r-7d1563d9b090e183.js";
import {createId} from "../src/contracts/foundation.r-5dc4b494a07ab653.js";

export function assessSaveWrite({payload,token},check){
 const before=check.expectedToken;
 if(check.kind==='opening'){
  const identity=payload?.world?.identity,opening=payload?.opening?.identity;
  if(identity?.careerId===check.careerId&&identity?.attemptId===check.attemptId&&
   opening?.careerId===check.careerId&&opening?.attemptId===check.attemptId&&
   token?.careerId===check.careerId&&token?.attemptId===check.attemptId&&
   token.generation>(before?.generation??0))
   return 'committed';
 }else if(check.kind==='summer'){
  const section=payload?.postGraduation,anchor=section?.anchor;
  if(anchor&&token?.careerId===before?.careerId&&token?.attemptId===before?.attemptId&&
   anchor.careerId===before.careerId&&anchor.completionId===check.completionId&&
   token.generation>before.generation){
   const operationId=createId('operation',[anchor.careerId,anchor.completionId,'summer',check.nodeId]);
   const receipt=section.admissions?.receipts.find(row=>row.request.id===operationId&&row.request.nodeId===check.nodeId);
   if(receipt&&(check.nodeId!=='seal'||section.stage==='sealed'&&receipt.result.status==='sealed'))
    return 'committed';
  }
 }else throw new RangeError('Unknown save verification kind');
 return sameToken(token,before)?'not-committed':'unknown';
}
