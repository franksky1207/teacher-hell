#!/usr/bin/env node
/** Measure only the physical encoding stage, not official acceptance:
 * use the read-only original with the reviewed hash, compare each encoding
 * in its own Node process, then verify that decompressed bytes match.
 */
import {readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {performance} from 'node:perf_hooks';
import {packStoredText,packStoredPayload,unpackStoredText} from '../../src/storage/indexeddb.js';
const [source,mode,output]=process.argv.slice(2);
if(!source||!['full-string','bounded'].includes(mode)||!output)throw Error('Provide source, full-string|bounded and receipt');
const expectedHashes=new Set(['2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41','60618d26a00eadc28626a1e978cacc27366a9a90aaed9578a74a011df05deb37']);
const digest=s=>createHash('sha256').update(s).digest('hex');
let input=readFileSync(source,'utf8');
const sha256=digest(input);
if(!expectedHashes.has(sha256))throw Error('Unexpected test source hash');
const payload=JSON.parse(input);input=null;globalThis.gc?.();
const state=()=>({...process.memoryUsage(),nodeRssHighWater:process.resourceUsage().maxRSS*1024});
const before=state(),start=performance.now();
const packed=mode==='bounded'?await packStoredPayload(payload):await packStoredText(JSON.stringify(payload));
const milliseconds=performance.now()-start,after=state();
const recovered=await unpackStoredText(packed.metadata,packed.pages);
if(digest(recovered)!==sha256)throw Error('Output logical bytes differ');
writeFileSync(output,JSON.stringify({scope:'Isolated Node physical encode only; no official validation or browser claims',mode,node:process.version,sha256,
 milliseconds,before,after,compressedBytes:packed.pages.reduce((a,p)=>a+p.byteLength,0),physical:packed.metadata,exactDecodedBytes:true},null,2)+'\n');
