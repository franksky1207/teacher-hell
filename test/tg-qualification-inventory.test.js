import test from 'node:test';
import assert from 'node:assert/strict';
import {syncQualificationInventory,inventoryRows} from '../scripts/tg-qualification-inventory.mjs';
import {TG_CAREER_CATALOG,tgCareerStory} from '../src/runtime/tg-career-catalog.js';
import {TG_BASE_QUALIFICATIONS,TG_REVIEWED_QUALIFICATIONS} from '../src/runtime/tg-eligibility.js';

test('all 2400 official IDs have a traceable manifest row without mistaking inventory for executable rules',async()=>{
 const rows=await syncQualificationInventory();
 assert.equal(rows.length,2400);
 assert.equal(new Set(rows.map(x=>x.id)).size,2400);
 assert.equal(rows.filter(x=>x.id.startsWith('T')).length,648);
 assert.equal(rows.filter(x=>x.id.startsWith('G')).length,1752);
 assert.equal(rows.filter(x=>x.state==='executable').length,Object.keys(TG_BASE_QUALIFICATIONS).length);
 for(const row of rows){
  const story=tgCareerStory(row.id);
  assert.equal(row.source,story.sourcePath);
  assert.equal(row.sha256,story.sha256);
  if(row.state==='executable')assert.ok(row.temporalDays>0&&row.evidence);
  else assert.equal(row.reason,'requires-semantic-compilation');
 }
});

test('inventory rejects drift and missing binding or external qualification predicates',()=>{
 const id='T6-016',rule=TG_REVIEWED_QUALIFICATIONS[id];
 assert.ok(rule.participantInformedByOpening);
 for(const patch of [{checks:[]},{sha256:'f'.repeat(64)},{roles:[]},{dates:['2029-06-29']}]){
  assert.throws(()=>inventoryRows(TG_CAREER_CATALOG,{[id]:{...rule,...patch}}),/T6-016/);
 }
});
