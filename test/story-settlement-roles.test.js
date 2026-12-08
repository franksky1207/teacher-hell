import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {
 isContextualStoryRole, storyRoleCanUseCode, storyRoleMayWriteDelta, storySettlementRole,
} from '../scripts/story-settlement-roles.js';
import {validateG1752Stage2Story} from '../scripts/g1752-stage2.js';

const codes=Array.from({length:12},(_,i)=>Array.from({length:4},(_,j)=>`${i+1}-${j+1}`)).flat();
test('context selection permits all 48 codes, but only authoritative ongoing roles may write deltas',()=>{
 for(const desc of ['實際任教本班的科任教師','其他校內常駐教職員','校外教師','其他班學生','其他班學生家長','臨時私人角色']){
  const role=storySettlementRole(desc);
  assert.equal(isContextualStoryRole(role),true,desc);
  assert.equal(storyRoleMayWriteDelta(role),false,desc);
  assert.equal(codes.filter(code=>storyRoleCanUseCode(role,code)).length,48,desc);
  assert.equal(storyRoleCanUseCode(role,'13-1'),false,desc);
 }
 for(const [desc,role] of [['玩家導師本人','teacher'],['本班在籍組長','student'],['本班學生的家長','guardian']]){
  assert.equal(storySettlementRole(desc),role);
  assert.equal(storyRoleMayWriteDelta(role),true);
 }
 assert.equal(storySettlementRole('代按確認的數位熟手學生','現任在籍，實際轉檔上傳及越權代按，完整持四碼'),'student');
 assert.equal(storyRoleCanUseCode('teacher','9-1'),false);
 assert.equal(storyRoleCanUseCode('guardian','9-3'),false);
});

const base=new URL('../content/events-v1/G/G0001-G0024/',import.meta.url);
const filePath='G0001-G0024/G0005.md';
const markdown=readFileSync(new URL('G0005.md',base),'utf8');
const dryG=markdown.replace(/^(.*?合法底層增減.*?：)(.*)$/gm,(_,lead,values)=>lead+(values.split(';').map(v=>v.trim()).filter(v=>!v.startsWith('teacher_a:')).join('; ')||'無'));
function getEvidence(){
 const evidence=JSON.parse(readFileSync(new URL('驗收紀錄/evidence/G0005.json',base),'utf8'));
 evidence.stages.stage3={semanticApproved:false,avgValidated:false,reviewer:null,approvedAt:null};
 evidence.stages.stage2.nonZeroDeltaReasons=Object.fromEntries(Object.entries(evidence.stages.stage2.nonZeroDeltaReasons).filter(([key])=>!key.includes(':teacher_a:')));
 return evidence;
}
test('real G scenario keeps contextual actor binding and accepts player-only writes',()=>{
 const res=validateG1752Stage2Story({mdText:dryG,evidence:getEvidence(),filePath});
 assert.deepEqual(res.errors,[]);
 assert.match(dryG,/"speaker": "teacher_a"/);
});
test('G validator rejects both contextual zero/nonzero deltas and contextual Evidence reasons',()=>{
 for(const delta of ['0','+1']){
  const mdText=dryG.replace(/^(.*?合法底層增減.*?：)/m,`$1teacher_a:11-2:${delta}; `);
  const res=validateG1752Stage2Story({mdText,evidence:getEvidence(),filePath});
  assert.ok(res.errors.some(err=>err.location==='section5.R1.delta_contextual'),JSON.stringify(res.errors));
 }
 const evidence=getEvidence();
 evidence.stages.stage2.nonZeroDeltaReasons['R1:teacher_a:11-2']='已刪除角色增減後不應繼續保留這段因果驗收理由。';
 const res=validateG1752Stage2Story({mdText:dryG,evidence,filePath});
 assert.ok(res.errors.some(err=>err.location==='evidence.stage2.nonZeroDeltaReasons.R1:teacher_a:11-2'),JSON.stringify(res.errors));
});

test('G stage 3 reuses only verified narrow migration, without rewriting original approval',async()=>{
 const {validateG1752Stage3Story}=await import('../scripts/g1752-stage3.js');
 const evidence=JSON.parse(readFileSync(new URL('驗收紀錄/evidence/G0005.json',base),'utf8'));
 const oldSource=evidence.stages.stage3.sourceVersion;
 const actual=validateG1752Stage3Story({mdText:markdown,evidence,filePath});
 assert.equal(actual.state,'stage3-passed',JSON.stringify(actual.errors));
 assert.equal(actual.contextualNumericOnlyRevalidated,true);
 assert.equal(actual.originallyApprovedSourceSha256,oldSource);
 assert.equal(evidence.stages.stage3.sourceVersion,oldSource);
 assert.notEqual(actual.sourceSha256,oldSource);

 const noProof=structuredClone(evidence);
 delete noProof.contextualNpcNumericMigration;
 const stale=validateG1752Stage3Story({mdText:markdown,evidence:noProof,filePath});
 assert.equal(stale.staleApproval,true);
 assert.equal(stale.contextualNumericOnlyRevalidated,false);
 assert.notEqual(stale.state,'stage3-passed');

 const tampered=structuredClone(evidence);
 tampered.contextualNpcNumericMigration.results[0].removed[0].delta=7;
 const rejected=validateG1752Stage3Story({mdText:markdown,evidence:tampered,filePath});
 assert.equal(rejected.state,'invalid');
 assert.equal(rejected.contextualNumericOnlyRevalidated,false);
 assert.ok(rejected.errors.some(err=>err.location==='evidence.stage3.contextualNpcNumericMigration'));
});
