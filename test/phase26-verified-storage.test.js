import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {eventWorld} from './support/event-fixtures.js';
import {createSave,encodeSave,restoreSave} from '../src/storage/format.js';
import {prepareVerifiedImport,consumeVerifiedImport,prepareVerifiedCommit} from '../src/storage/verified-import.js';
import {blobFromRestoredSave} from '../web/save-export-blob.js';

test('verified import owns validated bytes, projects detached review, and consumes once',async()=>{
 const original=createSave(eventWorld(2));
 const text=encodeSave(original);
 const bytes=new Blob([text]);
 const {capsule,sourceSha256,incoming}=await prepareVerifiedImport(bytes);
 assert.equal(sourceSha256,createHash('sha256').update(text).digest('hex'));
 assert.deepEqual(Object.keys(capsule),[]);
 assert.equal(structuredClone(capsule)===capsule,false);
 assert.throws(()=>consumeVerifiedImport(structuredClone(capsule)),{code:'IMPORT'});
 incoming.identity.careerId='detached';
 assert.deepEqual(consumeVerifiedImport(capsule),original);
 assert.throws(()=>consumeVerifiedImport(capsule),{code:'IMPORT'});
 const bad=structuredClone(original);bad.version=4;
 await assert.rejects(prepareVerifiedImport(new Blob([JSON.stringify(bad)])),{code:'VERSION'});
});

test('same-transaction capability detaches live proposal and rejects an invalid one',()=>{
 const w=eventWorld(3),capsule=prepareVerifiedCommit(w,null),id=w.identity.careerId;
 w.identity.careerId='not-owner';
 assert.equal(consumeVerifiedImport(capsule).world.identity.careerId,id);
 assert.throws(()=>prepareVerifiedCommit({},null));
});

test('browser Blob output matches the formal canonical encoding and preserves Unicode chunk boundaries',async()=>{
 const normal=restoreSave(encodeSave(createSave(eventWorld(4))));
 assert.equal(await blobFromRestoredSave(normal).text(),encodeSave(normal));
 const long={a:'a'.repeat(262142)+'𠀀😀漢字'};
 assert.equal(await blobFromRestoredSave(long).text(),JSON.stringify(long));
});
