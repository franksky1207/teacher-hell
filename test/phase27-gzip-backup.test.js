import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {gzipBackupChunks,readBackupBytes} from '../src/storage/backup-compression.js';
import {eventWorld} from './support/event-fixtures.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {prepareVerifiedImport,consumeVerifiedImport} from '../src/storage/verified-import.js';
import {gzipBlobFromRestoredSave} from '../web/save-export-blob.js';

test('gzip backup is native canonical V3 JSON bytes and retains exact review digest',async()=>{
 const canonical=encodeSave(createSave(eventWorld(9)));
 const previous=restoreSave(canonical);
 const blob=await gzipBlobFromRestoredSave(previous);
 assert.equal(blob.type,'application/gzip');
 assert.deepEqual(gunzipSync(Buffer.from(await blob.arrayBuffer())),Buffer.from(canonical));
 assert.ok(blob.size<Buffer.byteLength(canonical));
 const {capsule,sourceSha256}=await prepareVerifiedImport(blob);
 assert.equal(sourceSha256,createHash('sha256').update(canonical).digest('hex'));
 assert.deepEqual(consumeVerifiedImport(capsule),previous);
});

test('gzip codec preserves chunked Unicode and recognizes magic bytes, not MIME',async()=>{
 const strings=['中文𠀀','😀é\n','a'.repeat(262144)];
 const zipped=await gzipBackupChunks(strings);
 const unnamed=new Blob([zipped],{type:'application/octet-stream'});
 assert.equal(new TextDecoder().decode(await readBackupBytes(unnamed)),strings.join(''));
 const json=new File(['{}'],'save.json',{type:'application/json'});
 assert.equal(new TextDecoder().decode(await readBackupBytes(json)),'{}');
});

test('gzip rejects truncation, checksum corruption and a wrong wrapper',async()=>{
 const file=gzipSync('{}');
 await assert.rejects(readBackupBytes(new Blob([file.subarray(0,-3)])),{code:'GZIP_INVALID'});
 const wrongCrc=Buffer.from(file);wrongCrc[wrongCrc.length-8]^=1;
 await assert.rejects(readBackupBytes(new Blob([wrongCrc])),{code:'GZIP_INVALID'});
 await assert.rejects(readBackupBytes(new File(['{}'],'save.json.gz')),{code:'GZIP_INVALID'});
});

test('decoded byte budget is enforced while reading gzip, not from metadata',async()=>{
 const zipped=new Blob([gzipSync('a'.repeat(120000))]);
 await assert.rejects(readBackupBytes(zipped,{maxBytes:1000}),{code:'BACKUP_TOO_LARGE'});
 assert.equal((await readBackupBytes(zipped,{maxBytes:120000})).byteLength,120000);
});

test('gzip import never bypasses V3 validation',async()=>{
 await assert.rejects(prepareVerifiedImport(new Blob([gzipSync('{')])) , SyntaxError);
 const invalid=JSON.parse(encodeSave(createSave(eventWorld(8))));invalid.version=4;
 await assert.rejects(prepareVerifiedImport(new Blob([gzipSync(JSON.stringify(invalid))])),{code:'VERSION'});
});

test('without native gzip support raw JSON remains available',async()=>{
 const {CompressionStream,DecompressionStream}=globalThis;
 try{
  globalThis.CompressionStream=globalThis.DecompressionStream=undefined;
  assert.throws(()=>gzipBackupChunks(['{}']),{code:'GZIP_UNAVAILABLE'});
  await assert.rejects(readBackupBytes(new Blob([gzipSync('{}')])),{code:'GZIP_UNAVAILABLE'});
  const plain=new Blob(['{}']);
  assert.equal(new TextDecoder().decode(await readBackupBytes(plain)),'{}');
 }finally{Object.assign(globalThis,{CompressionStream,DecompressionStream});}
});

test('staging an internal gzip transfer yields an original JSON Blob',async()=>{
 const {stagedJSONDownload}=await import('../src/storage/backup-compression.js');
 const canonical=encodeSave(createSave(eventWorld(10)));
 const staged=await gzipBlobFromRestoredSave(restoreSave(canonical));
 const original=await stagedJSONDownload(staged);
 assert.equal(original.type,'application/json');
 assert.equal(await original.text(),canonical);
});

test('read-only assembly releases each physical record without changing canonical bytes',async()=>{
 const {split,assemble}=await import('../src/runtime/columns.js');
 const canonical=encodeSave(createSave(eventWorld(11)));
 const payload=restoreSave(canonical);
 const physical=[...split(payload)].map(([key,v])=>({key,body:JSON.stringify(v)}));
 assert.equal(encodeSave(assemble(physical)),canonical);
 assert.ok(physical.every(Boolean));
 const readOnly=physical.slice();
 assert.equal(encodeSave(assemble(readOnly,{consume:true})),canonical);
 assert.ok(readOnly.every(v=>v===null));
 assert.ok(physical.every(Boolean));
});

test('real default expansion limit rejects oversized decoded data',async()=>{
 const {MAX_BACKUP_OUTPUT_BYTES}=await import('../src/storage/backup-compression.js');
 const zeros=new Uint8Array(256*1024);
 let remaining=MAX_BACKUP_OUTPUT_BYTES+1;
 // An isolated, finite boundary fixture; do not allocate a larger input buffer.
 const source=new ReadableStream({
  pull(controller){
   if(!remaining){controller.close();return;}
   const n=Math.min(remaining,zeros.byteLength);remaining-=n;
   controller.enqueue(zeros.subarray(0,n));
  }
 });
 const compressed=await new Response(source.pipeThrough(new CompressionStream('gzip'))).blob();
 await assert.rejects(readBackupBytes(compressed),{code:'BACKUP_TOO_LARGE'});
});
