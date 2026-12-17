import {CACHE, clearPlayerResources, createResourceStore, resourceInventory, withResourceMutation} from "./player-resource-store.r-5840387379504759.js";

const labels = {
 entry:'啟動頁', release:'發布資料', module:'遊戲程式', worker:'遊戲處理程式', style:'介面樣式',
 guide:'導師指南', index:'故事索引', T:'教師事件', G:'班級事件', P:'生活與畢業故事',
 'P-detail':'故事資料', narration:'系統旁白', student:'學生立繪', npc:'其他人物',
 calibration:'立繪配置', background:'場景背景', music:'音樂', retained:'暫停下載及保留的舊資源',
};
const size = bytes => new Intl.NumberFormat('zh-TW',{maximumFractionDigits:2}).format(bytes / (1024 ** 2))+' MiB';

function askWorker(type) {
  const worker = navigator.serviceWorker.controller;
  if (!worker) return Promise.reject(Error('本機資源尚未啟動'));
  return new Promise((resolve,reject) => {
    const {port1,port2}=new MessageChannel();
    function stop(){clearTimeout(timer);port1.close();}
    const timer=setTimeout(()=>{stop();reject(Error('無法確認其他分頁'));},5000);
    port1.onmessage=({data})=>{stop();resolve(data);};
    worker.postMessage({type},[port2]);
  });
}

export async function mountPlayerResourceSettings(target,{root=new URL('../../',import.meta.url)}={}) {
  if (!target || !document.documentElement.dataset.releaseId || !navigator.serviceWorker?.controller) return;
  target.hidden=false;
  target.innerHTML='<section class="player-settings"><h3>本機遊戲資源</h3><p data-resource-status role="status">正在檢查資源…</p><details><summary>各類資源占用</summary><dl></dl></details><div><button type="button" data-resource-check>檢查更新</button><button type="button" data-resource-repair>驗證及修復</button><button type="button" data-resource-clear>清除本機遊戲資源</button></div><p>清除只會移除可重新下載的資源，不會刪除三槽存檔、人物外貌、姓名記憶或設定。</p></section>';
  const status=target.querySelector('[data-resource-status]');
  const list=target.querySelector('dl');
  const check=target.querySelector('[data-resource-check]');
  const repair=target.querySelector('[data-resource-repair]');
  const clear=target.querySelector('[data-resource-clear]');
  let busy=false,currentSize=0;
  const setBusy=flag=>{busy=flag;for(const button of [check,repair,clear])button.disabled=flag;};
  const scope=()=>{
    const url=new URL(location.href);
    url.search='';url.hash='';
    return url; // Stay on the player's root (or retained preview) entry.
  };
  const cache=await caches.open(CACHE);
  const store=createResourceStore({root,cache,device:navigator});
  async function refresh(){
    const record=await store.active();
    const usage=await resourceInventory({root,cache,record});
    currentSize=usage.bytes;
    list.replaceChildren(...Object.entries(usage.categories).flatMap(([category,bytes])=>{
      const dt=document.createElement('dt'),dd=document.createElement('dd');
      dt.textContent=labels[category]??'其他可重新下載資源';dd.textContent=size(bytes);
      return [dt,dd];
    }));
    const missing=record? (await store.status(record.manifest)).pending.length : 0;
    status.textContent='目前占用 '+size(usage.bytes)+'。'+(record?
      missing?'有 '+missing+' 個資源缺少或尺寸不符，可進行修復。':'資源齊全。要核對檔案內容可執行驗證。':
      '尚無完整的本機遊戲資源。');
  }
  check.onclick=()=>{ if(!busy) location.assign(scope()); };
  repair.onclick=async()=>{
    if(busy)return;
    setBusy(true);status.textContent='正在逐檔核對資源…';
    try {
      const record=await store.active();
      if(!record||(await store.status(record.manifest,{deep:true})).pending.length){
        const url=scope(); url.searchParams.set('repair-player-assets','1');location.assign(url);
      }else status.textContent='所有本機遊戲資源內容均已通過校驗。';
    }catch(error){status.textContent='無法完成校驗：'+error.message;}
    finally {setBusy(false);}
  };
  clear.onclick=async()=>{
    if(busy||!globalThis.confirm('要清除本機遊戲資源嗎？可釋放約 '+size(currentSize)+'，三槽存檔不會被刪除。'))return;
    if(!globalThis.confirm('清除後會返回下載入口，遊玩前須重新下載，且不會自動開始。確定清除？'))return;
    setBusy(true);
    try {
      await withResourceMutation(root,async()=>{
        const {other}=await askWorker('other-player-tabs');
        if(other)throw Error('請先關閉其他遊戲分頁');
        await clearPlayerResources({root,cache});
      });
      location.assign(scope());
    }catch(error){status.textContent='未能清除：'+error.message;}
    finally {setBusy(false);}
  };
  setBusy(true);
  try{await refresh();}catch(error){status.textContent='無法讀取本機資源：'+error.message;}
  finally{setBusy(false);}
}
