#!/usr/bin/env bash
# Three separate, real Chromium processes per category. Delete only this
# script's one temporary copy (not templates) when it has stopped.
set -euo pipefail
root="$(cd "$(dirname "$0")" && pwd)"
dist="$1"; out="$2"; chrome="$3"; early="$4"; mid="$5"; final="$6"; v3="$7"; port="$8"
mkdir -p "$out"
tmp="$(mktemp -d /tmp/teacher004r-cold.XXXXXX)"
trap 'test -d "$tmp" && rm -rf -- "$tmp"' EXIT
python "$root/import-fixture.py" --dist "$dist" --chrome "$chrome" --fixture "$v3" --sha b08c52890dea1a8fe917d0467ec38ee5e05238df9775eda6efa7c477a1b2bb9c --port "$port" --profile "$tmp/migrated" >"$out/migration.json"
for key in early mid final migrated; do
 case "$key" in
  early) src="$early"; srcport=42604;;
  mid) src="$mid"; srcport=42604;;
  final) src="$final"; srcport="$port";;
  migrated) src="$tmp/migrated"; srcport="$port";;
 esac
 for i in 1 2 3; do
  work="$(mktemp -d "$tmp/sample.XXXXXX")"; mkdir -p "$work/profile/Default"
  cp -a "$src/Default/IndexedDB" "$work/profile/Default/IndexedDB"
  python "$root/play-clean.py" --dist "$dist" --chrome "$chrome" --profile "$work/profile" --output "$work/sample.json" --commit test004r-cold --port "$srcport" --initial-seconds 100 --limit-commits 1 --resume --shared-memory >"$out/$key-$i.log" 2>&1
  mv "$work/sample.json" "$out/cold-$key-$i.json"
  rm -rf -- "$work"
 done
done
python "$root/../phase26test004/cold-report.py" "$out" "$out/cold.json"
# The optional original UI export seals the comparison of private portable
# bytes to a separately reopened copy, without advancing that second copy.
oldv3="${9:-$(dirname "$final")/main.private.v3.json}"
if [ -s "$oldv3" ]; then
 work="$(mktemp -d "$tmp/final-readback.XXXXXX")"; mkdir -p "$work/profile/Default"
 cp -a "$final/Default/IndexedDB" "$work/profile/Default/IndexedDB"
 python "$root/play-clean.py" --dist "$dist" --chrome "$chrome" --profile "$work/profile" --output "$work/verify.json" --commit test004r-final-readback --port "$port" --initial-seconds 0 --resume --shared-memory --export-checkpoint >"$out/final-readback.log" 2>&1
 cmp "$oldv3" "$work/verify.private.v3.json"
 python - "$work/verify.json" "$out/final-roundtrip.json" <<'PY'
import json,sys
from pathlib import Path
a=json.loads(Path(sys.argv[1]).read_text())
assert a['reopenedSamePhysicalHead'] and not any(w.get('opId') for w in a['worker'])
Path(sys.argv[2]).write_text(json.dumps(dict(exactPortableV3=True,head=a['headEnd'],exports=a['privateExport'],persistentTransactions=0),indent=2)+'\n')
PY
fi
