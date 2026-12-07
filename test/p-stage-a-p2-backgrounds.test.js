import assert from 'node:assert/strict';
import test from 'node:test';
import {execFileSync} from 'node:child_process';
import {pSceneAt,projectPPage} from '../web/p-story-avg.js';
import {P2_ART_PAGES_COMMIT,P2_PREVIEW_BACKGROUNDS,p2AssetPath} from '../web/p2-story-backgrounds.js';
import {verifyP2PagesAssets} from '../scripts/p-event-stage-a/pages-plan.mjs';
import {validatePStory} from '../scripts/p-event-stage-a/contract.mjs';
import {auditPStory} from '../scripts/p-event-stage-a/release.mjs';
import {planTaxonomy} from '../scripts/p-event-stage-a/taxonomy.mjs';

const groups=[
 {id:'leisure',scenes:[{id:'leisure-park-path',variants:['day']}]},
 {id:'travel',scenes:[]},
];
const baseEntries=groups.flatMap(g=>g.scenes.flatMap(s=>s.variants.map(variant=>({group:g.id,scene:s.id,variant}))));
const backgrounds=new Map(groups.flatMap(g=>g.scenes.map(s=>[s.id,{...s,group:g.id}])));
const winterPath={background:'leisure-park-path',light:'day',text:'從這裡散步。'};
const story={kind:'teacher-hell-p-story',version:1,id:'test:p2:bg-test',category:'P2',title:'測試',
 classification:{groupId:'winter',topicId:'winter'}, trigger:{season:'winter',segmentDays:[2]},pages:[winterPath]};
const replace=(changes)=>({...story,...changes});
const p2=(changes={})=>projectPPage(replace(changes),0,{backgroundEntries:baseEntries});
const taxonomy=planTaxonomy();
const ctx={mode:'synthetic-test',backgrounds,taxonomy};

test('winter P2 catalog resolves only the reviewed winter scene and date-season mapping',()=>{
 const scene=p2().scene;
 assert.equal(scene.variant,'winter');
 assert.match(p2AssetPath(scene.entry,'desktop'),/^preview-p\/.+\/desktop\/leisure-park-path-winter.webp$/);
 assert.equal(scene.light,'day');
 assert.equal(p2({trigger:{season:'summer'}}).scene.variant,'day');
 assert.equal(p2({category:'P1'}).scene.variant,'day');
 assert.equal(p2({pages:[{...winterPath,light:'night'}]}).scene.entry,null);
 assert.equal(p2({pages:[{...winterPath,background:'leisure-hot-spring',light:'night'}]}).scene.variant,'shared');
 assert.equal(p2({pages:[{...winterPath,background:'travel-hotel-terrace',light:'night'}]}).scene.entry,null);
 assert.throws(()=>p2({category:'P1',pages:[{...winterPath,background:'leisure-hot-spring'}]}),/未知正式背景/);
});
test('explicit winter is scoped to day, P2 season and approved locations; provenance cannot be spoofed by story',()=>{
 const winter=replace({pages:[{...winterPath,variant:'winter'}]});
 assert.doesNotThrow(()=>validatePStory(winter,ctx));
 assert.throws(()=>validatePStory({...winter,classification:{groupId:'summer',topicId:'summer'},trigger:{season:'summer'}},ctx),/unavailable dedicated/);
 assert.throws(()=>validatePStory({...winter,pages:[{...winterPath,background:'leisure-hot-spring',variant:'winter'}]},ctx),/unavailable dedicated/);
 assert.throws(()=>validatePStory({...winter,pages:[{...winterPath,p2Proof:{}}]},ctx),/unknown field/);
 assert.throws(()=>validatePStory({...winter,pages:[{...winterPath,light:'night',variant:'winter'}]},ctx),/unavailable dedicated/);
 assert.equal(pSceneAt({...winter,pages:[...winter.pages,{text:'隔天',dayOffset:1,light:'day'}]},1,{backgroundEntries:baseEntries}).variant,'winter');
});
test('P2 release inventory looks up both distinct files under preview-p only',()=>{
 const entry=p2().scene.entry;
 const ctxAudit={...ctx,projectPage:(s,i)=>projectPPage(s,i,{backgroundEntries:baseEntries})};
 const inventory=['desktop','mobile'].map(o=>p2AssetPath(entry,o));
 const statuses=xs=>auditPStory(story,Buffer.from(JSON.stringify(story)),{...ctxAudit,assets:new Set(xs)});
 assert.match(statuses(inventory.map(x=>x.slice('preview-p/'.length))).error,/missing published background/);
 assert.match(statuses(inventory.slice(0,1)).error,/missing published background/);
 assert.equal(statuses(inventory).error,null);
});
test('pinned Pages and approved art blobs match all 9 pairs; image/manifest tampering blocks',
 {skip:!process.env.P2_PAGES_TEST_REPO},()=>{
 const repo=process.env.P2_PAGES_TEST_REPO;
 const pages=process.env.P2_PAGES_TEST_SHA||P2_ART_PAGES_COMMIT;
 const main=process.env.P2_MAIN_TEST_SHA||'5eaf724968c08caf15192c9e1331d33c76d71e5d';
 const at=path=>execFileSync('git',['-C',repo,'show',pages+':'+path]);
 const verified=verifyP2PagesAssets(repo,pages,main,at);
 assert.equal(verified.paths.length,18);
 assert.equal(new Set(verified.paths).size,18);
 assert.equal(P2_PREVIEW_BACKGROUNDS.length,9);
 assert.throws(()=>verifyP2PagesAssets(repo,pages,main,path=>path.endsWith('.webp')?Buffer.from('tamper'):at(path)),/bytes changed/);
 assert.throws(()=>verifyP2PagesAssets(repo,pages,main,path=>path.endsWith('manifest.json')?Buffer.from('{}'):at(path)),/published background hash proof mismatch/);
});
