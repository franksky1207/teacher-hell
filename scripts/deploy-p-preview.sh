#!/usr/bin/env bash
# Isolated P preview at /preview-p/. Pull official art from one main commit and
# candidate *pairs* from a single art/p-backgrounds commit. Never alter /preview/.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(git branch --show-current)" != "work/p-events-pilot-20261205" ]]; then
 echo "ERROR: P preview requires work/p-events-pilot-20261205 checkout" >&2; exit 1
fi
git fetch origin main gh-pages
main_sha="$(git rev-parse 'refs/remotes/origin/main^{commit}')"
p_sha="$(git rev-parse HEAD)"
art_sha=none
if git ls-remote --exit-code --heads origin art/p-backgrounds >/dev/null 2>&1; then
 git fetch origin refs/heads/art/p-backgrounds:refs/remotes/origin/art/p-backgrounds
 art_sha="$(git rev-parse 'refs/remotes/origin/art/p-backgrounds^{commit}')"
fi
npm run build
rm -rf dist/web/assets/backgrounds
mkdir -p dist/web/assets/backgrounds
# Keep the main catalog and its images pinned to the *same* exact SHA.
git archive "$main_sha" web/assets/backgrounds | tar -x -C dist
git show "$main_sha:web/background-scenes.js" > dist/web/background-scenes.js
# Candidate names come from the user-approved P catalog; never copy unknown
# or unapproved scene filenames from the art branch.
if [[ "$art_sha" != none ]]; then
 while IFS= read -r line; do
  serial="$(printf '%s' "$line" | cut -d '|' -f 2 | xargs)"
  [[ "$serial" =~ ^[0-9]{2}$ ]] || continue
  filename="$(printf '%s' "$line" | cut -d '|' -f 8 | xargs)"
  # Markdown cell is a code span: strip one pair of surrounding backticks.
  filename="${filename:1:${#filename}-2}"
  [[ "$filename" =~ ^[a-z0-9-]+\.webp$ ]] || { echo "Invalid catalog filename: $filename" >&2; exit 1; }
  desktop="web/assets/backgrounds/desktop/$filename"
  mobile="web/assets/backgrounds/mobile/$filename"
  if git cat-file -e "$art_sha:$desktop" 2>/dev/null && git cat-file -e "$art_sha:$mobile" 2>/dev/null; then
   # Candidate pair is complete; existing official files have priority.
   if ! git cat-file -e "$main_sha:$desktop" 2>/dev/null && ! git cat-file -e "$main_sha:$mobile" 2>/dev/null; then
    git show "$art_sha:$desktop" > "dist/$desktop"
    git show "$art_sha:$mobile" > "dist/$mobile"
   fi
  elif git cat-file -e "$art_sha:$desktop" 2>/dev/null || git cat-file -e "$art_sha:$mobile" 2>/dev/null; then
   echo "WARN: incomplete candidate pair (not published): $filename" >&2
  fi
 done < docs/story-production-v1/P背景素材-候選名冊.md
fi
node scripts/assemble-p-preview-backgrounds.mjs dist "$main_sha" "$art_sha"
P_PREVIEW_COMMIT="$p_sha" node scripts/verify-p-preview-backgrounds.mjs dist "$main_sha" "$art_sha"

site_tmp="$(mktemp -d)"
cleanup(){ git worktree remove --force "$site_tmp/site" >/dev/null 2>&1 || true; rm -rf "$site_tmp"; }
trap cleanup EXIT
git worktree add --detach "$site_tmp/site" origin/gh-pages
rm -rf "$site_tmp/site/preview-p"
mkdir -p "$site_tmp/site/preview-p"
cp -R dist/. "$site_tmp/site/preview-p/"
version="${p_sha:0:12}-${main_sha:0:12}-${art_sha:0:12}"
mkdir -p "$site_tmp/site/preview-p/assets/$version"
cp -R dist/src dist/web "$site_tmp/site/preview-p/assets/$version/"
# Keep background and music bytes in the stable P tree. Large student sheets use pinned GitHub source to keep the entire Pages site under 1 GB.
rm -rf "$site_tmp/site/preview-p/assets/$version/web/assets/backgrounds"
rm -rf "$site_tmp/site/preview-p/assets/$version/web/assets/characters/students" "$site_tmp/site/preview-p/web/assets/characters/students"
rm -rf "$site_tmp/site/preview-p/assets/$version/web/assets/music"
sed "s#\\./web/#./assets/$version/web/#g" dist/index.html | sed "s#</head>#<meta name=\"preview-p-student-art\" content=\"https://raw.githubusercontent.com/franksky1207/teacher-hell/$p_sha/web/assets/characters/students/\"></head>#" > "$site_tmp/site/preview-p/index.html"
test -s "$site_tmp/site/preview-p/assets/$version/web/background-scenes.js"
test -s "$site_tmp/site/preview-p/web/assets/backgrounds/desktop/school-classroom-day.webp"
test -s "$site_tmp/site/preview-p/p-preview-background-source.json"
test -e "$site_tmp/site/preview/index.html"
test -f "$site_tmp/site/.nojekyll"
site_bytes="$(find "$site_tmp/site" -type f ! -name .git -printf '%s\n' | awk '{s+=$1} END {printf "%.0f",s}')"
[[ "$site_bytes" -lt 1000000000 ]] || { echo "ERROR: Pages site exceeds 1 GB ($site_bytes bytes)" >&2; exit 1; }
git -C "$site_tmp/site" add -A -- preview-p
if ! git -C "$site_tmp/site" diff --cached --quiet; then
 git -C "$site_tmp/site" -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" commit -m "Publish isolated P preview ${p_sha:0:12} main ${main_sha:0:12} art ${art_sha:0:12}"
 git -C "$site_tmp/site" push origin HEAD:refs/heads/gh-pages
else
 echo "P preview already up to date"
fi
