/** Real frozen archive against unchanged session guards. Never writes a slot. */
import assert from 'node:assert/strict';
import {createReadStream} from 'node:fs';
import {readFile,stat,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {restoreOwnedText,saveToken} from '../../../src/storage/format.js';
import {createStoredSession} from '../../../src/storage/session.js';
import {createId} from '../../../src/contracts/foundation.js';

const [path,out]=process.argv.slice(2);
const sha='2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41';
async function fileHash(){const digest=createHash('sha256');for await(const chunk of createReadStream(path))digest.update(chunk);return digest.digest('hex');}
assert.equal((await stat(path)).size,223196151);
assert.equal(await fileHash(),sha);
const started=performance.now();
const payload=await restoreOwnedText(()=>readFile(path,'utf8'));
const token=saveToken({payload,generation:1});
assert.equal(token.revision,18701);assert.equal(payload.postGraduation.stage,'sealed');
const {careerId,attemptId,playerId}=payload.world.identity;
let writes=0;const forbidWrite=()=>{writes++;throw Error('unexpected write');};
const session=await createStoredSession({read:async()=>({payload,token}),inspect:async()=>({token}),
 write:forbidWrite,writeVerified:forbidWrite},1);
const errors={};
async function prohibited(name,operation){
 await assert.rejects(operation,e=>{errors[name]=e.code;return e.code==='CAREER_COMPLETE';});
}
await prohibited('captureOpening',()=>session.captureOpening());
await prohibited('retry',()=>session.retry({}));
await prohibited('advance',()=>session.execute({id:createId('operation',[careerId,'g303-archived-guard']),attemptId,
 expectedRevision:token.revision,actorId:playerId,preconditions:[],operations:[{type:'advance-time'}]},{expectedToken:token}));
assert.equal(writes,0);assert.deepEqual(session.token(),token);
const shaAfter=await fileHash();assert.equal(shaAfter,sha);
await writeFile(out,JSON.stringify({revision:token.revision,openingPresent:!!payload.opening,stage:payload.postGraduation.stage,
 errors,writes,shaAfter,elapsedMs:Math.round(performance.now()-started),maxRSSKiB:process.resourceUsage().maxRSS,
 node:process.version},null,2)+'\n');
