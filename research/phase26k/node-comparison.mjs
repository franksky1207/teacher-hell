/** One isolated formal school-action on a verified immutable late v3 copy.
 * Node is a separate measurement from browser Worker/native IDB.
 * Writes only an aggregate receipt, never publishes a save.
 */
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createReadStream} from 'node:fs';
import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const [root,source,output,mode]=process.argv.slice(2);
assert.ok(root&&source&&output&&['baseline','candidate'].includes(mode));
assert.notEqual(resolve(source),resolve(output));
const load=path=>import(pathToFileURL(resolve(root,path)));
const {restoreOwnedText,claimCheckedOpening}=await load('src/storage/format.js');
const {prepareVerifiedCommit,prepareVerifiedStoredCommit,consumeVerifiedImport}=await load('src/storage/verified-import.js');
const {packStoredPayload}=await load('src/storage/indexeddb.js');
const {prepareWorldOperation,prepareWorldDraftForStoredCommit}=await load('src/runtime/transactions.js');
const {captureRetryCheckpoint}=await load('src/runtime/retry-checkpoint.js');
const {nextProgression}=await load('src/runtime/progression.js');
const {runtimeOf}=await load('src/runtime/model.js');
const {academicState}=await load('src/runtime/academics.js');
const {portableSaveChunks}=await load('src/storage/save-json-chunks.js');
const expected='60618d26a00eadc28626a1e978cacc27366a9a90aaed9578a74a011df05deb37';
const hash=x=>createHash('sha256').update(x).digest('hex');
async function shaFile(){
 const digest=createHash('sha256');
 for await(const part of createReadStream(source))digest.update(part);
 return digest.digest('hex');
}
function shaParts(parts){
 const digest=createHash('sha256');let bytes=0;
 for(const part of parts){const b=Buffer.byteLength(part);bytes+=b;digest.update(part);}
 return {sha256:digest.digest('hex'),bytes};
}
function shaValue(value){return shaParts(portableSaveChunks({world:value}));}
const r={node:process.version,mode,expected,stages:{},scope:'Node only; exactly one formal school-action, no IDB and no follow-up draw'};
const timed=async(label,fn)=>{
 const t=performance.now(),value=await fn();
 r.stages[label]={ms:performance.now()-t,peakRssMiB:process.resourceUsage().maxRSS/1024};
 return value;
};
try{
 assert.equal(await shaFile(),expected);
 let payload=await timed('strictReadJsonAndBothValidators',()=>restoreOwnedText(()=>readFile(source,'utf8'),{transactionSource:mode==='candidate'}));
 const {world,opening}=payload;
 r.rules=world.versions.rules;r.baseRevision=runtimeOf(world).revision;
 assert.deepEqual([world.position.date,runtimeOf(world).revision,runtimeOf(world).history.length],['2029-03-08',16944,53440]);
 const plan=nextProgression(world,{enablePCareer:true,enableTGCareer:true,enableP6:true});
 assert.deepEqual(plan.request.operations.map(op=>op.type),['school-action']);r.requestSha256=hash(JSON.stringify(plan.request));
 const next=await timed('prepare',()=>mode==='baseline'?prepareWorldOperation(world,plan.request):prepareWorldDraftForStoredCommit(world,plan.request));
 assert.equal(next.duplicate,false);assert.equal(captureRetryCheckpoint(world,next.world,opening),false);
 const published=await timed('fullProposalAndOpeningValidationAndDetach',()=>consumeVerifiedImport(mode==="candidate"?prepareVerifiedStoredCommit(next.world,opening,claimCheckedOpening(payload)):prepareVerifiedCommit(next.world,opening)));
 payload=null;
 const p=await timed('gzipAndSerialization',()=>packStoredPayload(published));
 const rt=runtimeOf(published.world),n=published.world.numeric;
 assert.deepEqual([published.world.position.date,rt.revision,rt.history.length],['2029-03-09',16945,53448]);
 r.after={date:published.world.position.date,revision:rt.revision,history:rt.history.length};
 r.packed={sha256:p.metadata.sha256,rawBytes:p.metadata.rawBytes,compressedBytes:p.pages.reduce((a,v)=>a+v.byteLength,0)};
 r.portable=shaParts(portableSaveChunks(published));
 // Hash whole fields, no player data is written to disk.
 r.evidence={world:shaValue(published.world),opening:shaValue(published.opening),
  history:shaValue(rt.history),commits:shaValue(rt.commits),numericReceipts:shaValue(n.receipts),
  numericWorld:shaValue(n.evolution.world),enrollments:shaValue(published.world.enrollments),
  academics:shaValue(academicState(published.world)),events:shaValue(published.world.events),rng:shaValue(published.world.random),receipt:shaValue(next.receipt)};
 r.unchanged=await shaFile()===expected;assert.equal(r.unchanged,true);r.passed=true;
}catch(error){r.passed=false;r.failure=error.code??error.name;process.exitCode=1;console.error(error);}
finally{await writeFile(output,JSON.stringify(r,null,2)+'\n');}
