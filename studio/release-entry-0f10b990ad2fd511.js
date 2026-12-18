const load=async p=>{const r=await fetch(new URL(p,document.baseURI),{cache:'no-store'});if(!r.ok)throw Error(p+' '+r.status);return r;};
const hex=async b=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',b))].map(v=>v.toString(16).padStart(2,'0')).join('');
try{
 const meta=await(await load("../studio/release.json")).json();
 const common=await load('../three-page-release.json').then(r=>r.arrayBuffer());
 if(meta.releaseId!=="0f10b990ad2fd51134138f3c894c7a5867b03c50a9af5bfe7ba1a6296c4e7d02"||meta.page!=="studio"||meta.commonSHA256!==await hex(common))throw Error('頁面發布版本不符');
 const r=JSON.parse(new TextDecoder().decode(common));
 if(r.status!=='verified-source-public-layout'||r.releaseId!==meta.releaseId||r.sourceCommit!==meta.sourceCommit)throw Error('共用正式來源版本不符');
 const loads=[['../stories/data/index.json',r.tgBaseIndexSHA256],['../stories/formal-data/index.json',r.tgIndexSHA256],['../stories/p-data/index.json',r.pIndexSHA256]];
 for(const [p,h] of loads)if(await hex(await (await load(p)).arrayBuffer())!==h)throw Error('索引與共用來源不符 '+p);
 if(r.moduleManifest!=="preview/manifest-0f10b990ad2fd511.json"||await hex(await (await load("../preview/manifest-0f10b990ad2fd511.json")).arrayBuffer())!==r.moduleManifestSHA256)throw Error("程式清冊與發布不符");
 const privateTimeStore=await import(new URL("./web/player-resource-store.r-46636d3fc51078bd.js",document.baseURI).href);
 document.privateTimeAsset=privateTimeStore.createSealedPrivateTimeAssetReader({projectRoot:new URL("../",document.baseURI),sealedRelease:{...r,commonSHA256:meta.commonSHA256},fromCacheOnly:false});
 const studentAppearanceStore=await import(new URL("./web/player-resource-store.r-46636d3fc51078bd.js",document.baseURI).href);
 document.studentAppearanceAsset=studentAppearanceStore.createSealedStudentAppearanceAssetReader({projectRoot:new URL("../",document.baseURI),sealedRelease:{...r,commonSHA256:meta.commonSHA256},fromCacheOnly:false});
 void privateTimeStore.pinStudioPrivateTime(r.releaseId);
 let studioReader; document.studioAnimationAsset = async (url,options) => (await (studioReader ??= import(new URL("./web/player-resource-store.r-46636d3fc51078bd.js",document.baseURI).href).then(m=>m.createSharedAssetReader({projectRoot:new URL("../",document.baseURI),sealedRelease:{...r,commonSHA256:meta.commonSHA256}}))))(url,options);
 document.documentElement.dataset.releaseId=r.releaseId;
 await import(new URL("./web/studio.r-0f10b990ad2fd511.js",document.baseURI).href);
}catch(e){document.documentElement.dataset.releaseError='true';const target=document.getElementById('app')??document.body;target.textContent='發布版本驗證未通過，請重新整理：'+e.message;}
