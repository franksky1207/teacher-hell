import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {groupsInOrder,parseRoster,mergeCatalog,entriesFor,labelFor} from '../scripts/p-preview-catalog.mjs';

const doc=readFileSync(new URL('../docs/story-production-v1/P背景素材-候選名冊.md',import.meta.url),'utf8');
const main=groupsInOrder.map(id=>({id,label:id,scenes:id==='leisure'?['forest-trail','coast','park-path'].map(t=>({id:'leisure-'+t,label:t,variants:['day']})):[]}));
test('merge adds only new scene IDs; winter remains a variant of existing locations',()=>{
 const rows=parseRoster(doc),merged=mergeCatalog(main,rows),all=entriesFor(merged);
 assert.equal(rows.length,41);
 assert.equal(merged.length,8);
 assert.equal(all.length,41);
 assert.equal(new Set(all.map(x=>x.scene)).size,38);
 assert.equal(main.find(g=>g.id==='leisure').scenes[0].variants.length,1);
 for(const entry of all){
  const label=labelFor(entry,{day:'白天',winter:'冬季'});
  assert.equal(label==='夏季',entry.seasonal&&entry.variant==='day');
  if(entry.variant==='winter')assert.equal(label,'冬季');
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
