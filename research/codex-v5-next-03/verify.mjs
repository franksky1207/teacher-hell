import assert from 'node:assert/strict';
import test from 'node:test';
import {createIntegratedDirectOpening} from '../../src/runtime/opening.js';
import {createDirectAbilityDraft} from '../../src/player/direct-ability-draft.js';
import {packPeopleHistories,projectPhase20People,renderPhase20PersonDetails,renderPhase20People,RELATION_LABELS} from '../../web/phase20-people.js';
import {createSessionProjectionCache,projectionCost,SESSION_PROJECTION_LIMIT} from '../../web/save-reading-session.js';

test('CV5-NEXT-03: packing never mutates the projection and preserves all detail charts',()=>{
 const seed=812,difficulty='normal';
 const world=createIntegratedDirectOpening({seed,difficulty,subject:'數學',careerKey:'codex-v5-next-03',
  taipeiDate:'2026-12-09',abilityDraft:createDirectAbilityDraft(seed,difficulty),teacherName:{surname:'林',givenName:'明哲'}});
 const data=projectPhase20People(world),before=structuredClone(data);
 const packed=structuredClone(packPeopleHistories(data));
 assert.deepEqual(data,before);
 assert.equal(renderPhase20People(packed),renderPhase20People(data));
 assert.equal(data.people.filter(p=>p.kind==='student').length,40);
 for(const {id:selectedId} of data.people)for(const metric of Object.keys(RELATION_LABELS)){
  const options={selectedId,metric};
  assert.equal(renderPhase20PersonDetails(packed,options),renderPhase20PersonDetails(data,options));
 }
});
test('CV5-NEXT-03: identity checks and budget also apply to packed history',()=>{
 const data=packPeopleHistories({people:[{id:'x',history:{k:[{date:'d',value:null,label:'加入名冊'}]}},{id:'other'}]});
 const ctx={owner:{},slot:2,token:{generation:1},authority:[5,1,'a']};
 const cache=createSessionProjectionCache();
 for(const change of [{slot:1},{owner:{}},{token:{generation:2}},{authority:[5,1,'b']}]){
  assert.ok(cache.set(ctx,'people',data));
  assert.equal(cache.bytes,projectionCost(data,SESSION_PROJECTION_LIMIT));
  assert.equal(cache.get({...ctx,...change},'people'),undefined);
  assert.equal(cache.bytes,0);
 }
 assert.equal(createSessionProjectionCache({maxBytes:100}).set(ctx,'people',data),false);
});
