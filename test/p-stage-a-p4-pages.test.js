import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {BACKGROUND_ENTRIES} from '../web/background-scenes.js';
import {P4_PREVIEW_BACKGROUNDS,p4AssetPath,p4Entries} from '../web/p4-story-backgrounds.js';
import {projectPPage} from '../web/p-story-avg.js';
import {validatePStory} from '../scripts/p-event-stage-a/contract.mjs';
import {catalogFromGroups} from '../scripts/p-event-pilot/contract.mjs';
import {BACKGROUND_GROUPS} from '../web/background-scenes.js';
import {planTaxonomy} from '../scripts/p-event-stage-a/taxonomy.mjs';
const options={mode:'production',taxonomy:planTaxonomy(),backgrounds:catalogFromGroups(BACKGROUND_GROUPS)};
const source=id=>readFile(new URL('../content/events-v1/P/P4/'+id+'.json',import.meta.url),'utf8').then(JSON.parse);
test('P4 formal exam art resolves exact V1 entries, preserves archived proofs and refuses other story IDs', async()=>{
  const seen=new Map();
  for(const route of P4_PREVIEW_BACKGROUNDS){
    assert.equal(p4AssetPath(route,'desktop'),'preview-p/web/assets/backgrounds/desktop/'+route.filename);
    assert.equal(p4AssetPath(route,'mobile'),'preview-p/web/assets/backgrounds/mobile/'+route.filename);
    for(const sum of Object.values(route.p4Proof))assert.match(sum,/^[a-f0-9]{64}$/);
    for(const id of route.storyIds){
      const story=await source(id);
      validatePStory(story,options);
      const frames=story.pages.map((_,i)=>projectPPage(story,i,{backgroundEntries:BACKGROUND_ENTRIES}));
      const canonical=BACKGROUND_ENTRIES.find(entry=>entry.scene===route.scene&&entry.variant===route.variant);
      assert.ok(canonical,id+' must have a formal V1 asset');
      assert.ok(frames.some(x=>x.scene.entry===canonical),id+' must actually use canonical '+route.scene);
      assert.equal(canonical.p4Proof,undefined,'V1 should not use the old Pages art-copy proof route');
      seen.set(id,route.scene);
    }
  }
  assert.deepEqual([...seen.keys()].sort(),['P4-103','P4-104','P4-106','P4-107','P4-108','P4-110','P4-111']);
  for(const story of [{category:'P3',id:'P4-103'},{category:'P4',id:'P4-001'},{category:'P4',id:'test:p4:exam'}])
    assert.equal(p4Entries(BACKGROUND_ENTRIES,story),BACKGROUND_ENTRIES);
  const ordinary=await source('P4-001');
  ordinary.pages[0].background=P4_PREVIEW_BACKGROUNDS[0].scene;
  assert.throws(()=>validatePStory(ordinary,options),/background/);
  assert.throws(()=>projectPPage(ordinary,0),/未知正式背景場所/);
});
