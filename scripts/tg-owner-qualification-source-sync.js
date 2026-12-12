/** Verify the three owner-directed 19-F text changes without re-signing historical reviews. */
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {join} from 'node:path';

const sha=value=>createHash('sha256').update(value).digest('hex');
const digest=/^[a-f0-9]{64}$/;
const sourceIds=new Set(['G0904','T6-015','T6-144']);
const tIds=new Set(['T6-015','T6-144']);

export function restoreOwnerQualificationSource(markdown,proof){
 const invalid=()=>new Error('Invalid 19-F owner qualification source revision: '+proof?.storyId);
 if(!proof||!sourceIds.has(proof.storyId)||typeof proof.sourcePath!=='string'||
    !proof.sourcePath.startsWith('content/events-v1/'+proof.storyId[0]+'/')||
    proof.sourcePath.split('/').some(part=>part==='.'||part==='..')||
    !proof.sourcePath.endsWith('/'+proof.storyId+'.md')||
    proof.afterSHA256!==sha(markdown)||!digest.test(proof.beforeSHA256)||proof.beforeSHA256===proof.afterSHA256||
    !Array.isArray(proof.edits)||!proof.edits.length)throw invalid();
 let restored=markdown;
 for(const {before,after} of [...proof.edits].reverse()){
  if([before,after].some(value=>typeof value!=='string'||!value||/[\r\n]/.test(value))||before===after||
     restored.split(after).length!==2)throw invalid();
  restored=restored.replace(after,before);
 }
 if(sha(restored)!==proof.beforeSHA256)throw invalid();
 return restored;
}

export async function readTOwnerQualificationSourceSync(repoRoot){
 let doc;
 try{doc=JSON.parse(await readFile(join(repoRoot,'docs','19-F-owner-qualification-source-sync.json'),'utf8'));}
 catch(error){if(error.code==='ENOENT')return new Map();throw error;}
 const rows=doc.stories;
 if(doc.schemaVersion!==1||doc.scope!=='19-F-owner-qualification-source-sync'||!Array.isArray(rows)||
    rows.length!==tIds.size||new Set(rows.map(row=>row?.storyId)).size!==tIds.size||
    rows.some(row=>!tIds.has(row?.storyId)||typeof row.sourcePath!=='string'))throw Error('Invalid owner-directed 19-F T text revision manifest');
 return new Map(rows.map(row=>[row.sourcePath,row]));
}

export function hasOwnerQualificationGApproval(entry,evidence,currentSha){
 const {owner19FQualificationSourceSync:proof,...previousEvidence}=evidence??{};
 if(entry.storyId!=='G0904'||!proof||proof.storyId!==entry.storyId||proof.sourcePath!==evidence.sourcePath||
    proof.beforeSHA256!==evidence.stages?.stage3?.sourceVersion||proof.afterSHA256!==currentSha||
    proof.previousEvidenceSHA256!==sha(JSON.stringify(previousEvidence,null,2)+'\n'))return false;
 restoreOwnerQualificationSource(entry.markdown,proof);
 return true;
}
