import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {buildPlayerPacks} from '../scripts/player-download-packs.mjs';
import {MAX_PACK_BYTES,MAX_PACK_ROWS,validatePlayerPacks} from '../web/player-resource-packs.js';
const hash=b=>createHash('sha256').update(b).digest('hex');
function sample(){
 const files=[],source=new Map();
 const add=(path,body,background='all')=>{
  const bytes=Buffer.from(body);
  source.set(path,bytes);
  files.push({path,size:bytes.length,sha256:hash(bytes),background});
 };
 for(let i=0;i<133;i++)add('stories/'+i+'.md',i+' '+'.'.repeat(8190));
 add('stories/alias.md',source.get('stories/0.md'));
 add('preview/picture.webp','real image');
 add('preview/large.js','x'.repeat(16385));
 add('preview/mobile.js','a duplicate which is device-bound','mobile');
 return {files,source};
}
test('publish pack members use the original deterministic bytes and bounded immutable paths',()=>{
 const {files,source}=sample();
 const run=()=>{
  const emitted=new Map();
  const packs=buildPlayerPacks(files,p=>source.get(p),(p,b)=>emitted.set(p,b));
  return {packs,emitted};
 };
 const {packs,emitted}=run();
 assert.deepEqual(run(),{packs,emitted});
 validatePlayerPacks(packs,files);
 assert.equal(packs.flatMap(x=>x.files).length,133);
 for(const x of packs){
  assert(x.files.length<=MAX_PACK_ROWS&&x.size<=MAX_PACK_BYTES);
  const bytes=emitted.get(x.path);
  assert.equal(x.path,'preview/player-packs/'+hash(bytes)+'.bin');
  assert.deepEqual(bytes,Buffer.concat(x.files.map(p=>source.get(p))));
 }
});
test('publisher rejects a stale member rather than sealing altered source bytes',()=>{
 const {files,source}=sample();
 source.set(files[0].path,Buffer.alloc(files[0].size,99));
 assert.throws(()=>buildPlayerPacks(files,p=>source.get(p),()=>{}),/stories\/0\.md/);
});
