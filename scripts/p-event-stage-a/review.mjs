/** Read-only review assistant. Output B only; A must be independently authored by readers. */
import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { validatePStory, sha256 } from './contract.mjs';
import { planTaxonomy } from './taxonomy.mjs';
import { projectPStoryEvidence } from './evidence.mjs';
import { auditPStory } from './release.mjs';
import { catalogFromGroups } from '../p-event-pilot/contract.mjs';
import { projectPPage } from '../../web/p-story-avg.js';

const [mode,storyFile,catalog,assetsFile,evidenceFile,...extra]=process.argv.slice(2);
if(!['production','synthetic-test'].includes(mode)||!storyFile||!catalog||!assetsFile||extra.length)
  throw new TypeError('Usage: review.mjs MODE STORY_JSON MAIN_CATALOG ASSET_PATH_LIST [EVIDENCE_JSON]');
const bytes=await readFile(storyFile),story=JSON.parse(bytes);
const {BACKGROUND_GROUPS,BACKGROUND_ENTRIES}=await import(pathToFileURL(resolve(catalog)));
const ctx={mode,taxonomy:planTaxonomy({includeP6:story.category==='P6'}),backgrounds:catalogFromGroups(BACKGROUND_GROUPS),
  assets:new Set((await readFile(assetsFile,'utf8')).trim().split(/\r?\n/)),
  projectPage:(story,i)=>projectPPage(story,i,{backgroundEntries:BACKGROUND_ENTRIES})};
try {
  validatePStory(story,ctx);
  const evidence=evidenceFile?JSON.parse(await readFile(evidenceFile,'utf8')):null;
  const audit=auditPStory(story,bytes,{...ctx,evidence});
  console.log(JSON.stringify({storyId:story.id,storySha256:sha256(bytes),audit,
    actualPages:projectPStoryEvidence(story,ctx.projectPage)},null,2));
  if(audit.error)process.exitCode=1;
} catch(error) {console.error(error.message);process.exitCode=1;}
