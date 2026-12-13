/** Hypothetical address indexes, not authority or an incremental rules validator. */
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {gzipSync} from 'node:zlib';
import {performance} from 'node:perf_hooks';
import assert from 'node:assert/strict';
const [source,out]=process.argv.slice(2);
if(!out||source===out)throw Error('usage: node archive-index-sample.mjs PRIVATE_V3 AGGREGATE_RECEIPT');
const raw=await readFile(source);
const sha='60618d26a00eadc28626a1e978cacc27366a9a90aaed9578a74a011df05deb37';
assert.equal(createHash('sha256').update(raw).digest('hex'),sha);
const {opening}=JSON.parse(raw.toString('utf8'));
const r=opening.extensions['teacher-hell/world'];
assert.equal(r.history.length,51938);
assert.equal(r.commits.length,16396);
const calc=(records,map)=>{
 const t=performance.now();const buf=Buffer.from(JSON.stringify(records.map(map)));const serializeMs=performance.now()-t;
 const start=performance.now();const packed=gzipSync(buf,{level:6});
 return {records:records.length,bytes:buf.byteLength,gzipBytes:packed.byteLength,serializeMs,gzipMs:performance.now()-start};
};
// In a per-archive descriptor the archive ordinal and attempt dictionary can
// be shared. This conservative index keeps the complete identifiers per row.
const history=calc(r.history,h=>[h.id,h.order,h.attemptId,h.operationId]);
const commits=calc(r.commits,c=>[c.attemptId,c.id,c.revision,createHash('sha256').update(c.request).digest('base64url')]);
const total={bytes:history.bytes+commits.bytes,gzipBytes:history.gzipBytes+commits.gzipBytes};
await writeFile(out,JSON.stringify({sha,scope:'illustrative read-only key/order/request-fingerprint tables; no legal behavior or independent validation; no names/rows exported; gzip zlib6, not an IDB/server measurement',history,commits,total,
 addedToHotIfEagerlyDecodedBytes:total.bytes,canKeepReadOnlyAndPaged:true},null,2)+'\n');
