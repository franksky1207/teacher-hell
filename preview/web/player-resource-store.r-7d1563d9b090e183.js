import {compareResources, resourcesFor, validateManifest} from "./player-resource-contract.r-7d1563d9b090e183.js";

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
  const status = async (manifest, {deep = false, signal} = {}) => {
    const selected = resourcesFor(manifest, device);
    if (selected.missing.length) throw Error('資源清單缺少相依檔案');
    const observed = new Map();
    let cursor = 0;
    await Promise.all(Array.from({length: 8}, async () => {
      for (let i; (i = cursor++) < selected.files.length;) {
        stopped(signal);
        const row = selected.files[i];
        if (await verified(row, {deep})) observed.set(row.path, row);
      }
    }));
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
  async function install(manifest, {signal, progress = () => {}, parallel = 5, retries = 2, deep = true, beforeActivate = async () => {}} = {}) {
    const state = await status(manifest, {deep, signal});
    const distinct = new Map();
    for (const row of state.pending) {
      const key = keyFor(row);
      if (!distinct.has(key)) distinct.set(key, []);
      distinct.get(key).push(row);
    }
    const queue = [...distinct.values()];
    let {done, storedBytes} = state;
    const emit = () => progress({done, total: state.files.length, bytes: storedBytes, totalBytes: state.bytes});
    emit();
    let cursor = 0, failure;
    await Promise.all(Array.from({length: Math.max(1, Math.min(8, parallel, queue.length))}, async () => {
      while (!failure && !signal?.aborted && cursor < queue.length) {
        const aliases = queue[cursor++];
        const row = aliases[0];
        try {
          if (!await verified(row, {deep})) {
            for (let attempt = 0;; attempt++) {
              try {
                const response = await fetcher(new URL(row.path, root), {signal, cache: 'no-store', redirect: 'error'});
                if (!response.ok) throw Error('HTTP ' + response.status + '：' + row.path);
                const bytes = await response.arrayBuffer();
                stopped(signal);
                if (bytes.byteLength !== row.size || await sha256(bytes) !== row.sha256) {
                  throw Error('檔案校驗失敗：' + row.path);
                }
                // Resuming counts only completed, measured and persisted whole files.
                stopped(signal);
                await cache.put(resourceKey(root, row.sha256), new Response(bytes, {headers: {
                  'content-type': response.headers.get('content-type') ?? 'application/octet-stream',
                  'x-player-bytes': String(row.size),
                }}));
                break;
              } catch (error) {
                if (signal?.aborted || error?.name === 'QuotaExceededError' || attempt >= retries) throw error;
                await pauseFor(300 * 2 ** attempt, signal);
              }
            }
          }
          done += aliases.length;
          storedBytes += row.size * aliases.length;
          emit();
        } catch (error) { failure ??= error; }
      }
    }));
    stopped(signal);
    if (failure) throw failure;
    if (done !== state.files.length) throw Error('資源尚未下載齊全');
    const paths = Object.fromEntries(state.files.map(row => [row.path, row.sha256]));
    const record = {manifest, paths};
    await beforeActivate();
    stopped(signal);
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
    return /^(?:sha256|release|client|pending)\//.test(path) || ['pending','previous'].includes(path);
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
