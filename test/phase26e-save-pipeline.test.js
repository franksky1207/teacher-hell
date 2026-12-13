import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {eventWorld} from './support/event-fixtures.js';
import {createSave,encodeSave,restoreSave,restoreOwnedText} from '../src/storage/format.js';
import {SAVE_TEXT_CHUNK,portableSaveChunks,largeSave} from '../src/storage/save-json-chunks.js';
import {prepareVerifiedImport,consumeVerifiedImport} from '../src/storage/verified-import.js';
import {blobFromRestoredSave} from '../web/save-export-blob.js';
import {requireDurablyValidatedWorld} from '../src/storage/indexeddb.js';

test('bounded encoding preserves JSON property order, array contents, and astral Unicode bytes',async()=>{
 // Synthetic encoding-only structure, not a natural or accepted v3 record.
 const records=Array.from({length:4100},(_,i)=>({i,t:'𠀀😀漢字'.repeat(i%21),nested:{'9':72,b:['😀',null,1e50]},c:i%4?null:'\\\n'}));
 records[1].t+='🌞'.repeat(131088);
 const envelope={kind:'teacher-hell-save',version:3,world:{extensions:{'teacher-hell/world':{history:records,commits:records.slice(0,108)}}},opening:null};
 assert.equal(largeSave(envelope),true);
 const expected=JSON.stringify(envelope),parts=[...portableSaveChunks(envelope)];
 assert.equal(parts.join(''),expected);
 assert.ok(parts.every(p=>p.length<=SAVE_TEXT_CHUNK));
 assert.deepEqual(Buffer.concat(parts.map(p=>Buffer.from(p,'utf8'))),Buffer.from(expected,'utf8'));
 assert.equal(await blobFromRestoredSave(envelope).text(),expected);
});
test('byte-bound owned reader and Blob import preserve the ordinary v3 strict boundary',async()=>{
 const original=encodeSave(createSave(eventWorld(9)));
 const restored=await restoreOwnedText(()=>Promise.resolve(original));
 assert.deepEqual(restored,restoreSave(original));
 assert.throws(()=>requireDurablyValidatedWorld(restored.world),{code:'UNVERIFIED_VIEW'});
 const bom=new Blob(['\uFEFF',original]);const staged=await prepareVerifiedImport(bom);
 assert.equal(staged.sourceSha256,createHash('sha256').update(Buffer.from(await bom.arrayBuffer())).digest('hex'));
 assert.equal(encodeSave(consumeVerifiedImport(staged.capsule)),original);
 const corrupt=original.replace('"version":3','"version":4');
 await assert.rejects(restoreOwnedText(()=>corrupt),{code:'VERSION'});
 await assert.rejects(prepareVerifiedImport(new Blob([corrupt])),{code:'VERSION'});
 await assert.rejects(restoreOwnedText(()=>'{broken'),SyntaxError);
});
