#!/usr/bin/env bash
# Run from the repository root at the audited SHA. Original failures intentionally
# remain failing. No writes to production code, test assertions, store, or Git.
# Captures exit codes without aborting at the first known failure.
set -u
out="${1:-$(mktemp -d)}"; mkdir -p "$out"; echo "Evidence: $out"
run(){ name="$1"; shift; "$@" >"$out/$name.tap" 2>&1; printf '%s\n' "$?" >"$out/$name.exit"; }
run annual node --test --test-reporter=tap --test-name-pattern='real choices in the same admitted story|final examination day|real summer opening' test/annual.test.js
run rescue node --test --test-reporter=tap --test-name-pattern='supply reveal protects' test/notebook-rescue.test.js
run shell node --test --test-reporter=tap test/story-shell.test.js
run branch node --test --test-reporter=tap --test-name-pattern='two complete branches' test/story.test.js
# Run both cases together because the original shares a cached physical world.
run failure node --test --test-reporter=tap --test-name-pattern='ordinary pressure|actual support' test/failure.test.js
run behavior node --test --test-reporter=tap test/story-controller.test.js test/story-view.test.js test/save-worker-request.test.js test/save-write-reconcile.test.js test/storage.test.js test/tg-career-settlement.test.js
run four-state node --test --test-reporter=tap --test-name-pattern='actual state-zero T/G failure' test/phase21d-formal-balance.test.js
