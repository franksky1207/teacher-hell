const load=async p=>{const r=await fetch(new URL(p,document.baseURI),{cache:'no-store'});if(!r.ok)throw Error(p+' '+r.status);return r;};
const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(v=>v.toString(16).padStart(2,'0')).join('');
try{
 const meta=await(await load("../studio/release.json")).json();
 const common=await load('../three-page-release.json').then(r=>r.arrayBuffer());
 if(meta.releaseId!=="9c46c0e36a53e5cb699a327a0180f6a3f34f3ef885c33dacdc471ea1f5bde743"||meta.page!=="studio"||meta.commonSHA256!==await hex(common))throw Error('頁面發布版本不符');
 const r=JSON.parse(new TextDecoder().decode(common));
 if(r.status!=='verified-source-public-layout'||r.releaseId!==meta.releaseId||r.sourceCommit!==meta.sourceCommit)throw Error('共用正式來源版本不符');
 const loads=[['../stories/data/index.json',r.tgBaseIndexSHA256],['../stories/formal-data/index.json',r.tgIndexSHA256],['../stories/p-data/index.json',r.pIndexSHA256]];
 for(const [p,h] of loads)if(await hex(await (await load(p)).arrayBuffer())!==h)throw Error('索引與共用來源不符 '+p);
 if(r.moduleManifest!=="preview/manifest-9c46c0e36a53e5cb.json"||await hex(await (await load("../preview/manifest-9c46c0e36a53e5cb.json")).arrayBuffer())!==r.moduleManifestSHA256)throw Error("程式清冊與發布不符");
 const privateTimeStore=await import(new URL("./web/player-resource-store.r-5840387379504759.js",document.baseURI).href);
 document.privateTimeAsset=privateTimeStore.createSealedPrivateTimeAssetReader({projectRoot:new URL("../",document.baseURI),sealedRelease:{...r,commonSHA256:meta.commonSHA256},fromCacheOnly:false});
 void privateTimeStore.pinStudioPrivateTime(r.releaseId);
 let studioReader; document.studioAnimationAsset = async (url,options) => (await (studioReader ??= import(new URL("./web/player-resource-store.r-5840387379504759.js",document.baseURI).href).then(m=>m.createSharedAssetReader({projectRoot:new URL("../",document.baseURI),sealedRelease:{...r,commonSHA256:meta.commonSHA256}}))))(url,options);
 document.documentElement.dataset.releaseId=r.releaseId;
 await import(new URL("./web/studio.r-5840387379504759.js",document.baseURI).href);
}catch(e){document.documentElement.dataset.releaseError='true';const target=document.getElementById('app')??document.body;target.textContent='發布版本驗證未通過，請重新整理：'+e.message;}
