// The IndexedDB layout tag is a write fence, not a V3 envelope version.
// A previously shipped materialized adapter rejects an unfamiliar layout
// even inside the native compare-and-swap transaction.
export const PRIVATE_TIME_LAYOUT='materialized-v5-p23-v1';
export function needsPrivateTimeStorage(payload){
 const has=w=>!!w&&Object.hasOwn(w.extensions['teacher-hell/world'],'privateTime');
 return !!payload&&(has(payload.world)||has(payload.opening));
}

export const STUDENT_APPEARANCE_LAYOUT='materialized-v5-p29-v1';
export function needsStudentAppearanceStorage(payload){
 const has=w=>!!w&&Object.hasOwn(w.extensions['teacher-hell/world'],'studentAppearance');
 return !!payload&&(has(payload.world)||has(payload.opening));
}
export const playbackStorageLayout=payload=>needsStudentAppearanceStorage(payload)?STUDENT_APPEARANCE_LAYOUT:needsPrivateTimeStorage(payload)?PRIVATE_TIME_LAYOUT:null;
