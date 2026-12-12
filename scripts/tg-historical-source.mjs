/** Read-only reconstruction of approved historical manuscripts. Never re-approves content. */
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {verifyG1752BalanceMigration} from './g1752-balance-migration.js';
import {restorePreCleanupSource} from './tg-contextual-numeric-migration.js';
import {restoreOwnerQualificationSource} from './tg-owner-qualification-source-sync.js';
const sha=s=>createHash('sha256').update(s).digest('hex');
export async function historicalGSource(root,story,targetSHA256){
 if(story.type!=='G')throw Error('Historical G source required');
 const path=join(root,story.sourcePath),current=await readFile(path,'utf8');
 if(sha(current)!==story.sha256)throw Error('Historical G current source mismatch: '+story.id);
 const file=join(dirname(story.sourcePath),'驗收紀錄','evidence',story.id+'.json');
 const bytes=await readFile(join(root,file),'utf8');
 let evidence=JSON.parse(bytes),raw=current,evidenceSHA256=sha(bytes);
 const accept=()=>sha(raw)===targetSHA256?{raw,evidence,evidenceSHA256,sha256:targetSHA256}:null;
 if(accept())return accept();
 const balance=verifyG1752BalanceMigration(raw,evidence,story.sourcePath);
 if(balance){
  const restore=(mask,includeZero=false)=>{
   let positive=0;
   let result=null,count=0;
   const text=raw.split('\n').map(line=>{
    result=line.match(/^### (R[1-4])｜/)?.[1]??result;
    if(!line.startsWith('- **玩家四狀態**'))return line;
    if(!result)throw Error('Historical G result boundary mismatch');
    const values=balance.outcome.get(result).original;count++;
    let field=0;
    const colon=line.indexOf('：');
    const suffix=line.slice(colon+1).replace(/[+-]?\d+/g,()=>{
     const n=values[field++];
     return n>0||includeZero&&n===0?((mask&(1<<positive++))?'+'+n:String(n)):String(n);
    });
    if(field!==4)throw Error('Historical G state vector mismatch');
    return line.slice(0,colon+1)+suffix;
   }).join('\n');
   return count===4&&sha(text)===balance.proof.beforeSHA256?text:null;
  };
  const positiveCount=[...balance.outcome.values()].flatMap(r=>r.original).filter(n=>n>0).length;
  if(positiveCount>16)throw Error('Historical G signed-number bound exceeded');
  // Authorized originals used both 1 and +1 spellings. Recover only a byte-exact
  // signed-number spelling authenticated by the existing beforeSHA256.
  let restored=null;
  for(let mask=0;mask<2**positiveCount&&restored===null;mask++)restored=restore(mask);
  if(restored===null){
   const signedCount=[...balance.outcome.values()].flatMap(r=>r.original).filter(n=>n>=0).length;
   if(signedCount>16)throw Error('Historical G zero-spelling bound exceeded');
   for(let mask=0;mask<2**signedCount&&restored===null;mask++)restored=restore(mask,true);
  }
  if(restored===null){
   // A few historical originals used different numeric punctuation. The only
   // fallback is the recorded original Git object, never a relaxed digest.
   if(!/^[a-f0-9]{40}$/.test(balance.proof.baselineCommit))throw Error('Historical G revision missing');
   restored=execFileSync('git',['show',balance.proof.baselineCommit+':'+story.sourcePath],{cwd:root,encoding:'utf8'});
   if(sha(restored)!==balance.proof.beforeSHA256)throw Error('Historical G exact Git source mismatch: '+story.id);
  }
  raw=restored;
  const {directStateBalanceMigration,...old}=evidence;evidence=old;
  evidenceSHA256=balance.proof.previousEvidenceSHA256;
  if(accept())return accept();
 }
 for(const key of ['owner19FQualificationSourceSync','contextualNpcNumericMigration']){
  const p=evidence[key];
  if(!p||p.afterSHA256!==sha(raw))continue;
  raw=key==='owner19FQualificationSourceSync'?restoreOwnerQualificationSource(raw,p):restorePreCleanupSource(raw,p);
  evidenceSHA256=p.previousEvidenceSHA256;
  if(accept())return accept();
 }
 throw Error('Historical G source is not in the authenticated migration chain: '+story.id);
}
