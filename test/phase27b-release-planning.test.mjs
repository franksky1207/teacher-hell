import assert from 'node:assert/strict';
import test from 'node:test';
import {playerAssets, playerDeltaBaseline, retainedLegacyRelease, verifyClosure} from '../scripts/player-dependencies.mjs';

test('planner recognizes exactly the existing manifest transport and Studio cache URL forms',()=>{
 const owner='preview/web/player-resource-store.js';
 assert.deepEqual(playerAssets(owner,'fetcher(new URL(path,root)); const u=new URL(input);'),[]);
 for(const src of ['new URL(other,root)','new URL(path, outside)','new URL(input + suffix)'])
  assert.throws(()=>playerAssets(owner,src),/unregistered/);
 assert.throws(()=>playerAssets('preview/web/other.js','new URL(path,root)'),/unregistered/);
});

test('only the pinned older release omits its retained unreachable rows from delta comparison',()=>{
 const root={path:'preview/index.html',dependencies:['run.js']};
 const run={path:'run.js',dependencies:[]};
 const retained=['preview/manifest-6808d906964b912f.json','preview/release-entry-6808d906964b912f.js',
  'preview/web/player-download-ui.r-7d1563d9b090e183.js'].map(path=>({path,dependencies:[]}));
 const previous={releaseId:retainedLegacyRelease,files:[root,run,...retained],packs:[]};
 assert.throws(()=>verifyClosure({files:previous.files,missing:[]}),/Unreachable/);
 const baseline=playerDeltaBaseline(previous);
 verifyClosure({files:baseline.files,missing:[]});
 assert.deepEqual(baseline.files,[root,run]);
 assert.equal(previous.files.length,5);
 assert.throws(()=>playerDeltaBaseline({...previous,files:[{...root,dependencies:[retained[0].path]},run,...retained]}),/still reachable/);
 assert.throws(()=>playerDeltaBaseline({...previous,packs:[{files:[retained[1].path]}]}),/still packed/);
 const other={...previous,releaseId:'a'.repeat(64)};
 assert.equal(playerDeltaBaseline(other),other);
 assert.throws(()=>verifyClosure({files:[...baseline.files,{path:'unexpected.js',dependencies:[]}],missing:[]}),/Unreachable/);
});
