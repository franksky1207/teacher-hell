import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {playerAssets,verifyClosure} from '../scripts/player-dependencies.mjs';
import {registerMedia,registerStories} from '../scripts/player-catalogs.mjs';

const owner='preview/web/new-scene.js';
test('version graph rewrites lazy imports and module Workers with UTF-8 byte offsets',t=>{
 const dir=mkdtempSync(join(tmpdir(),'player-'));
 t.after(()=>rmSync(dir,{force:true,recursive:true}));
 const file=join(dir,'fixture.js');
 const js="// 測試 import('./draft.js')\nimport('./scene.js'); new Worker(new URL('./extra.js',import.meta.url));";
 writeFileSync(file,js);
 const result=JSON.parse(execFileSync(process.execPath,['scripts/three-page-pages-delta/module-refs.mjs'],{input:JSON.stringify([file])}));
 assert.deepEqual(result[file].map(([start,end,ref])=>{
  assert.equal(Buffer.from(js).subarray(start,end).toString(),"'"+ref+"'");
  return ref;
 }),['./scene.js','./extra.js']);
 assert.deepEqual(playerAssets(owner,js),[]);
});
test('reachable CSS, audio, system narration and data paths use their runtime bases',()=>{
 assert.deepEqual(playerAssets('preview/web/menu/view.css',`
 /* url(../assets/draft.webp) */ .a{background:url("../assets/menu.png?v=2")}
 .b{background:url(../assets/menu.png#x)}`),['preview/web/assets/menu.png']);
 assert.deepEqual(playerAssets(owner,`
 fetch(new URL('./assets/system/narration.json', import.meta.url));
 new Audio('./web/assets/sfx/bell.wav');
 fetch('web/assets/exam.json')`),['preview/web/assets/system/narration.json','preview/web/assets/sfx/bell.wav','preview/web/assets/exam.json']);
});
test('unsupported requests identify their owner and cannot silently escape the player tree',()=>{
 for(const js of ["import(name)","new Worker(path)","fetch(name)","fetch('../studio/private.json')",
  "fetch('./web/assets/test/mock.json')","new URL(dynamic,import.meta.url)","image.src=path",
  "fetch('./web/assets/backgrounds/desktop/day.webp')"]){
  assert.throws(()=>playerAssets(owner,js),/new-scene.js: unregistered/);
 }
 assert.throws(()=>playerAssets('preview/web/menu.css','a{background:url(var(--scene))}'),/menu.css/);
});
test('new character, music key and paired scenes follow the runtime catalogs',()=>{
 const files=new Map(), owners=new Map();
 registerMedia((name,paths)=>owners.set(name,paths),(path,category,_,variant)=>{
  files.set(path,{category,variant});return path;
 },{students:['student-099'],music:['fresh'],scenes:[{filename:'fresh.webp'}]});
 assert.equal(owners.get('web/full-sheet-preview.js').filter(p=>p.includes('student-099/')).length,5);
 assert.equal(files.get('preview/web/assets/music/fresh.ogg').category,'music');
 for(const variant of ['mobile','desktop'])
  assert.equal(files.get('preview/web/assets/backgrounds/'+variant+'/fresh.webp').variant,variant);
});
test('new indexed manuscripts and P detail use source pins, unmatched rows fail',()=>{
 const digest=b=>createHash('sha256').update(b).digest('hex');
 const sha256=digest('synthetic'),records=[{storyId:'T-new'}];
 const rows=new Map(['tg','pi'].map(k=>[k,{dependencies:[]}]));
 const contract={stories:['T-new','P-new'].map(id=>({id,kind:id[0],path:id+'.json',sha256}))};
 const file='story/P-new.'+sha256+'.json';
 const run=()=>registerStories({asset:p=>p,register:()=>{},rows,contract,records,digest,tg:'tg',pi:'pi',
  delta:{overrides:{},catalogRecordsSHA256:digest(JSON.stringify(records))},
  common:{tgCatalogPinsSHA256:digest(JSON.stringify([['T-new',sha256]]))},
  pIndex:{stories:[{id:'P-new',file,sha256}]}});
 run();
 assert.deepEqual(rows.get('tg').dependencies,['preview/T-new.json']);
 assert.deepEqual(rows.get('pi').dependencies,['preview/P-new.json','stories/p-data/'+file]);
 contract.stories.push({id:'G-unindexed'});
 assert.throws(run);
});
test('unreachable extras and missing references fail before the overlay receipt',()=>{
 const entry={path:'preview/index.html',dependencies:[]};
 assert.throws(()=>verifyClosure({files:[entry,{path:'studio/ui.js'}],missing:[]}),/Unreachable/);
 assert.throws(()=>verifyClosure({files:[entry],missing:[{from:entry.path,path:'missing.js'}]}),/missing.js/);
});
test('HTML entry keeps local icons and styles, ignores commented examples',()=>{
 assert.deepEqual(playerAssets('preview/index.html',`<!-- <img src="dev.png"> -->
 <link rel="stylesheet" href="./web/game.css"><img src='./web/assets/icon.svg'>`),
 ['preview/web/game.css','preview/web/assets/icon.svg']);
});
test('missing phone variant stops catalog generation and names the required path',()=>{
 assert.throws(()=>registerMedia(()=>{},(path,category,_,variant)=>{
  if(variant==='mobile')throw Error('missing '+path);
  return path;
 },{students:[],music:[],scenes:[{filename:'brand-new.webp'}]}),/mobile\/brand-new.webp/);
});

test('sharing metadata leaves the player dependency set unchanged',()=>{
 const entry='preview/index.html';
 const url='https://franksky1207.github.io/teacher-hell/preview/';
 const html='<script type="module" src="./web/game.js"></script>';
 const metadata=`<link rel="canonical" href="${url}"><meta property="og:image" content="${url}share.webp">`;
 assert.deepEqual(playerAssets(entry,metadata+html),playerAssets(entry,html));
 for(const rel of ['stylesheet','icon','canonical preload']){
  assert.throws(()=>playerAssets(entry,`<link rel="${rel}" href="${url}">`),/unregistered/);
 }
});

test('formal root uses exactly the same preview resource graph without moving shared files',()=>{
 const markup='<script type="module" src="./release-entry-a.js"></script><link rel="stylesheet" href="./web/game.css">';
 const root=playerAssets('index.html','<head><base href="./preview/">'+markup+'</head>');
 assert.deepEqual(root,playerAssets('preview/index.html',markup));
 for(const base of ['', '<base href="https://other.invalid/">','<base href="./preview/"><base href="./preview/">'])
  assert.throws(()=>playerAssets('index.html',base+markup),/unexpected HTML base/);

 verifyClosure({missing:[],files:[
  {path:'index.html',dependencies:['preview/release-entry-a.js']},
  {path:'preview/index.html',dependencies:['preview/release-entry-a.js']},
  {path:'preview/release-entry-a.js',dependencies:[]},
 ]});
});

// The canonical root can retire the temporary preview HTML without orphaning offline files.
test('canonical root-only closure does not require preview HTML',()=>{
 const entry={path:'index.html',dependencies:['preview/release-entry-test.js']};
 const module={path:'preview/release-entry-test.js',dependencies:[]};
 verifyClosure({missing:[],files:[entry,module]});
 assert.throws(()=>verifyClosure({missing:[],files:[module]}),/Missing player root/);
});

test('P-23 exact logical URLs are not raw downloads and unexpected requests fail closed',async()=>{
 const {readFileSync}=await import('node:fs');
 const {PRIVATE_TIME_ASSET_FILES,PRIVATE_TIME_MODULE_FILES}=await import('../web/private-time-assets.js');
 assert.equal(PRIVATE_TIME_ASSET_FILES.length,339);
 assert.equal(PRIVATE_TIME_MODULE_FILES.length,16);
 for(const path of PRIVATE_TIME_MODULE_FILES){
  const source=readFileSync(path,'utf8'),owner='preview/'+path;
  assert.deepEqual(playerAssets(owner,source),[],path);
  assert.throws(()=>playerAssets(owner,source+'\nnew URL(outside,import.meta.url);'),/unregistered/,path);
 }
 const path=PRIVATE_TIME_MODULE_FILES[0], source=readFileSync(path,'utf8');
 assert.throws(()=>playerAssets('preview/'+path,source.replace('p23-00-01.webp','p23-00-02.webp')),/unregistered/);
 const loader=readFileSync('web/private-time-assets.js','utf8');
 assert.deepEqual(playerAssets('preview/web/private-time-assets.js',loader),[]);
 assert.throws(()=>playerAssets('preview/web/private-time-assets.js',loader+'\nimage.src=arbitrary;'),/unregistered/);
});
