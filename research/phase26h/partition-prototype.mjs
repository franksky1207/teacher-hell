/** Isolated study only. Never run against a player's storage. Writes toy files to a private
 * temp directory, and only aggregate counters to the selected receipt. Nothing is installed.
 * Usage: node --expose-gc [--max-old-space-size=2800] partition-prototype.mjs CHECKOUT SAVE RECEIPT
 */
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {openSync,closeSync,writeSync,fsyncSync,mkdtempSync,writeFileSync,readFileSync,renameSync,rmSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {tmpdir,totalmem,availableParallelism,cpus} from 'node:os';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {resolve,join} from 'node:path';

const [checkout,source,out]=process.argv.slice(2);
assert(checkout&&source&&out,'Required: CHECKOUT SAVE RECEIPT');
const tree=execFileSync('git',['rev-parse','HEAD^{tree}'],{cwd:checkout,encoding:'utf8'}).trim();
assert.equal(tree,'69967af69769bf943448f3102bef600e36bd1cfc');
const code=pathToFileURL(resolve(checkout)+'/').href;
const {packStoredPayload,packStoredText,unpackStoredText}=await import(code+'src/storage/indexeddb.js');
const {portableSaveChunks}=await import(code+'src/storage/save-json-chunks.js');
const {yearData}=await import(code+'src/calendar/calendar.js');
const digest=x=>createHash('sha256').update(x).digest('hex');
const exactDigest='60618d26a00eadc28626a1e978cacc27366a9a90aaed9578a74a011df05deb37';
const stages=[];
const mem=()=>({rss:process.memoryUsage().rss,peakRss:process.resourceUsage().maxRSS*1024,heapUsed:process.memoryUsage().heapUsed});
async function measure(name,fn){
 const before=mem(),start=performance.now(),cpu=process.cpuUsage();
 try{return await fn();}
 finally{const diff=process.cpuUsage(cpu);stages.push({name,wallMs:performance.now()-start,cpuMs:(diff.user+diff.system)/1000,before,after:mem()});}
}
const size=o=>Buffer.byteLength(JSON.stringify(o));
const stats=o=>Object.fromEntries(Object.entries(o).map(([k,v])=>[k,{bytes:size(v),...(Array.isArray(v)?{rows:v.length}:{})}]));
const runtime=w=>w.extensions['teacher-hell/world'];
let file=await measure('source read buffer',()=>readFileSync(source));
const fileBytes=file.byteLength;
assert.equal(fileBytes,209665175);assert.equal(digest(file),exactDigest);
const v3=await measure('A parse portable v3 (no semantic validation in this comparison)',()=>JSON.parse(file.toString('utf8')));
file=null;globalThis.gc?.();
const {world,opening}=v3, wr=runtime(world),or=runtime(opening);
assert(v3.version===3&&world.position.date==='2029-03-08'&&opening.position.date==='2029-01-19'&&wr.revision===16944&&or.revision===16396);
const key=(attemptId,id)=>JSON.stringify([attemptId,id]);
const byOp=new Map(wr.commits.map(c=>[key(c.attemptId,c.id),c]));
const commitAt=h=>byOp.get(key(h.attemptId,h.operationId));
assert.equal(byOp.size,wr.commits.length);
assert(wr.history.every(h=>commitAt(h)?.historyIds.includes(h.id)));
const cutoffs=[];
const target=wr.plan.startYear;
for(let grade=1;grade<=3;grade++){
 const winter=yearData(target+grade,wr.plan.calendarVersion).winterFinal;
 const day=wr.history.filter(h=>h.at.date===winter);
 const read=day.find(h=>h.type==='semester-review-read');
 const departure=day.find(h=>h.cursor===read.cursor&&h.type==='school-movement-check'&&h.data.direction==='out'&&h.data.gender!==null);
 const finish=departure&&day.find(h=>h.type==='phase20-avg-finish'&&h.data.sourceId===departure.id);
 assert(read&&(!departure||finish));
 cutoffs.push({semester:'高'+['一','二','三'][grade-1]+'上',revision:commitAt(finish??read).revision,at:winter,includesBoundary:true,
  rule:'winter completed last slot; semester-review-read and any required departure AVG finish'});
 if(grade<3){
  const summer=yearData(target+grade,wr.plan.calendarVersion).summerCamp;
  const start=wr.history.find(h=>h.at.date===summer&&h.type==='time');
  assert(start);
  // Keep the complete new summer-entry operation (and any entry AVG) on the new side.
  // In this sample no summer arrival is hit. Formal publication would wait for the checkpoint.
  cutoffs.push({semester:'高'+['一','二','三'][grade-1]+'下',revision:commitAt(start).revision-1,at:summer,includesBoundary:false,rule:'stop before summer-entry operation'});
 }
}
assert.equal(cutoffs.at(-1).revision,or.revision);
cutoffs.push({semester:'高三下（進行中）',revision:wr.revision,at:world.position.date,includesBoundary:true,rule:'existing sampled head'});
const byInterval=rev=>cutoffs.findIndex(x=>rev<=x.revision);
const hist=Array.from(cutoffs,()=>[]),commits=Array.from(cutoffs,()=>[]),numeric=Array.from(cutoffs,()=>[]);
const receiptRevision=new Map();
for(const c of wr.commits){commits[byInterval(c.revision)].push(c);for(const id of c.numericReceiptIds)receiptRevision.set(id,c.revision);}
for(const h of wr.history)hist[byInterval(commitAt(h).revision)].push(h);
const nonlinked=[];
for(const r of world.numeric.receipts){const rev=receiptRevision.get(r.id);(rev===undefined?nonlinked:numeric[byInterval(rev)]).push(r);}
assert(hist.flat().every((h,i)=>h===wr.history[i])&&commits.flat().every((c,i)=>c===wr.commits[i]));
const strictPrefix=await measure('exact row-by-row world/opening prefix check',()=>{
 const groups={history:[wr.history,or.history],commits:[wr.commits,or.commits],numericReceipts:[world.numeric.receipts,opening.numeric.receipts],
  events:[world.events,opening.events],facts:[wr.facts,or.facts],stages:[wr.stages,or.stages],effects:[wr.effects,or.effects]};
 return Object.fromEntries(Object.entries(groups).map(([k,[a,b]])=>{
  const matches=b.map((x,i)=>a[i]!==undefined&&JSON.stringify(a[i])===JSON.stringify(x));
  let end=matches.indexOf(false);if(end<0)end=matches.length;
  return [k,{worldRows:a.length,openingRows:b.length,worldBytes:size(a),openingBytes:size(b),exactInitialRows:end,
   equalRowsAtSameIndex:matches.filter(Boolean).length,exactPrefixArrayBytes:size(b.slice(0,end)),
   equalPrefixDataBytes:end?size(b.slice(0,end))-2:0}];
 }));
});
assert.equal(strictPrefix.history.exactInitialRows,or.history.length);
assert.equal(strictPrefix.commits.exactInitialRows,or.commits.length);
const academicTypes=new Set(['academic','academic-opening','semester-review','semester-review-read','annual-success','annual-failure','school-movement-check']);
const oldN=hist.slice(0,-1).reduce((s,x)=>s+x.length,0);
assert.equal(oldN,or.history.length);
function withJournal(w,history,commits){
 const ex=w.extensions;
 return {...w,extensions:{...ex,'teacher-hell/world':{...runtime(w),history,commits}}};
}
const hot=withJournal(world,hist.at(-1),commits.at(-1));
const retry=withJournal(opening,[],[]);
const merged=(cur,checkpoint,pairs)=>{
 const history=pairs.flatMap(q=>q.history),commits=pairs.flatMap(q=>q.commits);
 return {...v3,world:withJournal(cur,history.concat(runtime(cur).history),commits.concat(runtime(cur).commits)),
  opening:withJournal(checkpoint,history,commits)};
};
let privateTmp;
const writeAll=(p,pages)=>{
 const fd=openSync(p,'w',0o600);
 try{for(const b of pages){let off=0;while(off<b.byteLength)off+=writeSync(fd,b,off,b.byteLength-off);}fsyncSync(fd);}
 finally{closeSync(fd);}
};
const writeAtomic=(p,pages)=>{writeAll(p+'.new',pages);renameSync(p+'.new',p);const fd=openSync(privateTmp,'r');try{fsyncSync(fd);}finally{closeSync(fd);}};
const codecStats=x=>({rawBytes:x.metadata.rawBytes,gzipBytes:x.pages.reduce((n,p)=>n+p.byteLength,0),pageCount:x.pages.length});
const readAsPages=(p,meta)=>{const b=readFileSync(p);return Array.from({length:meta.chunkCount},(_,i)=>b.subarray(i*262144,(i+1)*262144));};
const hashPortable=payload=>{let bytes=0;const h=createHash('sha256');for(const s of portableSaveChunks(payload)){bytes+=Buffer.byteLength(s);h.update(s);}return {bytes,sha256:h.digest('hex')};};
const whole=await measure('A existing physical full v3 serialize and compress',()=>packStoredPayload(v3));
assert.equal(whole.metadata.rawBytes,fileBytes);
const hotPack=await measure('B hot core serialize and compress only (no formal validation)',()=>packStoredText(JSON.stringify(hot)));
const retryPack=await measure('B once per checkpoint serialize and compress (no formal validation)',()=>packStoredText(JSON.stringify(retry)));
const parts=[];
const buckets=[];
for(const [i,b] of cutoffs.entries()){
 const history=hist[i], tx=commits[i], nums=numeric[i], academic=history.filter(x=>academicTypes.has(x.type));
 const phasePack=await measure('profile term pair gzip '+(i+1),()=>packStoredText(JSON.stringify({history,commits:tx})));
 const [hpack,cpack]=await Promise.all([packStoredText(JSON.stringify(history)),packStoredText(JSON.stringify(tx))]);
 buckets.push({...b,historyRows:history.length,historyBytes:hpack.metadata.rawBytes,historyGzipBytes:codecStats(hpack).gzipBytes,
  commitRows:tx.length,commitBytes:cpack.metadata.rawBytes,commitGzipBytes:codecStats(cpack).gzipBytes,
  numericReceipts:nums.length,numericReceiptBytes:size(nums),
  academicJournalRows:academic.length,academicJournalBytes:size(academic),
  operationsAcademicRows:history.filter(h=>h.type==='academic').length,...(i===cutoffs.length-1?{suffixOnly:true}:{jointArchive:codecStats(phasePack)})});
 if(i<cutoffs.length-1)parts.push(phasePack);
}
const rowRange=(h,c)=>({historyRows:h.length,commitRows:c.length,firstHistoryOrder:h[0]?.order??null,
 lastHistoryOrder:h.at(-1)?.order??null,firstRevision:c[0]?.revision??null,lastRevision:c.at(-1)?.revision??null});
const record={kind:'isolated-gzip-study-v1',portableVersion:3,revision:wr.revision,checkpointRevision:or.revision,
 boundaryRule:'full transactions; summer entry on new side, winter after review/departure',
 identityCommitment:digest(JSON.stringify(world.identity)),sourceCommitment:exactDigest,
 segments:[...parts.map((p,i)=>({key:'term-'+i,...rowRange(hist[i],commits[i]),...p.metadata})),{key:'retry',...retryPack.metadata},{key:'hot',...rowRange(hist.at(-1),commits.at(-1)),...hotPack.metadata}]};
const manifest=Buffer.from(JSON.stringify(record));
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const rangeFields=['historyRows','commitRows','firstHistoryOrder','lastHistoryOrder','firstRevision','lastRevision'];
function structuralHot(header,candidate){
 assert.equal(header.kind,'isolated-gzip-study-v1');
 assert.equal(header.identityCommitment,digest(JSON.stringify(candidate.identity)),'different career/attempt input');
 const tar=runtime(candidate), runs=header.segments.filter(s=>s.key.startsWith('term-'));
 assert.equal(tar.revision,header.revision);
 assert.equal(runs.length,5);
 for(let i=0;i<runs.length;i++){
  const prior=runs[i-1], cur=runs[i];
  assert.equal(cur.key,'term-'+i);
  assert.equal(cur.firstRevision,prior?prior.lastRevision+1:1);
  assert.equal(cur.firstHistoryOrder,prior?prior.lastHistoryOrder+1:1);
  assert.equal(cur.lastRevision-cur.firstRevision+1,cur.commitRows);
  assert.equal(cur.lastHistoryOrder-cur.firstHistoryOrder+1,cur.historyRows);
 }
 assert.equal(runs.at(-1).lastRevision,header.checkpointRevision);
 const hdesc=header.segments.find(r=>r.key==='hot');
 const range=rowRange(tar.history,tar.commits);
 assert(same(Object.fromEntries(rangeFields.map(k=>[k,hdesc[k]])),range),'hot payload disagrees with manifest counts/ranges');
 assert.equal(range.firstRevision,header.checkpointRevision+1);
 assert.equal(range.firstHistoryOrder,runs.at(-1).lastHistoryOrder+1);
 assert.equal(range.lastRevision,header.revision);
 assert(tar.commits.every((c,i)=>c.revision===range.firstRevision+i));
 assert(tar.history.every((h,i)=>h.order===range.firstHistoryOrder+i));
 const histBy=new Map(tar.history.map(h=>[h.id,h]));
 assert.equal(histBy.size,tar.history.length);
 for(const c of tar.commits)for(const id of c.historyIds){
  const h=histBy.get(id);
  assert(h&&h.operationId===c.id&&h.attemptId===c.attemptId,'hot commit references unrelated history');
  histBy.delete(id);
 }
 assert.equal(histBy.size,0);
 return range;
}
function structuralRetry(header,checkpoint){
 const r=runtime(checkpoint);
 assert.equal(r.revision,header.checkpointRevision);
 assert(r.history.length===0&&r.commits.length===0,'old detailed journal must not reside in checkpoint core');
}

const directions={assessment:'All archived objects remain logically present via exact reconstruction, not deletion or a covered semantic local validator.',
 setup:'Completed semester files and checkpoint written once off measured ordinary-write path',
 io:'Same temp filesystem for both arms; fsync of file + parent dir after rename. Warm system cache; not IndexedDB, no multi-file crash protocol, no safety comparison.'
};
let currentAndOne,totalReassembled,restoreCheckpoint,checks,freshCodecProcesses;
try{
 privateTmp=mkdtempSync(join(tmpdir(),'26h-'));
 const dir=p=>join(privateTmp,p);
 writeAll(dir('whole'),whole.pages);
 for(const [i,p] of parts.entries())writeAll(dir('term-'+i),p.pages);
 writeAll(dir('retry'),retryPack.pages);
 writeAll(dir('hot'),hotPack.pages);writeAll(dir('manifest'),[manifest]);
 if(process.env.PHASE26H_FRESH_RSS!=='0'){
  const child=fileURLToPath(new URL('./codec-rss-child.mjs',import.meta.url));
  freshCodecProcesses=[];
  for(const [arm,path,meta] of [['A','whole',whole.metadata],['B','hot',hotPack.metadata]]){
   const output=execFileSync(process.execPath,['--expose-gc','--max-old-space-size=1800',child,code,dir(path),JSON.stringify(meta),arm],{encoding:'utf8',timeout:60000});
   freshCodecProcesses.push(JSON.parse(output));
  }
 }
 const reread=(p,meta)=>unpackStoredText(meta,readAsPages(dir(p),meta));
 for(let n=1;n<=3;n++){
  // Paired slices; fixed single-process sequence, not independent device trials.
  const jobs=n%2?['A','B']:['B','A'];
  await measure('B structural hot head/range/ownership check '+n,()=>structuralHot(record,hot));
  for(const arm of jobs){
   const p=arm==='A'?await measure('A repeated full v3 serialize+compress '+n,()=>packStoredPayload(v3)):
    await measure('B repeated hot-only serialize+compress '+n,()=>packStoredText(JSON.stringify(hot)));
   if(arm==='A')await measure('A full pages temp-file fsync replace '+n,()=>writeAtomic(dir('whole'),p.pages));
   if(arm==='B')await measure('B hot pages+manifest temp-file fsync replace '+n,()=>{writeAtomic(dir('hot'),p.pages);writeAtomic(dir('manifest'),[manifest]);});
  }
 }
 globalThis.gc?.();
 await measure('A cold-path bytes read + checksum + inflate + parse; file system already warm, no formal validation',async()=>{
  const j=JSON.parse(await reread('whole',whole.metadata));assert.equal(runtime(j.world).revision,wr.revision);
 });
 globalThis.gc?.();
 currentAndOne=await measure('B head + hot read/checksum/inflate/parse; incomplete view (not playable)',async()=>{
  assert.equal(digest(readFileSync(dir('manifest'))),digest(manifest));
  return JSON.parse(await reread('hot',hotPack.metadata));
 });
 assert.equal(runtime(currentAndOne).history.length,hist.at(-1).length);
 await measure('B structural validation after hot read (not game rules)',()=>structuralHot(record,currentAndOne));
 assert.throws(()=>structuralHot(record,{...currentAndOne,identity:{...currentAndOne.identity,careerId:'isolated-wrong-study-id'}}));
 assert.throws(()=>structuralHot(record,withJournal(currentAndOne,runtime(currentAndOne).history.slice(1),runtime(currentAndOne).commits)));
 const badRange=structuredClone(record);badRange.segments[0].firstRevision+=1;
 assert.throws(()=>structuralHot(badRange,currentAndOne));
 await measure('B read one sealed term lazy; not a semantic journal projection',async()=>{
  const t=JSON.parse(await reread('term-3',parts[3].metadata));assert.equal(t.history.length,hist[3].length);
 });
 restoreCheckpoint=await measure('B read checkpoint core only; not formal retry or fork',async()=>JSON.parse(await reread('retry',retryPack.metadata)));
 structuralRetry(record,restoreCheckpoint);
 globalThis.gc?.();
 let rebuild;
 totalReassembled=await measure('B exact portable reconstruction incl all archive read/checksum/inflate/parse + v3 output serialization/hash',async()=>{
  const inputs=[];
  for(let i=0;i<5;i++)inputs.push(JSON.parse(await reread('term-'+i,parts[i].metadata)));
  rebuild=merged(currentAndOne,restoreCheckpoint,inputs);
  return hashPortable(rebuild);
 });
 assert.deepEqual(totalReassembled,{bytes:fileBytes,sha256:exactDigest});
 await measure('B strict-equivalent retry input reconstruction only; not fork or persist',()=>{
  assert.equal(hashPortable({...v3,world:rebuild.opening,opening:rebuild.opening}).sha256,
   hashPortable({...v3,world:v3.opening,opening:v3.opening}).sha256);
 });
 rebuild=null;
 const wrong=readAsPages(dir('term-0'),parts[0].metadata).map(x=>Buffer.from(x));
 wrong[0][10]^=0x10;
 await assert.rejects(unpackStoredText(parts[0].metadata,wrong),{code:'CORRUPT'});
 await assert.rejects(unpackStoredText(parts[0].metadata,readAsPages(dir('term-1'),parts[1].metadata)),{code:'CORRUPT'});
 checks={originalPrefixExact:true,exactReassembly:true,retryReassemblyExact:true,badCompressedByteRejected:true,swappedTermAgainstExpectedDescriptorRejected:true,structuralHotBoundsAndCommitOwnership:true,wrongHotCareerRejected:true,truncatedHotHistoryRejected:true,rangedDescriptorMutationRejected:true,
  limits:'Recomputed manifests, CAS/ABA, legitimate game semantics, partial persistence and portable imports are not implemented by this prototype.'};
}finally{if(privateTmp)rmSync(privateTmp,{recursive:true,force:true});}
const structure=w=>({top:stats(w),runtime:stats(runtime(w)),extensions:stats(w.extensions),numeric:stats(w.numeric),
 evolution:stats(w.numeric.evolution),evolutionWorld:stats(w.numeric.evolution.world),registry:stats(w.numeric.evolution.world.registry)});
const pieces={originalBytes:fileBytes,currentWorldBytes:size(world),openingWorldBytes:size(opening),
  duplicateJournalRowDataBytes:strictPrefix.history.equalPrefixDataBytes+strictPrefix.commits.equalPrefixDataBytes,
  onceArchivedRows:cutoffs.slice(0,-1).reduce((sum,x,i)=>sum+hist[i].length+commits[i].length,0),
  immutableDataClaim:'Physical study isolates candidate append-only history/commit rows. Full runtime validators still read these rows; this is not proof they can be omitted from the formal domain inputs.',
  packedA:codecStats(whole),packedB:{hot:codecStats(hotPack),retry:codecStats(retryPack),archives:parts.map(codecStats),manifestBytes:manifest.byteLength},
  packedBTotalBytes:manifest.byteLength+[hotPack,retryPack,...parts].reduce((n,p)=>n+codecStats(p).gzipBytes,0),
  packedBOrdinaryWriteBytes:manifest.byteLength+codecStats(hotPack).gzipBytes};
const receipt={mode:'isolated physical proposal; no modification to production storage or game rules',tree,node:process.version,
 hardware:{cpus:availableParallelism(),cpuModel:cpus()[0]?.model,ram:totalmem()},checkpoint:{sourceSha256:exactDigest,worldRevision:wr.revision,openingRevision:or.revision,
 worldDate:world.position.date,openingDate:opening.position.date},directions,checks,reassembly:totalReassembled,pieces,groups:buckets,
 sourceUnchanged:digest(readFileSync(source))===exactDigest,world:structure(world),opening:structure(opening),strictPrefix,
 academic:{note:'Academic operation facts are persisted inside history. The broad journal bucket includes boundary/roster entries; byte size is already part of history and must not be added again.',
 otherNumericReceiptsNotLinked:{rows:nonlinked.length,bytes:size(nonlinked)}},freshCodecProcesses,stages};
writeFileSync(out,JSON.stringify(receipt,null,2)+'\n');
console.log(JSON.stringify({checked:checks,parts:pieces,termRows:buckets.map(x=>[x.semester,x.historyRows,x.commitRows])},null,2));
