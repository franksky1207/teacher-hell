// Read final versioned bytes from staging, immutable data from the verified candidate.
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {join,relative,sep} from 'node:path';
import {BACKGROUND_ENTRIES,backgroundUrl} from '../web/background-scenes.js';
import {STUDENT_ART_IDS,STUDENT_ART_OUTFITS,fullSheetAssetUrl} from '../web/full-sheet-preview.js';
import {NPC_SILHOUETTE_IDS,npcSilhouetteAssetUrl} from '../web/npc-silhouette-preview.js';
import {portraitCalibrationUrl} from '../web/student-portrait-calibration.js';
import {MUSIC_KEYS} from '../src/runtime/story-music.js';
import {resourcesFor} from './player-resources.mjs';

const [stage,candidate,legacy]=process.argv.slice(2);
const {paths,edges}=JSON.parse(readFileSync(0));
const read=p=>readFileSync(join(stage,p));
const digest=b=>createHash('sha256').update(b).digest('hex');
const seal='three-page-release.json', meta='preview/release.json', html='preview/index.html';
const tg='stories/formal-data/index.json', old='stories/data/index.json', pi='stories/p-data/index.json';
const common=JSON.parse(read(seal)), release=JSON.parse(read(meta));
const {releaseId,sourceCommit,moduleManifest}=common;
const contract=JSON.parse(readFileSync(join(candidate,'source-contract.json')));
for(const data of [release,contract]){
 assert.equal(data.releaseId,releaseId);
 assert.equal(data.sourceCommit,sourceCommit);
}
const rows=new Map();
function add(path,category,dependencies=[],expected,bytes=read(path),background='all'){
 assert(!rows.has(path),path);
 const sha256=digest(bytes);
 if(expected!==undefined) assert.equal(sha256,expected,path);
 rows.set(path,{path,category,size:bytes.length,sha256,required:true,background,dependencies:[...new Set(dependencies)]});
 return bytes;
}
function asset(path,category,expected,background){
 add(path,category,[],expected,readFileSync(join(candidate,path)),background);
 return path;
}
add(meta,'release',[seal]);
add(seal,'release',[moduleManifest,tg,old,pi],release.commonSHA256);
const modules=JSON.parse(add(moduleManifest,'release',[],common.moduleManifestSHA256));
const entry='preview/release-entry-'+releaseId.slice(0,16)+'.js';
const links=[...read(html).toString().matchAll(/(?:src|href)="\.\/([^"]+)"/g)].map(m=>'preview/'+m[1]);
assert(links.includes(entry));
add(html,'entry',links);
const game=paths['preview/web/game.js'];
const launcher=paths['preview/web/player-download-ui.js'];
const gate=add(entry,'entry',[meta,game,launcher]).toString();
assert(gate.includes(JSON.stringify('./'+launcher.slice(8))));
assert(gate.includes(JSON.stringify('./'+game.slice(8))));
for(const p of [seal,moduleManifest,old,tg,pi]) assert(gate.includes(p),p);

function visit(logical){
 const path=paths[logical];
 assert(path && modules[path],logical);
 if(rows.has(path)) return;
 const category=logical.includes('/career-guide.')?'guide':logical.endsWith('.css')?'style':
  logical.endsWith('/progress-worker.js')?'worker':'module';
 const refs=edges[logical]??[];
 const bytes=add(path,category,refs.map(p=>paths[p]),modules[path]);
 if(logical.endsWith('.css')) assert(!/url\s*\(/i.test(bytes.toString()),'Register CSS asset '+path);
 refs.forEach(visit);
}
visit('preview/web/game.js');
visit('preview/web/player-download-ui.js');
for(const p of links.filter(p=>p!==entry)) visit(Object.keys(paths).find(k=>paths[k]===p));
function register(owner,dependencies){
 const row=rows.get(paths['preview/'+owner]);
 assert(row,owner);
 row.dependencies.push(...dependencies);
}

// Resolve the same URL builders as the runtime. Query strings are cache keys.
const base='https://local.invalid/preview/';
const pathOf=url=>new URL(url).pathname.slice(1);
register('web/full-sheet-preview.js',STUDENT_ART_IDS.flatMap(id=>STUDENT_ART_OUTFITS.map(([wear])=>
 asset(pathOf(fullSheetAssetUrl(id,wear,base)),'student'))));
register('web/npc-silhouette-preview.js',NPC_SILHOUETTE_IDS.map(({id})=>asset(pathOf(npcSilhouetteAssetUrl(id,base)),'npc')));
register('web/student-portrait-calibration.js',[asset(pathOf(portraitCalibrationUrl(base)),'calibration')]);
register('web/music-player.js',[...MUSIC_KEYS].map(key=>asset('preview/web/assets/music/'+key+'.ogg','music')));
const gates=[];
for(const variant of ['mobile','desktop']){
 const backgrounds=BACKGROUND_ENTRIES.map(e=>asset(pathOf(backgroundUrl(e,variant,base)),'background',undefined,variant));
 register('web/background-scenes.js',backgrounds);
 gates.push('preview/web/assets/backgrounds/'+variant+'/school-gate-day.webp');
}
register('web/game.js',gates);
register('web/career-guide.js',gates);

const catalog=new Map(contract.stories.map(r=>[r.id,r]));
const original=id=>{
 const row=catalog.get(id);
 assert(row,id);
 catalog.delete(id);
 return asset('preview/'+row.path,row.kind[0],row.sha256);
};
const records=JSON.parse(add(old,'index',[],common.tgBaseIndexSHA256,readFileSync(legacy))).stories;
const delta=JSON.parse(add(tg,'index',[old],common.tgIndexSHA256));
const resolved=records.map(r=>delta.overrides[r.storyId]??r);
assert.equal(digest(JSON.stringify(resolved)),delta.catalogRecordsSHA256);
assert.equal(digest(JSON.stringify(resolved.map(r=>[r.storyId,catalog.get(r.storyId).sha256]))),common.tgCatalogPinsSHA256);
rows.get(tg).dependencies.push(...resolved.map(r=>original(r.storyId)));
register('web/progress-worker.js',[tg]);
register('web/tg-career-view.js',[tg,asset('preview/web/assets/zero-tg-day-lines.json','narration')]);
const pIndex=JSON.parse(add(pi,'index',[],common.pIndexSHA256));
for(const {id,file,sha256} of pIndex.stories){
 assert.equal(file,'story/'+id+'.'+sha256+'.json');
 assert.equal(sha256,catalog.get(id).sha256);
 rows.get(pi).dependencies.push(original(id),asset('stories/p-data/'+file,'P-detail',sha256));
}
assert.equal(catalog.size,0);
register('web/p-career-view.js',[pi,...['P1','P4'].map(k=>asset('preview/content/events-v1/P/'+k+'/零事件旁白.json','narration'))]);
// Every approved media file must have an owner. Reject new unregistered
// formats or dynamic references instead of silently shipping an incomplete set.
for(const file of readdirSync(join(candidate,'preview/web/assets'),{recursive:true,withFileTypes:true})){
 if(!file.isFile() || ['README.md','.gitkeep'].includes(file.name)) continue;
 const path=relative(candidate,join(file.parentPath,file.name)).split(sep).join('/');
 assert(rows.has(path),'Unregistered media '+path);
}
const files=[...rows.keys()].sort().map(p=>rows.get(p));
for(const row of files) row.dependencies.sort();
const manifest={schema:'player-resources/1',releaseId,sourceCommit,files};
for(const userAgent of ['iPhone','iPad','Desktop']) assert.deepEqual(resourcesFor(manifest,{userAgent}).missing,[]);
process.stdout.write(JSON.stringify(manifest)+'\n');
