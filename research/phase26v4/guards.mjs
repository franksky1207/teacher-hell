import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
const load=p=>import(pathToFileURL(process.argv[2]+'/'+p).href);
const [{restoreSave},{createCompilerSettlementSession,createSettlementSession},{nextGameDate}]=await Promise.all([
 load('src/storage/format.js'),load('src/changes/settlement.js'),load('src/evolution/time.js')]);
const {world}=restoreSave(await readFile(process.argv[3],'utf8'));
const freeze=x=>{
 if(x&&typeof x==='object'&&!Object.isFrozen(x)){for(const v of Object.values(x))freeze(v);Object.freeze(x);}
 return x;
};
const saved=freeze(world.numeric);
const {clock}=saved.evolution;
const input={date:clock.date,schoolYearId:clock.schoolYearId,openingId:clock.openingId,serviceYear:world.position.serviceYear,teacherTenure:10+world.position.serviceYear-1};
test('formal same-day no-op preserves numbers, receipts and RNG',()=>{
 const owner=createCompilerSettlementSession(saved),old=createSettlementSession(saved);
 assert.equal(clock.lastNaturalDate,input.date);
 assert.deepEqual(owner.advanceDay(input),old.advanceDay(input));
 assert.deepEqual(owner.snapshot(),old.snapshot());assert.deepEqual(owner.snapshot(),saved);
});
test('bad identities, tenure, shape, or non-consecutive dates still reject',()=>{
 const owner=createCompilerSettlementSession(saved),old=createSettlementSession(saved);
 for(const bad of [
  {...input,openingId:input.openingId+'-other'},
  {...input,schoolYearId:input.schoolYearId+'-other'},
  {...input,teacherTenure:0},{...input,serviceYear:0},{...input,alien:true},
  {...input,date:nextGameDate(nextGameDate(input.date))}
 ]){
  let message;
  assert.throws(()=>old.advanceDay(bad),e=>{message=e.message;return true;});
  assert.throws(()=>owner.advanceDay(bad),e=>e.message===message);
  assert.deepEqual(owner.snapshot(),saved);
 }
});
test('a real next day keeps the complete existing evolution and RNG contract',()=>{
 const owner=createCompilerSettlementSession(saved),old=createSettlementSession(saved);
 const next={...input,date:nextGameDate(input.date)};
 assert.deepEqual(owner.advanceDay(next),old.advanceDay(next));
 assert.deepEqual(owner.snapshot(),old.snapshot());
});
