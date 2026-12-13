# 26-TEST-002 isolation and reproduction

Use the official game build corresponding to TEST-001 branch HEAD
06d8d197f7171e530497dc5d6c2c7a876a559ad0. Do not patch the Git source tree or
an existing release. Start from an unused experiment directory and profile.

1. Run materialize.py with the existing TEST-001 build as the first argument
   and a new output directory on the same filesystem as the second. It
   hard-links unchanged assets and atomically replaces only the three code
   files in the candidate directory. engine.sha256 identifies exactly which
   code was served (the baseline manifest is not a release seal for this overlay).
2. Run native-gate.py with the isolated candidate, a Chromium executable and
   the JSON output path. It uses native IndexedDB and non-player fixtures.
3. Run play.py with the candidate, an isolated profile, localhost port,
   output receipt and --limit-commits 38 --export-checkpoint, then verify the
   resulting portable export with the original verify-checkpoint.mjs.
   The experiment is permitted to continue only if the strict readback
   succeeds and the observed probes show the transactions used the new path.
4. In the same profile and on the same local origin, repeat the harness
   invocation without the commit limit and with --resume --export-checkpoint.
   The event limit defaults to 100 and is based on completed formal events,
   not on screen clicks. Do not reuse the TEST-001 profile.
5. Compare the collected run journals with compare.py, passing the original
   TEST-001 receipt first and the TEST-002 receipt second. Optionally set
   --publish to emit the comparison and the transaction plus UI evidence.
   Report.py reads those summaries with the three safety checkpoint receipts.
   The Git evidence includes only the measured timings, operation codes,
   internal IDs and non-content hashes, not the player-data backup or full
   runtime journal.

The control data is observational. Groups can contain different stories and
the UI does not allow users to supply the initial seed. Compare both real
five-event batches and the same command in similar history-size buckets.
No full term or multi-year runner is part of this test.
