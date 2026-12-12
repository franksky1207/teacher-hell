import test from 'node:test';
import assert from 'node:assert/strict';
import {compareResources,resourcesFor,validateManifest} from '../scripts/player-resources.mjs';
const sha256='a'.repeat(64);
const file=(path,extra={})=>({path,category:'module',required:true,size:1,sha256,background:'all',dependencies:[],...extra});
const manifest=(...files)=>({schema:'player-resources/1',releaseId:sha256,sourceCommit:'a'.repeat(40),files});
const a=file('preview/a.js'), b=file('preview/b.js');
const old=manifest(a,b);
test('identical, first run, additions and deferred removals',()=>{
 assert.deepEqual(compareResources(old,old).unchanged,[a.path,b.path]);
 assert.deepEqual(compareResources(null,old).download,[a.path,b.path]);
 const c=file('preview/c.js'), diff=compareResources(old,manifest(a,c));
 assert.deepEqual(diff.added,[c.path]);
 assert.deepEqual(diff.removed,[b.path]);
 assert.deepEqual(diff.keep,[a.path]);
});
test('same size changed content, damaged local bytes and absent files',()=>{
 const changed={...a,sha256:'b'.repeat(64)};
 const diff=compareResources(old,manifest(changed,b));
 for(const key of ['changed','hashMismatch','download']) assert.deepEqual(diff[key],[a.path]);
 assert.deepEqual(compareResources(old,old,{observed:new Map([[a.path,changed]])}).repair,[a.path,b.path]);
 assert.deepEqual(compareResources(old,manifest({...a,size:2},b)).changed,[a.path]);
});
test('dependency changes are independent from bytes, incomplete targets are reported',()=>{
 const next=manifest({...a,dependencies:[b.path]});
 const diff=compareResources(old,next);
 assert.deepEqual(diff.metadata,[a.path]);
 assert.deepEqual(diff.missing,[{from:a.path,path:b.path}]);
 assert.deepEqual(diff.download,[]);
});
test('reject malformed headers, paths, duplicate files, dependencies and invalid metadata',()=>{
 for(const m of [null,{},manifest(),manifest(a,a),...[{size:-1},{required:false},{sha256:'x'},{background:'mobile'},
  {category:'unknown'},{dependencies:[b.path,b.path]},...['../a','/x','x//y','x%2fy','a?x','x/./y','a\\b'].map(path=>({path}))]
  .map(change=>manifest({...a,...change}))]) assert.throws(()=>validateManifest(m));
});
test('same device contract for all slots and directions, diff across profiles',()=>{
 const [mobile,desktop]=['mobile','desktop'].map(background=>file('preview/web/assets/backgrounds/'+background+'/gate.webp',{background,category:'background'}));
 const all=manifest({...a,dependencies:[mobile.path,desktop.path]},mobile,desktop);
 const phone={userAgent:'iPhone'}, tablet={userAgent:'iPad'};
 for(const slot of [1,2,3]) for(const width of [390,1024,1600]){
  const selection=resourcesFor(all,{...phone,slot,width});
  assert.deepEqual(selection.files.map(f=>f.path),[a.path,mobile.path]);
  assert.deepEqual(selection.missing,[]);
  assert.equal(selection.bytes,2);
 }
 assert.deepEqual(resourcesFor(all,tablet),resourcesFor(all,{userAgent:'Desktop'}));
 const diff=compareResources(all,all,{device:tablet,previousDevice:phone});
 assert.deepEqual(diff.download,[desktop.path]);
 assert.deepEqual(diff.removed,[mobile.path]);
 assert.deepEqual(diff.keep,[a.path]);
});
