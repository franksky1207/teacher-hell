import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { installPlayerNavigationWorker } from '../web/player-download-ui.js';

test('installPlayerNavigationWorker awaits update and activation for preview/root registration', async () => {
  const prevNav = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const prevFetch = globalThis.fetch;
  let updated = false;
  let activated = false;
  const listeners = new Set();
  const installingWorker = {
    state: 'installing',
    addEventListener(type, fn) { if (type === 'statechange') listeners.add(fn); },
    removeEventListener(type, fn) { if (type === 'statechange') listeners.delete(fn); },
  };
  const reg = {
    installing: installingWorker,
    waiting: null,
    active: null,
    async update() {
      updated = true;
      setTimeout(() => {
        installingWorker.state = 'activated';
        activated = true;
        for (const fn of [...listeners]) fn();
      }, 10);
    },
  };
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      serviceWorker: {
        async register() { return reg; },
      },
    },
  });
  try {
    await installPlayerNavigationWorker({ releaseId: 'a'.repeat(64) }, new URL('http://127.0.0.1/teacher-hell/'), false);
    assert.equal(updated, true);
    assert.equal(activated, true);
  } finally {
    if (prevNav) Object.defineProperty(globalThis, 'navigator', prevNav);
    else delete globalThis.navigator;
    globalThis.fetch = prevFetch;
  }
});

test('player-download-ui resolves live non-redundant controller before pin-player-release', async () => {
  const src = await readFile(new URL('../web/player-download-ui.js', import.meta.url), 'utf8');
  assert.match(src, /sw\.controller\.state\s*===\s*'redundant'/);
  assert.doesNotMatch(src, /workerRequest\(worker,\s*\{type:\s*'pin-player-release'/);
  assert.match(src, /workerRequest\(await control\(\),\s*\{type:\s*'pin-player-release'/);
});
