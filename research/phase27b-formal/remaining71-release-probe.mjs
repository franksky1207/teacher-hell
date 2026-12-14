import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';

const here = process.env.TEACHER_SOURCE
  ? new URL('file://' + process.env.TEACHER_SOURCE.replace(/\/$/, '') + '/')
  : new URL('../../', import.meta.url);
const js = await readFile(new URL('web/player-resource-sw.js', here), 'utf8');
const base = 'https://fixture.invalid/game/';
const prefix=base+'.player-cache/';
const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const id = c => c.repeat(64);

function harness() {
  const handlers = new Map(), req=[], notices=[], entries=new Map();
  const clients = [{id:'player',type:'window',url:base+'preview/',postMessage:v=>notices.push(v)}];
  const cache = {
    match: async k=>entries.get(k)?.clone(),
    put: async (k,v)=>entries.set(k,v.clone()),
    keys: async ()=>[...entries.keys()].map(url=>({url})),
    delete: async k=>entries.delete(typeof k==='string'?k:k.url),
  };
  const self = {
    registration:{scope:base+'preview/'},
    clients:{get:async k=>clients.find(v=>v.id===k),matchAll:async()=>clients},
    navigator:{locks:{request:async (k,f)=>{req.push(k);return f();}}},
    addEventListener:(k,fn)=>handlers.set(k,fn),
  };
  vm.runInNewContext(js,{self,URL,Response,Request,Headers,Date,crypto,fetch:()=>assert.fail('unexpected HTTP'),caches:{open:async()=>cache}});
  const marker={put:async (k,v)=>cache.put(prefix+k,Response.json(v)),has:k=>entries.has(prefix+k)};
  const player=clients[0];
  const dispatch=async (type,releaseId)=>{
    let work; let ack;
    handlers.get('message')({source:player,data:{type,releaseId},ports:[{postMessage:v=>ack=v}],waitUntil:p=>work=p});
    await work; return ack;
  };
  const asset=async (path,range)=>{
    let response;const headers=range?{range}:{};
    handlers.get('fetch')({clientId:player.id,request:new Request(base+path,{headers}),respondWith:p=>response=p});
    assert.ok(response,'worker must respond to a pinned file');
    return response;
  };
  return {cache,marker,player,clients,asset,dispatch,req,notices};
}
const bytes=Uint8Array.from([79,103,103,83,10,20,30,40,50,60,70]);
const path='assets/track.ogg';
const sha=digest(bytes);
const record=(releaseId,paths={})=>({manifest:{releaseId},paths});

test('REL-22 pinned local Ogg serves bounded normal, open and suffix ranges, refuses invalid ranges and does not fetch HTTP',async()=>{
  const h=harness();
  await h.marker.put('release/'+id('a'),record(id('a'),{[path]:sha}));
  await h.cache.put(prefix+'sha256/'+sha,new Response(bytes,{headers:{'content-type':'audio/ogg'}}));
  assert.equal((await h.dispatch('pin-player-release',id('a'))).ok,true);
  for(const [range,start,end] of [['bytes=2-5',2,5],['bytes=8-',8,10],['bytes=-3',8,10],['bytes=9-99',9,10]]){
    const r=await h.asset(path,range); assert.equal(r.status,206);
    assert.equal(r.headers.get('content-type'),'audio/ogg');
    assert.equal(r.headers.get('content-range'),`bytes ${start}-${end}/${bytes.length}`);
    assert.equal(Number(r.headers.get('content-length')),end-start+1);
    assert.deepEqual(new Uint8Array(await r.arrayBuffer()),bytes.slice(start,end+1));
  }
  for(const range of ['bytes=20-30','bytes=7-2','bytes=1-2,3-4','bytes=-']){
    const r=await h.asset(path,range); assert.equal(r.status,416);assert.equal(r.headers.get('content-range'),'bytes */'+bytes.length);
  }
  const r=await h.asset(path);assert.equal(r.status,200);assert.deepEqual(new Uint8Array(await r.arrayBuffer()),bytes);
  assert.deepEqual(h.notices,[]);
});
test('REL-21 a missing pinned digest returns 503 and notifies the owning player rather than requesting network',async()=>{
  const h=harness();
  await h.marker.put('release/'+id('a'),record(id('a'),{[path]:sha}));
  assert.equal((await h.dispatch('pin-player-release',id('a'))).ok,true);
  const r=await h.asset(path);assert.equal(r.status,503);
  assert.equal(h.notices.length,1);assert.equal(h.notices[0].type,'player-resource-unavailable');assert.equal(h.notices[0].path,path);
});
test('REL-20 reclaim is locked, pauses for pending/unpinned clients, and keeps active, previous and pinned releases',async()=>{
  const h=harness();
  for(const c of 'abcd'){
    await h.marker.put('release/'+id(c),record(id(c),{[c+'.js']:id(c)}));
    await h.cache.put(prefix+'sha256/'+id(c),new Response(c));
  }
  await h.marker.put('active',record(id('a')));
  await h.marker.put('previous',{releaseId:id('b')});
  await h.marker.put('pending',{releaseId:id('e')});
  await h.dispatch('pin-player-release',id('c'));
  await h.dispatch('reclaim-player-releases'); assert.ok(h.marker.has('sha256/'+id('d')));
  await h.cache.delete(prefix+'pending');
  h.clients.push({id:'unpinned',type:'window',url:base});
  await h.dispatch('reclaim-player-releases');assert.ok(h.marker.has('sha256/'+id('d')));
  h.clients.pop();
  await h.dispatch('reclaim-player-releases');assert.equal(h.marker.has('sha256/'+id('d')),false);
  for(const c of 'abc'){assert.ok(h.marker.has('sha256/'+id(c)));assert.ok(h.marker.has('release/'+id(c)));}
  assert.deepEqual(h.req,Array(3).fill(prefix+'mutation'));
});

const { createResourceStore, markerKey, resourceKey } = await import(new URL('web/player-resource-store.js',here));
const settings=await import(new URL('web/player-resource-settings.js',here));
const preferences=await import(new URL('web/player-preferences.js',here));
const root = new URL(base);
const file={path:'module.js',size:4,category:'module',background:'all',required:true,dependencies:[],sha256:digest('real')};
const manifest={schema:'player-resources/1',releaseId:id('a'),sourceCommit:'9'.repeat(40),files:[file]};
const makeCache=()=>{
 const data=new Map();
 return {match:async k=>data.get(k)?.clone(),put:async (k,r)=>data.set(k,r.clone()),delete:async k=>data.delete(k),keys:async()=>[...data.keys()]};
};

test('REL-09 persistent HTTP failure makes at most three attempts, cannot publish active, and does not store unverified content',async()=>{
 const cache=makeCache();let calls=0;
 const store=createResourceStore({root,cache,device:{userAgent:'Desktop'},fetcher:async()=>{calls++;return new Response('',{status:503});}});
 await assert.rejects(store.install(manifest,{parallel:1}),/503/);
 assert.equal(calls,3);assert.equal(await store.active(),null);assert.equal(await cache.match(resourceKey(root,file.sha256)),undefined);
});

test('REL-14/15 actual settings handlers preserve correct history on canceled clearing, scope repair to this entry and block other-tab clearing',async()=>{
 const cache=makeCache(),record={manifest,paths:{[file.path]:file.sha256}},a=markerKey(root,'active'),key=resourceKey(root,file.sha256);
 const fill=async value=>{await cache.put(a,Response.json(record));await cache.put(key,new Response(value,{headers:{'x-player-bytes':'4'}}));};
 const foreign='https://fixture.invalid/another/.player-cache/retained';await cache.put(foreign,new Response('retain'));await fill('fake');
 const el=new Map([...['dl','status','check','repair','clear']].map(k=>[k,{disabled:false,textContent:'',replaceChildren(...m){this.children=m;}}]));
 const target={querySelector:k=>el.get(k==='dl'?k:k.slice(15,-1)),hidden:true};
 const routes=[],prompts=[],locks=[],answers=[];let other=true,dbAccesses=0;
 const overrides={
  document:{documentElement:{dataset:{releaseId:id('a')}},createElement:tag=>({tag})},
  caches:{open:async()=>cache},
  navigator:{userAgent:'Desktop',serviceWorker:{controller:{postMessage(q,[port]){ assert.equal(q.type,'other-player-tabs');port.postMessage({other});port.close();}}},
   locks:{request:async(k,fn)=>{locks.push(k);return fn();}}},
  location:{href:base+'preview/?previous=1#x',assign:u=>routes.push(String(u))},
  confirm:q=>{prompts.push(q);return answers.shift();},
  indexedDB:new Proxy({}, {get(){dbAccesses++;return assert.fail('resource settings must not touch IDB');}}),
 };
 const old=new Map();
 try{
  for (const [k,v] of Object.entries(overrides)){old.set(k,Object.getOwnPropertyDescriptor(globalThis,k));Object.defineProperty(globalThis,k,{configurable:true,value:v});}
  await settings.mountPlayerResourceSettings(target,{root});
  assert.equal(target.hidden,false);assert.equal(el.get('dl').children[0].textContent,'遊戲程式');
  el.get('check').onclick();assert.equal(routes.pop(),base+'preview/');
  await el.get('repair').onclick();assert.equal(routes.pop(),base+'preview/?repair-player-assets=1');assert.ok(await cache.match(a));
  await fill('real');await el.get('repair').onclick();assert.match(el.get('status').textContent,/通過校驗/);assert.equal(routes.length,0);
  answers.push(false);await el.get('clear').onclick();assert.equal(prompts.length,1);assert.ok(await cache.match(a));
  answers.push(true,false);await el.get('clear').onclick();assert.equal(prompts.length,3);assert.ok(await cache.match(a));
  answers.push(true,true);await el.get('clear').onclick();assert.match(el.get('status').textContent,/關閉其他遊戲分頁/);assert.ok(await cache.match(a));
  other=false;answers.push(true,true);await el.get('clear').onclick();assert.equal(routes.pop(),base+'preview/');
  assert.equal(await cache.match(a),undefined);assert.equal(await cache.match(key),undefined);assert.equal(await (await cache.match(foreign)).text(),'retain');
  assert.equal(locks.length,2);assert.equal(dbAccesses,0);
 } finally {
  for (const [k,v] of old)if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k];
 }
});

test('UI-08 accepted text size survives view recreation with the same device storage; invalid size cannot replace it',()=>{
 const m=new Map(),storage={getItem:k=>m.get(k),setItem:(k,v)=>m.set(k,v)}, el={dataset:{}};
 assert.equal(preferences.readAvgTextSize(storage),'normal');
 assert.equal(preferences.setAvgTextSize(el,'large',storage),true);
 assert.equal(el.dataset.avgTextSize,'large');
 assert.equal(preferences.setAvgTextSize(el,'wrong',storage),false);
 const reopened={dataset:{}};
 preferences.setAvgTextSize(reopened,preferences.readAvgTextSize(storage),storage);
 assert.equal(reopened.dataset.avgTextSize,'large');
 assert.deepEqual([...m],[[preferences.AVG_TEXT_PREF,'large']]);
 assert.match(preferences.renderPlayerSettings('large'),/value="large" selected/);
});
