import test from 'node:test';
import assert from 'node:assert/strict';
import { createSessionProjectionCache } from '../web/save-reading-session.js';

const tokenA = { careerId: 'c1', attemptId: 'a1', generation: 1, revision: 10 };
const authA = [2, 'gzip', 1000, 'a'.repeat(64), 1];

test('createSessionProjectionCache hits for identical owner/slot/token/authority/key', () => {
  const cache = createSessionProjectionCache({ maxEntries: 4 });
  const owner = { id: 1 };
  const ctx = { owner, slot: 1, token: tokenA, authority: authA };
  const payload = { entries: [1, 2, 3] };

  cache.set(ctx, 'events', payload);
  assert.equal(cache.size, 1);
  assert.strictEqual(cache.get(ctx, 'events'), payload);
  assert.equal(cache.get(ctx, 'people'), undefined);
});

test('createSessionProjectionCache invalidates on slot, owner, token, or authority change', () => {
  const cache = createSessionProjectionCache({ maxEntries: 4 });
  const owner1 = { id: 1 };
  const owner2 = { id: 2 };
  const ctx1 = { owner: owner1, slot: 1, token: tokenA, authority: authA };

  cache.set(ctx1, 'events', { ok: true });
  assert.equal(cache.size, 1);

  // Cross-slot isolation
  assert.equal(cache.get({ owner: owner1, slot: 2, token: tokenA, authority: authA }, 'events'), undefined);
  assert.equal(cache.size, 0);

  // Owner change (game progression / reload)
  cache.set(ctx1, 'events', { ok: true });
  assert.equal(cache.get({ owner: owner2, slot: 1, token: tokenA, authority: authA }, 'events'), undefined);
  assert.equal(cache.size, 0);

  // Token revision/generation change
  cache.set(ctx1, 'events', { ok: true });
  assert.equal(cache.get({ owner: owner1, slot: 1, token: { ...tokenA, revision: 11 }, authority: authA }, 'events'), undefined);
  assert.equal(cache.size, 0);

  // Authority change
  cache.set(ctx1, 'events', { ok: true });
  assert.equal(cache.get({ owner: owner1, slot: 1, token: tokenA, authority: [2, 'gzip', 1000, 'b'.repeat(64), 1] }, 'events'), undefined);
  assert.equal(cache.size, 0);
});

test('createSessionProjectionCache evicts oldest entry when exceeding maxEntries', () => {
  const cache = createSessionProjectionCache({ maxEntries: 2 });
  const ctx = { owner: { id: 1 }, slot: 1, token: tokenA, authority: authA };

  cache.set(ctx, 'k1', 1);
  cache.set(ctx, 'k2', 2);
  cache.set(ctx, 'k3', 3);

  assert.equal(cache.size, 2);
  assert.equal(cache.get(ctx, 'k1'), undefined);
  assert.equal(cache.get(ctx, 'k2'), 2);
  assert.equal(cache.get(ctx, 'k3'), 3);
});
