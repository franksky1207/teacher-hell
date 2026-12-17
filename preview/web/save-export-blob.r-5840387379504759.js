import {gzipBackupChunks} from "../src/storage/backup-compression.r-5840387379504759.js";
import {largeSave,portableSaveChunks} from "../src/storage/save-json-chunks.r-3167398ef2bdbf6b.js";
/** Arguments are owned, strictly restored IDB records. Restore already
 * canonicalizes the outer v3 envelope, including the summer section. The
 * order of the world/opening objects is retained by the normal reader. */
export function blobFromRestoredSave(payload){
 if(largeSave(payload)){
  // Each string can die once its part becomes native Blob storage.
  const slices=[];
  for(const text of portableSaveChunks(payload))slices.push(new Blob([text]));
  return new Blob(slices,{type:'application/json'});
 }
 const pieces=['{'];let first=true;
 for(const [key,value] of Object.entries(payload)){
  pieces.push(first?'':',',JSON.stringify(key),':');first=false;
  const text=JSON.stringify(value);
  for(let i=0;i<text.length;){
   let end=Math.min(i+262144,text.length);
   if(end<text.length&&text.charCodeAt(end-1)>=0xd800&&text.charCodeAt(end-1)<=0xdbff)end--;
   pieces.push(text.slice(i,end));i=end;
  }
 }
 pieces.push('}');
 return new Blob(pieces,{type:'application/json'});
}

export function gzipBlobFromRestoredSave(payload,options){
 // The per-record encoder is used for both formats, with matching native JSON
 // ordering. Compress each chunk before generating the next one.
 return gzipBackupChunks(portableSaveChunks(payload),options);
}
