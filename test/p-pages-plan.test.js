import { test } from 'node:test';
import assert from 'node:assert/strict';
import { validateIncrement } from '../scripts/p-event-stage-a/pages-plan.mjs';
import { CAPS, planTaxonomy } from '../scripts/p-event-stage-a/taxonomy.mjs';
const groups=planTaxonomy();
const categoryRows=category=>Array.from({length:CAPS[category]},(_,i)=>({
 id:category+'-'+String(i+1).padStart(3,'0'),category,sha256:'fixed'
}));
const prior={groups, stories:categoryRows('P1')};
const next={groups, stories:[...prior.stories,...categoryRows('P2')]};
test('a later category can add to the same index; prior release stays exact',()=>{
 assert.doesNotThrow(()=>validateIncrement(prior,next,new Set(['P2'])));
});
test('reject prior removal, unauthorised content and taxonomy changes, incomplete categories, and extra drafts',()=>{
 const broken=fn=>{const sample=structuredClone(next);fn(sample);return sample;};
 assert.throws(()=>validateIncrement(prior,broken(x=>x.stories.shift()),new Set(['P2'])),/remove/);
 assert.throws(()=>validateIncrement(prior,broken(x=>x.stories[0].sha256='other'),new Set(['P2'])),/unapproved update/);
 assert.throws(()=>validateIncrement(prior,broken(x=>x.groups[0].label='changed'),new Set(['P2'])),/taxonomy/);
 assert.throws(()=>validateIncrement(prior,broken(x=>x.stories.pop()),new Set(['P2'])),/incomplete/);
 assert.throws(()=>validateIncrement(prior,broken(x=>x.stories.push(...categoryRows('P5'))),new Set(['P2'])),/unapproved addition/);
});
