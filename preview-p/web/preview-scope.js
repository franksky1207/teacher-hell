// The sibling Pages previews share an origin. Never share mutable browser data.
const isPPreview = new URL(import.meta.url).pathname.split('/').includes('preview-p');
export const PREVIEW_SAVE_ID = isPPreview ? 'preview-p-no-events' : 'preview-no-events';
export const PREVIEW_NAMES_NAMESPACE = isPPreview ? 'development-p-preview' : 'development';
export const PREVIEW_MUSIC_KEY = isPPreview ? 'teacher-hell:preview-p:music:v1' : 'teacher-hell:music:v1';
