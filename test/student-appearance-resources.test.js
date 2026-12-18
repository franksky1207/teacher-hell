import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createSealedStudentAppearanceAssetReader,studentAppearanceNarrationRows,markerKey,resourceKey,sha256,verifiedCatalog} from '../web/player-resource-store.js';
const root=new URL('https://example.test/repo/'),base=new URL('preview/',root);
const release={releaseId:'1'.repeat(64),sourceCommit:'2'.repeat(40),commonSHA256:'3'.repeat(64),studentAppearanceNarrations:{}};
const bytes=new Map();
const member=(path,size,sha256,category='narration')=>({path,size,sha256,category,required:true,background:'all',dependencies:[]});
for(let n=1;n<=44;n++){
 const id='student-'+String(n).padStart(3,'0'),logical='web/assets/characters/students/'+id+'/'+id+'-narrations.json';
 const data=readFileSync(new URL('../'+logical,import.meta.url)),hash=await sha256(data);
 const path='preview/releases/'+release.releaseId+'/student-narrations/'+id+'.'+hash+'.json';
 release.studentAppearanceNarrations[logical]={path,sha256:hash,size:data.length};bytes.set(path,data);
}
const table=studentAppearanceNarrationRows(release),[first,row]=table.entries().next().value;
const logicalURL=new URL(first,base);
const manifest={schema:'player-resources/1',releaseId:release.releaseId,sourceCommit:release.sourceCommit,
 files:[member('three-page-release.json',1,release.commonSHA256,'release'),...[...table.values()].map(row=>member(row.path,row.size,row.sha256))]};
const pin={manifest,paths:Object.fromEntries(manifest.files.map(x=>[x.path,x.sha256]))};
test('sealed exact release inventories all 44 source JSONs and 1,056 distinct mapping leaves',()=>{
 assert.equal(table.size,44);let total=0;
 for(const [logical,row] of table){
  const d=JSON.parse(bytes.get(row.path));assert(logical.includes('/'+d.studentId+'/'));
  assert.equal(Object.keys(d.narrations).length,4);
  total+=Object.values(d.narrations).flatMap(Object.values).length;
 }
 assert.equal(total,1056);
 const wrong=structuredClone(release);wrong.studentAppearanceNarrations[first].path='preview/raw.json';
 assert.equal(studentAppearanceNarrationRows(wrong),null);
 delete wrong.studentAppearanceNarrations[first];assert.equal(studentAppearanceNarrationRows(wrong),null);
});
test('game uses only exact release pin and verified cache bytes: corrupted/missing cache fails closed',async()=>{
 let actual=bytes.get(row.path),marker=pin;
 const read=createSealedStudentAppearanceAssetReader({projectRoot:root,sealedRelease:release,origin:root.origin,
  storage:{async match(key){if(key===markerKey(root,'release/'+release.releaseId))return Response.json(marker);if(key===resourceKey(root,row.sha256))return new Response(actual);return null;}},
  fetcher:()=>assert.fail('Forbidden unsealed network request')});
 assert.deepEqual(Buffer.from(await (await read(logicalURL)).arrayBuffer()),actual);
 actual=Buffer.from(actual);actual[0]^=1;assert.equal(await read(logicalURL),null);
 actual=bytes.get(row.path);marker=structuredClone(pin);delete marker.paths[row.path];assert.equal(await read(logicalURL),null);
 assert.equal(await read(logicalURL.href+'?wrong=1'),null);
 assert.equal(await read(logicalURL.href.replace('example.test','example.invalid')),null);
});
test('studio network fallback only retrieves exact sealed immutable SHA-addressed row, supports abort, rejects damaged bytes',async()=>{
 const calls=[];let actual=bytes.get(row.path);
 const read=createSealedStudentAppearanceAssetReader({projectRoot:root,sealedRelease:release,origin:root.origin,fromCacheOnly:false,
  storage:{async match(){return null;}},fetcher:async(url,options)=>{calls.push([url.href,options.redirect]);return new Response(actual);}});
 assert.deepEqual(Buffer.from(await (await read(logicalURL)).arrayBuffer()),actual);
 actual=Buffer.from(actual);actual[0]^=1;assert.equal(await read(logicalURL),null);
 assert.deepEqual(calls,Array(2).fill([new URL(row.path,root).href,'error']));
 const controller=new AbortController();controller.abort();
 await assert.rejects(read(logicalURL,{signal:controller.signal}),{name:'AbortError'});assert.equal(calls.length,2);
});
test('download catalog enforces complete narration seal and old release without narration remains valid',async()=>{
 const extra=['preview/module.json','stories/data/index.json','stories/formal-data/index.json','stories/p-data/index.json'].map(path=>member(path,1,'4'.repeat(64),'index'));
 const data={...manifest,files:[...manifest.files,...extra]};
 const r={...release,moduleManifest:extra[0].path,moduleManifestSHA256:extra[0].sha256,tgBaseIndexSHA256:extra[1].sha256,tgIndexSHA256:extra[2].sha256,pIndexSHA256:extra[3].sha256};
 function request(m){return async url=>new Response(url.pathname.endsWith('.sha256')?await sha256(new TextEncoder().encode(JSON.stringify(m))):JSON.stringify(m));}
 const path='preview/player-resources-'+release.releaseId.slice(0,16)+'.json';
 assert.deepEqual(await verifiedCatalog(root,path,r,{fetcher:request(data)}),data);
 const omission=structuredClone(data);omission.files=omission.files.filter(x=>x.path!==row.path);
 await assert.rejects(verifiedCatalog(root,path,r,{fetcher:request(omission)}),/學生剪影文字清冊/);
 const prior={...r};delete prior.studentAppearanceNarrations;
 assert.deepEqual(await verifiedCatalog(root,path,prior,{fetcher:request(omission)}),omission);
});
