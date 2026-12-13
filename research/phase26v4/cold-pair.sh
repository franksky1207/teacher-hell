#!/usr/bin/env bash
set -euo pipefail
r="$(cd "$(dirname "$0")" && pwd)"
base="$1"; candidate="$2"; out="$3"; chrome="$4"; early="$5"; mid="$6"; late="$7"
mkdir -p "$out"; tmp="$(mktemp -d /tmp/teacher26v4-cold.XXXXXX)"
trap 'test -d "$tmp" && rm -rf -- "$tmp"' EXIT
for phase in early mid final; do
 case "$phase" in early) origin="$early";port=42604;;mid) origin="$mid";port=42604;;final) origin="$late";port=42615;;esac
 for n in 1 2 3 export; do
  for side in $(if [ "$n" = 2 ]; then echo "next base"; else echo "base next"; fi); do
   artifact="$base"; [ "$side" != next ] || artifact="$candidate"
   dir="$(mktemp -d "$tmp/run.XXXXXX")"; mkdir -p "$dir/profile/Default"
   cp -a "$origin/Default/IndexedDB" "$dir/profile/Default/IndexedDB"
   args=(--limit-commits 1 --initial-seconds 80)
   if [ "$n" = export ]; then args=(--initial-seconds 0 --export-checkpoint); fi
   python "$r/../phase26test004r/play-clean.py" --dist "$artifact" --profile "$dir/profile" --output "$dir/pair.json" --chrome "$chrome" --port "$port" --commit "v4-cold-$side" --resume --shared-memory "${args[@]}" >"$out/$side-$phase-$n.log" 2>&1
   cp "$dir/pair.json" "$out/$side-$phase-$n.json"
   if [ "$n" = export ]; then
    sha256sum "$dir/pair.private.v3.json" | cut -d' ' -f1 >"$out/$side-$phase.sha"
   fi
   rm -rf -- "$dir"
  done
 done
 cmp "$out/base-$phase.sha" "$out/next-$phase.sha"
done
