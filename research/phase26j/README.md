# 26-J spot checks

Use the exact untouched 209,665,175-byte 2029-03-08 checkpoint, SHA-256
`60618d26a00eadc28626a1e978cacc27366a9a90aaed9578a74a011df05deb37`.
Base is `faf3f46f93f32bf3bc498195108ea53e35ea067a` (26-I).
Build each revision separately. Keep the checkpoint and raw local browser
profiles private. This batch does not produce new playable year checkpoints.

- `PHASE26E_BASELINE="$BASE_DIST" research/phase26j/run-targeted.sh`
- Separately for base and candidate: `python research/phase26j/benchmark.py --mode late --dist "$DIST" --save "$CHECKPOINT" --chrome "$CHROMIUM" --commit "$SHA" --output "$RECEIPT"`. The progress action, scheduled T/G draw, and manual story-open click use the same native browser/Worker/IndexedDB. Use no other modes for this batch.
- `python research/phase26j/summarize.py "$BEFORE_RAW" "$BEFORE_SUMMARY" "$AFTER_RAW" "$AFTER_SUMMARY"` strips diagnostics not needed here. The school-to-draw UI interval starts after the school action's main controls are ready and ends at the first observed enabled T/G start control; this includes scheduling/polling, not just the Worker.
- `node --max-old-space-size=6144 research/phase26i/node-comparison.mjs "$CANDIDATE_DIST" "$CHECKPOINT" "$EXACT" candidate`. Compare exact hashes with the 26-I `node-after.json` reference from the same input/command and report Node separately from browser timing.
- `node --max-old-space-size=6144 research/phase26j/semester-prototype.mjs "$CANDIDATE_DIST" "$CHECKPOINT" "$SEMESTER_RECEIPT"`. This uses the unmodified strict v3 import as its gate. It produces no persistable token or save and does not drive calendar steps.
- Run the existing `research/phase26i/authority-browser.py` and `research/phase26f/verify-reading-safety.py` on the candidate to exercise same-token reuse, generation, CAS, and the original read-cache lifecycle.

Probe timings are inclusive unless named replayMs, and do not sum child spans
into parent spans. Values from a single local browser pair are not latency
guarantees. `lastIdFingerprint`, RNG and roster labels identify the traced
boundary without exporting student identities or the original world. Peak RSS/PSS
are sampled process-family totals, not guarantees on device memory.
