/** Private-ownership handoff from immutable backup review to the IDB writer.
 * A caller can only mint a capsule by doing the normal strict v3 validation.
 * The parsed world is never returned to the UI or exposed before consumption. */
import {restoreOwnedText,createSave,createSaveForStoredTransaction} from "./format.r-765fbbb31b9ab45a.js";
import {readBackupBytes} from "./backup-compression.r-765fbbb31b9ab45a.js";
import {ensure} from "../runtime/model.r-765fbbb31b9ab45a.js";

const verified=new WeakMap();
function capsuleFor(payload){const capsule=Object.freeze({});verified.set(capsule,payload);return capsule;}
// A live proposal is still validated and detached from its caller exactly once.
export const prepareVerifiedCommit=(world,opening)=>capsuleFor(createSave(world,opening));
export function prepareVerifiedStoredCommit(world,opening,openingClaim,options){
 return capsuleFor(createSaveForStoredTransaction(world,opening,openingClaim,options));
}
export async function prepareVerifiedImport(input){
 ensure(typeof input==='string'||input instanceof Blob,'IMPORT','Expected a JSON string or immutable file');
 const digest=async data=>Array.from(new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',data)),v=>v.toString(16).padStart(2,'0')).join('');
 let sourceSha256;
 const save=await restoreOwnedText(async()=>{
  if(typeof input==='string'){
   sourceSha256=await digest(new TextEncoder().encode(input));
   const text=input;input=null;return text;
  }
  // Bind the exact bytes used to decode to the portable review, rather than
  // asking Blob to materialize another copy of the same bytes via text().
  const t=performance.now();
  let bytes=await readBackupBytes(input);input=null;
  globalThis.phase26gPerf?.('backup-input-bytes',t,{bytes:bytes.byteLength});
  sourceSha256=await digest(bytes);
  globalThis.phase26gPerf?.('backup-input-hashed',t,{bytes:bytes.byteLength});
  const text=new TextDecoder().decode(bytes);bytes=null;
  return text;
 });
 const capsule=capsuleFor(save);
 return {capsule,sourceSha256,incoming:{identity:structuredClone(save.world.identity),position:structuredClone(save.world.position)}};
}
export function consumeVerifiedImport(capsule){
 const payload=verified.get(capsule);
 ensure(payload,'IMPORT','Import review expired or was already used; review the backup again');
 verified.delete(capsule);return payload;
}
