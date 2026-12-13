// Independent verification against a materialized three-page tree.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {resourcesFor,validateManifest} from './player-resources.mjs';
import {verifyClosure} from './player-dependencies.mjs';
const root=process.argv[2];
const read=p=>readFileSync(join(root,p));
const digest=b=>createHash('sha256').update(b).digest('hex');
const seal=JSON.parse(read('three-page-release.json'));
const catalog='preview/player-resources-'+seal.releaseId.slice(0,16)+'.json';
const data=read(catalog);
assert.equal(digest(data),read(catalog+'.sha256').toString().trim(),catalog);
assert.equal(digest(read(seal.moduleManifest)),seal.moduleManifestSHA256,seal.moduleManifest);
assert.equal(digest(read('three-page-release.json')),JSON.parse(read('preview/release.json')).commonSHA256);
const m=validateManifest(JSON.parse(data));
assert.equal(m.releaseId,seal.releaseId);
assert.equal(m.sourceCommit,seal.sourceCommit);
if(seal.playerNavigationWorkers){
 assert.deepEqual(Object.keys(seal.playerNavigationWorkers).sort(),['player-resource-sw.js','preview/player-resource-sw.js']);
 for(const [path,expected] of Object.entries(seal.playerNavigationWorkers))assert.equal(digest(read(path)),expected,path);
 assert(m.files.some(f=>f.path==='index.html'),'Missing sealed root HTML');
}
const counts={};
for(const f of m.files){
 assert(!/(^|\/)(?:preview-p|evidence|scripts|simulation|docs|test|research|studio|health[^/]*)\//i.test(f.path),f.path);
 const bytes=read(f.path);
 assert.equal(bytes.length,f.size,f.path);
 assert.equal(digest(bytes),f.sha256,f.path);
 counts[f.category]=(counts[f.category]??0)+1;
}
const rows=new Map(m.files.map(row=>[row.path,row]));
for(const pack of m.packs??[]){
 const b=read(pack.path);assert.equal(b.length,pack.size,pack.path);
 assert.equal(pack.path,'preview/player-packs/'+digest(b)+'.bin');
 let offset=0;
 for(const member of pack.files){const row=rows.get(member);
  assert.equal(digest(b.subarray(offset,offset+=row.size)),row.sha256,member);
 }
 assert.equal(offset,b.length);
}
const shared=m.files.filter(f=>f.background==='all');
console.log(digest(data),m.files.length,counts,'shared',shared.length,shared.reduce((s,f)=>s+f.size,0));
for(const userAgent of ['iPhone','iPad','Desktop']){
 const selection=resourcesFor(m,{userAgent});
 const {files,bytes}=selection;
 verifyClosure(selection);
 const byPath=new Map(files.map(f=>[f.path,f]));
 for(const row of shared) assert(byPath.has(row.path));
 const backgrounds=files.filter(f=>f.category==='background');
 assert(backgrounds.length && backgrounds.every(f=>f.background===(userAgent==='iPhone'?'mobile':'desktop')));
 console.log(userAgent,files.length,bytes);
}
