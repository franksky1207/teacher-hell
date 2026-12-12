import {CACHE, createResourceStore, verifiedCatalog, withResourceMutation} from './player-resource-store.js';

const mib = bytes => new Intl.NumberFormat('zh-TW', {maximumFractionDigits: 1}).format(bytes / (1024 ** 2)) + ' MiB';
function control() {
  return new Promise((resolve, reject) => {
    const sw = navigator.serviceWorker;
    let timer;
    const ready = () => {
      if (!sw.controller) return;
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
async function pin(worker, releaseId) {
  const {port1, port2} = new MessageChannel();
  try {
    await new Promise((resolve, reject) => {
      const timeout = setTimeout(() => reject(Error('無法切換本機遊戲資源')), 10000);
      port1.onmessage = ({data}) => {
        clearTimeout(timeout);
        if (data.ok) resolve();
        else reject(Error(data.message));
      };
      worker.postMessage({type: 'pin-player-release', releaseId}, [port2]);
    });
  } finally { port1.close(); }
}

export async function preparePlayerResources(release, integrity, {mount = document.querySelector('#app'), root = new URL('../../', import.meta.url)} = {}) {
  if (!navigator.serviceWorker || !globalThis.caches || !crypto.subtle) {
    throw Error('此瀏覽器無法保存遊戲資源，請用支援安全連線的瀏覽器開啟');
  }
  const workerUrl = new URL('preview/player-resource-sw.js', root);
  await navigator.serviceWorker.register(workerUrl, {scope: new URL('preview/', root).href});
  const worker = await control();
  const cache = await caches.open(CACHE);
  const store = createResourceStore({root, cache, device: navigator});
  const path = 'preview/player-resources-' + release.releaseId.slice(0, 16) + '.json';
  const catalog = await verifiedCatalog(root, path, {...release, ...integrity});
  const url = new URL(location.href);
  const repair = url.searchParams.get('repair-player-assets') === '1';
  const lookup = await store.status(catalog, {deep:repair});
  if (repair) {
    url.searchParams.delete('repair-player-assets');
    history.replaceState(null, '', url);
  }
  const active = await store.active();
  if (!lookup.pending.length && active?.manifest.releaseId === catalog.releaseId) {
    await pin(worker, catalog.releaseId);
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
      try {
        navigator.storage?.persist?.().catch(() => {});
        await withResourceMutation(root, () => store.install(catalog, {signal: current.signal, progress: counts => {
          progress.hidden = false;
          progress.max = counts.totalBytes || 1;
          progress.value = counts.bytes;
          status.textContent = counts.done + '／' + counts.total + ' 個檔案，' + mib(counts.bytes) + '／' + mib(counts.totalBytes);
        }}));
        await pin(worker, catalog.releaseId);
        screen.remove();
        resolve();
      } catch (error) {
        start.hidden = false;
        start.textContent = action === '暫停' ? '繼續下載' : '重新檢查並下載';
        status.textContent = action ? '已' + action + '，已驗證的檔案會保留。' :
          error.name === 'QuotaExceededError' ? '可用空間不足，已驗證的檔案會保留。' :
            '下載未完成：' + error.message + '。已驗證的檔案會保留。';
      } finally {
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
