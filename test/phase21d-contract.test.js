import assert from 'node:assert/strict';
import test from 'node:test';
import {readFileSync} from 'node:fs';
import {manifest,manifestBytes,manifestSha,choiceIndex,chooseCard,STATES} from '../simulation/phase21d-contract.mjs';

test('21-D committed manifest is exactly 300 independent deterministic uint32 values',()=>{
 assert.equal(readFileSync(new URL('../simulation/phase21d/common-seeds.json',import.meta.url),'utf8'),manifestBytes);
 assert.equal(manifest.seeds.length,300);
 assert.equal(new Set(manifest.seeds.map(x=>x.seed)).size,300);
 assert.ok(manifest.seeds.every(({seedIndex,seed},i)=>seedIndex===i+1&&Number.isInteger(seed)&&seed>=0&&seed<=0xffffffff));
 assert.match(manifestSha,/^[0-9a-f]{64}$/);
});
test('21-D frozen strategies cannot select outside the formal eligible set',()=>{
 const names=STATES;
 const c={states:{[names[0]]:8,[names[1]]:3,[names[2]]:10,[names[3]]:5},useOptions:[names[0],names[1],names[3]]};
 assert.equal(chooseCard('never',c,0,{}),null);
 assert.equal(chooseCard('critical',c,0,{}),names[1]);
 assert.equal(chooseCard('critical',c,1,{}),null);
 assert.equal(chooseCard('eager',c,0,{}),names[0]);
 assert.equal(chooseCard('balanced',c,0,{[names[0]]:2,[names[1]]:3}),names[3]);
 assert.equal(chooseCard('lowest',c,0,{}),names[1]);
 for(const strategy of ['never','critical','eager','balanced','lowest'])assert.equal(chooseCard(strategy,{...c,useOptions:[]},0,{}),null);
 const ca=choiceIndex(17,0,'2026-07-20','T1-022',4);
 assert.equal(ca,choiceIndex(17,0,'2026-07-20','T1-022',4));assert.ok(ca>=0&&ca<4);
});
