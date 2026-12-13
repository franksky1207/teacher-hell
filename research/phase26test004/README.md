# TEST-004 isolated candidate

Materialize the saved TEST-003 journal-v3 candidate with materialize.py into
an unused sibling on the same filesystem. Assets are preserved by hard links;
experimental modules replace only newly built files, never the old Git source
or a live player database. The final materialized namespace is explicitly
test-only and does not open prior native slots. To recover an old save, use
the official V3 export/import path in an isolated copy.

- tracked-cow.js records touched properties and shares immutable equal
  results. recorded-delta.js emits one private compiler delta; unchanged
  replacement rows are suppressed using exact structural equality. Large
  formal arrays carry stable ID plus physical order rather than a whole array.
- columns.js round-trips keyed fragments, layout and ordered rows. Its shape
  is deliberately a persistence representation, not a new story model.
- materialized.js persists only current fragments plus atomic revision head.
  Same-generation updated fragments and the native head witness are verified
  before an atomic commit. Cold opens verify integrity and run the existing
  strict logical V3 reader on the reconstructed current world; no transaction
  journal exists to replay. Current recovery still eagerly reads the
  logical history/commits that formal APIs can query.
- The authorized compiler privately resumes its immutable numeric state.
  Standalone and unsupported paths still validate the original way. The
  transaction compiler's change proof is reused by IndexedDB and the UI;
  loading retains the worker lease to avoid repeating the cold read on the
  first action. If interrupted, the unchanged rollback/read mechanisms stay
  available rather than claiming speculative saved results.

Run TEST004_DIST=/absolute/path/to/isolated/dist node --test core.test.mjs.
Run native-gate.py with --dist --chrome --output. Run the real play.py with a
new isolated profile and stop first for a bounded short preflight; only after
readback and duplicate/abort/stale gates start the 100-event measurement.
The supplied harness records legal completed event keys from actual UI
transitions; it neither injects events nor modifies seeds.

For cold tests, close Chromium and make independent isolated profile copies
of the selected IndexedDB checkpoint. Record actual first navigation and the
next formal operation on each copy. Use portable.py to verify the actual
recognized TEST-003 V3 import/export on a separate profile, then cold-test a
copy of that migrated profile. No original fixture is overwritten.

compare.py accepts the four actual instrumented UI journals in TEST-001 to
004 order and emits safe derived CSV-equivalent JSON summaries and per-action
receipts. cold-report.py compiles separate repeated process tests. report.py
consumes only committed non-player evidence; inspect-current.py attributes
the final standing materialized partitions via a read-only native connection.
Raw browser profiles and portable V3 saves never belong in Git.
