#!/usr/bin/env bash
set -euo pipefail
: "${G_SOURCE:=05716a0f05c3acb56d6c665e8696dabdd4d96348}" "${V1:=b5c85556890a8983b2ec3a70b5cc114dbc878b3a}" "${COMPAT:=625e2ef559a9b444e8f8e3f8e63e7592d3577a79}"
test "$(git rev-parse HEAD)" = "$COMPAT"
test "$(git show -s --format=raw HEAD | sed -n "s/^parent //p")" = "$V1"
: "${RELEASE_HELPERS:?set the helper directory outside source}"
git restore --source="$G_SOURCE" --staged --worktree --   content/events-v1/G data/g1752-state58.json data/g1752-story-topic-index.json   'docs/G1752-SOP/0*.md' 'docs/G1752-SOP/G1752-第三階段*.md'   docs/G1752-SOP/G1752-第二階段B01-B73批次進度帳.md   scripts/g1752-stage1.js scripts/g1752-stage2.js scripts/g1752-stage3.js   scripts/g1752-verify-stage1.mjs scripts/g1752-verify-stage2.mjs scripts/g1752-verify-stage3.mjs   scripts/g1752-state58.js scripts/g1752-performance-audit.js
git restore --source="$V1" --staged --worktree -- data/g1752-tag-statistics.json
find content/events-v1/G -type d -name avg-repair-plans -prune -exec rm -rf {} +
find content/events-v1/G -type f -name B18-Chat作者初稿暫存.md -delete
mkdir -p work/g-release
cp "$RELEASE_HELPERS/approve.mjs" work/g-release/approve.mjs
node work/g-release/approve.mjs
git add -A -- content/events-v1/G data docs scripts
git diff --cached --quiet "$V1" -- content/events-v1/T content/events-v1/P src/runtime/event-candidates.js .github/workflows
git diff --cached --check HEAD -- data/g1752-tag-statistics.json data/g1752-story-topic-index.json content/events-v1/G/README.md ":(glob)content/events-v1/G/**/*批次驗收報告.md"
git diff --cached --quiet "$G_SOURCE" -- ":(glob)content/events-v1/G/G????-G????/G????.md"
test "$(git diff --cached --name-only -- content/events-v1/G | grep -Ec '/G[0-9]{4}\.md$')" = 1752
node scripts/g1752-verify-stage3.mjs --range G0001-G1752 > work/g-release/stage3.json
node -e 'const c=require("./work/g-release/stage3.json").counts;if(c.total!==1752||c["stage3-passed"]!==1752||c.invalid||c.staleApproval)throw Error(JSON.stringify(c));console.log(c)'
python3 "$RELEASE_HELPERS/fix-catalog-test.py"
git add -- test/story-preview-catalog-playback.test.js
node --test test/story-preview-catalog-playback.test.js test/story-preview-picker.test.js test/g1752-v1-presentation.test.js test/story-reader-ui.test.js > work/g-release/focused.tap || { tail -90 work/g-release/focused.tap; exit 1; }
tail -8 work/g-release/focused.tap
