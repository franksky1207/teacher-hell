/** Spawned by partition-prototype.mjs. Pure byte workload, not an alternative verifier. */
import {openSync,writeSync,fsyncSync,readFileSync,closeSync,unlinkSync} from 'node:fs';
import assert from 'node:assert/strict';
const [root,path,desc,arm]=process.argv.slice(2);
const {unpackStoredText,packStoredPayload,packStoredText}=await import(root+'src/storage/indexeddb.js');
const meta=JSON.parse(desc), timings=[];
const clock=(a)=>{const t=performance.now(), m=process.resourceUsage().maxRSS*1024;return ()=>timings.push({label:a,ms:performance.now()-t,peakRssBefore:m,peakRssAfter:process.resourceUsage().maxRSS*1024});};
const before=process.memoryUsage().rss;
let ended=clock('physical read + checksum + inflate');
const raw=readFileSync(path);
let txt=await unpackStoredText(meta,Array.from({length:meta.chunkCount},(_,i)=>raw.subarray(i*262144,(i+1)*262144)));
ended();
ended=clock('parse');
const world=JSON.parse(txt); txt=null;
ended();
globalThis.gc?.();
ended=clock('re-serialize and gzip');
const p=await (arm==='A'?packStoredPayload(world):packStoredText(JSON.stringify(world)));
ended();
assert.equal(p.metadata.rawBytes,meta.rawBytes);
assert.equal(p.metadata.sha256,meta.sha256);
ended=clock('write and fsync isolated data file');
const filename=path+'.codec-child';
const fd=openSync(filename,'wx',0o600);
try{for(const b of p.pages){let off=0;while(off<b.byteLength)off+=writeSync(fd,b,off,b.byteLength-off);}fsyncSync(fd);}
finally{closeSync(fd);unlinkSync(filename);}
ended();
process.stdout.write(JSON.stringify({arm,sourceRawBytes:meta.rawBytes,processStartupRss:before,
 processPeakRss:process.resourceUsage().maxRSS*1024,serializedSamePhysicalSha:true,timings,
 limitation:'A complete v3 codec path vs B hot-only codec path; no formal validation, no style/delta validator, no browser RSS or IDB.'}));
