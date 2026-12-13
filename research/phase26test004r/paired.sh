#!/usr/bin/env bash
set -euo pipefail
root="$(cd "$(dirname "$0")" && pwd)"
baseline="$1"; candidate="$2"; fixture="$3"; expected="$4"; output="$5"; chrome="$6"
mkdir -p "$output"
for side in base candidate; do
 dist="$baseline"; [ "$side" = base ] || dist="$candidate"
 run="$(mktemp -d /tmp/teacher004r-pair.XXXXXX)"
 python "$root/import-fixture.py" --dist "$dist" --chrome "$chrome" --fixture "$fixture" --sha "$expected" --port 42614 --profile "$run/profile" >"$output/$side-import.json"
 python "$root/../phase26test004/play.py" --dist "$dist" --chrome "$chrome" --profile "$run/profile" --output "$run/pair.json" --commit "004r-pair-$side" --port 42614 --resume --limit-commits 24 --export-checkpoint >"$output/$side.log" 2>&1
 ln -s "$run" "$output/$side"
done
python "$root/paired.py" "$output"
