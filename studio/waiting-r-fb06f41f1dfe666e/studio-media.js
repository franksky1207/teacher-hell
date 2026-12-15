// Ephemeral tool-page URLs. The underlying reader never changes installed data.
export async function studioMediaSource(url, readAsset, signal) {
 let blob;
 try { blob = await readAsset?.(url, {signal}); } catch { /* normal URL fallback */ }
 if (signal?.aborted) return null;
 if (!blob) return {url, release() {}};
 const local = URL.createObjectURL(blob);
 let released = false;
 return {url: local, release() {
  if (!released) { released = true; URL.revokeObjectURL(local); }
 }};
}

// Image elements retain decoded pixels after their load event; only CSS and
// audio callers need to keep the URL live for their full display/play lifetime.
export function setStudioImageSource(image, url, {readAsset, signal} = {}) {
 if (signal?.aborted) return;
 if (!readAsset) { image.src = url; return; }
 void studioMediaSource(url, readAsset, signal).then(source => {
  if (!source) return;
  if (signal?.aborted) { source.release(); return; }
  const finish = () => {
   source.release();
   image.removeEventListener('load', finish);
   image.removeEventListener('error', finish);
   signal?.removeEventListener('abort', abort);
  };
  const abort = () => { finish(); image.removeAttribute('src'); };
  image.addEventListener('load', finish);
  image.addEventListener('error', finish);
  signal?.addEventListener('abort', abort, {once:true});
  image.src = source.url;
 }).catch(() => {
  if (!signal?.aborted) image.src = url;
 });
}
