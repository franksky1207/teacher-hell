import test from 'node:test';
import assert from 'node:assert/strict';
import { createMaterializedStorage } from '../src/storage/materialized.js';
import { createSave } from '../src/storage/format.js';
import { annualOpening } from './support/annual-scenario.js';

// Minimal faithful IndexedDB mock enforcing transaction auto-commit when 0 requests are pending.
function createStrictFakeIDB() {
  const dbs = new Map();
  if (!globalThis.IDBKeyRange) {
    globalThis.IDBKeyRange = {
      lowerBound: (lower, lowerOpen = false) => ({ lower, lowerOpen }),
    };
  }
  return {
    _rawStore(name, storeName) { return dbs.get(name)?.get(storeName); },
    open(name) {
      const req = { onupgradeneeded: null, onsuccess: null, onerror: null, onblocked: null, result: null };
      queueMicrotask(() => {
        const isNew = !dbs.has(name);
        if (isNew) dbs.set(name, new Map());
        const stores = dbs.get(name);
        const db = {
          createObjectStore(s) { stores.set(s, new Map()); },
          close() {},
          onversionchange: null,
          transaction(storeNames, mode) {
            let pending = 0, active = true, aborted = false, scheduledFinish = false;
            const tx = {
              oncomplete: null, onabort: null, onerror: null, error: null,
              abort() {
                if (!active || aborted) return;
                aborted = true; active = false;
                queueMicrotask(() => tx.onabort?.());
              },
              objectStore(sName) {
                const store = stores.get(sName);
                const run = (fn) => {
                  if (!active || aborted) throw new Error('TransactionInactiveError');
                  pending++;
                  const r = { onsuccess: null, onerror: null, result: undefined, error: null };
                  setTimeout(() => {
                    pending--;
                    if (aborted) return;
                    try {
                      r.result = fn();
                      r.onsuccess?.();
                    } catch (e) {
                      r.error = e;
                      r.onerror?.();
                      tx.abort();
                    }
                    if (!aborted && pending === 0 && !scheduledFinish) {
                      scheduledFinish = true;
                      queueMicrotask(() => {
                        if (!aborted && pending === 0) {
                          active = false;
                          tx.oncomplete?.();
                        } else {
                          scheduledFinish = false;
                        }
                      });
                    }
                  }, 0);
                  return r;
                };
                return {
                  get: key => run(() => structuredClone(store.get(key))),
                  put: (val, key) => run(() => { if (mode === 'readonly') throw new Error('ReadOnlyError'); store.set(key, structuredClone(val)); }),
                  delete: key => run(() => { if (mode === 'readonly') throw new Error('ReadOnlyError'); store.delete(key); }),
                  clear: () => run(() => { if (mode === 'readonly') throw new Error('ReadOnlyError'); store.clear(); }),
                  getAllKeys: (range, count) => run(() => {
                    const keys = [...store.keys()].sort();
                    const filtered = range ? keys.filter(k => range.lowerOpen ? k > range.lower : k >= range.lower) : keys;
                    return count !== undefined ? filtered.slice(0, count) : filtered;
                  }),
                  getAll: (range, count) => run(() => {
                    const keys = [...store.keys()].sort();
                    const filtered = range ? keys.filter(k => range.lowerOpen ? k > range.lower : k >= range.lower) : keys;
                    const sliced = count !== undefined ? filtered.slice(0, count) : filtered;
                    return sliced.map(k => structuredClone(store.get(k)));
                  }),
                };
              },
            };
            return tx;
          },
        };
        req.result = db;
        if (isNew) req.onupgradeneeded?.();
        req.onsuccess?.();
      });
      return req;
    },
  };
}

function makeValidSave() {
  let opening;
  const world = annualOpening({ difficulty: 'normal', events: false, onOpening: value => opening = value });
  return createSave(world, opening);
}

test('Scenario A: slow SHA-256 + fast IDB enforces bounded backpressure (<=2 pending batches) and keeps TX alive', async () => {
  const factory = createStrictFakeIDB();
  const stats = { maxInFlight: 0, maxPendingBatches: 0, maxPendingFragments: 0, maxPendingBytes: 0, states: 0 };
  const batchSize = 64; // 271 fragments -> 5 batches (64*4 + 15)
  const storage = createMaterializedStorage({
    factory,
    namespace: 'test',
    testId: 'v5-09-backpressure',
    registerWorld: () => {},
    faults: {
      exportReadBatch: batchSize,
      onExportSnapshotState(s) {
        stats.states++;
        stats.maxInFlight = Math.max(stats.maxInFlight, s.inFlightReadBatches);
        stats.maxPendingBatches = Math.max(stats.maxPendingBatches, s.pendingVerifyBatches);
        stats.maxPendingFragments = Math.max(stats.maxPendingFragments, s.pendingFragments);
        stats.maxPendingBytes = Math.max(stats.maxPendingBytes, s.pendingBytes);
      },
    },
  });

  const save = makeValidSave();
  await storage.write(1, save, null);
  const totalFragments = factory._rawStore('teacher-hell:test:v5-09-backpressure:v1:slot1', 'pages').size;
  assert.equal(totalFragments, 271);

  const origDigest = globalThis.crypto.subtle.digest.bind(globalThis.crypto.subtle);
  let digestCalls = 0;
  globalThis.crypto.subtle.digest = async (alg, data) => {
    digestCalls++;
    if (digestCalls % 32 === 1) await new Promise(r => setTimeout(r, 8));
    return origDigest(alg, data);
  };
  try {
    const read = await storage.read(1, { readView: true, exportRead: true });
    assert.deepEqual(read.payload, save);
    assert.equal(digestCalls, totalFragments);
    assert.equal(stats.maxInFlight, 1, 'At most 1 in-flight IDB batch read');
    assert.ok(stats.maxPendingBatches <= 2, `Expected <= 2 pending verify batches, got ${stats.maxPendingBatches}`);
    assert.ok(stats.maxPendingFragments <= batchSize * 2, `Expected <= ${batchSize * 2} pending fragments, got ${stats.maxPendingFragments}`);
    assert.ok(stats.maxPendingBytes > 0);
  } finally {
    globalThis.crypto.subtle.digest = origDigest;
    await storage.close();
  }
});

test('Scenario B: corrupted hash, missing fragment, or key mismatch during pipelined export fails with CORRUPT', async () => {
  for (const mode of ['bad-hash', 'missing-row', 'bad-key']) {
    const factory = createStrictFakeIDB();
    const storage = createMaterializedStorage({
      factory,
      namespace: 'test',
      testId: 'v5-09-' + mode,
      registerWorld: () => {},
      faults: { exportReadBatch: 64 },
    });
    const save = makeValidSave();
    await storage.write(1, save, null);

    const pages = factory._rawStore('teacher-hell:test:v5-09-' + mode + ':v1:slot1', 'pages');
    const targetKey = [...pages.keys()].sort()[100]; // in batch 2
    if (mode === 'bad-hash') {
      const row = pages.get(targetKey);
      row.hash = '0'.repeat(64);
    } else if (mode === 'missing-row') {
      pages.delete(targetKey);
    } else if (mode === 'bad-key') {
      const row = pages.get(targetKey);
      row.key = row.key + '-tampered';
    }

    await assert.rejects(storage.read(1, { readView: true, exportRead: true }), { code: 'CORRUPT' });
    await storage.close();
  }
});

test('Scenario C & D: transaction abort rejects cleanly and boundary batch counts (0, exact 1 batch, 1 batch + 1) succeed', async () => {
  const factory = createStrictFakeIDB();
  const save = makeValidSave();

  for (const batchSize of [271, 270, 512]) {
    const storage = createMaterializedStorage({
      factory,
      namespace: 'test',
      testId: 'v5-09-bounds-' + batchSize,
      registerWorld: () => {},
      faults: { exportReadBatch: batchSize },
    });
    const empty = await storage.read(1, { readView: true, exportRead: true });
    assert.deepEqual(empty, { payload: null, token: null });

    await storage.write(1, save, null);
    const read = await storage.read(1, { readView: true, exportRead: true });
    assert.deepEqual(read.payload, save);
    await storage.close();
  }

  // Scenario C: abort during digest
  const abortStorage = createMaterializedStorage({
    factory,
    namespace: 'test',
    testId: 'v5-09-abort',
    registerWorld: () => {},
    faults: { exportReadBatch: 64 },
  });
  await abortStorage.write(1, save, null);
  const origDigest = globalThis.crypto.subtle.digest.bind(globalThis.crypto.subtle);
  globalThis.crypto.subtle.digest = async () => { throw new Error('Simulated WebCrypto abort'); };
  try {
    await assert.rejects(abortStorage.read(1, { readView: true, exportRead: true }), /Simulated WebCrypto abort|ABORT/);
  } finally {
    globalThis.crypto.subtle.digest = origDigest;
    await abortStorage.close();
  }
});
