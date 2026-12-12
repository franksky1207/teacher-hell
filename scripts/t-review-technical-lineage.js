/** Bridge historical T review records to the distinctly approved numeric version.
 * This module is read-only tooling, not a semantic approval or a game runtime. */
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {canonicalData} from '../src/changes/settlement.js';
import {tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import {validateStoryDraft} from './story-draft-validator.js';
import {reviewEvidence} from './story-review-evidence.js';

const field=/^(- \*\*合法底層增減\*\*：)([^\r\n]+)/gm;
const digest=s=>createHash('sha256').update(s).digest('hex');
export const reviewDigest=review=>digest(canonicalData(review));
export const settlementDeltas=source=>[...source.matchAll(field)].map(m=>m[2]);
export const replaceSettlementDeltas=(source,deltas)=>{
 if(deltas.length!==8||deltas.some(value=>typeof value!=='string'||!value.trim()||/[\r\n]/.test(value)))
  throw new Error('八結果數值版本證據不合契約');
 let result=0;
 const restored=source.replace(field,(_full,prefix)=>prefix+deltas[result++]);
 if(result!==8)throw new Error('原稿不包含八個數值欄位');
 return restored;
};
const owner=JSON.parse(readFileSync(new URL('../docs/t648-owner-acceptance-20261129.json',import.meta.url),'utf8'));
const lineage=JSON.parse(readFileSync(new URL('../docs/t-review-technical-lineage-20261208.json',import.meta.url),'utf8'));
if(lineage.version!==1||!/^[a-f0-9]{40}$/.test(lineage.legacyCommit)||lineage.ownerApprovalCommit!==owner.sourceCommit||owner.scope!=='T648'||owner.decision!=='approved')
 throw new Error('T 歷史審查數值版本索引不合契約');
const proofs=new Map(lineage.records.map(row=>[row.storyId,row]));
if(proofs.size!==lineage.records.length)throw new Error('T 歷史審查數值版本重複');
const same=(a,b)=>canonicalData(a)===canonicalData(b);

function checkedSource(storyId,markdown,review,current){
 const proof=proofs.get(storyId);
 if(!proof)return null;
 if(!current?.mechanicalPass||proof.reviewSHA256!==reviewDigest(review)||
  proof.currentSHA256!==digest(markdown)||tgCareerStory(storyId)?.sha256!==proof.currentSHA256)
  throw new Error(storyId+' 正式原稿或歷史審查版本不符');
 const historical=replaceSettlementDeltas(markdown,proof.historicalDeltas);
 if(digest(historical)!==proof.historicalSHA256)throw new Error(storyId+' 無法重建歷史審查數值版本');
 return {proof,historical};
}

/** An old result audit must still exactly match the restored, byte-pinned source. */
export function approvedResultDeltas(storyId,markdown,review,current){
 const checked=checkedSource(storyId,markdown,review,current);
 const source=checked?.historical??markdown;
 if(!Array.isArray(review.resultAudit)||!same(review.resultAudit.map(row=>row.delta),settlementDeltas(source)))
  throw new Error(storyId+' 結果審查數值與經確認的歷史原稿不一致');
 return settlementDeltas(markdown);
}

export function validateCurrentTReview(storyId,markdown,review,current,rules){
 const {choiceFlags,npcAudit,stateRulesVersion}=current.details;
 // A fresh review remains on the normal strict path. Only the exact historical
 // review has access to the separately pinned restoration proof.
 const proof=proofs.get(storyId);
 if(!proof||proof.reviewSHA256!==reviewDigest(review))
   return reviewEvidence(review,choiceFlags,npcAudit,stateRulesVersion);
 const checked=checkedSource(storyId,markdown,review,current);
 const old=validateStoryDraft(checked.historical,rules).details;
 // The original approval must account for everything that was flagged then.
 reviewEvidence(review,old.choiceFlags,old.npcAudit,old.stateRulesVersion);
 const currentIds=new Set(npcAudit.warningIds);
 const retired=old.npcAudit.warningIds.filter(id=>!currentIds.has(id));
 for(const id of retired){
  const match=/^npc_all_zero_code:([^:]+):(\d+-\d+)$/.exec(id);
  const before=match&&old.npcAudit.byActor[match[1]]?.byCode[match[2]]?.values;
  const after=match&&npcAudit.byActor[match[1]]?.byCode[match[2]]?.values;
  if(before?.length!==8||before.some(n=>n!==0)||after?.length!==8||!after.some(n=>n!==0))
   throw new Error(storyId+' 歷史警示沒有可證明的數值修復：'+id);
 }
 const resolved=new Set(retired);
 // The full active warning validator still runs, including new warnings and
 // unchanged zero-code warnings. The original approval record is never edited.
 return reviewEvidence({...review,npcWarningReviews:review.npcWarningReviews.filter(row=>!resolved.has(row.id))},
  choiceFlags,npcAudit,stateRulesVersion);
}
