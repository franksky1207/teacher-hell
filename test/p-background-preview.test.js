import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {groupsInOrder,parseRoster,mergeCatalog,entriesFor,labelFor} from '../scripts/p-preview-catalog.mjs';

const doc=readFileSync(new URL('../docs/story-production-v1/P背景素材-候選名冊.md',import.meta.url),'utf8');
const main=groupsInOrder.map(id=>({id,label:id,scenes:id==='leisure'?['forest-trail','coast','park-path'].map(t=>({id:'leisure-'+t,label:t,variants:['day']})):[]}));
test('merge adds only new scene IDs; winter remains a variant of existing locations',()=>{
 const rows=parseRoster(doc),merged=mergeCatalog(main,rows),all=entriesFor(merged);
 assert.equal(rows.length,67);
 assert.equal(merged.length,8);
 assert.equal(all.length,67);
 assert.equal(new Set(all.map(x=>x.scene)).size,61);
 assert.equal(main.find(g=>g.id==='leisure').scenes[0].variants.length,1);
 for(const entry of all){
  const label=labelFor(entry,{day:'白天',winter:'冬季'});
  assert.equal(label==='夏季',entry.seasonal&&entry.variant==='day');
  if(entry.variant==='winter')assert.equal(label,'冬季');
  if(entry.variant==='night')assert.equal(labelFor(entry,{night:'夜晚'}),'夜晚');
 }
});
test('invalid scene mapping, missing seasonal parent, and duplicate version all fail',()=>{
 assert.throws(()=>parseRoster(doc.replace('leisure-coast-winter.webp','wrong.webp')),/mapping/);
 assert.throws(()=>mergeCatalog(main.filter(x=>x.id!=='leisure'),parseRoster(doc)),/missing main day scene/);
 const duplicate=structuredClone(main);duplicate[0].scenes.push({id:'leisure-coast',label:'coast',variants:['day']});
 assert.throws(()=>mergeCatalog(duplicate,parseRoster(doc)),/Duplicate main scene/);
});
test('already formal roster scene/variant does not double register',()=>{
 const merged=mergeCatalog(main,parseRoster(doc));
 const second=mergeCatalog(merged,parseRoster(doc));
 assert.deepEqual(second,merged);
});

test('P3 and P4 register their nine approved technical IDs without affecting seasons',()=>{
 const rows=parseRoster(doc),entries=entriesFor(mergeCatalog(main,rows));
 assert.deepEqual(rows.slice(41,50).map(x=>x.filename),[
  'leisure-outdoor-barbecue-day.webp','leisure-outdoor-barbecue-night.webp',
  'leisure-riverside-path-day.webp','leisure-riverside-path-night.webp','leisure-park-path-night.webp',
  'leisure-taiwanese-temple-day.webp','leisure-public-event-plaza-day.webp',
  'outside-exam-venue-entrance-day.webp','outside-exam-candidate-lounge-day.webp',
 ]);
 assert.deepEqual(entries.filter(x=>x.scene==='leisure-park-path').map(x=>x.variant),['day','winter','night']);
 assert.equal(entries.filter(x=>x.seasonal).length,7);
});

test('P5 adds precisely 17 new named daytime scenes in the two existing categories',()=>{
 const rows=parseRoster(doc), earlier=mergeCatalog(main,rows.slice(0,50)), final=mergeCatalog(main,rows);
 const added=entriesFor(final).filter(e=>!entriesFor(earlier).some(x=>x.filename===e.filename));
 assert.equal(added.length,17);
 assert.equal(new Set(added.map(r=>r.scene)).size,17);
 assert.equal(added.filter(r=>r.group==='school'&&r.variant==='day').length,5);
 assert.equal(added.filter(r=>r.group==='graduation'&&r.variant==='day').length,12);
 assert.deepEqual(rows.slice(50).map(r=>r.number),Array.from({length:17},(_,i)=>51+i));
 assert.throws(()=>parseRoster(doc.replace('`school` 校園','`graduation` 校園')),/P5 category/);
 const bad=doc.split('\n').map(l=>l.startsWith('| 51 |')?l.replace('| `day` |','| `night` |'):l).join('\n');
 assert.throws(()=>parseRoster(bad),/P5 category or variant/);
});
