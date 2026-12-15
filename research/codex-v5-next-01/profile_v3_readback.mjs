import fs from 'node:fs';
import zlib from 'node:zlib';
import { performance } from 'node:perf_hooks';
import { restoreOwnedText, saveToken } from '../../src/storage/format.js';
import { validateWorldState } from '../../src/runtime/model.js';

const gzPath = 'test/fixtures/teacher-hell-natural-complete-seed25025-r18701.v3.json.gz';
const t0 = performance.now();
const gzBuf = fs.readFileSync(gzPath);
const rawText = zlib.gunzipSync(gzBuf).toString('utf8');
const tGunzip = performance.now();

const parsed = JSON.parse(rawText);
const tParse = performance.now();

// Measure world vs opening validateWorldState separately on cloned objects?
// No, we can time validateWorldState(world) and validateWorldState(opening) directly on parsed!
const wClone = structuredClone(parsed.world);
const tCloneW = performance.now();
validateWorldState(wClone);
const tValWorld = performance.now();

const oClone = structuredClone(parsed.opening);
const tCloneO = performance.now();
validateWorldState(oClone);
const tValOpening = performance.now();

// Measure full restoreOwnedText (readOnly)
const tRestore0 = performance.now();
const payload = await restoreOwnedText(() => rawText, {
  transactionSource: false,
  retainAcademic: 'readOnly',
});
const tRestore1 = performance.now();
const tok = saveToken({ generation: 18701, payload });
const tTok = performance.now();

const totalRestore = tRestore1 - tRestore0;
const parseMs = tParse - tGunzip;
const valWorldMs = tValWorld - tCloneW;
const valOpeningMs = tValOpening - tCloneO;
const pairAndOtherMs = Math.max(0, totalRestore - parseMs - valWorldMs - valOpeningMs);

console.log(JSON.stringify({
  node_version: process.version,
  gz_bytes: gzBuf.length,
  raw_utf8_bytes: Buffer.byteLength(rawText, 'utf8'),
  history_len: payload.world.extensions['teacher-hell/world'].history.length,
  commits_len: payload.world.extensions['teacher-hell/world'].commits.length,
  opening_history_len: payload.opening.extensions['teacher-hell/world'].history.length,
  opening_commits_len: payload.opening.extensions['teacher-hell/world'].commits.length,
  timings_ms: {
    gunzip_utf8_ms: +(tGunzip - t0).toFixed(2),
    json_parse_ms: +parseMs.toFixed(2),
    validate_world_ms: +valWorldMs.toFixed(2),
    validate_opening_ms: +valOpeningMs.toFixed(2),
    pair_and_envelope_ms: +pairAndOtherMs.toFixed(2),
    restore_owned_text_readonly_ms: +totalRestore.toFixed(2),
    save_token_ms: +(tTok - tRestore1).toFixed(2),
  },
  token: tok,
}, null, 2));
