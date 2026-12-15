import test from 'node:test';
import assert from 'node:assert/strict';
import {CACHE,createResourceStore,createSharedAssetReader,createStudioAssetReader,markerKey,resourceKey,sha256} from '../web/player-resource-store.js';

const root=new URL('https://example.test/teacher-hell/');
const asset='preview/web/assets/characters/students/student-001/student-001-full-sheet-uniform-summer.png';
const row=async(path,value)=>({path,size:value.length,sha256:await sha256(new TextEncoder().encode(value)),
 category:path===asset?'student':path.includes('/adults/')?'npc':'module',background:'all',required:true,dependencies:[]});
async function fixture(){
 const entries=new Map();
 const ops=[];
 const cache={match:async key=>{ops.push(['match',key]);return entries.get(key)?.clone();},
  keys:async()=>[...entries.keys()],put:async(key,value)=>entries.set(key,value.clone()),delete:async key=>entries.delete(key)};
 const values={[asset]:'image','three-page-release.json':'seal','preview/manifest-test.json':'manifest',
  'stories/data/index.json':'base','stories/formal-data/index.json':'tg','stories/p-data/index.json':'p',
  'preview/web/assets/characters/adults/adult-young-male-01.png':'npc'};
 const files=await Promise.all(Object.entries(values).map(x=>row(...x)));
 const manifest={schema:'player-resources/1',releaseId:'a'.repeat(64),sourceCommit:'f'.repeat(40),files};
 const release={...manifest,commonSHA256:files[1].sha256,moduleManifest:files[2].path,moduleManifestSHA256:files[2].sha256,
  tgBaseIndexSHA256:files[3].sha256,tgIndexSHA256:files[4].sha256,pIndexSHA256:files[5].sha256};
 const store=createResourceStore({root,cache,device:{},fetcher:async url=>new Response(values[url.href.slice(root.href.length)])});
 await store.install(manifest);
 return {release,cache,ops,entries,storage:{has:async key=>key===CACHE,open:async()=>cache}};
}
test('shares bytes published by the real downloader without a second inventory or write',async()=>{
 const {release,storage,ops,entries}=await fixture(), before=entries.size;
 ops.length=0;
 const read=createStudioAssetReader(root,release,storage), url=new URL(asset,root);
 assert.deepEqual(await Promise.all([read(url),read(url)]).then(bs=>Promise.all(bs.map(b=>b.text()))),['image','image']);
 assert.equal(ops.filter(([,k])=>k===markerKey(root,'active')).length,1);
 assert.equal(entries.size,before);
 assert.equal(ops.filter(([,k])=>k===resourceKey(root,release.files[0].sha256)).length,1);
});
test('rejects cross-release, different seals, and cross-origin or non-asset reads',async()=>{
 const {release,storage}=await fixture(),url=new URL(asset,root);
 for(const key of ['releaseId','sourceCommit','commonSHA256','moduleManifestSHA256']){
  assert.equal(await createStudioAssetReader(root,{...release,[key]:'bad'},storage)(url),null);
 }
 const read=createStudioAssetReader(root,release,storage);
 for(const bad of [new URL(asset,'https://other.test/'),new URL('three-page-release.json',root),new URL(url+'?v=old')])
  assert.equal(await read(bad),null);
});
test('missing, truncated or inaccessible downloader bytes fall back without changing the active release',async()=>{
 const {release,storage,cache,entries}=await fixture();
 const read=createStudioAssetReader(root,release,storage),key=resourceKey(root,release.files[0].sha256);
 for(const header of [String(release.files[0].size),'0']){
  await cache.put(key,new Response('bad',{headers:{'x-player-bytes':header}}));
  assert.equal(await read(new URL(asset,root)),null);
 }
 await cache.delete(key);
 assert.equal(await read(new URL(asset,root)),null);
 assert.ok(entries.has(markerKey(root,'active')));
 assert.equal(await createStudioAssetReader(root,release,{has:async()=>{throw Error('Denied')}})(new URL(asset,root)),null);
});

test('permits only official aliases and rejects a different project or browser origin',async()=>{
 const {release,storage}=await fixture(),url=new URL(asset,root);
 const read=createSharedAssetReader({projectRoot:root,sealedRelease:release,storage,origin:root.origin});
 assert.equal(await (await read(url+'?refresh='+release.files[0].sha256)).text(),'image');
 assert.equal(await (await read(url+'?refresh='+release.files[0].sha256.slice(0,16))).text(),'image');
 assert.equal(await (await read(new URL(release.files[6].path+'?refresh=formal',root))).text(),'npc');
 for (const input of [
  url+'?refresh=1234-5',url+'?refresh='+'0'.repeat(64),url+'?refresh='+release.files[0].sha256+'&v=2',
  url+'#x',new URL(release.files[6].path.replace('-01','-04'),root),new URL(asset,'https://example.test/other/'),
 ]) assert.equal(await read(input),null);
 assert.equal(await createSharedAssetReader({projectRoot:root,sealedRelease:release,storage,origin:'https://another.test'})(url),null);
});
test('detects a removed or changed active marker, then recovers on same-release restore',async()=>{
 const {release,storage,cache,entries}=await fixture(),key=markerKey(root,'active'),url=new URL(asset,root);
 const original=entries.get(key).clone();
 const read=createStudioAssetReader(root,release,storage);
 assert.ok(await read(url));
 await cache.delete(key);
 assert.equal(await read(url),null);
 const changed=await original.clone().json();
 changed.manifest.releaseId='b'.repeat(64);
 await cache.put(key,Response.json(changed));
 assert.equal(await read(url),null);
 await cache.put(key,original);
 assert.ok(await read(url));
 const controller=new AbortController();
 const pending=read(url,{signal:controller.signal});
 controller.abort();
 assert.equal(await pending,null);
});
