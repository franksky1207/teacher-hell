// The worker's scope is preview/ only; it never claims readers or the studio.
const CACHE = 'teacher-hell-player-files-v1';
const root = new URL('../', self.registration.scope);
const marker = path => new URL('.player-cache/' + path, root).href;
const pinCache = new Map();
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));
self.addEventListener('message', event => {
  if (event.data?.type === 'other-player-tabs' && event.source?.id) {
    event.waitUntil((async () => {
      const windows = await self.clients.matchAll({type:'window',includeUncontrolled:true});
      const other = windows.some(client => client.id !== event.source.id && client.url.startsWith(self.registration.scope));
      event.ports[0]?.postMessage({other});
    })());
    return;
  }
  if (event.data?.type !== 'pin-player-release' || !/^[a-f0-9]{64}$/.test(event.data.releaseId) || !event.source?.id) return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE);
      const response = await cache.match(marker('release/' + event.data.releaseId));
      if (!response) throw Error('查無已驗證的資源');
      const record = await response.json();
      if (record.manifest.releaseId !== event.data.releaseId) throw Error('資源版本不符');
      await cache.put(marker('client/' + event.source.id), Response.json({releaseId: event.data.releaseId}));
      pinCache.set(event.source.id, record);
      event.ports[0]?.postMessage({ok: true});
    } catch (error) { event.ports[0]?.postMessage({ok: false, message: error.message}); }
  })());
});
async function findPin(cache, id) {
  if (!id) return null;
  if (pinCache.has(id)) return pinCache.get(id);
  const reference = await cache.match(marker('client/' + id));
  if (!reference) return null;
  const {releaseId} = await reference.json();
  const response = await cache.match(marker('release/' + releaseId));
  if (!response) return null;
  const record = await response.json();
  pinCache.set(id, record);
  return record;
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
      request.mode === 'navigate' || !event.clientId) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const pin = await findPin(cache, event.clientId);
    if (!pin) return fetch(request);
    const path = url.pathname.slice(root.pathname.length)
      .split('/').map(part => decodeURIComponent(part)).join('/');
    const digest = Object.hasOwn(pin.paths, path) ? pin.paths[path] : null;
    if (!digest) return unavailable();
    // A worker initiated by this document inherits its exact release selection.
    if (request.destination === 'worker' && event.resultingClientId) {
      await cache.put(marker('client/' + event.resultingClientId), Response.json({releaseId: pin.manifest.releaseId}));
      pinCache.set(event.resultingClientId, pin);
    }
    const response = await cache.match(marker('sha256/' + digest));
    if (!response) return unavailable();
    return request.headers.has('range') ? serveRange(response, request.headers.get('range')) : response;
  })().catch(unavailable));
});
