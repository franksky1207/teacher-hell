# 21-D / stage 2 · holiday recovery locked
Run from an otherwise unmodified checkout of the original runtime and story sources:
```sh
node simulation/phase21d-auto-search-stage2/recovery-test.mjs
node simulation/phase21d-auto-search-stage2/run.mjs /path/to/baseline-replay --replay-baseline
node simulation/phase21d-auto-search-stage2/run.mjs /path/to/stage2-checkpoint
node simulation/phase21d-auto-search-stage2/report.mjs /path/to/stage2-checkpoint /path/to/artifacts
```
Use the same checkpoint on restart. A file lock prevents duplicate controllers.
Original simulator and helper modules are read from the baseline Git object.
The complete holiday branch and its policy module are unchanged. Date, eligibility,
original outcomes, rescue supply, and paired seeds are locked. Trial-specific
parameters are restricted to story negative scaling, semester carry-over and opening
headroom, rescue amount and daily T/G counts; no values or penalties are attached
to holidays. The report independently checks the journal, aligned seeds, three-worker
time overlap, cap handling, arithmetic and ranking. Rankings are descriptive for these
100 seeds, not a generalization to all players. Close targets use M/E and H/M each
within 2.7–3.3, with at most two results from each mechanism; only verified results rank.

### 2,000-retry safety rule
The 2,000-retry limit stops the current candidate only. The controller retains
completed rows and the capped row, cancels the running peer workers, and moves
to another candidate. Cap pressure (or a partial observed total already higher
than the desired full total) informs the next proposal as a warning, never as
a 100-seed mean. The ranking accepts only completed, near-target trials.
There is no fixed global round limit; if the defined non-repeating directed
neighborhood is exhausted, the checkpoint explicitly records that further
search requires a new direction rather than claiming five winners.

State-specific opening values and semester floors must be identical across
mental, enthusiasm, emotion and control within each difficulty. Shared story
and rescue policies still apply to all four states. An active asymmetric old
trial may be superseded while preserving its journal; asymmetric historical
trials do not inform the revised proposal or ranking. Holiday recovery is
untouched.

### Later cutoff: 100 retries per career
After the user lowered the safety limit, new trials use exactly 100.
Stage-2 historical 2,000-limit data remain in the same journal and are not
edited. A still-running old-cap trial is sealed as superseded; no 100-seed
average is imputed. New ranking requires full 300 careers under the new cap,
valid N and near-target ratios. Historical near results remain available
in earlier snapshots. Three-, four-, and five-factor bundles are prioritized
and must have actually run to finish; five factors combine story scaling,
shared initial states, shared floors, rescue and T/G daily load. Every
candidate records its applied limit, model digest, factor names, and changes.
The baseline model fingerprint stays on the baseline record; each new
candidate separately records the active 100-cap model fingerprint.
