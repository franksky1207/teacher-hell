// The IndexedDB layout tag is a write fence, not a V3 envelope version.
// A previously shipped materialized adapter rejects an unfamiliar layout
// even inside the native compare-and-swap transaction.
export const PRIVATE_TIME_LAYOUT='materialized-v5-p23-v1';
export function needsPrivateTimeStorage(payload){
 const has=w=>!!w&&Object.hasOwn(w.extensions['teacher-hell/world'],'privateTime');
 return !!payload&&(has(payload.world)||has(payload.opening));
}
