import assert from 'node:assert/strict';
import test from 'node:test';
import {
  WORLD_KEY, findEvent, findFact, findClaim, findKnowledge, knowledgeReferences,
  syncWorldKnowledgeReferences, withDraftReferenceIndexes,
} from '../src/runtime/model.js';
import { pendingPanelSettlement, withDraftPanelSettlementIndex } from '../src/runtime/panel-settlement.js';
import { STATE_NAMES } from '../src/player/panel.js';

const world = () => ({identity:{attemptId:'active'},numeric:{receipts:[]},events:[],
  extensions:{[WORLD_KEY]:{history:[],facts:[],claims:[],knowledge:[]}}});
const runtime = w => w.extensions[WORLD_KEY];
const compareProjection = w => {
  const plain = structuredClone(w);
  syncWorldKnowledgeReferences(plain);
  syncWorldKnowledgeReferences(w);
  assert.deepEqual(w.events,plain.events);
};

test('private reference indexes see new facts, links and belief changes in journal order', async () => {
  const w=world(),r=runtime(w);
  await withDraftReferenceIndexes(w,async()=>{
    assert.throws(()=>findEvent(w,'a'),{code:'REFERENCE',message:'REFERENCE: Unknown event a'});
    assert.throws(()=>findFact(w,'first'),{code:'REFERENCE',message:'REFERENCE: Unknown fact first'});
    assert.throws(()=>findClaim(w,'claim','v1'),{code:'REFERENCE',message:'REFERENCE: Unknown claim/version claim/v1'});
    assert.equal(findKnowledge(w,'actor','claim','v1'),undefined);
    const a={id:'a',facts:[{id:'later'},{id:'first'}],participantIds:['actor'],knowledge:[]};
    const b={id:'b',facts:[],participantIds:['actor'],knowledge:[]};
    w.events.push(a,b);
    r.facts.push({id:'first'},{id:'later'});
    r.claims.push({id:'claim',versionId:'v1'});
    r.history.push({type:'fact'});
    compareProjection(w);
    assert.equal(findEvent(w,'a'),a);
    assert.equal(findFact(w,'first'),r.facts[0]);
    assert.equal(findClaim(w,'claim','v1'),r.claims[0]);
    r.knowledge.push(...['first','later'].map((factId,index)=>({actorId:'actor',factId,
      claimId:'claim',versionId:`v${index+1}`,source:{actorId:'actor'},acquiredAt:{},belief:'believed'})));
    r.history.push({type:'knowledge'});
    compareProjection(w);
    assert.deepEqual(a.knowledge.map(k=>k.factId),['first','later']);
    assert.equal(findKnowledge(w,'actor','claim','v1'),r.knowledge[0]);
    r.knowledge[0].belief='uncertain';
    b.facts.push({id:'first'});
    r.history.push({type:'belief'},{type:'link'});
    compareProjection(w);
    assert.equal(b.knowledge[0].believed,false);
    const before=a.knowledge;
    r.history.push({type:'panel-settlement-read'});
    syncWorldKnowledgeReferences(w);
    assert.equal(a.knowledge,before);
    await Promise.resolve();
  });
  const old=w.events[0].knowledge;
  assert.deepEqual(knowledgeReferences(w,w.events[0]),old);
  syncWorldKnowledgeReferences(w);
  assert.notEqual(w.events[0].knowledge,old);
});

test('private panel index matches full reads, late numeric receipts and attempt boundaries',async()=>{
  const w=world(),r=runtime(w);
  const states=value=>({[STATE_NAMES[0]]:value});
  const seen=()=>{const panel=pendingPanelSettlement(w);assert.deepEqual(panel,pendingPanelSettlement(structuredClone(w)));return panel;};
  const show=(receiptId,type='panel-settlement-record',attemptId='active',after=5)=>
    r.history.push({attemptId,type,data:{receiptId,before:states(4),after:states(after)}});
  const ack=(id,attempt='active')=>show(id,'panel-settlement-read',attempt);
  await withDraftPanelSettlementIndex(w,async()=>{
    assert.equal(seen(),null);
    show('other','tg-career-finish','old');
    show('no-change','tg-career-finish','active',4);
    show('early-p','p-career-complete');
    show('tg','tg-career-finish');
    assert.equal(seen().receiptId,'tg');
    w.numeric.receipts.push({id:'early-p',pTeacherState:{before:states(4),after:states(3)}});
    assert.equal(seen().receiptId,'early-p');
    ack('early-p');
    const visible=seen();
    assert.equal(visible.receiptId,'tg');
    visible.changes.length=0;
    assert.equal(seen().changes.length,1);
    ack('tg','old');
    assert.equal(seen(),null);
    w.identity.attemptId='old';
    assert.equal(seen().receiptId,'other');
    w.numeric.receipts=[];
    ack('other','old');
    assert.equal(seen(),null);
    await Promise.resolve();
  });
  assert.equal(seen(),null);
});
