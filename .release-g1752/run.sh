#!/usr/bin/env bash
set -euo pipefail
: "${V1:=b5c85556890a8983b2ec3a70b5cc114dbc878b3a}" "${COMPAT:=625e2ef559a9b444e8f8e3f8e63e7592d3577a79}" "${G_SOURCE:=05716a0f05c3acb56d6c665e8696dabdd4d96348}"
: "${RELEASE_HELPERS:?set helper directory}" "${PAGES:=55786672457b00252bc2bd878fdc6d0586db73b4}"
: "${MODE:=prepare-only}"
assert_remote() { test "$(git ls-remote "$1" "refs/heads/$2" | cut -f1)" = "$3"; }
assert_remote origin content/events-production-v1 "$V1"
assert_remote origin work/g1752-tag-review-20261205 "$G_SOURCE"
assert_remote origin work/g1752-v1-reader-avg-20261205 "$COMPAT"
assert_remote origin gh-pages "$PAGES"
git fetch --no-tags origin refs/heads/gh-pages "$G_SOURCE" "$COMPAT"
git switch -C content/events-production-v1 "$COMPAT"
git config user.name 'github-actions[bot]'
git config user.email '41898282+github-actions[bot]@users.noreply.github.com'
bash "$RELEASE_HELPERS/prepare.sh"
git commit -m "Promote 1,752 approved G stories into V1 with four-ending playback"
VNEW=$(git rev-parse HEAD)
git diff --quiet "$V1" "$VNEW" -- content/events-v1/T content/events-v1/P .github/workflows src/runtime/event-candidates.js
temp=$(mktemp -d)
git init --bare -q "$temp/pages-stage.git"
obj=$(git rev-parse --path-format=absolute --git-path objects)
echo "$obj" > "$temp/pages-stage.git/objects/info/alternates"
git --git-dir="$temp/pages-stage.git" update-ref refs/heads/gh-pages "$PAGES"
git remote rename origin live-release
git remote add origin "$temp/pages-stage.git"
trap 'git remote remove origin; git remote rename live-release origin; rm -rf "$temp"' EXIT
test -s web/portrait-calibration.json || python3 scripts/portrait-calibration.py
bash scripts/deploy-preview.sh
bash scripts/deploy-story-reader.sh content/events-production-v1
PUB=$(git --git-dir="$temp/pages-stage.git" rev-parse refs/heads/gh-pages)
git fetch origin refs/heads/gh-pages
git worktree add --detach "$temp/site" "$PUB"
trap 'git worktree remove --force "$temp/site" >/dev/null 2>&1 || true; git remote remove origin; git remote rename live-release origin; rm -rf "$temp"' EXIT
ver=$(git rev-parse --short=12 "$VNEW")
json="$temp/site/preview/preview-release.json"
printf '{"previewVersion":"%s","sourceCommit":"%s","sourceBranch":"content/events-production-v1","publishedAt":"%s","targetPrefix":"preview","sharedAssetBase":null}\n' "$ver" "$VNEW" "$(date -u +'%Y-%m-%dT%H:%M:%SZ')" > "$json"
git -C "$temp/site" add -- preview/preview-release.json
PNEW=$(git -C "$temp/site" commit-tree "$(git -C "$temp/site" write-tree)" -p "$PAGES" -m "Publish V1 story reader and AVG together from $VNEW")
git diff --quiet "$PAGES" "$PNEW" -- . ':!stories' ':!preview'
test "$(git rev-parse "$PNEW^")" = "$PAGES"
test -s "$temp/site/preview/assets/$ver/web/story-preview-picker.js"
test -s "$temp/site/preview/web/portrait-calibration.json"
grep -q "./assets/$ver/web/" "$temp/site/preview/index.html"
node -e 'const fs=require("fs");const [d,s]=process.argv.slice(1), files=["preview/preview-release.json","stories/release.json","stories/data/index.json"];const [p,r,i]=files.map(f=>JSON.parse(fs.readFileSync(d+"/"+f)));if([p,r,i].some(x=>x.sourceCommit!==s||x.sourceBranch!=="content/events-production-v1")||r.count!==2400||i.count!==2400||i.warnings.length||i.stories.filter(x=>x.type==="G").length!==1752||i.stories.filter(x=>x.type==="T").length!==648)throw Error("public pair mismatch");const stats=JSON.parse(fs.readFileSync("data/g1752-tag-statistics.json"));let map=new Map(stats.gAccepted.acceptedBatches.flatMap(x=>x.stories).map(x=>[x.storyId,x.tags]));for(const x of i.stories.filter(x=>x.type==="G")){if(JSON.stringify(x.tags)!==JSON.stringify(map.get(x.storyId)))throw Error(x.storyId);};console.log("Validated 2400 public stories and equal source SHA",s);' "$temp/site" "$VNEW"
size=$(git ls-tree -rl "$PNEW" | awk '{s+=$4}END{print s+0}')
if [ "$size" -gt 900000000 ]; then echo "Combined Pages size $size exceeds limit" >&2; exit 1; fi
echo "Prepared V1 $VNEW and atomic Pages $PNEW ($size bytes)"
[ "$MODE" = publish ] || exit 0
assert_remote live-release content/events-production-v1 "$V1"
assert_remote live-release gh-pages "$PAGES"
test "$(git merge-base "$VNEW" "$V1")" = "$V1"
# Keep two public paths on the same checked version. Never force either branch.
git push --atomic live-release "$VNEW:refs/heads/content/events-production-v1" "$PNEW:refs/heads/gh-pages"
# Branch-source Pages does not auto-build for GITHUB_TOKEN workflow writes.
gh api --method POST "repos/$GITHUB_REPOSITORY/pages/builds" --jq '.status'
for attempt in $(seq 1 32); do
  base="https://franksky1207.github.io/teacher-hell"
  ok=1
  for f in preview/preview-release.json stories/release.json stories/data/index.json; do
    curl -fLsS --max-time 12 "$base/$f?v=$VNEW&attempt=$attempt" -o "$temp/site-live" || { ok=0; break; }
    cmp -s "$temp/site-live" "$temp/site/$f" || { ok=0; break; }
  done
  if [ "$ok" = 1 ]; then
    for id in G0001 G0404 G0838 G1222 G1459 G1752 T1-001; do
      p="stories/data/stories/$id.json"
      curl -fLsS --max-time 12 "$base/$p?v=$VNEW" -o "$temp/site-live"
      cmp "$temp/site-live" "$temp/site/$p"
    done
    curl -fLsS --max-time 12 "$base/preview/assets/$ver/web/story-preview-picker.js?v=$VNEW" -o "$temp/site-live"
    cmp "$temp/site-live" "$temp/site/preview/assets/$ver/web/story-preview-picker.js"
    echo "LIVE: both production endpoints match $VNEW; Pages $PNEW"
    exit 0
  fi
  sleep 12
done
echo 'Production source and Pages were pushed, but live pair is not verified.' >&2
exit 1
