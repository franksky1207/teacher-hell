# TEST-003 isolated full-path experiment

Build and isolate TEST-001, then materialize TEST-002 as described in its
README. Run the TEST-003 materialize.py with the TEST-002 isolation build as
input and a new path on the same filesystem. Unchanged resources are
hard-linked; replacements are atomic writes to a different build. This never
updates a checked-out production module or deploys any web entry point.

- cow.js: scoped JSON drafts and explicit finalization. Shared immutable data
  remain real objects; proxies never enter a save or cross Worker transport.
- delta.js: local change collection, serialized append and path application.
  Formal ledger prefix trust comes from the private compiler capability and
  adapter checks, not from any imported delta offered by a player.
- native-journal.js: test namespace only. Each IDB transaction compares the
  head plus stored tail, commits a delta/hash and advances the permanent
  generation in the same native transaction. A complete cold read checks
  all links and validates the reconstructed V3 prior to granting trust.
- commit-index.js: source-matched lookup cache. It progresses only after
  successful native persistence. A cold cache, unusual replacement or
  different branch cannot advance an older readable prefix.
- materialize.py: wires the draft, journal, retained Worker and UI versioned
  change application together on localhost. The baseline manifest is not a
  publishable Studio/Pages version declaration for this experimental overlay.

Run node --test core.test.mjs. Run native-gate.py with the new isolated build,
a Chromium binary and JSON output. Then use play.py and a new isolated
Chromium profile, with --limit-commits 85 --export-checkpoint. Verify the
result using the original TEST-001 verify-checkpoint.mjs reader. Once
generation, chronological progression and safe continuation are verified,
resume the same profile/port with --resume --export-checkpoint, omitting the
short gate's commit limit. The harness stops at 100 completed formal events.
Do not use the previous tests' profiles. The TEST-002 file used by portable.py
is a read-only private export; that test compares exact exported bytes.

Compare the TEST-001, TEST-002 and TEST-003 run journals using compare.py in
that order, and use --publish to produce the aggregate plus sanitized
per-transaction and per-interaction receipts. report.py reads the three-run
comparison and verification receipts. The private profile and raw portable
backup are never committed. No date or event seed override is used.

Known limits: IndexedDB tail checks are not an assertion that someone able
to edit historical journal records cannot corrupt their local data. Cold
restore checks the whole chain and throws on corruption. Out-of-scope
system branches, large-live-world memory and eventual checkpoint
compaction/retention, disk quota, and unusual migrations require separate
testing before candidate adoption. Validation facts and context are separate
from profiling claims.
