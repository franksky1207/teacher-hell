#!/bin/sh
# No full-career runner and no 27-B release suite.
set -eu
exec node --test --test-concurrency=1 test/phase26i-transaction-source.test.js \
 test/storage.test.js test/phase26-verified-storage.test.js test/phase26e-save-pipeline.test.js \
 test/phase26e-cold-validation.test.js test/phase26f-reading-session.test.js \
 test/save-worker-request.test.js test/save-recovery-worker.test.js test/save-write-reconcile.test.js \
 test/semester-retry.test.js test/runtime.test.js test/phase20-c-transaction.test.js \
 test/phase21d-perf-numeric.test.js test/academics.test.js test/phase25-transfer-academics.test.js
