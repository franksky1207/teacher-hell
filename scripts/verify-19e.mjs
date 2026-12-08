/** 19-E milestone verifier. Runs real transaction tests; the corpus pass only
 * verifies the pinned source/typed outcome inputs, not the 19-F life-cycle. */
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {TG_CAREER_CATALOG} from '../src/runtime/tg-career-catalog.js';
import {loadTgCareerResultSource} from '../src/runtime/tg-career-result.js';

const run=spawnSync(process.execPath,['--test','test/tg-career-result.test.js','test/tg-career-settlement.test.js','test/tg-career-avg.test.js',
 'test/presentation.test.js','test/teacher-personal-opening.test.js','test/p-career-state.test.js',
 'test/p-career-view.test.js','test/panel-settlement.test.js','test/storage.test.js'],{stdio:'inherit'});
if(run.error)throw run.error;
assert.equal(run.status,0,'19-E targeted source, opening, P receipts and storage tests');
const checked={T:0,G:0};
for(const row of TG_CAREER_CATALOG){
 await loadTgCareerResultSource({storyId:row.id,type:row.type,sourceSha256:row.sha256},readFile);
 checked[row.type]++;
}
assert.deepEqual(checked,{T:648,G:1752});
console.log('PASS 19-E milestone: T648 / G1752 SHA and outcome input contracts. Representative formal transactions only; 19-F full integration is not certified by this check.');
