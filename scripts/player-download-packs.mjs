// Use exact final bytes. Packages are immutable transport, not offline assets,
// and their entries deliberately retain the original independent URLs.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {MAX_PACK_BYTES,MAX_PACK_ROWS,MAX_PACK_FILE_BYTES,MAX_PACK_TOTAL_BYTES,packMime} from '../web/player-resource-packs.js';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
export function buildPlayerPacks(rows,read,write){
 const used=new Set(),paths=new Set(),packs=[];
 let entries=[],bytes=0,total=0;
 function flush(){
  if(entries.length>=2){
   const body=Buffer.concat(entries.map(row=>{
    const body=read(row.path);
    assert.equal(body.length,row.size,row.path);
    assert.equal(digest(body),row.sha256,row.path);
    return body;
   }),bytes);
   const path='preview/player-packs/'+digest(body)+'.bin';
   // Identical concatenations can have different member boundaries;
   // avoid emitting the same content address twice in a manifest.
   if(!paths.has(path)){
    paths.add(path);write(path,body);
    packs.push({path,size:bytes,files:entries.map(r=>r.path)});
    total+=bytes;
   }
  }
  entries=[];bytes=0;
 }
 for(const row of rows){
  if(row.background!=='all'||!packMime(row.path)||row.size<1||row.size>MAX_PACK_FILE_BYTES||used.has(row.sha256))continue;
  if(entries.length>=MAX_PACK_ROWS||bytes+row.size>MAX_PACK_BYTES)flush();
  if(total+bytes+row.size>MAX_PACK_TOTAL_BYTES)break;
  entries.push(row);bytes+=row.size;used.add(row.sha256);
 }
 flush();
 return packs;
}
