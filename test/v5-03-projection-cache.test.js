import test from 'node:test';
import assert from 'node:assert/strict';
import {
  READ_PROJECTION_LIMIT,
  SESSION_PROJECTION_LIMIT,
  createSessionProjectionCache,
  projectionCost,
} from '../web/save-reading-session.js';

const tokenA = { careerId: 'c1', attemptId: 'a1', generation: 1, revision: 10 };
const authA = [2, 'gzip', 1000, 'a'.repeat(64), 1];

test('SESSION_PROJECTION_LIMIT is a conservative 6 MiB fraction of READ_PROJECTION_LIMIT', () => {
  assert.equal(SESSION_PROJECTION_LIMIT, 6 * 1024 * 1024);
  assert.ok(SESSION_PROJECTION_LIMIT < READ_PROJECTION_LIMIT);
});

test('createSessionProjectionCache hits for identical owner/slot/token/authority/key', () => {
  const cache = createSessionProjectionCache({ maxEntries: 4 });
  const owner = { id: 1 };
  const ctx = { owner, slot: 1, token: tokenA, authority: authA };
  const payload = { entries: [1, 2, 3] };

  assert.equal(cache.set(ctx, 'events', payload), true);
  assert.equal(cache.size, 1);
  assert.equal(cache.bytes, projectionCost(payload, SESSION_PROJECTION_LIMIT));
  assert.strictEqual(cache.get(ctx, 'events'), payload);
  assert.equal(cache.get(ctx, 'people'), undefined);
});

test('createSessionProjectionCache invalidates on slot, owner, token, or authority change and resets bytes on clear', () => {
  const cache = createSessionProjectionCache({ maxEntries: 4 });
  const owner1 = { id: 1 };
  const owner2 = { id: 2 };
  const ctx1 = { owner: owner1, slot: 1, token: tokenA, authority: authA };

  assert.equal(cache.set(ctx1, 'events', { ok: true }), true);
  assert.equal(cache.size, 1);
  assert.ok(cache.bytes > 0);

  // clear() resets both size and bytes
  cache.clear();
  assert.equal(cache.size, 0);
  assert.equal(cache.bytes, 0);

  // Cross-slot isolation
  assert.equal(cache.set(ctx1, 'events', { ok: true }), true);
  assert.equal(cache.get({ owner: owner1, slot: 2, token: tokenA, authority: authA }, 'events'), undefined);
  assert.equal(cache.size, 0);
  assert.equal(cache.bytes, 0);

  // Owner change (game progression / reload)
  assert.equal(cache.set(ctx1, 'events', { ok: true }), true);
  assert.equal(cache.get({ owner: owner2, slot: 1, token: tokenA, authority: authA }, 'events'), undefined);
  assert.equal(cache.size, 0);
  assert.equal(cache.bytes, 0);

  // Token revision/generation change
  assert.equal(cache.set(ctx1, 'events', { ok: true }), true);
  assert.equal(cache.get({ owner: owner1, slot: 1, token: { ...tokenA, revision: 11 }, authority: authA }, 'events'), undefined);
  assert.equal(cache.size, 0);
  assert.equal(cache.bytes, 0);

  // Authority change
  assert.equal(cache.set(ctx1, 'events', { ok: true }), true);
  assert.equal(cache.get({ owner: owner1, slot: 1, token: tokenA, authority: [2, 'gzip', 1000, 'b'.repeat(64), 1] }, 'events'), undefined);
  assert.equal(cache.size, 0);
  assert.equal(cache.bytes, 0);
});

test('createSessionProjectionCache implements true LRU on get() hit and preserves order on miss', () => {
  const cache = createSessionProjectionCache({ maxEntries: 2 });
  const ctx = { owner: { id: 1 }, slot: 1, token: tokenA, authority: authA };

  cache.set(ctx, 'k1', { v: 1 });
  cache.set(ctx, 'k2', { v: 2 });

  // Miss does not alter LRU order
  assert.equal(cache.get(ctx, 'missing'), undefined);

  // Hit on k1 promotes k1 to most-recently-used; k2 becomes LRU
  assert.deepEqual(cache.get(ctx, 'k1'), { v: 1 });

  // Adding k3 should evict k2 (not k1)
  cache.set(ctx, 'k3', { v: 3 });

  assert.equal(cache.size, 2);
  assert.deepEqual(cache.get(ctx, 'k1'), { v: 1 });
  assert.equal(cache.get(ctx, 'k2'), undefined);
  assert.deepEqual(cache.get(ctx, 'k3'), { v: 3 });
});

test('createSessionProjectionCache evicts LRU entries on maxBytes overflow and updates bytes on overwrite', () => {
  const itemA = { text: 'A'.repeat(100) };
  const itemB = { text: 'B'.repeat(100) };
  const itemC = { text: 'C'.repeat(100) };
  const costA = projectionCost(itemA, 10_000);
  const costB = projectionCost(itemB, 10_000);
  const costC = projectionCost(itemC, 10_000);

  // Budget fits 2 items, not 3
  const cache = createSessionProjectionCache({ maxEntries: 12, maxBytes: costA + costB });
  const ctx = { owner: { id: 1 }, slot: 1, token: tokenA, authority: authA };

  assert.equal(cache.set(ctx, 'a', itemA), true);
  assert.equal(cache.set(ctx, 'b', itemB), true);
  assert.equal(cache.bytes, costA + costB);

  // Touch 'a' so 'b' becomes LRU
  assert.strictEqual(cache.get(ctx, 'a'), itemA);

  // Inserting 'c' evicts 'b' by byte budget
  assert.equal(cache.set(ctx, 'c', itemC), true);
  assert.equal(cache.get(ctx, 'b'), undefined);
  assert.strictEqual(cache.get(ctx, 'a'), itemA);
  assert.strictEqual(cache.get(ctx, 'c'), itemC);
  assert.equal(cache.bytes, costA + costC);

  // Overwriting 'a' with smaller payload updates bytes accurately
  const smallA = { text: 'x' };
  const costSmallA = projectionCost(smallA, 10_000);
  assert.equal(cache.set(ctx, 'a', smallA), true);
  assert.equal(cache.bytes, costSmallA + costC);
});

test('createSessionProjectionCache skips oversized or un-estimable values without corrupting existing entries', () => {
  const small = { ok: true };
  const smallCost = projectionCost(small, 10_000);
  const cache = createSessionProjectionCache({ maxEntries: 12, maxBytes: smallCost + 50 });
  const ctx = { owner: { id: 1 }, slot: 1, token: tokenA, authority: authA };

  assert.equal(cache.set(ctx, 'keep', small), true);
  assert.equal(cache.size, 1);
  assert.equal(cache.bytes, smallCost);

  // Oversized single item is rejected and does not evict 'keep'
  const oversized = { text: 'Z'.repeat(500) };
  assert.equal(cache.set(ctx, 'too-big', oversized), false);
  assert.equal(cache.size, 1);
  assert.equal(cache.bytes, smallCost);
  assert.strictEqual(cache.get(ctx, 'keep'), small);

  // Un-estimable exotic type (Map / class instance) is safely skipped
  assert.equal(cache.set(ctx, 'map', new Map([['a', 1]])), false);
  class Custom {}
  assert.equal(cache.set(ctx, 'custom', new Custom()), false);
  assert.equal(cache.size, 1);
  assert.strictEqual(cache.get(ctx, 'keep'), small);
});

test('createSessionProjectionCache handles shared/cyclic graphs and stops bounded traversal without extra cloning', () => {
  const shared = { label: 'shared' };
  const cyclic = { left: shared, right: shared };
  cyclic.self = cyclic;

  const cache = createSessionProjectionCache({ maxEntries: 4, maxBytes: 4096 });
  const ctx = { owner: { id: 1 }, slot: 1, token: tokenA, authority: authA };

  assert.equal(cache.set(ctx, 'cyclic', cyclic), true);
  assert.strictEqual(cache.get(ctx, 'cyclic'), cyclic);
  assert.ok(cache.bytes > 0 && cache.bytes <= 4096);

  // Deep/wide array exceeding tight budget stops early and returns false
  const tight = createSessionProjectionCache({ maxEntries: 4, maxBytes: 512 });
  const huge = { rows: Array.from({ length: 500 }, (_, i) => ({ i })) };
  assert.equal(tight.set(ctx, 'huge', huge), false);
  assert.equal(tight.size, 0);
  assert.equal(tight.bytes, 0);
});
