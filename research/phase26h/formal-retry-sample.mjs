/** Bounded existing formal fixture; no synthetic failure on the natural career. */
import {writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {splitAtOpening,reassembleSplit} from './journal-split.mjs';
const [repo,output]=process.argv.slice(2);
if(!output)throw Error('Usage: node formal-retry-sample.mjs CHECKOUT AGGREGATE_RECEIPT');
const m=file=>import(pathToFileURL(resolve(repo,file)).href);
const {experiencedOpening}=await m('test/support/calendar.js');
const {runFailure}=await m('test/support/failure-scenario.js');
const {id}=await m('test/support/runtime.js');
const {failureResult}=await m('src/runtime/homeroom.js');
const {runtimeOf}=await m('src/runtime/model.js');
const {forkWorldAttempt}=await m('src/runtime/transactions.js');
const {createSave,restoreOwnedText}=await m('src/storage/format.js');
const {packStoredPayload}=await m('src/storage/indexeddb.js');
const opening=experiencedOpening('hard');
const failed=runFailure(opening,{route:'social',maxDays:3});assert.ok(failed.failed);
const world=failed.world, failure=failureResult(world);assert.ok(failure);
const options={attemptId:id('attempt','phase26h-retry-fixture'),failureId:failure.id,failedAttemptId:world.identity.attemptId,
 schoolYearId:world.position.schoolYearId,expectedRevision:runtimeOf(world).revision,
 seeds:{settlement:33,streams:Object.fromEntries(Object.keys(opening.random).map(k=>[k,55]))}};
const t=performance.now();
const retried=forkWorldAttempt(opening,options,world);const fork=performance.now()-t;
assert.deepEqual(retried.position,opening.position);
assert.deepEqual(retried.numeric.evolution,opening.numeric.evolution);
assert.equal(failureResult(retried),null);
assert.deepEqual(runtimeOf(retried).history.slice(0,-1),runtimeOf(opening).history);
assert.equal(runtimeOf(retried).history.at(-1).type,'retry');
assert.throws(()=>forkWorldAttempt(opening,{...options,failureId:'forged'},world),{code:'RETRY_UNAUTHORIZED'});
const validationStart=performance.now();const safe=createSave(retried,opening);const validate=performance.now()-validationStart;
const packStart=performance.now();const packed=await packStoredPayload(safe);const pack=performance.now()-packStart;
const portable=JSON.stringify(safe);
const recovered=await restoreOwnedText(()=>portable);assert.deepEqual(recovered,safe);
const input=createSave(world,opening);
const startSplit=performance.now();const split=splitAtOpening(input);const splitMs=performance.now()-startSplit;
let thinOnlyCode=null;
try{await restoreOwnedText(()=>JSON.stringify({...split.envelope,world:split.hot,opening:split.retry}));}
catch(e){thinOnlyCode=e.code??e.name;}
assert.ok(thinOnlyCode,'The official reader must not accept a journal-less v3');
const startJoin=performance.now();const rebuilt=reassembleSplit(split);const rebuildMs=performance.now()-startJoin;
assert.equal(JSON.stringify(rebuilt),JSON.stringify(input));
const startB=performance.now();const retryOnRebuilt=forkWorldAttempt(rebuilt.opening,options,rebuilt.world);const rebuiltForkMs=performance.now()-startB;
assert.deepEqual(retryOnRebuilt,retried);
assert.equal(JSON.stringify(createSave(retryOnRebuilt,rebuilt.opening)),portable);
await writeFile(output,JSON.stringify({pass:true,scope:'official fixture from test/semester-retry.test.js group 3; max 3 simulated ordinary days, never modifies natural fixture; no segmented delta or IndexedDB in this benchmark',
 forkMs:fork,thinOnlyCode,splitMs,rebuildMs,forkAfterFullHydrationMs:rebuiltForkMs,hydratedRetryMatchesOfficialExact:true,verifyDetachMs:validate,formalPackMs:pack,checkpoint:{date:opening.position.date,history:runtimeOf(opening).history.length,
 restoredRevision:runtimeOf(retried).revision},failedDate:world.position.date,bytes:Buffer.byteLength(portable),gzipBytes:packed.pages.reduce((n,b)=>n+b.byteLength,0),
 rejectedForgedFailure:true,retainedPriorHistory:true},null,2)+'\n');
