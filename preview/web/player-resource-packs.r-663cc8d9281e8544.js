// Optional download-only sidecars: individual HTTP URLs, Cache Storage keys,
// digest/size checks and Service Worker selection stay unchanged.
const packPath=/^preview\/player-packs\/[a-f0-9]{64}\.bin$/;
export const MAX_PACK_BYTES=512*1024, MAX_PACK_ROWS=128;
export const MAX_PACK_FILE_BYTES=16*1024, MAX_PACK_TOTAL_BYTES=32*1024*1024;
const types={'.js':'text/javascript; charset=utf-8','.json':'application/json; charset=utf-8',
 '.css':'text/css; charset=utf-8','.md':'text/markdown; charset=utf-8'};
export function packMime(path){return types[path.slice(path.lastIndexOf('.'))];}
export function validatePlayerPacks(packs,files){
 if(packs===undefined)return; // Old manifests retain standalone downloads.
 if(!Array.isArray(packs)||packs.length>512)throw Error('Invalid player manifest: packs');
 const rows=new Map(files.map(row=>[row.path,row])), seen=new Set(), paths=new Set();
 let total=0;
 for(const pack of packs){
  if(typeof pack?.path!=='string'||!packPath.test(pack.path)||paths.has(pack.path)||rows.has(pack.path)||
   !Number.isSafeInteger(pack.size)||pack.size<1||pack.size>MAX_PACK_BYTES||
   !Array.isArray(pack.files)||pack.files.length<2||pack.files.length>MAX_PACK_ROWS)
   throw Error('Invalid player manifest: pack');
  paths.add(pack.path);
  let bytes=0;
  for(const path of pack.files){
   const row=rows.get(path);
   if(!row||!packMime(path)||row.background!=='all'||row.size<1||row.size>MAX_PACK_FILE_BYTES||
     seen.has(row.sha256))throw Error('Invalid player manifest: pack member');
   seen.add(row.sha256);bytes+=row.size;
  }
  if(bytes!==pack.size)throw Error('Invalid player manifest: pack size');
  total+=bytes;
 }
 if(total>MAX_PACK_TOTAL_BYTES)throw Error('Invalid player manifest: pack budget');
}
