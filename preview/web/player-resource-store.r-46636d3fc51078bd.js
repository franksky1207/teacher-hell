import {compareResources, resourcesFor, validateManifest} from "./player-resource-contract.r-3167398ef2bdbf6b.js";

import {packMime} from "./player-resource-packs.r-663cc8d9281e8544.js";

export const CACHE = 'teacher-hell-player-files-v1';
export const sha256 = async bytes => [...new Uint8Array(await crypto.subtle.digest('SHA-256', bytes))]
  .map(value => value.toString(16).padStart(2, '0')).join('');
export const resourceKey = (root, digest) => new URL('.player-cache/sha256/' + digest, root).href;
export const markerKey = (root, key) => new URL('.player-cache/' + key, root).href;

export async function verifiedCatalog(root, manifestPath, release, {signal, fetcher = fetch} = {}) {
  const prefix = release.releaseId.slice(0, 16);
  if (manifestPath !== 'preview/player-resources-' + prefix + '.json') throw Error('資源清單路徑不符');
  const options = {cache: 'no-store', signal, redirect: 'error'};
  const [pin, response] = await Promise.all([
    fetcher(new URL(manifestPath + '.sha256', root), options),
    fetcher(new URL(manifestPath, root), options),
  ]);
  if (!pin.ok || !response.ok) throw Error('無法讀取資源清單');
  const [expected, bytes] = await Promise.all([pin.text(), response.arrayBuffer()]);
  if (await sha256(bytes) !== expected.trim()) throw Error('資源清單校驗失敗');
  const manifest = validateManifest(JSON.parse(new TextDecoder().decode(bytes)));
  if (manifest.releaseId !== release.releaseId || manifest.sourceCommit !== release.sourceCommit) throw Error('資源清單與發布不符');
  const rows = new Map(manifest.files.map(row => [row.path, row]));
  for (const [path, digest] of [
    ['three-page-release.json', release.commonSHA256],
    [release.moduleManifest, release.moduleManifestSHA256],
    ['stories/data/index.json', release.tgBaseIndexSHA256],
    ['stories/formal-data/index.json', release.tgIndexSHA256],
    ['stories/p-data/index.json', release.pIndexSHA256],
  ]) if (!digest || rows.get(path)?.sha256 !== digest) throw Error('資源清單索引與發布不符');
  if(Object.hasOwn(release,'privateTimeAssets')){
    const media=privateTimeRows(release),scripts=release.privateTimeModules;
    if(!media||!Array.isArray(scripts)||scripts.length!==16||new Set(scripts).size!==16||
       scripts.some(path=>rows.get(path)?.category!=='module')||
       [...media.values()].some(row=>rows.get(row.path)?.sha256!==row.sha256||
        rows.get(row.path)?.size!==row.size||rows.get(row.path)?.background!=='all'))
      throw Error('私人時間動畫清單與共同封印不符');
  }
  if(Object.hasOwn(release,'studentAppearanceNarrations')){
    const narrations=studentAppearanceNarrationRows(release);
    if(!narrations||[...narrations.values()].some(row=>rows.get(row.path)?.sha256!==row.sha256||
      rows.get(row.path)?.size!==row.size||rows.get(row.path)?.category!=='narration'||rows.get(row.path)?.background!=='all'))
      throw Error('學生剪影文字清冊與共同封印不符');
  }
  return manifest;
}

function stopped(signal) { signal?.throwIfAborted(); }
const keyFor = row => row.sha256 + ':' + row.size;
async function pauseFor(ms, signal) {
  stopped(signal);
  await new Promise((resolve, reject) => {
    const finish = () => { signal?.removeEventListener('abort', abort); resolve(); };
    const timer = setTimeout(finish, ms);
    function abort() { clearTimeout(timer); reject(signal.reason); }
    signal?.addEventListener('abort', abort, {once: true});
  });
}

export function createResourceStore({root, cache, device, fetcher = fetch}) {
  const activeKey = markerKey(root, 'active');
  const verified = async (row, {deep = false} = {}) => {
    const response = await cache.match(resourceKey(root, row.sha256));
    if (!response || response.headers.get('x-player-bytes') !== String(row.size)) return false;
    if (!deep) return true;
    const bytes = await response.arrayBuffer();
    return bytes.byteLength === row.size && await sha256(bytes) === row.sha256;
  };
  const keysForRoot = async () => {
    const prefix=markerKey(root,'sha256/');
    return new Set((await cache.keys()).map(key=>key.url??key)
      .filter(key=>key.startsWith(prefix)).map(key=>key.slice(prefix.length)));
  };
  const status = async (manifest, {deep = false, signal, metric} = {}) => {
    const started=performance.now();
    const selected = resourcesFor(manifest, device);
    if (selected.missing.length) throw Error('資源清單缺少相依檔案');
    const observed = new Map(), groups = new Map();
    const known=await keysForRoot();let checked=0;
    for(const row of selected.files){
      if(!known.has(row.sha256))continue;
      const key=keyFor(row),group=groups.get(key);
      if(group)group.push(row);else groups.set(key,[row]);
    }
    const local=[...groups.values()];
    let cursor = 0;
    await Promise.all(Array.from({length: Math.min(8,local.length)}, async () => {
      for (let i; (i = cursor++) < local.length;) {
        stopped(signal);
        const aliases=local[i],row=aliases[0];checked++;
        if (await verified(row, {deep})) for(const equivalent of aliases) observed.set(equivalent.path, equivalent);
      }
    }));
    stopped(signal);
    metric?.('inventory',performance.now()-started,{scanned:known.size,checked});
    const previous = await active();
    const diff = compareResources(previous?.manifest ?? null, manifest, {device, observed});
    const missing = new Set([...diff.download, ...diff.repair]);
    return {
      ...selected, diff,
      pending: selected.files.filter(row => missing.has(row.path)),
      done: observed.size, storedBytes: [...observed.values()].reduce((n, row) => n + row.size, 0),
    };
  };
  async function active() {
    const response = await cache.match(activeKey);
    if (!response) return null;
    try {
      const record = await response.json();
      validateManifest(record.manifest);
      return record;
    } catch { return null; }
  }
  async function install(manifest, {signal, progress = () => {}, parallel = 8, retries = 2, deep = true, beforeActivate = async () => {}, metric} = {}) {
    const state = await status(manifest, {deep, signal,metric});
    const distinct = new Map(),byPath=new Map(state.files.map(row=>[row.path,row]));
    for (const row of state.pending) {
      const key = keyFor(row);
      if (!distinct.has(key)) distinct.set(key, []);
      distinct.get(key).push(row);
    }
    const packed=new Map();
    for(const pack of manifest.packs??[]){
      const members=pack.files.map(path=>byPath.get(path));
      // Only fetch whole packs when every member is missing locally. A
      // resumed partial pack only requests the still missing individual URLs.
      if(!members.every(row=>row&&distinct.has(keyFor(row))))continue;
      const job={pack,members};
      for(const row of members)packed.set(keyFor(row),job);
    }
    const emitted=new Set(),queue=[];
    for(const [key,aliases] of distinct){
      const group=packed.get(key);
      if(group){if(!emitted.has(group)){emitted.add(group);queue.push(group);}}
      else queue.push({aliases});
    }
    let {done, storedBytes} = state;
    const emit = () => {
      const now=performance.now();
      progress({done,total:state.files.length,bytes:storedBytes,totalBytes:state.bytes});
      metric?.('progress',performance.now()-now);
    };
    emit();
    let cursor = 0, failure, inFlight=0;
    const digest=async (bytes,expected,expectedSize)=>{
      const now=performance.now();
      const valid=bytes.byteLength===expectedSize&&await sha256(bytes)===expected;
      metric?.('sha256',performance.now()-now,{bytes:bytes.byteLength});
      return valid;
    };
    async function pull(path){
      const started=performance.now(), concurrency=++inFlight;
      try{
        const response=await fetcher(new URL(path,root),{signal,cache:'no-store',redirect:'error'});
        metric?.('headers',performance.now()-started,{concurrency,path});
        if(!response.ok)throw Error('HTTP '+response.status+'：'+path);
        const bodyStart=performance.now(),bytes=await response.arrayBuffer();
        stopped(signal);
        metric?.('body',performance.now()-bodyStart,{concurrency,path,bytes:bytes.byteLength});
        return {bytes,type:response.headers.get('content-type')};
      }finally{inFlight--;}
    }
    async function save(row,bytes,type){
      stopped(signal);
      const now=performance.now();
      await cache.put(resourceKey(root,row.sha256),new Response(bytes,{headers:{
        'content-type':type??'application/octet-stream','x-player-bytes':String(row.size),
      }}));
      metric?.('cache-write',performance.now()-now,{bytes:row.size});
      const aliases=distinct.get(keyFor(row));
      done+=aliases.length;storedBytes+=row.size*aliases.length;emit();
    }
    async function individual(row){
      for(let attempt=0;;attempt++){
        try{
          const {bytes,type}=await pull(row.path);
          if(!await digest(bytes,row.sha256,row.size))throw Error('檔案校驗失敗：'+row.path);
          await save(row,bytes,type);return;
        }catch(error){
          if(signal?.aborted||error?.name==='QuotaExceededError'||attempt>=retries)throw error;
          const now=performance.now();
          await pauseFor(300*2**attempt,signal);
          metric?.('retry',performance.now()-now,{path:row.path});
        }
      }
    }
    async function fetchPack(job){
      const {pack,members}=job;
      let bytes;
      try{
        ({bytes}=await pull(pack.path));
        const expected=pack.path.slice(-68,-4);
        if(!await digest(bytes,expected,pack.size))throw Error('封裝校驗失敗：'+pack.path);
      }catch(error){
        if(signal?.aborted)throw error;
        metric?.('pack-fallback',0,{path:pack.path});
        for(const row of members)await individual(row);
        return;
      }
      let offset=0;
      for(const row of members){
        const part=new Uint8Array(bytes,offset,row.size);
        offset+=row.size;
        if(!await digest(part,row.sha256,row.size)){
          metric?.('pack-member-fallback',0,{path:row.path});
          await individual(row);
        }else await save(row,part,packMime(row.path));
      }
    }
    const lanes=Math.max(1,Math.min(8,parallel,queue.length));
    metric?.('queue',0,{jobs:queue.length,lanes,packs:emitted.size,files:distinct.size});
    await Promise.all(Array.from({length:lanes},async()=>{
      while(!failure&&!signal?.aborted&&cursor<queue.length){
        const job=queue[cursor++];
        try{if(job.pack)await fetchPack(job);else await individual(job.aliases[0]);}
        catch(error){failure??=error;}
      }
    }));
    stopped(signal);
    if (failure) throw failure;
    if (done !== state.files.length) throw Error('資源尚未下載齊全');
    const paths = Object.fromEntries(state.files.map(row => [row.path, row.sha256]));
    const record = {manifest, paths};
    await beforeActivate();
    const available=await keysForRoot();
    stopped(signal);
    if(state.files.some(row=>!available.has(row.sha256)))throw Error('資源尚未下載齊全');
    const previous = await active();
    await cache.put(markerKey(root, 'release/' + manifest.releaseId), Response.json(record));
    if(previous && previous.manifest.releaseId!==manifest.releaseId)
      await cache.put(markerKey(root,'previous'),Response.json({releaseId:previous.manifest.releaseId}));
    stopped(signal);
    // The sole mutable active pointer is a single Cache put, after every file exists.
    await cache.put(activeKey, Response.json(record));
    await cache.delete(markerKey(root,'pending'));
    return record;
  }
  return {status, install, active};
}

// Resource maintenance is confined to this site-root and this cache. Neither
// Local Storage nor IndexedDB is opened by any operation in this module.
// Studio is outside the player navigation/pin flow. Reuse only bytes
// already verified by the downloader for this exact sealed release. This
// reader never creates cache entries, changes the active marker, or pins a client.
const studioAssetPatterns = [
  [/^portrait-calibration\.json$/, 'calibration'],
  [/^assets\/backgrounds\/(?:mobile|desktop)\/[\w-]+\.webp$/, 'background'],
  [/^assets\/characters\/students\/(student-\d{3})\/\1-full-sheet-(?:uniform-summer|uniform-winter|sports-summer|sports-winter|casual)\.png$/, 'student'],
  [/^assets\/characters\/adults\/adult-(?:(?:young|senior)-)?(?:male|female)-0[1-3]\.png$/, 'npc'],
  [/^assets\/music\/[\w-]+\.ogg$/, 'music'],
];

// Read only the installed, sealed release and its selected device paths. Do not
// perform inventory scans or hash file bodies again on the presentation path.
export function createSharedAssetReader({projectRoot, sealedRelease, storage = globalThis.caches, origin = globalThis.location?.origin}) {
  const invalid = async () => null;
  let root;
  try { root = new URL(projectRoot); } catch { return invalid; }
  if (!/^https?:$/.test(root.protocol) || root.username || root.password || root.search || root.hash ||
      !root.pathname.endsWith('/') || (origin && root.origin !== origin)) return invalid;
  const release = Object.freeze({...sealedRelease});
  const base = new URL('preview/web/', root);
  const inFlight = new Map();
  let inventory, lastText, lastCatalog;
  const readInventory = async () => {
    let match;
    if (typeof storage?.match === 'function') match = key => storage.match(key, {cacheName: CACHE});
    else if (storage && await storage.has(CACHE)) {
      const cache = await storage.open(CACHE); // compatibility for injected storage adapters
      match = key => cache.match(key);
    }
    if (!match) return null;
    const active = await match(markerKey(root, 'active'));
    const text = await active?.text();
    if (text !== undefined && text === lastText) return {...lastCatalog, match};
    lastText = lastCatalog = undefined;
    if (!text) return null;
    const record = JSON.parse(text);
    const manifest = record?.manifest;
    if (manifest?.releaseId !== release.releaseId || manifest?.sourceCommit !== release.sourceCommit || !record?.paths) return null;
    const rows = new Map(validateManifest(manifest).files.map(row => [row.path, row]));
    const pins = [
      ['three-page-release.json', release.commonSHA256], [release.moduleManifest, release.moduleManifestSHA256],
      ['stories/data/index.json', release.tgBaseIndexSHA256], ['stories/formal-data/index.json', release.tgIndexSHA256],
      ['stories/p-data/index.json', release.pIndexSHA256],
    ];
    if (pins.some(([path, digest]) => !digest || rows.get(path)?.sha256 !== digest)) return null;
    lastText = text;
    lastCatalog = {rows, paths: record.paths};
    return {...lastCatalog, match};
  };
  const activeInventory = () => {
    // Coalesce concurrent mounts, but never retain a positive or negative
    // snapshot across calls after the in-flight check has completed.
    if (!inventory) inventory = readInventory().catch(() => null).finally(() => { inventory = null; });
    return inventory;
  };
  return async (input, {signal} = {}) => {
    if (signal?.aborted) return null;
    let url;
    try { url = new URL(input); } catch { return null; }
    if (url.origin !== root.origin || url.username || url.password || url.hash || !url.pathname.startsWith(base.pathname)) return null;
    const path = url.pathname.slice(base.pathname.length);
    const category = studioAssetPatterns.find(([pattern]) => pattern.test(path))?.[1];
    if (!category) return null;
    if (url.search && !(category === 'npc' && url.search === '?refresh=formal') &&
        !(category === 'student' && /^\?refresh=(?:[a-f0-9]{16}|[a-f0-9]{64})$/.test(url.search))) return null;
    const found = await activeInventory();
    const key = 'preview/web/' + path;
    const row = found?.rows.get(key);
    if (signal?.aborted || row?.category !== category || !Object.hasOwn(found.paths, key) || found.paths[key] !== row.sha256 ||
        (category === 'student' && url.search && ![row.sha256, row.sha256.slice(0, 16)].some(digest => url.search === '?refresh=' + digest))) return null;

    const digestKey = keyFor(row);
    let task = inFlight.get(digestKey);
    if (!task) {
      // A busy tab uses its ordinary sealed URL rather than queuing an
      // unbounded number of body reads in memory.
      if (inFlight.size >= 8) return null;
      task = (async () => {
        const response = await found.match(resourceKey(root, row.sha256));
        if (!response?.ok || response.headers.get('x-player-bytes') !== String(row.size)) return null;
        const blob = await response.blob();
        return blob.size === row.size ? blob : null;
      })().catch(() => null).finally(() => inFlight.delete(digestKey));
      inFlight.set(digestKey, task);
    }
    const blob = await task;
    return signal?.aborted ? null : blob;
  };
}

export function createStudioAssetReader(projectRoot, sealedRelease, storage) {
  return createSharedAssetReader({projectRoot, sealedRelease, storage});
}

export async function resourceInventory({root, cache, record}) {
  const prefix = markerKey(root, 'sha256/');
  const keys = (await cache.keys()).map(key => key.url ?? key).filter(url => url.startsWith(prefix));
  const active = new Map();
  for (const row of record?.manifest.files ?? []) {
    if (Object.hasOwn(record.paths, row.path) && !active.has(row.sha256)) active.set(row.sha256, row.category);
  }
  const categories = {};
  let bytes = 0, cursor = 0;
  await Promise.all(Array.from({length: 8}, async () => {
    while (cursor < keys.length) {
      const key = keys[cursor++];
      const response = await cache.match(key);
      const size = Number(response?.headers.get('x-player-bytes'));
      if (!response || !Number.isSafeInteger(size) || size < 0) continue;
      const category = active.get(key.slice(prefix.length)) ?? 'retained';
      categories[category] = (categories[category] ?? 0) + size;
      bytes += size;
    }
  }));
  return {bytes, categories};
}

export async function clearPlayerResources({root, cache}) {
  const prefix = markerKey(root, '');
  // Invalidation comes first: even an interrupted removal cannot launch.
  await cache.delete(markerKey(root, 'active'));
  const paths = (await cache.keys()).map(key => key.url ?? key).filter(url => {
    const path = url.startsWith(prefix) ? url.slice(prefix.length) : '';
    return /^(?:sha256|release|client|frame|pending)\//.test(path) || ['pending','previous'].includes(path);
  });
  for (let i = 0; i < paths.length; i += 32) {
    await Promise.all(paths.slice(i, i + 32).map(url => cache.delete(url)));
  }
}

export function withResourceMutation(root, task, locks = globalThis.navigator?.locks) {
  if (locks) return locks.request(markerKey(root, 'mutation'), task);
  if (typeof document !== 'undefined') throw Error('此瀏覽器不支援跨分頁的安全資源更新');
  return task();
}

export function sameResourceSelection(record, selection) {
  return !!record?.paths && Object.keys(record.paths).length === selection.files.length &&
    selection.files.every(row => Object.hasOwn(record.paths,row.path) && record.paths[row.path]===row.sha256);
}

// P23 reads take their media identity from the already verified three-page
// seal. Cache lookup is read-only and uses that release, not "active" (which
// may have switched in another tab). An uninstalled Studio may read the same
// immutable, hash-checked public bytes; a player never bypasses installation.
const privateTimeLogical=/^web\/assets\/private-time\/(?:desktop|mobile)\/(?:0[0-9]|1[0-5])-[a-z-]+\/(?:layers\/)?[a-z0-9-]+\.webp$/;
function privateTimeRows(release){
 const rows=release?.privateTimeAssets;
 if(!rows||typeof rows!=='object'||Array.isArray(rows)||Object.keys(rows).length!==339)return null;
 const copies=new Map();
 for(const [logical,row] of Object.entries(rows)){
  if(!privateTimeLogical.test(logical)||!row||Object.keys(row).sort().join(',')!=='path,sha256,size'||
     !/^[a-f0-9]{64}$/.test(row.sha256)||row.path!=='preview/private-time/'+row.sha256+'.webp'||
     !Number.isSafeInteger(row.size)||row.size<12||row.size>1_000_000)return null;
  copies.set(logical,Object.freeze({...row}));
 }
 return copies;
}
export function createSealedPrivateTimeAssetReader({projectRoot,sealedRelease,fromCacheOnly=true,
 storage=globalThis.caches,fetcher=fetch,origin=globalThis.location?.origin}){
 const denied=async()=>null;
 let root;
 try{root=new URL(projectRoot);}catch{return denied;}
 if(!/^https?:$/.test(root.protocol)||root.username||root.password||root.search||root.hash||
    !root.pathname.endsWith('/')||(origin&&root.origin!==origin))return denied;
 const release=sealedRelease?.releaseId,sourceCommit=sealedRelease?.sourceCommit,seal=sealedRelease?.commonSHA256;
 const paths=privateTimeRows(sealedRelease);
 if(!paths||!/^[a-f0-9]{64}$/.test(release??'')||!/^[a-f0-9]{40}$/.test(sourceCommit??'')||!/^[a-f0-9]{64}$/.test(seal??''))return denied;
 const mediaBase=new URL('preview/',root);
 const match=async key=>typeof storage?.match==='function'?storage.match(key,{cacheName:CACHE}):
  storage&&await storage.has(CACHE)?(await storage.open(CACHE)).match(key):null;
 let pending;
 async function installed(){
  try{
   const pin=await match(markerKey(root,'release/'+release));
   const record=await pin?.json(),m=record?.manifest;
   if(m?.releaseId!==release||m.sourceCommit!==sourceCommit||!record.paths)return null;
   const members=new Map(validateManifest(m).files.map(row=>[row.path,row]));
   if(members.get('three-page-release.json')?.sha256!==seal)return null;
   for(const row of paths.values())if(record.paths[row.path]!==row.sha256||
      members.get(row.path)?.sha256!==row.sha256||members.get(row.path)?.size!==row.size)return null;
   return record;
  }catch{return null;}
 }
 const exactInstall=()=>pending??=(installed().finally(()=>{pending=null;}));
 async function verifiedBody(response,row,signal){
  if(!response?.ok)return null;
  const bytes=await response.arrayBuffer();stopped(signal);
  if(bytes.byteLength!==row.size||await sha256(bytes)!==row.sha256)return null;
  stopped(signal);
  return new Blob([bytes],{type:'image/webp'});
 }
 return async (input,{signal}={})=>{
  stopped(signal);
  let url;
  try{url=new URL(input);}catch{return null;}
  if(url.origin!==root.origin||url.username||url.password||url.hash||url.search||
     !url.pathname.startsWith(mediaBase.pathname))return null;
  const row=paths.get(url.pathname.slice(mediaBase.pathname.length));
  if(!row)return null;
  if(await exactInstall()){
   const resource=await match(resourceKey(root,row.sha256));
   const verified=await verifiedBody(resource,row,signal);
   if(verified)return verified;
  }
  if(fromCacheOnly)return null;
  // Only the content address committed in this release is fetched. Never
  // use the source image URL or write this optional preview to a cache.
  const response=await fetcher(new URL(row.path,root),{signal,redirect:'error',cache:'force-cache'});
  return verifiedBody(response,row,signal);
 };
}

// An immutable release address is authoritative, never the raw source URL.
export function studentAppearanceNarrationRows(release){
 const table=release?.studentAppearanceNarrations,rid=release?.releaseId;
 if(!table||typeof table!=='object'||Array.isArray(table)||Object.keys(table).length!==44||!/^[a-f0-9]{64}$/.test(rid??''))return null;
 const paths=new Map();
 for(let i=1;i<=44;i++){
  const id='student-'+String(i).padStart(3,'0'),logical='web/assets/characters/students/'+id+'/'+id+'-narrations.json',row=table[logical];
  if(!row||Object.keys(row).sort().join(',')!=='path,sha256,size'||!/^[a-f0-9]{64}$/.test(row.sha256)||
     row.path!=='preview/releases/'+rid+'/student-narrations/'+id+'.'+row.sha256+'.json'||
     !Number.isSafeInteger(row.size)||row.size<1||row.size>16384)return null;
  paths.set(logical,Object.freeze({...row}));
 }
 return paths;
}
export function createSealedStudentAppearanceAssetReader({projectRoot,sealedRelease,fromCacheOnly=true,
 storage=globalThis.caches,fetcher=fetch,origin=globalThis.location?.origin}){
 const denied=async()=>null;
 let root;
 try{root=new URL(projectRoot);}catch{return denied;}
 if(!/^https?:$/.test(root.protocol)||root.username||root.password||root.search||root.hash||
    !root.pathname.endsWith('/')||(origin&&root.origin!==origin))return denied;
 const release=sealedRelease?.releaseId,sourceCommit=sealedRelease?.sourceCommit,seal=sealedRelease?.commonSHA256;
 const paths=studentAppearanceNarrationRows(sealedRelease);
 if(!paths||!/^[a-f0-9]{40}$/.test(sourceCommit??'')||!/^[a-f0-9]{64}$/.test(seal??''))return denied;
 const mediaBase=new URL('preview/',root);
 const match=async key=>typeof storage?.match==='function'?storage.match(key,{cacheName:CACHE}):
  storage&&await storage.has(CACHE)?(await storage.open(CACHE)).match(key):null;
 let pending;
 async function installed(){
  try{
   const pin=await match(markerKey(root,'release/'+release)),record=await pin?.json(),m=record?.manifest;
   if(m?.releaseId!==release||m.sourceCommit!==sourceCommit||!record.paths)return false;
   const members=new Map(validateManifest(m).files.map(row=>[row.path,row]));
   if(members.get('three-page-release.json')?.sha256!==seal)return false;
   for(const row of paths.values()){
    const member=members.get(row.path);
    if(record.paths[row.path]!==row.sha256||member?.sha256!==row.sha256||member?.size!==row.size||member.category!=='narration')return false;
   }
   return true;
  }catch{return false;}
 }
 const exactInstall=()=>pending??=(installed().finally(()=>{pending=null;}));
 async function verifiedBody(response,row,signal){
  if(!response?.ok)return null;
  const bytes=await response.arrayBuffer();stopped(signal);
  if(bytes.byteLength!==row.size||await sha256(bytes)!==row.sha256)return null;
  stopped(signal);
  return new Blob([bytes],{type:'application/json'});
 }
 return async(input,{signal}={})=>{
  stopped(signal);
  let url;
  try{url=new URL(input);}catch{return null;}
  if(url.origin!==root.origin||url.username||url.password||url.hash||url.search||
     !url.pathname.startsWith(mediaBase.pathname))return null;
  const row=paths.get(url.pathname.slice(mediaBase.pathname.length));
  if(!row)return null;
  if(await exactInstall()){
   const verified=await verifiedBody(await match(resourceKey(root,row.sha256)),row,signal);
   if(verified)return verified;
  }
  if(fromCacheOnly)return null;
  stopped(signal);
  return verifiedBody(await fetcher(new URL(row.path,root),{signal,redirect:'error',cache:'force-cache'}),row,signal);
 };
}

export function pinStudioPrivateTime(releaseId,worker=globalThis.navigator?.serviceWorker?.controller){
 if(!worker||!/^[a-f0-9]{64}$/.test(releaseId??''))return;
 worker.postMessage({type:'pin-studio-private-time',releaseId});
}
