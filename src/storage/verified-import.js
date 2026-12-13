/** Private-ownership handoff from immutable backup review to the IDB writer.
 * A caller can only mint a capsule by doing the normal strict v3 validation.
 * The parsed world is never returned to the UI or exposed before consumption. */
import {restoreSave,createSave} from './format.js';
import {ensure} from '../runtime/model.js';

const verified=new WeakMap();
function capsuleFor(payload){const capsule=Object.freeze({});verified.set(capsule,payload);return capsule;}
// A live proposal is still validated and detached from its caller exactly once.
export const prepareVerifiedCommit=(world,opening)=>capsuleFor(createSave(world,opening));
export async function prepareVerifiedImport(input){
 ensure(typeof input==='string'||input instanceof Blob,'IMPORT','Expected a JSON string or immutable file');
 const bytes=typeof input==='string'?new TextEncoder().encode(input):await input.arrayBuffer();
 const hash=Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes)),v=>v.toString(16).padStart(2,'0')).join('');
 return parseVerified(input,hash);
}
async function parseVerified(input,sourceSha256){
 const save=restoreSave(typeof input==='string'?input:await input.text());
 const capsule=capsuleFor(save);
 return {capsule,sourceSha256,incoming:{identity:structuredClone(save.world.identity),position:structuredClone(save.world.position)}};
}
export function consumeVerifiedImport(capsule){
 const payload=verified.get(capsule);
 ensure(payload,'IMPORT','Import review expired or was already used; review the backup again');
 verified.delete(capsule);return payload;
}
