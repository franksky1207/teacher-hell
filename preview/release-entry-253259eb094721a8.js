const load=async p=>{const r=await fetch(new URL(p,document.baseURI),{cache:'no-store'});if(!r.ok)throw Error(p+' '+r.status);return r;};
const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(v=>v.toString(16).padStart(2,'0')).join('');
try{
 const meta=await(await load("./release.json")).json();
 const common=await load('../three-page-release.json').then(r=>r.arrayBuffer());
 if(meta.releaseId!=="253259eb094721a802e0245d54e728143aa35bc00ec4371050e264d149f39586"||meta.page!=="preview"||meta.commonSHA256!==await hex(common))throw Error('頁面發布版本不符');
 const r=JSON.parse(new TextDecoder().decode(common));
 if(r.status!=='verified-source-public-layout'||r.releaseId!==meta.releaseId||r.sourceCommit!==meta.sourceCommit)throw Error('共用正式來源版本不符');
 const loads=[['../stories/data/index.json',r.tgBaseIndexSHA256],['../stories/formal-data/index.json',r.tgIndexSHA256],['../stories/p-data/index.json',r.pIndexSHA256]];
 for(const [p,h] of loads)if(await hex(await (await load(p)).arrayBuffer())!==h)throw Error('索引與共用來源不符 '+p);
 if(r.moduleManifest!=="preview/manifest-253259eb094721a8.json"||await hex(await (await load("../preview/manifest-253259eb094721a8.json")).arrayBuffer())!==r.moduleManifestSHA256)throw Error("程式清冊與發布不符");
 await (await import("./web/player-download-ui.r-3167398ef2bdbf6b.js")).preparePlayerResources(r,meta);
 document.documentElement.dataset.releaseId=r.releaseId;
 await import(new URL("./web/game.r-253259eb094721a8.js",document.baseURI).href);
}catch(e){document.documentElement.dataset.releaseError='true';const target=document.getElementById('app')??document.body;target.textContent='發布版本驗證未通過，請重新整理：'+e.message; const repair=document.createElement("a");const current=new URL(location.href);current.hash="";current.searchParams.set("repair-player-assets","1");repair.href=current.href;repair.textContent="重新檢查及修復遊戲資源";target.append(document.createElement("br"),repair);}
