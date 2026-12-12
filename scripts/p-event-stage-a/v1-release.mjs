/** Verify the formal V1 assets and build local-only P release data.
 * A clean checkout needs no P refs, GitHub credentials or historical Pages checkout.
 */
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { BACKGROUND_ENTRIES, BACKGROUND_GROUPS } from '../../web/background-scenes.js';
import { projectPPage } from '../../web/p-story-avg.js';
import { CAPS, PREVIEW_CAPS, planTaxonomy } from './taxonomy.mjs';
import { inputsFrom, preparePRelease } from './release.mjs';
import { sha256 } from './contract.mjs';
import { parseP2Itineraries, checkP2Itinerary } from './p2-itinerary.mjs';

const root=fileURLToPath(new URL('../../',import.meta.url));
const inventory=JSON.parse(await readFile(new URL('./v1-background-assets.json',import.meta.url),'utf8'));
const testHex=x=>typeof x==='string'&&/^[a-f0-9]{40}$/.test(x);
function requireIt(ok,message){if(!ok)throw new Error('V1 release: '+message);}
const staticPaths=BACKGROUND_ENTRIES.flatMap(({filename})=>['desktop','mobile'].map(o=>'web/assets/backgrounds/'+o+'/'+filename));

export function canonicalReleaseInfo(){
 const {main,pictures,versions,catalogSHA256}=inventory;
 return { main,pictures,versions,catalogSHA256,scope:'background-only',directory:'web/assets/backgrounds/' };
}
export async function verifyV1Backgrounds(read=path=>readFile(resolve(root,path))) {
 requireIt(testHex(inventory.main),'invalid main provenance');
 requireIt(inventory.pictures===Object.keys(inventory.files).length&&inventory.pictures===staticPaths.length&&
  inventory.versions===BACKGROUND_ENTRIES.length&&new Set(staticPaths).size===staticPaths.length,'canonical inventory mismatch');
 requireIt(sha256(await read('web/background-scenes.js'))===inventory.catalogSHA256,'canonical catalogue bytes changed');
 for(const path of staticPaths)requireIt(sha256(await read(path))===inventory.files[path],'canonical bytes changed: '+path);
 return canonicalReleaseInfo();
}
async function assetInventory(){
 const paths=[];
 async function visit(rel){
  for(const entry of await readdir(resolve(root,rel),{withFileTypes:true})){
   const next=rel+'/'+entry.name;
   if(entry.isDirectory()) await visit(next);
   else {
    requireIt(entry.isFile(),'unexpected asset type: '+next);
    paths.push(next);
   }
  }
 }
 await visit('web/assets');
 return new Set(paths);
}
export async function prepareV1P({sourceCommit, mode='production', categories=Object.keys(CAPS), source, previewP6Weeks=4}){
 requireIt(Number.isInteger(previewP6Weeks)&&previewP6Weeks>=1&&previewP6Weeks<=4,'invalid P6 preview week count');
 const includeP6=categories.includes('P6');
 requireIt(testHex(sourceCommit),'supply the main-source checkout commit');
 const info=await verifyV1Backgrounds();
 const inputPath=source??(mode==='synthetic-test'?resolve(root,'scripts/p-event-stage-a/fixtures.json'):resolve(root,'content/events-v1/P'));
 // Incremental acceptance still verifies a complete authorized prefix, never an
 // incomplete pool. The normal 606-story release/career route never opts in.
 const p6Ids=Array.from({length:previewP6Weeks*3},(_,i)=>'P6-'+String(i+1).padStart(3,'0'));
 const inputs=await inputsFrom(inputPath,mode,categories,
  includeP6&&previewP6Weeks<4?{p6StoryIds:new Set(p6Ids)}:undefined);
 if(mode==='production'&&categories.includes('P2')){
  const itineraries=new Map(parseP2Itineraries().map(row=>[row.id,row]));
  for(const {bytes} of inputs){
   const story=JSON.parse(bytes);
   if(story.category==='P2')checkP2Itinerary(story,itineraries.get(story.id));
  }
 }
 const prepared=await preparePRelease(inputs,{mode,sourceCommit,backgroundCommit:info.main,
  assetCommit:sourceCommit,backgroundGroups:BACKGROUND_GROUPS,assets:await assetInventory(),projectPage:projectPPage,
  taxonomy:planTaxonomy({includeP6})});
 if(mode==='production')for(const category of categories){
  const ids=prepared.manifest.stories.filter(row=>row.category===category).map(row=>row.id);
  const expected=category==='P6'?p6Ids:Array.from({length:PREVIEW_CAPS[category]},(_,i)=>category+'-'+String(i+1).padStart(3,'0'));
  requireIt(ids.length===expected.length&&ids.every((id,i)=>id===expected[i]),'incomplete catalogue: '+category);
 }
 return {...prepared,info};
}
export async function writeV1PData(prepared,dir){
 await mkdir(resolve(dir,'story'),{recursive:true});
 for(const [path,bytes] of prepared.files)await writeFile(resolve(dir,path),bytes,{flag:'wx'});
}
async function main(){
 const [out,...flags]=process.argv.slice(2);
 requireIt(out&&(flags.length===0||(flags.length===1&&flags[0]==='--synthetic-test')),
  'usage: node scripts/p-event-stage-a/v1-release.mjs NEW_DIRECTORY [--synthetic-test]');
 const destination=resolve(out);
 requireIt(!(await stat(destination).then(()=>true,e=>{if(e.code==='ENOENT')return false;throw e;})),'output destination must not exist');
 const git=args=>execFileSync('git',['-C',root,...args],{encoding:'utf8'}).trim();
 const sourceCommit=git(['rev-parse','HEAD']);
 requireIt(!git(['status','--porcelain','--untracked-files=all']),'requires a clean, exact main-source checkout');
 const prepared=await prepareV1P({sourceCommit,mode:flags.length?'synthetic-test':'production'});
 await mkdir(dirname(destination),{recursive:true});
 const stage=await mkdtemp(join(dirname(destination),'.v1-p-data-'));
 try{
  await writeV1PData(prepared,resolve(stage,'p-data'));
  await writeFile(resolve(stage,'preview-release.json'),JSON.stringify({sourceCommit,canonicalBackgroundRelease:prepared.info},null,2)+'\n');
  await rename(stage,destination);
 } finally {await rm(stage,{recursive:true,force:true});}
 console.log(JSON.stringify({sourceCommit,backgroundCommit:prepared.info.main,count:prepared.manifest.stories.length,releaseId:prepared.manifest.releaseId}));
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url)
  main().catch(error=>{console.error(error.message);process.exitCode=1;});
