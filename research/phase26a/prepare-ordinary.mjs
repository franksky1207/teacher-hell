/** Analysis only: prepare one legal school-slot command from an existing short v3.
 * Usage: node prepare-ordinary.mjs <checkout> <short-v3-path> <temporary-output-dir>
 * Writes private, disposable harness inputs; do not commit them. */
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';

const [root,input,out]=process.argv.slice(2);
assert.ok(root&&input&&out&&input!==out);
const use=p=>import(pathToFileURL(resolve(root,p)).href);
const {restoreSave,createSave,encodeSave}=await use('src/storage/format.js');
const {prepareWorldOperation}=await use('src/runtime/transactions.js');
const {progressionContext,planProgression}=await use('src/runtime/progression.js');
const {tgCurrentCareerReservation,tgCareerStatus}=await use('src/runtime/tg-career-state.js');
const {createId}=await use('src/contracts/foundation.js');
const {sourceFor}=await use('simulation/phase21d-source.mjs');
const sha=x=>createHash('sha256').update(x).digest('hex');
const original=await readFile(input,'utf8'), initial=restoreSave(original);
assert.equal(initial.version,3);
assert.ok(!initial.postGraduation&&Buffer.byteLength(original)<5_000_000);
let world=initial.world, measured,resolved=[];
const date=world.position.date;
for(let i=0;i<8;i++){
 const c=progressionContext(world,{enablePCareer:true,enableTGCareer:true,enableP6:true});
 assert.equal(c.position.date,date);
 if(c.tg?.blocked){
  const r=tgCurrentCareerReservation(world), status=tgCareerStatus(world,r);
  const {source,claims}=await sourceFor(r);
  const o=!status.started?{type:'tg-career-start',storyId:r.storyId}:
   !status.confirmed?{type:'tg-career-confirm',storyId:r.storyId,optionId:'A',pages:claims('opening',r)}:
   {type:'tg-career-finish',storyId:r.storyId,pages:claims(status.confirmed.resultId,r)};
  const request={id:createId('operation',[c.identity.attemptId,'perf26-single-slot-prep',String(c.revision)]),
   actorId:c.identity.playerId,attemptId:c.identity.attemptId,expectedRevision:c.revision,calendarContext:{kind:'formal-event'},preconditions:[],operations:[o]};
  world=prepareWorldOperation(world,request,{tgSource:source}).world;
  resolved.push(o.type);
  continue;
 }
 const step=planProgression(c);
 assert.ok(step.request,'Short prefix runner needs a legal projected command');
 if(step.request.operations.some(o=>['school-action','finish-slot'].includes(o.type))){measured=step.request;break;}
 world=prepareWorldOperation(world,step.request).world;resolved.push(...step.request.operations.map(o=>o.type));
}
assert.ok(measured,'No legal ordinary slot command within bounded setup');
const candidate=encodeSave(createSave(world,initial.opening));
const preview=prepareWorldOperation(world,measured);
await mkdir(out,{recursive:true,mode:0o700});
await writeFile(resolve(out,'prepared.json'),candidate,{mode:0o600});
await writeFile(resolve(out,'request.json'),JSON.stringify(measured),{mode:0o600});
await writeFile(resolve(out,'source-receipt.json'),JSON.stringify({
 originalBytes:Buffer.byteLength(original),originalSha256:sha(original),scope:'prepared from immutable genuine Phase 25 short prefix, not the natural-completion sample',setupOperations:resolved,
 operationalDate:date,slotId:world.position.slotId,outputSlot:preview.world.position.slotId,
 operationTypes:measured.operations.map(o=>o.type),revisionBefore:measured.expectedRevision,revisionAfter:preview.receipt.revision,
 preparedBytes:Buffer.byteLength(candidate),preparedSha256:sha(candidate)
},null,2)+'\n');
