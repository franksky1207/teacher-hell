#!/usr/bin/env bash
# Prepare and compare an additive Pages overlay. No push, commit, ref changes or deploy.
set -euo pipefail
if (( $# < 4 )); then
  echo 'Usage: bash prepare.sh ISOLATED_CANDIDATE LIVE_TREE_JSON LIVE_LEGACY_TG_INDEX NEW_OUTPUT [--root-player [--root-canonical]] [approved changed metadata story IDs...]' >&2
  exit 2
fi
self="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
candidate="$(realpath -- "$1")"; inventory="$(realpath -- "$2")"; index="$(realpath -- "$3")"; output="$(realpath -m -- "$4")"; shift 4
root_player=()
if [[ "${1-}" == --root-player ]]; then
  root_player=(--root-player)
  shift
  if [[ "${1-}" == --root-canonical ]]; then
    root_player+=(--root-canonical)
    shift
  fi
fi
[[ ! -e "$output" && ! -e "$output-plan.json" ]]
tmp="$(mktemp -d "$(dirname -- "$candidate")/.pages-delta.XXXXXX")"
trap 'rm -rf -- "$tmp"' EXIT
cp -al -- "$candidate/." "$tmp/"
# Deploy the accepted main tree; never reverse the historical 21-D patch.
python3 "$self/refine-package.py" "$tmp"
node "$self/index-delta.mjs" "$tmp" "$index" "$@"
python3 "$self/minimal-overlay.py" "$inventory" "$tmp" "$output" "$index" "${root_player[@]}"
