import assert from 'node:assert/strict';
import test from 'node:test';
import {PRIVATE_TIME_ASSET_FILES,PRIVATE_TIME_MODULE_FILES} from '../web/private-time-assets.js';
import {createSealedPrivateTimeAssetReader,markerKey,resourceKey,sha256} from '../web/player-resource-store.js';
const root=new URL('https://example.test/teacher-hell/'),prefix=new URL('preview/',root);
const data=Uint8Array.from([82,73,70,70,1,0,0,0,87,69,66,80,1,2,3]);
const digest=await sha256(data),path='preview/private-time/'+digest+'.webp';
const version={releaseId:'c'.repeat(64),sourceCommit:'d'.repeat(40),commonSHA256:'f'.repeat(64),
 privateTimeAssets:Object.fromEntries(PRIVATE_TIME_ASSET_FILES.map(p=>[p,{path,sha256:digest,size:data.length}])),
 privateTimeModules:PRIVATE_TIME_MODULE_FILES};
const entry={path,category:'asset',size:data.length,sha256:digest,required:true,background:'all',dependencies:[]};
const common={...entry,path:'three-page-release.json',category:'release',sha256:version.commonSHA256};
const pin={manifest:{schema:'player-resources/1',releaseId:version.releaseId,sourceCommit:version.sourceCommit,files:[entry,common]},paths:{[path]:digest}};
const requested=new URL(PRIVATE_TIME_ASSET_FILES[0],prefix);
test('formal private media reads only exact release cache and verifies body SHA, never fetched fallback',async()=>{
 let response=new Response(data),count=0;
 const read=createSealedPrivateTimeAssetReader({projectRoot:root,sealedRelease:version,origin:root.origin,
  storage:{async match(k){if(k===markerKey(root,'release/'+version.releaseId))return Response.json(pin);if(k===resourceKey(root,digest))return response.clone();return null;}},
  fetcher:async()=>{count++;throw Error('unexpected network');}});
 assert.deepEqual(new Uint8Array(await (await read(requested)).arrayBuffer()),data);
 response=new Response(Uint8Array.from(data,n=>n^1));
 assert.equal(await read(requested),null);
 assert.equal(await read(new URL(requested.href+'?refresh=x')),null);
 assert.equal(await read(requested.href.replace('example.test','invalid.test')),null);
 assert.equal(count,0);
});
test('uninstalled Studio uses only the exact SHA-addressed media and never changes any marker',async()=>{
 let calls=[],wrong=false;
 const read=createSealedPrivateTimeAssetReader({projectRoot:root,sealedRelease:version,origin:root.origin,fromCacheOnly:false,
  storage:{async match(){return null;}},fetcher:async(url,opts)=>{calls.push([url.href,opts.redirect]);return new Response(wrong?Uint8Array.from(data,n=>n^1):data);}});
 assert.deepEqual(new Uint8Array(await (await read(requested)).arrayBuffer()),data);
 wrong=true;assert.equal(await read(requested),null);
 assert.deepEqual(calls,Array(2).fill([new URL(path,root).href,'error']));
});
test('incomplete or forged common-seal mapping denies the whole reader; aborted request does not decode',async()=>{
 const forged=structuredClone(version);forged.privateTimeAssets[PRIVATE_TIME_ASSET_FILES[0]].path='preview/unsafe.webp';
 const deny=createSealedPrivateTimeAssetReader({projectRoot:root,sealedRelease:forged,origin:root.origin,fromCacheOnly:false,fetcher:()=>assert.fail('bad request')});
 assert.equal(await deny(requested),null);
 const read=createSealedPrivateTimeAssetReader({projectRoot:root,sealedRelease:version,origin:root.origin,storage:{match:()=>assert.fail('abort') }});
 const c=new AbortController();c.abort();
 await assert.rejects(read(requested,{signal:c.signal}),{name:'AbortError'});
});
