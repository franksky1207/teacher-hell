const load=async p=>{const r=await fetch(new URL(p,document.baseURI),{cache:'no-store'});if(!r.ok)throw Error(p+' '+r.status);return r;};
const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(v=>v.toString(16).padStart(2,'0')).join('');
try{
 const meta=await(await load("../studio/release.json")).json();
 const common=await load('../three-page-release.json').then(r=>r.arrayBuffer());
 if(meta.releaseId!=="663cc8d9281e8544b887db6918e849c0b6437457828fe4402d1cf09ac8c45082"||meta.page!=="studio"||meta.commonSHA256!==await hex(common))throw Error('頁面發布版本不符');
 const r=JSON.parse(new TextDecoder().decode(common));
 if(r.status!=='verified-source-public-layout'||r.releaseId!==meta.releaseId||r.sourceCommit!==meta.sourceCommit)throw Error('共用正式來源版本不符');
 const loads=[['../stories/data/index.json',r.tgBaseIndexSHA256],['../stories/formal-data/index.json',r.tgIndexSHA256],['../stories/p-data/index.json',r.pIndexSHA256]];
 for(const [p,h] of loads)if(await hex(await (await load(p)).arrayBuffer())!==h)throw Error('索引與共用來源不符 '+p);
 if(r.moduleManifest!=="preview/manifest-663cc8d9281e8544.json"||await hex(await (await load("../preview/manifest-663cc8d9281e8544.json")).arrayBuffer())!==r.moduleManifestSHA256)throw Error("程式清冊與發布不符");
 let studioReader; document.studioAnimationAsset = async url => (await (studioReader ??= import(new URL("./web/player-resource-store.r-663cc8d9281e8544.js",document.baseURI).href).then(m=>m.createStudioAssetReader(new URL("../",document.baseURI),{...r,commonSHA256:meta.commonSHA256}))))(url);
 document.documentElement.dataset.releaseId=r.releaseId;
 await import(new URL("./web/studio.r-7d1563d9b090e183.js",document.baseURI).href);
}catch(e){document.documentElement.dataset.releaseError='true';const target=document.getElementById('app')??document.body;target.textContent='發布版本驗證未通過，請重新整理：'+e.message;}
