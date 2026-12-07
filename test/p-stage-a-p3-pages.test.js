import test from 'node:test';
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {pSceneAt,projectPPage} from '../web/p-story-avg.js';
import {P3_ART_PAGES_COMMIT,P3_PREVIEW_BACKGROUNDS,p3Catalog,p3AssetPath} from '../web/p3-story-backgrounds.js';
import {P3_ISOLATED_BACKGROUNDS} from '../scripts/p-event-stage-a/p3-isolated-backgrounds.mjs';
import {incrementTaxonomy,validateIncrement,verifyP3PagesAssets} from '../scripts/p-event-stage-a/pages-plan.mjs';
import {auditPStory} from '../scripts/p-event-stage-a/release.mjs';
import {planTaxonomy} from '../scripts/p-event-stage-a/taxonomy.mjs';

const park='leisure-park-path';
const base=[{scene:park,variant:'day'}];
const catalog=new Map([[park,{group:'leisure',variants:['day']}]]);
const story=(id,scene,light,groupId='festival',topicId='mid-autumn')=>({
 kind:'teacher-hell-p-story',version:1,id,category:id.split('-')[0],
 classification:{groupId,topicId},title:'測試',trigger:{poolRef:topicId},
 teacherDelta:{精神:2,熱忱:2,情緒:2,掌控:2},
 pages:[{text:'測試背景',background:scene,light}],
});
const scene=(...args)=>pSceneAt(story(...args),0,{backgroundEntries:base});
test('normal P preview resolves identical approved scene routes, story scope and orientation proofs',()=>{
 assert.deepEqual(P3_PREVIEW_BACKGROUNDS.map(({p3Proof,...entry})=>({...entry,isolatedArtProof:p3Proof})),P3_ISOLATED_BACKGROUNDS);
 for(const entry of P3_PREVIEW_BACKGROUNDS) {
  for(const id of entry.storyIds) assert.equal(scene(id,entry.scene,entry.variant).entry,entry);
  for(const o of ['desktop','mobile']) assert.equal(p3AssetPath(entry,o),'preview-p/web/assets/backgrounds/'+o+'/'+entry.filename);
 }
 assert.equal(scene('P3-002',park,'night').entry,null);
 assert.equal(scene('P1-001',park,'night').entry,null);
 assert.equal(scene('P2-001',park,'night').entry,null);
 assert.throws(()=>scene('P3-002','leisure-outdoor-barbecue','day'),/未知正式背景/);
 assert.throws(()=>scene('P3-061','travel-ferry-terminal','day'),/未知正式背景/);
 assert.equal(scene('P3-060','travel-ferry-terminal','day').entry.variant,'day');
 assert.equal(scene('P3-025',park,'day','festival','new-year').variant,'winter');
 assert.equal(scene('P3-005',park,'night').variant,'night');
 assert.equal(scene('P3-005',park,'day').variant,'day');
 assert.equal(scene('P3-075',park,'day','spring-festival','shared').variant,'winter');
 assert.deepEqual(p3Catalog(catalog,story('P3-005',park,'night')).get(park).variants,['day','night','winter']);
 assert.deepEqual(catalog.get(park).variants,['day']);
});
test('P3 release requires both real shared paths, not imaginary copies under V1',()=>{
 const sample=story('P3-001','leisure-outdoor-barbecue','day');
 const opts={mode:'production',backgrounds:catalog,taxonomy:planTaxonomy(),projectPage:(s,i)=>projectPPage(s,i,{backgroundEntries:base})};
 const inv=['desktop','mobile'].map(o=>p3AssetPath(P3_PREVIEW_BACKGROUNDS[0],o));
 const audit=paths=>auditPStory(sample,Buffer.from(JSON.stringify(sample)),{...opts,assets:new Set(paths)});
 assert.match(audit(inv.map(x=>x.slice(10))).error,/missing published background/);
 assert.match(audit(inv.slice(0,1)).error,/missing published background/);
 assert.equal(audit(inv).avgTechnicalPassed,true);
});
const repo=process.env.P3_ISOLATED_PAGES_GIT;
const main=process.env.P3_ISOLATED_MAIN_SHA;
test('P3 fixed art/Pages approvals match 14 real files and fail closed on tampering/collision',{skip:!repo||!main},()=>{
 const pages=process.env.P3_PUBLIC_PAGES_TEST_SHA||P3_ART_PAGES_COMMIT;
 const at=path=>execFileSync('git',['-C',repo,'show',pages+':'+path]);
 const approved=verifyP3PagesAssets(repo,pages,main,at,new Set());
 assert.equal(new Set(approved.paths).size,14);
 assert.throws(()=>verifyP3PagesAssets(repo,pages,main,p=>p===approved.paths[0]?Buffer.from('tamper'):at(p),new Set()),/file approval mismatch/);
 assert.throws(()=>verifyP3PagesAssets(repo,pages,main,p=>p.endsWith('/manifest.json')?Buffer.from('{}'):at(p),new Set()),/hash proof mismatch/);
 assert.throws(()=>verifyP3PagesAssets(repo,pages,main,at,new Set([approved.paths[0].replace('preview-p/','preview/')])),/duplicates\/replaces/);
});

test('P3 delta preserves taxonomy of unrequested pools even when they have no published stories',()=>{
 const current=planTaxonomy();
 const old={stories:[],groups:current.map(g=>g.category==='P4'?{...g,label:'previous P4 metadata'}:g)};
 const requested=new Set(['P3']);
 const groups=incrementTaxonomy(old,current,requested);
 assert.deepEqual(groups.find(g=>g.category==='P4'),old.groups.find(g=>g.category==='P4'));
 assert.throws(()=>validateIncrement(old,{groups:current,stories:[]},requested),/unapproved taxonomy update: P4/);
});
