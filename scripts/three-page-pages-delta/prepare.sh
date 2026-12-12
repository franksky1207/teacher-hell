#!/usr/bin/env bash
# Prepare and compare an additive Pages overlay. No push, commit, ref changes or deploy.
set -euo pipefail
if (( $# < 4 )); then
  echo 'Usage: bash prepare.sh ISOLATED_CANDIDATE LIVE_TREE_JSON LIVE_LEGACY_TG_INDEX NEW_OUTPUT [approved changed metadata story IDs...]' >&2
  exit 2
fi
self="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
candidate="$(realpath -- "$1")"; inventory="$(realpath -- "$2")"; index="$(realpath -- "$3")"; output="$(realpath -m -- "$4")"; shift 4
[[ ! -e "$output" && ! -e "$output-plan.json" ]]
tmp="$(mktemp -d "$(dirname -- "$candidate")/.pages-delta.XXXXXX")"
trap 'rm -rf -- "$tmp"' EXIT
cp -al -- "$candidate/." "$tmp/"
# The 21-D trial performance layer is not released by this procedure. This
# inverse patch is exact; if the candidate has evolved, fail for a scope review.
git diff --binary a3462e533^ a3462e533 -- src > "$tmp-21d.patch"
trap 'rm -rf -- "$tmp"; rm -f -- "$tmp-21d.patch"' EXIT
( unset GIT_DIR GIT_WORK_TREE GIT_INDEX_FILE; cd "$tmp/preview"; git apply --reverse --check "$tmp-21d.patch"; git apply --reverse "$tmp-21d.patch" )
python3 "$self/refine-package.py" "$tmp"
node "$self/index-delta.mjs" "$tmp" "$index" "$@"
python3 "$self/minimal-overlay.py" "$inventory" "$tmp" "$output" "$index"
