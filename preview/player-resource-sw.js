// The project worker must have Pages-root scope to reload the root offline.
// Only the two explicit player entries may navigate from or pin this cache.
const CACHE = 'teacher-hell-player-files-v1';
const entryMode = 'preview';
const root = new URL(entryMode === 'root' ? './' : '../', self.registration.scope);
function entryPath(value) {
  if (!value) return null;
  const {origin, pathname} = new URL(value);
  if (origin !== root.origin) return null;
  if (pathname === root.pathname || pathname === root.pathname + 'index.html') return 'index.html';
  if (pathname === root.pathname + 'preview/' || pathname === root.pathname + 'preview/index.html') return 'preview/index.html';
  return null;
}
function studioEntry(value){
 if(!value)return false;
 const {origin,pathname}=new URL(value);
 return origin===root.origin&&[root.pathname+'studio/',root.pathname+'studio/index.html'].includes(pathname);
}
const p23Painter=/^preview\/web\/studio-animations\/player\/private-time\/(?:0[0-9]|1[0-5])-[a-z-]+\.r-[a-f0-9]{16}\.js$/;
const marker = path => new URL('.player-cache/' + path, root).href;
const pinCache = new Map();
function remember(id, pin) {
  pinCache.delete(id);
  pinCache.set(id, pin);
  while (pinCache.size > 32) pinCache.delete(pinCache.keys().next().value);
}
async function putPin(cache, id, record, attributes) {
  await cache.put(marker('client/' + id), Response.json({releaseId: record.manifest.releaseId, ...attributes}));
  remember(id, {...record, ...attributes});
}
function offlineNotice(text) {
  return new Response('<!doctype html><html lang="zh-Hant"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>今天也要當導師</title><body style="background:#17233a;color:#f8edd8;font:1rem system-ui;padding:2rem"><h1>暫時無法開啟遊戲</h1><p>'+text+'</p><a style="color:#f1c477" href="./">重新檢查</a></body></html>', {
    status:503, headers:{'content-type':'text/html; charset=utf-8','cache-control':'no-store'}
  });
}
async function loadRecord(cache, releaseId) {
  if (!/^[a-f0-9]{64}$/.test(releaseId ?? '')) return null;
  const entry = await cache.match(marker('release/' + releaseId));
  if (!entry) return null;
  const record = await entry.json();
  return record?.manifest?.releaseId === releaseId && record.paths && typeof record.paths === 'object' ? record : null;
}
async function navigate(event) {
  try { return await fetch(event.request, {cache:'no-store'}); }
  catch {
    try {
      const cache=await caches.open(CACHE);
      const active=await cache.match(marker('active'));
      if(!active)return offlineNotice('請先連上網路，完成首次下載。存檔未變更。');
      const {manifest}=await active.json();
      const pending=await cache.match(marker('pending'));
      if(pending && (await pending.json()).releaseId !== manifest.releaseId) {
        return offlineNotice('已有待完成的資源更新，請連線繼續。存檔未變更。');
      }
      const record=await loadRecord(cache,manifest.releaseId);
      const response=record && await cache.match(marker('sha256/'+record.paths[entryPath(event.request.url)]));
      if(!response || !event.resultingClientId) return offlineNotice('本機啟動資源有缺漏，請連線修復。存檔未變更。');
      await putPin(cache,event.resultingClientId,record,{owner:event.resultingClientId,offline:true});
      return response;
    } catch { return offlineNotice('無法讀取本機資源，請連線修復。存檔未變更。'); }
  }
}
const frameTokenPattern = /^[a-f0-9-]{36}$/;
const framePackage = /^preview\/releases\/([a-f0-9]{64})\/animation-player\/(?:program\.js|scene\.js|encounters\.js|cues\.js|moments\.js|player\.js|style\.css)$/;
let lastGrantSweep = 0;
const nestedAnimationClient = client => client?.url === 'about:srcdoc' && client.frameType === 'nested';
async function bindAnimationFrame(cache, event, client, url) {
  if (!nestedAnimationClient(client) || !entryPath(event.request.referrer)) return null;
  const [,releaseId] = framePackage.exec(url.pathname.slice(root.pathname.length)) ?? [];
  const token = url.searchParams.get('career-frame');
  if (!releaseId || !frameTokenPattern.test(token ?? '')) return null;
  const permitResponse = await cache.match(marker('frame/' + token));
  if (!permitResponse) return null;
  const permit = await permitResponse.json();
  if (Date.now() >= permit.expires || permit.releaseId !== releaseId) return null;
  const parent = await self.clients.get(permit.owner);
  if (!entryPath(parent?.url)) return null;
  const parentURL = new URL(parent.url);
  parentURL.hash = '';
  if (parentURL.href !== event.request.referrer) return null;
  const record = await findPin(cache,permit.owner);
  if (record?.manifest.releaseId !== releaseId) return null;
  await putPin(cache,event.clientId,record,{owner:permit.owner,offline:record.offline});
  return record;
}
async function reclaimRetired(cache) {
  if (await cache.match(marker('pending'))) return;
  const active = await cache.match(marker('active'));
  if (!active) return;
  const keep = new Set([(await active.json()).manifest.releaseId]);
  const previous = await cache.match(marker('previous'));
  if (previous) keep.add((await previous.json()).releaseId);
  const clients = await self.clients.matchAll({type:'all',includeUncontrolled:true});
  const scoped = clients.filter(client => client.type === 'window' && entryPath(client.url));
  const studios=clients.filter(client=>client.type==='window'&&studioEntry(client.url));
  for(const client of studios){
    const pin=await findPin(cache,client.id);
    if(pin?.studioPrivateTime)keep.add(pin.manifest.releaseId);
  }
  for (const client of scoped) {
    const pin = await findPin(cache,client.id);
    // Another tab is still deciding which release to launch. Don't prune yet.
    if (!pin) return;
    keep.add(pin.manifest.releaseId);
  }
  const digests = new Set();
  for (const id of keep) {
    const record = await loadRecord(cache,id);
    if (!record) return;
    for (const digest of Object.values(record.paths)) digests.add(digest);
  }
  const live = new Set(clients.filter(client=>entryPath(client.url)||studioEntry(client.url)||nestedAnimationClient(client)).map(client=>client.id));
  const files = await cache.keys();
  const drop = files.filter(({url})=>{
    if (url.startsWith(marker('sha256/'))) return !digests.has(url.slice(marker('sha256/').length));
    if (url.startsWith(marker('release/'))) return !keep.has(url.slice(marker('release/').length));
    if (url.startsWith(marker('client/'))) return !live.has(url.slice(marker('client/').length));
    return false;
  });
  for(const file of files.filter(f=>f.url.startsWith(marker('frame/')))){
    const grant=await cache.match(file);
    if(grant && Date.now() >= (await grant.json()).expires) drop.push(file);
  }
  for(let i=0;i<drop.length;i+=32) await Promise.all(drop.slice(i,i+32).map(file=>cache.delete(file)));
}
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('message', event => {
  if(event.data?.type==='pin-studio-private-time'){
    if(entryMode!=='root'||!studioEntry(event.source?.url)||!event.source.id)return;
    event.waitUntil((async()=>{
      const cache=await caches.open(CACHE);
      const record=await loadRecord(cache,event.data.releaseId);
      if(!record||record.manifest.files.filter(f=>f.category==='module'&&p23Painter.test(f.path)).length!==16)return;
      await putPin(cache,event.source.id,record,{owner:event.source.id,studioPrivateTime:true});
    })().catch(()=>{}));
    return;
  }
  if (!event.source?.id || !entryPath(event.source.url)) return;
  if (event.data?.type === 'describe-player-navigation') {
    event.ports[0]?.postMessage({mode:entryMode});
    return;
  }
  if (event.data?.type === 'grant-career-animation-frame') {
    event.waitUntil((async()=>{
      try{
        const cache = await caches.open(CACHE);
        const pin = await findPin(cache,event.source.id);
        if (!pin) throw Error('沒有已確認的動畫資源版本');
        const token = crypto.randomUUID();
        const now = Date.now();
        if (now-lastGrantSweep >= 600_000) {
          lastGrantSweep=now;
          const tickets=(await cache.keys()).filter(f=>f.url.startsWith(marker('frame/')));
          for(const file of tickets){
            const old=await cache.match(file);
            if(old && now >= (await old.json()).expires) await cache.delete(file);
          }
        }
        await cache.put(marker('frame/'+token),Response.json({owner:event.source.id,releaseId:pin.manifest.releaseId,expires:now+60_000}));
        event.ports[0]?.postMessage({token});
      }catch(error){event.ports[0]?.postMessage({ok:false,message:error.message});}
    })());
    return;
  }
  if (event.data?.type === 'reclaim-player-releases' && event.source?.id) {
    event.waitUntil((async()=>{
      try{await self.navigator.locks?.request(marker('mutation'),async()=>reclaimRetired(await caches.open(CACHE)));}
      finally{event.ports[0]?.postMessage({done:true});}
    })().catch(()=>{}));
    return;
  }
  if (event.data?.type === 'describe-player-pin' && event.source?.id) {
    event.waitUntil((async()=>{
      try{
        const pin = await findPin(await caches.open(CACHE),event.source.id);
        event.ports[0]?.postMessage({offline:pin?.offline===true,releaseId:pin?.manifest?.releaseId});
      }catch{event.ports[0]?.postMessage({offline:false});}
    })());
    return;
  }
  if (event.data?.type === 'other-player-tabs' && event.source?.id) {
    event.waitUntil((async () => {
      const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
      const other = windows.some(client => client.id !== event.source.id && entryPath(client.url));
      event.ports[0]?.postMessage({other});
    })());
    return;
  }
  if (event.data?.type !== 'pin-player-release' || !/^[a-f0-9]{64}$/.test(event.data.releaseId) || !event.source?.id) return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      const record = await loadRecord(cache,event.data.releaseId);
      if (!record) throw Error('查無已驗證的資源');
      await putPin(cache,event.source.id,record,{owner:event.source.id,offline:false});
      event.ports[0]?.postMessage({ok: true});
    } catch (error) { event.ports[0]?.postMessage({ok: false, message: error.message}); }
  })());
});
async function findPin(cache, id) {
  if (!id) return null;
  if (pinCache.has(id)) return pinCache.get(id);
  const reference = await cache.match(marker('client/' + id));
  if (!reference) return null;
  const {releaseId,owner,offline,studioPrivateTime} = await reference.json();
  const record = await loadRecord(cache,releaseId);
  if (!record) throw Error('資源指標已損毀');
  const pin = {...record,owner,offline,studioPrivateTime};
  remember(id,pin);
  return pin;
}
function unavailable() { return new Response('遊戲資源暫時無法讀取', {status: 503}); }
async function serveRange(response, range) {
  const found = /^bytes=(\d*)-(\d*)$/.exec(range);
  const bytes = await response.arrayBuffer();
  const headers = new Headers(response.headers);
  const rejected = () => new Response(null, {status: 416, headers: {'content-range': 'bytes */' + bytes.byteLength}});
  if (!found || (!found[1] && !found[2])) return rejected();
  const begin = found[1] ? Number(found[1]) : Math.max(0, bytes.byteLength - Number(found[2]));
  const end = Math.min(bytes.byteLength - 1, found[1] && found[2] ? Number(found[2]) : bytes.byteLength - 1);
  if (begin > end) return rejected();
  headers.set('content-range', 'bytes ' + begin + '-' + end + '/' + bytes.byteLength);
  headers.set('content-length', String(end - begin + 1));
  headers.set('accept-ranges', 'bytes');
  return new Response(bytes.slice(begin, end + 1), {status: 206, headers});
}
self.addEventListener('fetch', event => {
  const request = event.request, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== root.origin || !url.pathname.startsWith(root.pathname) ||
      url.pathname.startsWith(root.pathname+'.player-cache/')) return;
  if(request.mode === 'navigate'){
    if(entryPath(url.href))
      event.respondWith(navigate(event));
    return;
  }
  // Optional write-time transport: never pin or retain transport containers.
  // A tab updating from an older pin still downloads immutable public packs.
  if (/^preview\/player-packs\/[a-f0-9]{64}\.bin$/.test(url.pathname.slice(root.pathname.length))) return;
  if(!event.clientId)return;
  event.respondWith((async () => {
    // Bookkeeping/immutable response rewriting is for player clients and their
    // workers only. A project-scope controller must pass tool requests to HTTP.
    const client = await self.clients.get(event.clientId);
    if(client?.type==='window'&&studioEntry(client.url)){
      const path=url.pathname.slice(root.pathname.length);
      if(entryMode!=='root'||url.search||request.destination!=='script'||!p23Painter.test(path))return fetch(request);
      const cache=await caches.open(CACHE),pin=await findPin(cache,event.clientId);
      if(!pin?.studioPrivateTime)return fetch(request);
      const digest=Object.hasOwn(pin.paths,path)?pin.paths[path]:null;
      return digest&&await cache.match(marker('sha256/'+digest))||unavailable();
    }
    if (client?.type === 'window' && !entryPath(client.url) && !nestedAnimationClient(client)) return fetch(request);
    const cache = await caches.open(CACHE);
    const pin = await findPin(cache, event.clientId) ?? await bindAnimationFrame(cache,event,client,url);
    if (!pin) {
      if (url.searchParams.has('career-frame') && framePackage.test(url.pathname.slice(root.pathname.length))) return unavailable();
      return fetch(request);
    }
    const path = url.pathname.slice(root.pathname.length)
      .split('/').map(part => decodeURIComponent(part)).join('/');
    const digest = Object.hasOwn(pin.paths, path) ? pin.paths[path] : null;
    if (!digest) return unavailable();
    // A worker initiated by this document inherits its exact release selection.
    if (request.destination === 'worker' && event.resultingClientId) {
      await putPin(cache,event.resultingClientId,pin,{owner:pin.owner??event.clientId,offline:pin.offline});
    }
    const response = await cache.match(marker('sha256/' + digest));
    if (!response) {
      const client=await self.clients.get(pin.owner??event.clientId);
      client?.postMessage({type:'player-resource-unavailable',path});
      return unavailable();
    }
    return request.headers.has('range') ? serveRange(response, request.headers.get('range')) : response;
  })().catch(unavailable));
});
