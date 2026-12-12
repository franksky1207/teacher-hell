import test from 'node:test';
import assert from 'node:assert/strict';
import {createCandidate} from '../src/player/creation.js';
import {createCareerOpening} from '../src/runtime/opening.js';
import {createId} from '../src/contracts/foundation.js';
import {academicAt} from './support/senior-academic.js';
import {nextProgression} from '../src/runtime/progression.js';
import {pendingPanelSettlement} from '../src/runtime/panel-settlement.js';
import {prepareWorldOperation} from '../src/runtime/transactions.js';
import {createSave,restoreSave,encodeSave} from '../src/storage/format.js';
import {deriveWorldPanel} from '../src/social/reputation.js';
import {visiblePanelChanges} from '../src/player/panel-display.js';

const runtime=w=>w.extensions['teacher-hell/world'];
const request=(w,op,id)=>({id:createId('operation',[id]),attemptId:w.identity.attemptId,actorId:w.identity.playerId,
 expectedRevision:runtime(w).revision,preconditions:[],calendarContext:{kind:'routine'},operations:[op]});
const open=()=>createCareerOpening({candidate:createCandidate({seed:74,playerId:'teacher',schoolId:'school'}),
 seed:75,taipeiDate:'2026-11-06',difficulty:'normal',subject:'國文',careerKey:'19E-school-panel'});

test('ordinary activity with a visible change saves a single read-only display receipt and retains it through reload',()=>{
 const initial=open(),opened=prepareWorldOperation(initial,nextProgression(initial).request).world;
 assert.equal(pendingPanelSettlement(opened),null);
 const a=academicAt(opened,'2026-07-25','morning'),q=request(a,{type:'school-action',activity:'rest'},'school-panel-probe');
 const committed=prepareWorldOperation(a,q);
 const panel=pendingPanelSettlement(committed.world);
 assert.ok(panel?.changes.length);
 const projection=w=>deriveWorldPanel(w.numeric.evolution.world);
 assert.deepEqual(panel.changes,visiblePanelChanges(projection(a),projection(committed.world)));
 assert.deepEqual(pendingPanelSettlement(restoreSave(encodeSave(createSave(committed.world,initial))).world),panel);
 const ack=request(committed.world,{type:'panel-settlement-read',receiptId:panel.receiptId},'school-panel-read');
 const after=prepareWorldOperation(committed.world,ack);
 assert.equal(pendingPanelSettlement(after.world),null);
 assert.deepEqual(after.world.position,committed.world.position);
 assert.deepEqual(after.world.random,committed.world.random);
 assert.deepEqual(after.world.numeric,committed.world.numeric);
 assert.equal(prepareWorldOperation(after.world,ack).duplicate,true);
 assert.equal(pendingPanelSettlement(restoreSave(encodeSave(createSave(after.world,initial))).world),null);
});

test('ordinary activity without a visible difference advances and persists without a notice',()=>{
 const initial=open(),opened=prepareWorldOperation(initial,nextProgression(initial).request).world;
 const done=prepareWorldOperation(opened,nextProgression(opened).request);
 assert.notDeepEqual(done.world.position,opened.position);
 assert.equal(pendingPanelSettlement(done.world),null);
 assert.deepEqual(restoreSave(encodeSave(createSave(done.world,initial))).world.position,done.world.position);
});
