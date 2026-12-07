import test from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {P3_ART_PAGES_COMMIT,P3_ISOLATED_BACKGROUNDS,p3IsolatedEntries,p3IsolatedGroups,p3IsolatedSeasonalVariant} from '../scripts/p-event-stage-a/p3-isolated-backgrounds.mjs';
import {loadP3Isolated} from '../scripts/p-event-stage-a/p3-isolated-overlay.mjs';

const story=(id,topicId='mid-autumn',groupId='festival')=>({id,category:id.split('-')[0],classification:{topicId,groupId}});
const p2=[
  {group:'leisure',scene:'leisure-park-path',sceneLabel:'公園步道',variant:'winter',p2Proof:{desktop:'a',mobile:'b'}},
  {group:'leisure',scene:'leisure-hot-spring',sceneLabel:'通用溫泉浴場',variant:'shared',p2Proof:{desktop:'c',mobile:'d'}},
  {group:'travel',scene:'travel-ferry-terminal',sceneLabel:'港口／渡輪碼頭',variant:'day',p2Proof:{desktop:'e',mobile:'f'}},
  {group:'overseas',scene:'overseas-indoor-restaurant',sceneLabel:'海外特色室內餐廳',variant:'shared',p2Proof:{desktop:'g',mobile:'h'}},
];
const base=[
  {id:'leisure',scenes:[{id:'leisure-park-path',label:'公園步道',variants:['day']}]},
  {id:'travel',scenes:[]},
];
function variants(value,scene){return value.filter(row=>row.scene===scene).map(row=>row.variant);}
test('P3 isolated art has seven distinct pairs and 21 approved story-version bindings',()=>{
  assert.equal(P3_ISOLATED_BACKGROUNDS.length,7);
  assert.equal(new Set(P3_ISOLATED_BACKGROUNDS.map(r=>r.filename)).size,7);
  assert.equal(P3_ISOLATED_BACKGROUNDS.reduce((sum,r)=>sum+r.storyIds.length,0),21);
  for(const row of P3_ISOLATED_BACKGROUNDS){
    assert.match(row.assetCommit,/^[a-f0-9]{40}$/);
    assert.match(row.isolatedArtProof.desktop,/^[a-f0-9]{64}$/);
    assert.match(row.isolatedArtProof.mobile,/^[a-f0-9]{64}$/);
    assert.notEqual(row.isolatedArtProof.desktop,row.isolatedArtProof.mobile);
    for(const id of row.storyIds)assert.ok(p3IsolatedEntries(story(id),p2).includes(row));
  }
  assert.deepEqual(variants(p3IsolatedEntries(story('P3-001'),p2),'leisure-outdoor-barbecue'),['day','night']);
  assert.deepEqual(variants(p3IsolatedEntries(story('P3-002'),p2),'leisure-outdoor-barbecue'),[]);
  assert.deepEqual(variants(p3IsolatedEntries(story('P3-005'),p2),'leisure-park-path'),['night','winter']);
  assert.deepEqual(variants(p3IsolatedEntries(story('P3-002'),p2),'leisure-park-path'),['winter']);
  assert.deepEqual(p3IsolatedEntries(story('P2-001'),p2),[]);
  assert.deepEqual(p3IsolatedEntries(story('P4-001'),p2),[]);
});
test('P3 may reuse vetted domestic assets, but only the two prescribed routes may use the ferry',()=>{
  for(const id of ['P3-060','P3-074'])assert.deepEqual(variants(p3IsolatedEntries(story(id),p2),'travel-ferry-terminal'),['day']);
  assert.deepEqual(variants(p3IsolatedEntries(story('P3-061'),p2),'travel-ferry-terminal'),[]);
  assert.deepEqual(variants(p3IsolatedEntries(story('P3-055'),p2),'leisure-hot-spring'),['shared']);
  assert.deepEqual(variants(p3IsolatedEntries(story('P3-079'),p2),'overseas-indoor-restaurant'),[]);
  assert.deepEqual(p3IsolatedEntries(story('P3-060'),p2).find(r=>r.scene==='travel-ferry-terminal').isolatedArtProof,p2[2].p2Proof);
});
test('P3 isolated catalogs do not mutate official location entries or lose official day versions',()=>{
  const catalog=p3IsolatedGroups(base,p2);
  assert.deepEqual(base[0].scenes[0].variants,['day']);
  assert.deepEqual(catalog[0].scenes[0].variants,['day','night','winter']);
  assert.deepEqual(catalog[1].scenes.map(s=>s.id),['travel-ferry-terminal']);
  assert.ok(catalog[0].scenes.every(s=>s.id!=='travel-ferry-terminal'));
});
test('P3 seasonal art uses the real holiday window and only the three daylight-seasonal places',()=>{
  const park='leisure-park-path';
  assert.equal(p3IsolatedSeasonalVariant(story('P3-025','new-year'),park,'day'),'winter');
  assert.equal(p3IsolatedSeasonalVariant(story('P3-073','shared','spring-festival'),'leisure-coast','day'),'winter');
  assert.equal(p3IsolatedSeasonalVariant(story('P3-025','new-year'),park,'night'),null);
  assert.equal(p3IsolatedSeasonalVariant(story('P3-005'),park,'day'),null);
  assert.equal(p3IsolatedSeasonalVariant(story('P3-028','dragon-boat'),park,'day'),null);
  assert.equal(p3IsolatedSeasonalVariant(story('P3-055','new-year'),'leisure-hot-spring','day'),null);
  assert.equal(p3IsolatedSeasonalVariant(story('P2-001','new-year'),park,'day'),null);
});
test('P3 overlay fails closed before reading an unapproved Pages snapshot',async()=>{
  await assert.rejects(loadP3Isolated({root:'/not-a-checkout',repo:'/not-a-repo',
    pagesSha:'a'.repeat(40),mainSha:'b'.repeat(40)}),/pinned reviewed Pages snapshot/);
});

const repo=process.env.P3_ISOLATED_PAGES_GIT;
const main=process.env.P3_ISOLATED_MAIN_SHA;
test('P3 isolated projection and Git source hashes match the approved pinned originals', {skip:!repo||!main}, async()=>{
  const root=fileURLToPath(new URL('..',import.meta.url));
  const {projectPage,artPaths}=await loadP3Isolated({root,repo,pagesSha:P3_ART_PAGES_COMMIT,mainSha:main});
  const resolve=(s,scene,light)=>projectPage({...s,pages:[{text:'隔離驗證，不是正式故事。',background:scene,light}]},0).scene;
  assert.equal(artPaths.size,24);
  for(const row of P3_ISOLATED_BACKGROUNDS)for(const id of row.storyIds)
    assert.equal(resolve(story(id),row.scene,row.variant).entry,row);
  assert.equal(resolve(story('P3-025','new-year'),'leisure-forest-trail','day').entry.variant,'winter');
  assert.equal(resolve(story('P3-005'),'leisure-park-path','day').entry.variant,'day');
  assert.equal(resolve(story('P3-002'),'leisure-park-path','night').entry,null);
  assert.equal(resolve(story('P3-074','shared','spring-festival'),'travel-ferry-terminal','day').entry.variant,'day');
  assert.throws(()=>resolve(story('P3-002'),'travel-ferry-terminal','day'),/未知正式背景場所/);
  assert.throws(()=>resolve(story('P1-001'),'leisure-park-path','day'),/P3-only/);
});
