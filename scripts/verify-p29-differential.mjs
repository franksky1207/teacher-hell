/** Compare two actual same-seed authoritative V3 runs, mapping only P29 insertion-related IDs and row orders. */
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {restoreSave} from '../src/storage/format.js';
import {equivalent} from '../test/support/student-appearance-equivalent.js';
const [baseline,candidate]=process.argv.slice(2);
assert.ok(baseline&&candidate,'Usage: node scripts/verify-p29-differential.mjs baseline-save candidate-save');
const a=restoreSave(readFileSync(baseline,'utf8')),b=restoreSave(readFileSync(candidate,'utf8'));
assert.deepEqual(a.world.identity,b.world.identity);
equivalent(a.world,b.world);
console.log(JSON.stringify({baseline,candidate,position:a.world.position,formalRngEqual:true,allNonP29FieldsAndReceiptSemanticsEqual:true,
 baselineRevision:a.world.extensions['teacher-hell/world'].revision,candidateRevision:b.world.extensions['teacher-hell/world'].revision}));
