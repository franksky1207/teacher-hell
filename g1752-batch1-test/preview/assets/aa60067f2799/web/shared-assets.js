/** Shared static art & music base URL resolver.
 * Formal preview and local dev serve assets from `./web/...` under document.baseURI.
 * Isolated batch previews (e.g. `/g1752-batch1-test/preview/`) reuse the formal
 * `/preview/web/...` asset tree via `meta[name="shared-asset-base"]` or path detection
 * so gh-pages never duplicates ~600 MiB of PNG/WebP/OGG assets per batch.
 */
export function sharedAssetBaseUrl(baseUrl=globalThis.document?.baseURI??globalThis.location?.href,doc=globalThis.document){
 const meta=doc?.querySelector?.('meta[name="shared-asset-base"]')?.getAttribute?.('content')?.trim();
 if(meta){
  try{return new URL(meta,baseUrl).href;}catch{}
 }
 const match=String(baseUrl??'').match(/^(.*)\/g1752-batch\d+-test\/preview(?:\/|$)/);
 if(match)return match[1]+'/preview/';
 return String(baseUrl??'');
}
export function sharedAssetUrl(relativePath,baseUrl=globalThis.document?.baseURI??globalThis.location?.href,doc=globalThis.document){
 return new URL(relativePath,sharedAssetBaseUrl(baseUrl,doc)).href;
}
