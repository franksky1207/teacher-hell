import test from 'node:test';
import assert from 'node:assert/strict';
import {assembleSourceContract,verifyThreePageReferences} from '../scripts/three-page-release.mjs';
import {candidatePageEntry,skipWebCopy} from '../scripts/assemble-three-page-candidate.mjs';
const commit='a'.repeat(40), h='b'.repeat(64);
const rows=[];const pad=(n,l=3)=>String(n).padStart(l,'0');
for(const [kind,n] of Object.entries({P1:243,P2:63,P3:87,P4:111,P5:102,P6:12}))
 for(let i=1;i<=n;i++)rows.push({id:kind+'-'+pad(i),kind,path:'content/events-v1/P/'+kind+'/'+kind+'-'+pad(i)+'.json',sha256:h});
for(const [i,n] of [174,42,90,54,138,150].entries())
 for(let j=1;j<=n;j++)rows.push({id:'T'+(i+1)+'-'+pad(j),kind:'T',path:'content/events-v1/T/demo/T'+(i+1)+'-'+pad(j)+'.md',sha256:h});
for(let i=1;i<=1752;i++)rows.push({id:'G'+pad(i,4),kind:'G',path:'content/events-v1/G/demo/G'+pad(i,4)+'.md',sha256:h});
const canonical=()=>assembleSourceContract(commit,rows,h,h);
test('source identity is deterministic and one changed story changes its family and release digest',()=>{
 const a=canonical();
 assert.deepEqual(assembleSourceContract(commit,[...rows].reverse(),h,h),a);
 const b=assembleSourceContract(commit,[{...rows[0],sha256:'c'.repeat(64)},...rows.slice(1)],h,h);
 assert.notEqual(b.releaseId,a.releaseId);assert.notEqual(b.fingerprints.P1,a.fingerprints.P1);
 assert.equal(b.fingerprints.G,a.fingerprints.G);assert.equal(b.counts.P6,12);
});
test('source identity refuses missing, duplicated, relocated or substituted stories',()=>{
 assert.throws(()=>assembleSourceContract(commit,rows.slice(1),h,h),/incomplete/);
 assert.throws(()=>assembleSourceContract(commit,[rows[1],...rows.slice(1)],h,h),/duplicate/);
 assert.throws(()=>assembleSourceContract(commit,[{...rows[0],path:'content/events-v1/P/P1/../P1-001.json'},...rows.slice(1)],h,h),/unsafe/);
 assert.throws(()=>assembleSourceContract(commit,[{...rows[0],id:'P1-999',path:'content/events-v1/P/P1/P1-999.json'},...rows.slice(1)],h,h),/sequence/);
});
test('three consumers refuse equal release labels with different bytes, missing or duplicate pages',()=>{
 const a=canonical(), r=['preview','stories','studio'].map(page=>({page,releaseId:a.releaseId,sourceCommit:a.sourceCommit,fingerprints:a.fingerprints}));
 assert.equal(verifyThreePageReferences(a,r),true);
 assert.throws(()=>verifyThreePageReferences(a,[...r.slice(0,2),{...r[2],fingerprints:{...r[2].fingerprints,G:'d'.repeat(64)}}]),/mixed source/);
 assert.throws(()=>verifyThreePageReferences(a,r.slice(1)),/missing/);
 assert.throws(()=>verifyThreePageReferences(a,[r[0],r[1],r[1]]),/duplicate/);
 assert.throws(()=>verifyThreePageReferences(a,[...r.slice(0,2),{...r[2],sourceCommit:'0'.repeat(40)}]),/mixed release/);
});
test('isolated bootstrap requires the common release and both actual reader index hashes before import',()=>{
 const entry=candidatePageEntry('studio',canonical().releaseId,'./web/studio.js');
 assert.match(entry,/\.\.\/studio\/release\.json/);
 for(const path of ['../stories/data/index.json','../stories/p-data/index.json'])assert.ok(entry.includes(path));
 assert.ok(entry.indexOf('await hex')<entry.indexOf('await import'));
 assert.throws(()=>candidatePageEntry('preview','anything','./web/game.js'),/invalid entry/);
});
test('rollout inventory rejects protected files, partial inventories, deletion and size overflow',async()=>{
 const {inspectThreePageOverlay}=await import('../scripts/three-page-release.mjs');
 const row=(path,sha='a'.repeat(40),size=10)=>({path,sha,size,type:'blob',mode:'100644'});
 const releaseId=canonical().releaseId;
 const fixture=[row('preview-p/index.html'),row('preview/web/assets/backgrounds/a.webp'),row('stories/index.html')];
 const good=[...fixture.slice(0,2),row('stories/index.html','b'.repeat(40)),row('stories/releases/'+releaseId+'/index.json')];
 const inv=tree=>({truncated:false,tree});
 const x={pagesCommit:commit,releaseId,before:inv(fixture),after:inv(good),replace:['stories/index.html']};
 assert.equal(inspectThreePageOverlay(x).bytes,40);
 assert.throws(()=>inspectThreePageOverlay({...x,limit:39}),/capacity/);
 const sized=size=>inv([...good.slice(0,3),{...good[3],size:size-30}]);
 assert.equal(inspectThreePageOverlay({...x,after:sized(999_999_999)}).bytes,999_999_999);
 assert.throws(()=>inspectThreePageOverlay({...x,after:sized(1_000_000_000)}),/capacity/);
 assert.throws(()=>inspectThreePageOverlay({...x,after:sized(1_000_000_001),limit:1024**3}),/capacity/);
 assert.throws(()=>inspectThreePageOverlay({...x,after:inv(good.slice(1))}),/remove/);
 assert.throws(()=>inspectThreePageOverlay({...x,after:{...inv(good),truncated:true}}),/incomplete/);
 assert.throws(()=>inspectThreePageOverlay({...x,replace:[...x.replace,'preview-p/index.html'],after:inv([row('preview-p/index.html','c'.repeat(40)),...good.slice(1)])}),/protected/);
 assert.throws(()=>inspectThreePageOverlay({...x,after:inv([...good,row('stories/old/path.json')])}),/outside immutable/);
});

test('Pages skips engineering pages and asset notes without excluding school artwork',()=>{
 for(const path of ['assets/characters/students/student-001/.gitkeep','health.html','health.js','health.css','assets/README.md'])assert.equal(skipWebCopy(path),true,path);
 for(const path of ['assets/backgrounds/desktop/school-health-room-shared.webp','player-resource-sw.js','story-performance-demo.js'])assert.equal(skipWebCopy(path),false,path);
});
