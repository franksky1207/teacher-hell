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
