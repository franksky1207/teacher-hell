import test from 'node:test';
import assert from 'node:assert/strict';
import {createResourceStore, resourceKey, sha256, verifiedCatalog, resourceInventory, clearPlayerResources, markerKey, withResourceMutation} from '../web/player-resource-store.js';

const root = new URL('https://local.invalid/teacher-hell/');
const enc = new TextEncoder();
const row = async (path, value) => ({path, size: enc.encode(value).length, sha256: await sha256(enc.encode(value)),
  category: 'module', background: 'all', required: true, dependencies: []});
const manifest = (id, ...files) => ({schema: 'player-resources/1', releaseId: id.repeat(64), sourceCommit: '9'.repeat(40), files});
function storage() {
  const map = new Map();
  return {match: async key => map.get(key)?.clone(), put: async (key, value) => {map.set(key, value.clone());},
    keys: async () => [...map.keys()], delete: async key => map.delete(key)};
}
function harness(cache = storage()) {
  const available = new Map(), calls = [];
  const fetcher = async (url, options) => {
    const path = url.pathname.slice(root.pathname.length);
    calls.push(path);
    if (!available.has(path)) throw Error('網路中斷');
    options.signal?.throwIfAborted();
    return new Response(available.get(path));
  };
  return {cache, available, calls, make: () => createResourceStore({root, cache, fetcher, device:{userAgent:'Desktop'}})};
}
test('partial download persists; closed tab or network loss resumes whole files without re-fetch', async () => {
  const {available, make, calls} = harness();
  const a = await row('a.js','good'), b = await row('b.js','data');
  const m = manifest('1', a, b);
  available.set('a.js','good');
  await assert.rejects(make().install(m, {parallel:1,retries:0}), /網路中斷/);
  assert.equal(await make().active(), null);
  assert.equal((await make().status(m)).done, 1);
  available.set('b.js','data');
  assert.equal((await make().install(m,{parallel:1,retries:0})).manifest.releaseId,m.releaseId);
  assert.deepEqual(calls,['a.js','b.js','b.js']);
});
test('pause and cancel do not discard validated files or publish incomplete pointers', async () => {
  for (const reason of ['pause','cancel']) {
    const {available, make, calls} = harness();
    const a = await row('a.js','a'), b = await row('b.js','b');
    const m = manifest('2', a, b);
    const ctrl = new AbortController();
    available.set('a.js','a'); available.set('b.js','b');
    await assert.rejects(make().install(m,{parallel:1, signal:ctrl.signal, progress: state => {
      if (state.done === 1) ctrl.abort(Error(reason));
    }}), new RegExp(reason));
    assert.deepEqual(calls,['a.js']);
    await make().install(m,{parallel:1});
    assert.deepEqual(calls,['a.js','b.js']);
  }
});
test('changed and added files fetched; bad hash prevents activation; old release and removals stay available', async () => {
  const {cache, available, make, calls} = harness();
  const a = await row('a.js','old'), b = await row('b.js','remove'), c = await row('c.js','retain');
  const v1 = manifest('3', a, b, c);
  available.set('a.js','old'); available.set('b.js','remove'); available.set('c.js','retain');
  await make().install(v1);
  const next = manifest('4', await row('a.js','new'), c, await row('d.js','added'));
  available.set('a.js','BAD'); available.set('d.js','added');
  calls.length = 0;
  await assert.rejects(make().install(next,{parallel:1,retries:0}), /檔案校驗失敗/);
  assert.equal((await make().active()).manifest.releaseId,v1.releaseId);
  available.set('a.js','new');
  await make().install(next,{parallel:1});
  assert.equal((await make().active()).manifest.releaseId,next.releaseId);
  assert.deepEqual(calls,['a.js','a.js','d.js']);
  assert.equal(await (await cache.match(resourceKey(root,b.sha256))).text(),'remove');
});
test('deep validation catches damage despite the expected local header and repairs only that file', async () => {
  const {cache, available, make, calls} = harness();
  const a = await row('a.js','good'), b = await row('b.js','fine');
  const m = manifest('5', a, b);
  available.set('a.js','good'); available.set('b.js','fine');
  await make().install(m);
  await cache.put(resourceKey(root,a.sha256),new Response('evil',{headers:{'x-player-bytes':'4'}}));
  assert.deepEqual((await make().status(m,{deep:true})).diff.repair,['a.js']);
  calls.length = 0;
  await make().install(m);
  assert.deepEqual(calls,['a.js']);
});
test('catalog hash and release index commitments must both match', async () => {
  const m = manifest('6', ...await Promise.all(['three-page-release.json','preview/module.json','stories/data/index.json','stories/formal-data/index.json','stories/p-data/index.json'].map((path,i)=>row(path,''+i))));
  const [common, modules, old, tg, p] = m.files;
  const r = {...m, commonSHA256:common.sha256, moduleManifest:modules.path,moduleManifestSHA256:modules.sha256,
    tgBaseIndexSHA256:old.sha256,tgIndexSHA256:tg.sha256,pIndexSHA256:p.sha256};
  const content = JSON.stringify(m), good = await sha256(enc.encode(content));
  const path = 'preview/player-resources-' + m.releaseId.slice(0,16) + '.json';
  const fetcher = hash => async url => new Response(url.pathname.endsWith('.sha256') ? hash : content);
  assert.deepEqual(await verifiedCatalog(root,path,r,{fetcher:fetcher(good)}),m);
  await assert.rejects(verifiedCatalog(root,path,r,{fetcher:fetcher('0'.repeat(64))}),/校驗失敗/);
  await assert.rejects(verifiedCatalog(root,path,{...r,tgIndexSHA256:p.sha256},{fetcher:fetcher(good)}),/索引與發布不符/);
});

test('resource management counts each stored byte once and removes only its own regenerable files', async () => {
  const {cache,available,make}=harness();
  const a=await row('a.js','same'), b=await row('b.js','same');
  available.set('a.js','same');available.set('b.js','same');
  const record=await make().install(manifest('7',a,b),{retries:0});
  const alien=resourceKey(new URL('https://local.invalid/production/'),a.sha256);
  const minimal=markerKey(root,'bootstrap/entry');
  await cache.put(alien,new Response('other deployment'));
  await cache.put(minimal,new Response('safe setup'));
  await cache.put(markerKey(root,'frame/renderer-token'),Response.json({expires:123}));
  assert.deepEqual(await resourceInventory({root,cache,record}),{bytes:4,categories:{module:4}});
  await clearPlayerResources({root,cache});
  assert.equal(await make().active(),null);
  assert.deepEqual(await cache.keys(),[alien,minimal]);
});
test('download and clear share a root-specific mutation lock', async () => {
  const calls=[];
  const locks={request:async (id,run)=>{calls.push(id);return run();}};
  await withResourceMutation(root,()=>calls.push('job'),locks);
  assert.deepEqual(calls,[markerKey(root,'mutation'),'job']);
});
test('before activation freshness failure keeps prior release and the verified staged file', async () => {
  const {cache,available,make,calls} = harness();
  const old=await row('a.js','old'), next=await row('a.js','new');
  available.set('a.js','old');
  await make().install(manifest('8',old),{retries:0});
  await cache.put(markerKey(root,'pending'),Response.json({releaseId:'9'.repeat(64)}));
  available.set('a.js','new');
  await assert.rejects(make().install(manifest('9',next),{retries:0,beforeActivate:async()=>{throw Error('latest differs');}}),/latest differs/);
  assert.equal((await make().active()).manifest.releaseId,'8'.repeat(64));
  assert.ok(await cache.match(resourceKey(root,next.sha256)));
  assert.ok(await cache.match(markerKey(root,'pending')));
  calls.length=0;
  await make().install(manifest('9',next),{retries:0});
  assert.deepEqual(calls,[]);
  assert.equal((await make().active()).manifest.releaseId,'9'.repeat(64));
  assert.deepEqual(await (await cache.match(markerKey(root,'previous'))).json(),{releaseId:'8'.repeat(64)});
  assert.equal(await cache.match(markerKey(root,'pending')),undefined);
});
test('quota failure preserves the previously active release and does not loop retries', async () => {
  const {cache,available,make,calls}=harness();
  const a=await row('a.js','good'), b=await row('b.js','new');
  available.set('a.js','good');available.set('b.js','new');
  await make().install(manifest('a',a));
  const original=cache.put;
  cache.put=async (key,response)=>{
    if(key===resourceKey(root,b.sha256))throw new DOMException('storage limit','QuotaExceededError');
    return original(key,response);
  };
  calls.length=0;
  await assert.rejects(make().install(manifest('b',a,b)),{name:'QuotaExceededError'});
  assert.deepEqual(calls,['b.js']);
  assert.equal((await make().active()).manifest.releaseId,'a'.repeat(64));
  assert.ok(await cache.match(resourceKey(root,a.sha256)));
});
test('aliases, rename and changed dependencies reuse one verified blob across releases',async()=>{
 const {available,make,calls}=harness();
 const a=await row('before.js','same'), b=await row('alias.js','same'), c=await row('after.js','same');
 available.set(a.path,'same');
 await make().install(manifest('1',a,b));
 const next=manifest('2',{...b,dependencies:[c.path]},c);
 const {diff,pending}=await make().status(next,{deep:true});
 assert.deepEqual(diff.removed,[a.path]);
 assert.deepEqual(diff.added,[c.path]);
 assert.deepEqual(diff.metadata,[b.path]);
 assert.deepEqual(pending,[]);
 await make().install(next);
 assert.deepEqual(calls,[a.path]);
});

async function packageOf(cache, initializer='b'){
 const {available,make,calls}=harness(cache);
 const a=await row('a.js','hello'),b=await row('b.json','{"ok":true}'),alias={...a,path:'alias.js'};
 const data='hello{"ok":true}',path='preview/player-packs/'+await sha256(enc.encode(data))+'.bin';
 const m={...manifest(initializer,a,b,alias),packs:[{path,size:a.size+b.size,files:[a.path,b.path]}]};
 for(const [p,v] of [[a.path,'hello'],[b.path,'{"ok":true}'],[alias.path,'hello'],[path,data]])available.set(p,v);
 return {available,make,calls,a,b,alias,data,path,m};
}
test('verified transport writes individual digest entries once and never caches the container',async()=>{
 const cache=storage(),{make,m,a,b,alias,path,calls}=await packageOf(cache);
 const installed=await make().install(m);
 assert.deepEqual(calls,[path]);
 assert.equal(installed.paths[alias.path],a.sha256);
 assert.equal(await (await cache.match(resourceKey(root,a.sha256))).text(),'hello');
 assert.equal((await cache.match(resourceKey(root,b.sha256))).headers.get('content-type'),'application/json; charset=utf-8');
 assert.equal((await cache.keys()).filter(k=>k.includes('/sha256/')).length,2);
 assert.equal((await make().status(m,{deep:true})).done,3);
});
test('missing or damaged pack falls back without accepting bytes under the wrong digest',async()=>{
 for(const value of [null,'evil!{"ok":true}']){
  const {make,m,calls,path,available,a,b}=await packageOf(storage());
  if(value===null)available.delete(path);else available.set(path,value);
  await make().install(m,{retries:0});
  assert.deepEqual(calls,[path,a.path,b.path]);
 }
});
test('pause within a pack persists only its verified members; resume fetches only the missing member',async()=>{
 const cache=storage(),{make,m,calls,a,b,path}=await packageOf(cache);
 const ctrl=new AbortController();
 await assert.rejects(make().install(m,{signal:ctrl.signal,progress:({done})=>{
  if(done===2)ctrl.abort(Error('pause mid-pack'));
 }}),/pause mid-pack/);
 assert.equal(await make().active(),null);
 assert.equal(await (await cache.match(resourceKey(root,a.sha256))).text(),'hello');
 assert.deepEqual(calls,[path]);
 const pending=await make().status(m,{deep:true});
 assert.deepEqual(pending.pending.map(r=>r.path),[b.path]);
 await make().install(m);
 assert.deepEqual(calls,[path,b.path]);
});
test('pack validation rejects duplicate, non-content-addressed and malformed members',async()=>{
 const {make,m,a}=await packageOf(storage());
 for(const pack of [
  {...m.packs[0],path:'https://cdn.invalid/archive.bin'},
  {...m.packs[0],files:[a.path,a.path],size:2*a.size},
  {...m.packs[0],size:m.packs[0].size+1},
 ]) await assert.rejects(make().status({...m,packs:[pack]}),/Invalid player manifest: pack/);
});
test('record disappearing before activation is not falsely marked complete',async()=>{
 const cache=storage(),{make,m,a}=await packageOf(cache);
 await assert.rejects(make().install(m,{beforeActivate:()=>cache.delete(resourceKey(root,a.sha256))}),/資源尚未下載齊全/);
 assert.equal(await make().active(),null);
});
test('hash-valid container with a wrong member still falls back to verified individual bytes',async()=>{
 const {make,m,a,b,data,calls,available}=await packageOf(storage());
 const wrong='evil!'+data.slice(5),path='preview/player-packs/'+await sha256(enc.encode(wrong))+'.bin';
 available.set(path,wrong);
 await make().install({...m,packs:[{...m.packs[0],path}]});
 assert.deepEqual(calls,[path,a.path]);
 assert.equal((await make().status(m,{deep:true})).done,3);
});
