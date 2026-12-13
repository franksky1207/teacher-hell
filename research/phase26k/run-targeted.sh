#!/bin/sh
set -eu
exec node --test --test-concurrency=1 test/phase26k-opening-proof.test.js \
 test/phase26i-transaction-source.test.js test/phase26j-academic-continuation.test.js \
 test/phase26-verified-storage.test.js test/phase26e-save-pipeline.test.js test/phase26e-cold-validation.test.js \
 test/phase26f-reading-session.test.js test/runtime.test.js test/phase20-c-transaction.test.js \
 test/save-worker-request.test.js test/save-recovery-worker.test.js test/save-write-reconcile.test.js \
 test/semester-retry.test.js test/storage.test.js
