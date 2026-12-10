# Dedicated round-79 study
Reference 79-0 is a byte-for-byte snapshot of stage-2 round 0079 at commit
af57017f88751563049594427f2c082220d47974 (Git blob 75352cb0abd01479be7192cd76f58f9e4082c528).
The new label 79-1 is the first changed candidate; a baseline replay is not ranked.
The independent checkpoint never resumes the paused global search.
From repo root, first run
`node simulation/phase21d-round79-search/run.mjs /path/replay --replay-baseline`,
then `node simulation/phase21d-round79-search/run.mjs /path/checkpoint`.
On interruption rerun the same command and checkpoint. Checksummed pair records
are atomic, non-overwriting, and protected against simultaneous runners.
One candidate = 100 paired seeds and three overlapping workers. A single career
reaching 100 retries cancels only that candidate; store cap identity, semester,
and observed totals, never extrapolate those as full averages.
Only candidates with 300 completions and 100<E<500 may rank. Closeness is
|M/(3E)-1|+|H/(9E)-1|, with both steps and H/E explicitly checked for the goal.
Near-result variants with close measured totals are not duplicated in the board.
Only completed difficulty lanes can guide recombination, which is then empirically
re-tested. Holiday +1 and original story values remain unchanged.
