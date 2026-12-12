/** P6 startup metadata; source bytes and independent Evidence remain authoritative. */
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,resolve} from 'node:path';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {catalogFromGroups} from '../p-event-pilot/contract.mjs';
import {auditPStory,inputsFrom} from './release.mjs';
import {sha256} from './contract.mjs';
import {planTaxonomy} from './taxonomy.mjs';
import {BACKGROUND_ENTRIES,BACKGROUND_GROUPS} from '../../web/background-scenes.js';
import {projectPPage} from '../../web/p-story-avg.js';

const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
export const p6CareerGeneratedPath=resolve(root,'src/runtime/p6-career-catalog.generated.js');
const projectPage=(story,index)=>projectPPage(story,index,{backgroundEntries:BACKGROUND_ENTRIES});
const decode=new TextDecoder('utf-8',{fatal:true});
const need=(condition,message)=>{if(!condition)throw new RangeError('P6 career catalog: '+message);};

export async function compileP6CareerCatalog(inputs) {
 const taxonomy=planTaxonomy({includeP6:true});
 const backgrounds=catalogFromGroups(BACKGROUND_GROUPS);
 const expected=taxonomy.find(({category})=>category==='P6').groups.flatMap(g=>g.topics.flatMap(t=>t.storyIds));
 inputs??=await inputsFrom(resolve(root,'content/events-v1/P'),'production',['P6']);
 const rows=new Map();
 for(const {bytes,evidence} of inputs) {
  const story=JSON.parse(decode.decode(bytes));
  const {id,title,category,trigger,pages}=story;
  need(expected.includes(id)&&category==='P6'&&!rows.has(id),'unexpected or duplicate story '+id);
  const audit=auditPStory(story,bytes,{mode:'production',taxonomy,backgrounds,projectPage,evidence});
  need(audit.semanticStatus==='semantic-verified'&&audit.error===null,id+': '+(audit.error??'missing independent Evidence'));
  // Stage A just reprojected and checked every page against A1, A2 and B.
  // Only copy role eligibility, never the fixed preview ID, label or clothing.
  const visibleActors=new Set(evidence.actualPages.flatMap(page=>page.cast.map(actor=>actor.role)));
  const roles=Object.entries(story.participants??{}).filter(([,p])=>p.art.kind==='student');
  for(const [role] of roles)need(visibleActors.has(role)||evidence.reviews.every(review=>review.pages.some(page=>page.remote.includes(role))),id+': unverified student role '+role);
  const participants=Object.fromEntries(roles.map(([role])=>[role,{art:{kind:'student'},onsite:visibleActors.has(role)}]));
  rows.set(id,{id,title,category,sha256:sha256(bytes),pageCount:pages.length,trigger,participants});
 }
 need(expected.every(id=>rows.has(id)),'missing formal story: '+expected.filter(id=>!rows.has(id)).join(', '));
 return expected.map(id=>rows.get(id));
}

export async function renderP6CareerCatalog() {
 const rows=await compileP6CareerCatalog();
 return '/* Generated via scripts/p-event-stage-a/p6-career-catalog.mjs; do not edit. */\n'+
   "import {freezeData} from '../calendar/civil.js';\n"+
   'export const P6_CAREER_STORIES = freezeData([\n'+rows.map(row=>' '+JSON.stringify(row)).join(',\n')+'\n]);\n';
}

if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
 const data=await renderP6CareerCatalog();
 if(process.argv.includes('--check')) {
  if(await readFile(p6CareerGeneratedPath,'utf8')!==data)throw new Error('P6 career metadata is stale');
 } else await writeFile(p6CareerGeneratedPath,data);
 console.log('P6 career catalog: 12 exact formal stories and A1/A2/B Evidence; four fixed weekly pools.');
}
