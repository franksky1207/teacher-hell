import test from 'node:test';
import assert from 'node:assert/strict';
import {canonicalData,validateData} from '../src/changes/settlement.js';
import {createId,validateId} from '../src/contracts/foundation.js';

test('V5 cold JSON audit accepts the same dense plain-data shape as canonical serialization',()=>{
 const local={nested:[{},null,0,-0,false,'導師',{path:['學生',2]}]};
 assert.doesNotThrow(()=>validateData(local));
 assert.doesNotThrow(()=>canonicalData(local));
 let read=0;
 const getter=Object.defineProperty({},'p',{enumerable:true,get(){read++;return 1;}});
 const nonEnumerable=Object.defineProperty({},'p',{value:1});
 const rejects=[{nested:[getter]},[nonEnumerable],{[Symbol('hidden')]:1},
  Object.create(null),[,,1],{missing:undefined},{infinite:Infinity}];
 for(const input of rejects){
  assert.throws(()=>validateData(input));
  assert.throws(()=>canonicalData(input));
 }
 assert.equal(read,0,'validating a descriptor must not execute its getter');
});
test('canonical ID decoding still rejects alternate encodings and non-text parts',()=>{
 const id=createId('fact',['學期','actual:source']);
 assert.equal(validateId(id,'fact'),'fact:["學期","actual:source"]');
 for(const invalid of ['fact:["學期", "actual:source"]','fact:["\\u5b78期","actual:source"]','fact:[3]',
  'fact:["  "]','fact:[]','fact:{"0":"學期"}',id.replace(/^fact:/,'event:')])assert.throws(()=>validateId(invalid,'fact'));
 assert.throws(()=>createId('fact',Object.assign(['合法'],{extra:1})));
});
