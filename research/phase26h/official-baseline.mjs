/** Isolated exact 26-F validators, one approved late checkpoint action; no writes to the source/project. */
import {readFile,mkdtemp,open,rename,rm,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {tmpdir} from 'node:os';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {splitAtOpening,reassembleSplit} from './journal-split.mjs';
const [root,source,output]=process.argv.slice(2);
if(!output||resolve(source)===resolve(output))throw Error('Usage: node official-baseline.mjs CHECKOUT PRIVATE_CHECKPOINT AGGREGATE_RECEIPT');
const moduleAt=file=>import(pathToFileURL(resolve(root,file)).href);
const {restoreOwnedText}=await moduleAt('src/storage/format.js');
const {packStoredPayload,packStoredText}=await moduleAt('src/storage/indexeddb.js');
const {prepareVerifiedCommit,consumeVerifiedImport}=await moduleAt('src/storage/verified-import.js');
const {captureRetryCheckpoint,validateRetryCheckpoint,validateCheckedRetryPair,retrySemester}=await moduleAt('src/runtime/retry-checkpoint.js');
const {prepareWorldOperation}=await moduleAt('src/runtime/transactions.js');
const {nextProgression}=await moduleAt('src/runtime/progression.js');
const digest=data=>createHash('sha256').update(data).digest('hex');
const result={sampleSha256:'60618d26a00eadc28626a1e978cacc27366a9a90aaed9578a74a011df05deb37',node:process.version,
 engine:'838a74b5ec0807a71e20067268ec5226a0f22dbc',scope:'unmodified formal Node rules and compression; fsync to temporary file instead of IndexedDB; exactly one formal planned school-action, no story draw and no calendar jump',measurements:{}};
function snapshot(ms,before){
 const after=process.memoryUsage();
 return {ms:Math.round(ms*1000)/1000,rssMiB:Math.round(after.rss/1048576),heapUsedMiB:Math.round(after.heapUsed/1048576),
  maxRssMiB:Math.round(process.resourceUsage().maxRSS/1024),cpuMs:(process.cpuUsage(before).user+process.cpuUsage(before).system)/1000};
}
const ms=async(name,f)=>{
 const t=performance.now(),before=process.cpuUsage();
 const value=await f();
 result.measurements[name]=snapshot(performance.now()-t,before);
 process.stderr.write(name+' '+JSON.stringify(result.measurements[name])+'\n');
 return value;
};
const runtime=w=>w.extensions['teacher-hell/world'];
const temp=await mkdtemp(join(tmpdir(),'teacher-26h-formal-'));
try {
 let bytes=await ms('portable-file-read',()=>readFile(source));
 assert.equal(digest(bytes),result.sampleSha256);
 let p=await ms('cold-restore-parse-and-both-logical-validators',()=>restoreOwnedText(()=>{const text=bytes.toString('utf8');bytes=null;return text;}));
 result.before={date:p.world.position.date,revision:runtime(p.world).revision,history:runtime(p.world).history.length,
  checkpointDate:p.opening.position.date,checkpointRevision:runtime(p.opening).revision,checkpointHistory:runtime(p.opening).history.length,retrySemester:retrySemester(p.world)};
 assert.deepEqual([result.before.date,result.before.revision,result.before.history],['2029-03-08',16944,53440]);
 await ms('unchanged-semester-checkpoint-validation-and-prefix',()=>{
  // This is a checkpoint certificate check, not an authorized failed-attempt restart.
  validateRetryCheckpoint(p.opening);validateCheckedRetryPair(p.opening,p.world);
 });
 const step=await ms('plan-formal-player-action',()=>nextProgression(p.world,{enablePCareer:true,enableTGCareer:true,enableP6:true}));
 assert.equal(step.status,'action');
 assert.deepEqual(step.request.operations.map(x=>x.type),['school-action']);
 const next=await ms('formal-prepare-one-operation',()=>prepareWorldOperation(p.world,step.request));
 assert.equal(next.duplicate,false);
 assert.equal(runtime(next.world).revision,runtime(p.world).revision+1);
 assert.equal(captureRetryCheckpoint(p.world,next.world,p.opening),false);
 const capsule=await ms('verify-detach-live-proposal',()=>prepareVerifiedCommit(next.world,p.opening));
 p=null;
 const proposal=consumeVerifiedImport(capsule);
 result.after={date:proposal.world.position.date,revision:runtime(proposal.world).revision,history:runtime(proposal.world).history.length,
  receiptRecorded:runtime(proposal.world).commits.at(-1).id===next.receipt.id};
 assert.equal(result.after.receiptRecorded,true);
 const packed=await ms('formal-serialize-and-gzip-and-digest',()=>packStoredPayload(proposal));
 result.packed={...packed.metadata,compressedBytes:packed.pages.reduce((n,v)=>n+v.byteLength,0)};
 await ms('temporary-file-write-fsync-and-rename',async()=>{
  const h=await open(join(temp,'incoming'),'wx',0o600);
  try{for(const page of packed.pages)await h.writeFile(page);await h.sync();}
  finally{await h.close();}
  await rename(join(temp,'incoming'),join(temp,'committed'));
  const directory=await open(temp,'r');try{await directory.sync();}finally{await directory.close();}
 });
 // This decomposes an already verified real proposal; it is not delta validation.
 const split=await ms('B-select-shared-prefix-after-real-transaction',()=>splitAtOpening(proposal));
 const rebuilt=await ms('B-rebuild-portable-after-real-transaction',()=>reassembleSplit(split));
 const {portableSaveChunks}=await moduleAt('src/storage/save-json-chunks.js');
 const hashPortable=x=>{const hash=createHash('sha256');for(const part of portableSaveChunks(x))hash.update(part);return hash.digest('hex');};
 const identical=await ms('B-check-exact-byte-equivalence-after-action',()=>hashPortable(rebuilt)===hashPortable(proposal));
 assert.equal(identical,true);
 const hotText=await ms('B-serialize-hot-after-real-transaction',()=>JSON.stringify(split.hot));
 const hotPacked=await ms('B-gzip-and-digest-hot-after-real-transaction',()=>packStoredText(hotText));
 result.packedHot={...hotPacked.metadata,compressedBytes:hotPacked.pages.reduce((n,v)=>n+v.byteLength,0),
  exactReconstruction:identical,includes:'hot world only; unchanged archive/checkpoint and boundary manifest measured by partition-prototype.mjs',
  validation:'only full original formal validation; no incremental validator'};
 result.sourceUnchanged=digest(await readFile(source))===result.sampleSha256;
 assert.equal(result.sourceUnchanged,true);
 result.passed=true;
} catch(error) {
 result.passed=false;result.errorCategory=error.code??error.name;
 process.exitCode=1;
} finally {
 await rm(temp,{recursive:true,force:true});
 await writeFile(output,JSON.stringify(result,null,2)+'\n');
}
