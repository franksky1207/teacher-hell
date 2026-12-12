/**
 * Construct and verify the immutable story-input layer for a coordinated
 * preview/stories/studio release. This is intentionally offline and cannot push.
 */
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile,lstat} from 'node:fs/promises';
import {dirname,join,resolve,relative,sep} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {syncTGCareerCatalog} from './tg-career-catalog.mjs';
import {renderPCareerCatalog,pCareerGeneratedPath} from './p-event-stage-a/career-catalog.mjs';
import {renderP6CareerCatalog,p6CareerGeneratedPath} from './p-event-stage-a/p6-career-catalog.mjs';
import {exportReaderData} from './export-story-reader.mjs';
import {TG_ACTIVE_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';
import {P_CAREER_STORIES} from '../src/runtime/p-career-catalog.generated.js';
import {P6_CAREER_STORIES} from '../src/runtime/p6-career-catalog.generated.js';

const root=fileURLToPath(new URL('../',import.meta.url));
const digest=b=>createHash('sha256').update(b).digest('hex');
const gitBlob=b=>createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
const no=(v,msg)=>{if(!v)throw Error('Three-page candidate: '+msg);};
const sorted=(a,b)=>a<b?-1:a>b?1:0;
const counts={T:648,G:1752,P1:243,P2:63,P3:87,P4:111,P5:102,P6:12};
const checkHex=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
const checkHash=x=>typeof x==='string'&&/^[a-f0-9]{64}$/.test(x);
const scope=['preview','stories','studio'];

export function assembleSourceContract(sourceCommit,stories,qualificationSHA256,approvedStudySHA256) {
 no(checkHex(sourceCommit)&&checkHash(qualificationSHA256)&&checkHash(approvedStudySHA256),'invalid source identity');
 const rows=[...stories].sort((a,b)=>sorted(a.id,b.id));
 const ids=new Set(), cs=Object.fromEntries(Object.keys(counts).map(k=>[k,0]));
 for(const {id,kind,path,sha256} of rows){
  no(typeof id==='string'&&!ids.has(id)&&Object.hasOwn(counts,kind)&&checkHash(sha256),'duplicate or invalid story '+id);
  no(typeof path==='string'&&path.startsWith('content/events-v1/')&&!path.split('/').some(s=>s===''||s==='.'||s==='..'),
   'unsafe story path '+id);
  const regex=kind==='T'?/^T[1-6]-\d{3}$/:kind==='G'?/^G\d{4}$/:new RegExp('^'+kind+'-\\d{3}$');
  const prefix='content/events-v1/'+(kind.startsWith('P')?'P/'+kind:kind)+'/';
  no(regex.test(id)&&path.startsWith(prefix)&&path.endsWith('/'+id+(kind.startsWith('P')?'.json':'.md')),'story identity mismatch '+id);
  ids.add(id);cs[kind]++;
 }
 no(Object.keys(counts).every(k=>cs[k]===counts[k]),'incomplete story set: '+JSON.stringify(cs));
 no(Array.from({length:1752},(_,i)=>'G'+String(i+1).padStart(4,'0')).every(id=>ids.has(id)),'G ID sequence mismatch');
 const expectedT=[174,42,90,54,138,150];
 for(const [i,count] of expectedT.entries())for(let n=1;n<=count;n++)
  no(ids.has('T'+(i+1)+'-'+String(n).padStart(3,'0')),'T ID sequence mismatch');
 for(const [k,count] of Object.entries(counts).filter(([k])=>k.startsWith('P')))
  for(let n=1;n<=count;n++)no(ids.has(k+'-'+String(n).padStart(3,'0')),'P ID sequence mismatch');
 const fingerprints=Object.fromEntries(Object.keys(counts).map(k=>
  [k,digest(JSON.stringify(rows.filter(row=>row.kind===k).map(row=>[row.id,row.path,row.sha256])))]));
 const identity={schema:'teacher-hell-three-page-source/1',sourceCommit,counts:cs,fingerprints,qualificationSHA256,approvedStudySHA256};
 return {...identity,releaseId:digest(JSON.stringify(identity)),stories:rows};
}

/** References are immutable data/adapter identities, not authorization to publish.
 * All three independently measured consumers must report the same source hashes. */
export function verifyThreePageReferences(contract,measured) {
 no(Array.isArray(measured)&&measured.length===scope.length&&scope.every(page=>measured.filter(x=>x.page===page).length===1),'missing or duplicate consumer');
 for(const r of measured){
  no(r.releaseId===contract.releaseId&&r.sourceCommit===contract.sourceCommit,'mixed release at '+r.page);
  no(Object.keys(r.fingerprints??{}).length===Object.keys(counts).length&&
   Object.keys(counts).every(k=>r.fingerprints[k]===contract.fingerprints[k]),'mixed source bytes at '+r.page);
 }
 return true;
}

function gitTree(sourceCommit){
 const b=execFileSync('git',['-C',root,'ls-tree','-r','-z',sourceCommit,'--','content/events-v1','simulation/g1752-balanced-study.json'],{maxBuffer:32*1024*1024});
 const map=new Map();
 for(const raw of b.toString('utf8').split('\0').filter(Boolean)){
  const m=/^100644 blob ([a-f0-9]{40})\t(.+)$/.exec(raw);
  if(m)map.set(m[2],m[1]);
 }
 return map;
}
const tuple=s=>s.replaceAll(String.fromCharCode(96),'').split(/[,，]/).map(v=>Number(v.trim()));

export async function prepareThreePageInputs({sourceCommit,sourceBranch='main',output}={}){
 no(checkHex(sourceCommit),'provide the pinned full source commit');
 no(typeof output==='string'&&output.startsWith('work/')&&!output.split('/').some(s=>s==='..'||s==='.'||s===''),'output must be a new work/ directory');
 const dest=resolve(root,output);
 no(relative(root,dest).split(sep)[0]==='work','output escapes work/');
 no(!(await lstat(dest).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;})),'output directory already exists');
 const pins=gitTree(sourceCommit);
 const tg=await syncTGCareerCatalog({repoRoot:root});
 const [pOld,p6]=await Promise.all([renderPCareerCatalog(),renderP6CareerCatalog()]);
 no(await readFile(pCareerGeneratedPath,'utf8')===pOld&&await readFile(p6CareerGeneratedPath,'utf8')===p6,'P career artifacts stale');
 const p=[...P_CAREER_STORIES,...P6_CAREER_STORIES].map(r=>({id:r.id,type:r.category,
  sourcePath:'content/events-v1/P/'+r.category+'/'+r.id+'.json',sha256:r.sha256}));
 const sourceRows=[];
 for(const row of [...tg,...p]){
  const b=await readFile(join(root,row.sourcePath));
  no(pins.get(row.sourcePath)===gitBlob(b)&&digest(b)===row.sha256,'source commit/catalog differ: '+row.id);
  if(row.type==='G'||row.type==='T') {
   no(TG_ACTIVE_QUALIFICATIONS[row.id]?.sha256===row.sha256,'current qualification pin mismatch: '+row.id);
   if(row.type==='G'){
    const evidencePath=join(dirname(row.sourcePath),'驗收紀錄','evidence',row.id+'.json');
    no(pins.get(evidencePath)===gitBlob(await readFile(join(root,evidencePath))),'G Evidence not from pinned commit: '+row.id);
   }
  }
  sourceRows.push({id:row.id,kind:row.type,path:row.sourcePath,sha256:row.sha256});
 }
 const studyPath='simulation/g1752-balanced-study.json', study=await readFile(join(root,studyPath));
 no(pins.get(studyPath)===gitBlob(study),'approved G study differs from source commit');
 const approved=new Map();
 for(const r of JSON.parse(study).outcomes){
  const key=r.storyId+'/'+r.resultId;
  no(!approved.has(key)&&/^G\d{4}\/R[1-4]$/.test(key)&&Array.isArray(r.balanced)&&r.balanced.length===4&&
   r.balanced.every(x=>Number.isInteger(x)&&Math.abs(x)<=2)&&[-3,-2,-1].includes(r.balanced.reduce((a,b)=>a+b,0)),
   'invalid G approved study record '+key);
  approved.set(key,r.balanced);
 }
 no(approved.size===7008,'incomplete approved G study');
 const q=digest(JSON.stringify(tg.map(r=>[r.id,TG_ACTIVE_QUALIFICATIONS[r.id]]).sort(([a],[b])=>sorted(a,b))));
 const contract=assembleSourceContract(sourceCommit,sourceRows,q,digest(study));
 const expected=new Map(contract.stories.map(r=>[r.id,r]));
 await mkdir(dest,{recursive:true});
 const tgOutput=output+'/tg-reader';
 await exportReaderData({output:tgOutput,sourceCommit,sourceBranch});
 const index=JSON.parse(await readFile(join(dest,'tg-reader/index.json'),'utf8'));
 no(index.sourceCommit===sourceCommit&&index.count===2400&&index.stories.length===2400&&
  new Set(index.stories.map(r=>r.storyId)).size===2400,'invalid T/G artifact index');
 const gTotals=[0,0,0,0];
 const seen=new Set();
 for(const e of index.stories){
  const r=expected.get(e.storyId);
  no(r&&(r.kind==='T'||r.kind==='G')&&e.detail==='stories/'+e.storyId+'.json','invalid reader path/id');
  const d=JSON.parse(await readFile(join(dest,'tg-reader',e.detail),'utf8'));
  no(d.sourceCommit===sourceCommit&&d.storyId===e.storyId&&digest(d.sourceMarkdown)===r.sha256,'reader source bytes mismatch: '+e.storyId);
  if(r.kind==='G'){
   no(d.options.map(x=>x.id).join('')==='ABCD'&&d.results.map(x=>x.id).join(',')==='R1,R2,R3,R4','G fixed outcomes broken: '+r.id);
   for(const v of d.results){
    const x=tuple(v.playerStates), key=r.id+'/'+v.id;
    no(!seen.has(key)&&JSON.stringify(x)===JSON.stringify(approved.get(key)),'reader G numeric mismatch: '+key);
    seen.add(key);x.forEach((n,i)=>{gTotals[i]+=n;});
   }
  }
 }
 no(seen.size===7008&&gTotals.every(n=>n===-3504),'reader G totals mismatch');
 // Current P JSON bytes for the career consumer, distinct from p-release/1
 // reader wrappers. Do not claim P UI compatibility until the latter are tested.
 const pRoot=join(dest,'p-career-sources');await mkdir(pRoot);
 for(const row of p)await writeFile(join(pRoot,row.id+'.json'),await readFile(join(root,row.sourcePath)),{flag:'wx'});
 await writeFile(join(dest,'source-contract.json'),JSON.stringify(contract,null,2)+'\n',{flag:'wx'});
 const result={status:'candidate-data-only',releaseId:contract.releaseId,sourceCommit,counts:contract.counts,gOutcomes:seen.size,gStateTotals:gTotals,
  gatesPending:['preview runtime and save boundary','P reader-release composition','studio/reader measured compatibility','Pages overlay asset and size check','browser/runtime integration and publication']};
 await writeFile(join(dest,'candidate-receipt.json'),JSON.stringify(result,null,2)+'\n',{flag:'wx'});
 return result;
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url){
 const [sourceCommit,output,...extra]=process.argv.slice(2);
 no(sourceCommit&&output&&!extra.length,'usage: node scripts/three-page-release.mjs SOURCE_SHA work/NEW_DIRECTORY');
 console.log(JSON.stringify(await prepareThreePageInputs({sourceCommit,output}),null,2));
}

/** Dry-run gate for a measured Pages overlay (candidate is a complete tree).
 * Caller must provide the complete pinned Git inventories, not an inferred
 * file list. No deletion and no implicit overwrite are approved by this API. */
export function inspectThreePageOverlay({pagesCommit,before,after,replace=[],releaseId,limit=999_999_999}={}){
 no(Number.isSafeInteger(limit)&&limit>0,'invalid Pages capacity limit');
 limit=Math.min(limit,999_999_999);
 no(checkHex(pagesCommit)&&checkHash(releaseId),'missing Pages or release identity');
 no(before?.truncated===false&&after?.truncated===false,'Pages inventory incomplete');
 const read=rows=>{
  no(Array.isArray(rows),'invalid inventory');
  const m=new Map();
  for(const r of rows.filter(r=>r.type==='blob')){
   no(r.mode==='100644'&&checkHex(r.sha)&&Number.isSafeInteger(r.size)&&r.size>=0&&
    typeof r.path==='string'&&!r.path.includes('\\')&&!r.path.split('/').some(t=>!t||t==='.'||t==='..')&&!m.has(r.path),'invalid Pages inventory entry');
   m.set(r.path,r);
  }
  return m;
 };
 const old=read(before.tree),next=read(after.tree),replacements=new Set(replace);
 const immutable=p=>p.startsWith('preview-p/')||p.startsWith('preview/web/assets/')||p.startsWith('stories/p-data/story/')||p.startsWith('studio/v-');
 const roots=['preview','stories','studio'].map(s=>s+'/releases/'+releaseId+'/');
 const changed=[];
 for(const [p,a] of old){
  const b=next.get(p);
  no(b,'would remove published file '+p);
  if(a.sha===b.sha){no(a.size===b.size,'inconsistent bytes for same Git object');continue;}
  no(!immutable(p)&&replacements.has(p),'unexpected or protected replacement '+p);
  changed.push({path:p,status:'replace',before:a.sha,after:b.sha});
 }
 for(const [p,b] of next)if(!old.has(p)){
  no(roots.some(rel=>p.startsWith(rel)),'new path outside immutable release prefixes: '+p);
  changed.push({path:p,status:'add',after:b.sha});
 }
 const bytes=[...next.values()].reduce((sum,v)=>sum+v.size,0);
 no(bytes<=limit,'Pages capacity exceeded: '+bytes+' > '+limit);
 return {pagesCommit,releaseId,bytes,limit,changed:changed.sort((a,b)=>sorted(a.path,b.path)),status:'overlay-audit-only'};
}
