import {CACHE, createResourceStore, verifiedCatalog, withResourceMutation, sameResourceSelection, markerKey} from "./player-resource-store.r-3167398ef2bdbf6b.js";

const number = new Intl.NumberFormat('zh-TW', {maximumFractionDigits: 1});
const mib = bytes => number.format(bytes / (1024 ** 2)) + ' MiB';
export function downloadProgress(render) {
  let timer, latest, closed=false;
  return {
    update(counts) {
      if(closed)return;
      latest=counts;
      if(timer===undefined)timer=setTimeout(()=>{
        timer=undefined;
        if(!closed)render(latest);
      },125);
    },
    stop() {closed=true;clearTimeout(timer);},
  };
}
function control() {
  return new Promise((resolve, reject) => {
    const sw = navigator.serviceWorker;
    let timer;
    const ready = () => {
      if (!sw.controller || sw.controller.state === 'redundant') return;
      clearTimeout(timer);
      sw.removeEventListener('controllerchange', ready);
      resolve(sw.controller);
    };
    timer = setTimeout(() => {
      sw.removeEventListener('controllerchange', ready);
      reject(Error('無法啟動本機資源讀取'));
    }, 15000);
    sw.addEventListener('controllerchange', ready);
    ready();
  });
}
async function workerRequest(worker, message) {
  const {port1, port2} = new MessageChannel();
  try {
    return await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('無法切換本機遊戲資源')), 10000);
      port1.onmessage = ({data}) => {
        clearTimeout(timeout);
        if (data.ok === false) reject(Error(data.message));
        else resolve(data);
      };
      worker.postMessage(message, [port2]);
    });
  } finally { port1.close(); }
}

// The same-origin srcdoc renderer has its own browser client ID. Authorize
// its bootstrap against this tab's verified selection, not the active release.
export async function grantCareerAnimationFrame() {
  const worker = navigator.serviceWorker?.controller;
  if (!worker) return null; // engineering preview, no player cache
  const {token} = await workerRequest(worker,{type:'grant-career-animation-frame'});
  if (!/^[a-f0-9-]{36}$/.test(token ?? '')) throw Error('無法確認動畫資源版本');
  return token;
}

function waitForActivation(registration) {
  const worker=registration.installing??registration.waiting??registration.active;
  if(!worker) return Promise.reject(Error('無法啟動離線入口'));
  if(worker.state==='activated') return Promise.resolve(worker);
  return new Promise((resolve,reject)=>{
    const timer=setTimeout(()=>finish(Error('離線入口更新逾時，請重新整理')),15000);
    function finish(error) {
      clearTimeout(timer);
      worker.removeEventListener('statechange',changed);
      error?reject(error):resolve(worker);
    }
    function changed(){
      if(worker.state==='activated') finish();
      if(worker.state==='redundant') finish(Error('離線入口更新失敗，請重新整理'));
    }
    worker.addEventListener('statechange',changed);
    changed();
  });
}

export async function installPlayerNavigationWorker(release,root,isRootPage) {
  const previewScope = new URL('preview/',root);
  const previewWorkerUrl = new URL('preview/player-resource-sw.js',root);
  const workerUrl = isRootPage ? new URL('player-resource-sw.js',root) : previewWorkerUrl;
  const sw = navigator.serviceWorker;
  async function verifyNavigationWorker(url) {
    const expected = release.playerNavigationWorkers[url.pathname.slice(root.pathname.length)];
    const reply = await fetch(url,{cache:'no-store',redirect:'error'});
    const bytes = reply.ok && await reply.arrayBuffer();
    const digest = bytes && [...new Uint8Array(await crypto.subtle.digest('SHA-256',bytes))]
      .map(n=>n.toString(16).padStart(2,'0')).join('');
    if (!digest || digest!==expected) throw Error('離線入口與發布版本不符，請重新整理');
  }
  if (release.playerNavigationWorkers) {
    await verifyNavigationWorker(workerUrl);
    if(isRootPage) {
      // The narrower preview registration wins over root for existing preview
      // tabs. Replace its legacy clear guard before sharing the active cache.
      await verifyNavigationWorker(previewWorkerUrl);
      const registration = await sw.register(previewWorkerUrl,{scope:previewScope.href,updateViaCache:'none'});
      await registration.update();
      const preview = await waitForActivation(registration);
      const {mode} = await workerRequest(preview,{type:'describe-player-navigation'});
      if(mode!=='preview') throw Error('未能確認舊預覽分頁已安全更新，請重新整理');
    }
  }
  const registration = await sw.register(workerUrl,{scope:(isRootPage?root:previewScope).href,updateViaCache:'none'});
  await registration.update();
  await waitForActivation(registration);
}

export async function preparePlayerResources(release, integrity, {mount = document.querySelector('#app'), root = new URL('../../', import.meta.url)} = {}) {
  if (!navigator.serviceWorker || !globalThis.caches || !crypto.subtle) {
    throw Error('此瀏覽器無法保存遊戲資源，請用支援安全連線的瀏覽器開啟');
  }
  const page = new URL(location.href);
  const isRootPage = page.origin === root.origin &&
    (page.pathname === root.pathname || page.pathname === root.pathname + 'index.html');
  const cache = await caches.open(CACHE);
  const store = createResourceStore({root, cache, device: navigator});
  const oldWorker = navigator.serviceWorker.controller;
  const boot = oldWorker ? await workerRequest(oldWorker,{type:'describe-player-pin'}).catch(()=>null) : null;
  if (boot?.offline === true) {
    const active = await store.active();
    if (active?.manifest.releaseId!==release.releaseId || boot.releaseId!==release.releaseId)
      throw Error('無法確認離線版本一致，請連線修復');
    const lookup = await store.status(active.manifest);
    if (lookup.pending.length || !sameResourceSelection(active,lookup))
      throw Error('本機資源有缺漏，請連線修復。存檔未變更');
    return;
  }
  await installPlayerNavigationWorker(release,root,isRootPage);
  await control();
  const latest = async () => {
    const response = await fetch(new URL('preview/release.json',root),{cache:'no-store',redirect:'error'});
    if (!response.ok) throw Error('無法確認最新發布，請連線重試');
    const meta = await response.json();
    if (meta.releaseId !== release.releaseId || meta.sourceCommit !== release.sourceCommit || meta.commonSHA256 !== integrity.commonSHA256)
      throw Error('更新期間已有新版，請重新開啟遊戲');
  };
  const initial = await store.active();
  if(initial && initial.manifest.releaseId!==release.releaseId) await withResourceMutation(root,async()=>{
    await latest();
    const current = await store.active();
    if(current?.manifest.releaseId!==release.releaseId){
      await cache.put(markerKey(root,'pending'),Response.json({releaseId:release.releaseId}));
    }
  });
  const path = 'preview/player-resources-' + release.releaseId.slice(0, 16) + '.json';
  const catalog = await verifiedCatalog(root, path, {...release, ...integrity});
  const url = page;
  const repair = url.searchParams.get('repair-player-assets') === '1';
  const lookup = await store.status(catalog, {deep:repair});
  if (repair) {
    url.searchParams.delete('repair-player-assets');
    history.replaceState(null, '', url);
  }
  const active = await store.active();
  if (!lookup.pending.length && active?.manifest.releaseId === catalog.releaseId && sameResourceSelection(active,lookup)) {
    if (await cache.match(markerKey(root,'pending'))) await withResourceMutation(root,async()=>{
      await latest();
      const current=await store.active();
      if(current?.manifest.releaseId===release.releaseId)await cache.delete(markerKey(root,'pending'));
    });
    await workerRequest(await control(), {type:'pin-player-release',releaseId:catalog.releaseId});
    return;
  }

  const screen = document.createElement('section');
  screen.className = 'player-download';
  screen.innerHTML = '<h1>遊戲資源</h1><p data-description></p><p data-status role="status"></p><progress data-progress hidden></progress><div><button data-start type="button"></button><button data-pause type="button" hidden>暫停</button><button data-cancel type="button" hidden>取消，保留進度</button></div>';
  const get = key => screen.querySelector('[data-' + key + ']');
  const start = get('start'), pause = get('pause'), cancel = get('cancel'), progress = get('progress');
  const status = get('status'), description = get('description');
  const pending = new Map(lookup.pending.map(row => [row.sha256, row.size]));
  const bytes = [...pending.values()].reduce((sum, size) => sum + size, 0);
  const headroom = Math.ceil(bytes * 1.12 + 24 * 1024 ** 2);
  description.textContent = '完整資源 ' + mib(lookup.bytes) + '；本次需補 ' + mib(bytes) +
    '，建議另預留 ' + mib(headroom) + ' 可用空間。下載不會改動存檔。';
  mount.replaceChildren(screen);
  void navigator.storage?.estimate?.().then(({quota,usage}) => {
    if (Number.isFinite(quota) && Number.isFinite(usage)) {
      description.textContent += ' 瀏覽器估計可用 ' + mib(Math.max(0, quota - usage)) + '；不保證可全部使用。';
    }
  }).catch(() => {});
  start.textContent = active ? '更新並進入遊戲' : lookup.done ? '繼續下載' : '確認下載';
  if (active) status.textContent = '新資源驗證完成後才能進入遊戲。';

  return new Promise(resolve => {
    let controller, action;
    start.onclick = async () => {
      if (controller) return;
      controller = new AbortController();
      const current = controller;
      action = null;
      start.hidden = true;
      pause.hidden = cancel.hidden = false;
      const paint=downloadProgress(counts=>{
        progress.hidden=false;
        progress.max=counts.totalBytes||1;
        progress.value=counts.bytes;
        status.textContent=counts.done+'／'+counts.total+' 個檔案，'+mib(counts.bytes)+'／'+mib(counts.totalBytes);
      });
      try {
        navigator.storage?.persist?.().catch(() => {});
        await withResourceMutation(root, () => store.install(catalog, {
          signal:current.signal,beforeActivate:latest,progress:counts=>paint.update(counts),
        }));
        paint.stop();
        await workerRequest(await control(),{type:'pin-player-release',releaseId:catalog.releaseId});
        screen.remove();
        resolve();
        // Do not let maintenance failures delay entering the verified release.
        void control().then(w=>workerRequest(w,{type:'reclaim-player-releases'})).catch(()=>{});
      } catch (error) {
        start.hidden = false;
        start.textContent = action === '暫停' ? '繼續下載' : '重新檢查並下載';
        status.textContent = action ? '已' + action + '，已驗證的檔案會保留。' :
          error.name === 'QuotaExceededError' ? '可用空間不足，已驗證的檔案會保留。' :
            '下載未完成：' + error.message + '。已驗證的檔案會保留。';
      } finally {
        paint.stop();
        controller = null;
        pause.hidden = cancel.hidden = true;
      }
    };
    pause.onclick = () => { action = '暫停'; controller?.abort(); };
    cancel.onclick = () => { action = '取消'; controller?.abort(); };
    // Explicit first download; required updates start without another decision.
    if (active) start.click();
  });
}
