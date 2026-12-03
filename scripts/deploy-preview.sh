#!/usr/bin/env bash
# Manual Pages publication. Preserve the root and unrelated files in gh-pages.
set -euo pipefail
cd "$(dirname "$0")/.."
target_prefix="${PREVIEW_TARGET_PREFIX:-preview}"
if [ ! -s web/portrait-calibration.json ]; then
  python3 scripts/portrait-calibration.py
fi
npm run build
test -s dist/web/portrait-calibration.json
preview_tmp=$(mktemp -d)
preview_branch="preview-publish-$$"
cleanup() { git worktree remove --force "$preview_tmp/site" >/dev/null 2>&1 || true; rm -rf "$preview_tmp"; git branch -D "$preview_branch" >/dev/null 2>&1 || true; }
trap cleanup EXIT
git fetch origin
if git ls-remote --exit-code --heads origin gh-pages >/dev/null; then
  git fetch origin gh-pages
  git worktree add --detach "$preview_tmp/site" FETCH_HEAD
else
  git worktree add --detach "$preview_tmp/site" HEAD
  git -C "$preview_tmp/site" switch --orphan "$preview_branch"
  git -C "$preview_tmp/site" rm -rf --quiet --ignore-unmatch .
fi
rm -rf "$preview_tmp/site/$target_prefix"
mkdir -p "$preview_tmp/site/$target_prefix"
cp -R dist/. "$preview_tmp/site/$target_prefix/"
# Each publication gets one self-contained module graph. A cached prior JS module
# cannot silently mix with freshly deployed notebook/CSS after a Pages release.
version=$(git rev-parse --short=12 HEAD)
mkdir -p "$preview_tmp/site/$target_prefix/assets/$version"
cp -R dist/src dist/web "$preview_tmp/site/$target_prefix/assets/$version/"
# The preview loads portrait PNGs and calibration from /<target_prefix>/web/.
# Version only the module graph: do not publish a second 500 MiB student art tree.
student_art="$preview_tmp/site/$target_prefix/web/assets/characters/students"
versioned_art="$preview_tmp/site/$target_prefix/assets/$version/web/assets/characters/students"
test -f "$student_art/student-001/student-001-full-sheet-uniform-summer.png"
test -s "$preview_tmp/site/$target_prefix/web/portrait-calibration.json"
rm -rf "$versioned_art"
# Backgrounds are also loaded from the stable unversioned <target_prefix>/web/assets directory.
# Do not duplicate the same 82 large background files in the versioned JS module tree.
rm -rf "$preview_tmp/site/$target_prefix/assets/$version/web/assets/backgrounds"
# Seven music files share one stable URL tree, never duplicate per JS revision.
rm -rf "$preview_tmp/site/$target_prefix/assets/$version/web/assets/music"
for music in school conflict serious home playful touching absurd; do
  test -s "$preview_tmp/site/$target_prefix/web/assets/music/$music.ogg"
done
test ! -e "$versioned_art"
full_sha=$(git rev-parse HEAD)
branch_name=$(git rev-parse --abbrev-ref HEAD)
published_at=$(date -u +"%Y-%m-%dT%H:%M:%SZ")
sed "s#<meta charset=\"utf-8\">#<meta charset=\"utf-8\"><meta http-equiv=\"Cache-Control\" content=\"no-cache, no-store, must-revalidate\"><meta http-equiv=\"Pragma\" content=\"no-cache\"><meta http-equiv=\"Expires\" content=\"0\"><meta name=\"preview-version\" content=\"$version\"><meta name=\"preview-target\" content=\"$target_prefix\">#;s#\\./web/#./assets/$version/web/#g" dist/index.html > "$preview_tmp/site/$target_prefix/index.html"
printf '{"previewVersion":"%s","sourceCommit":"%s","sourceBranch":"%s","publishedAt":"%s","targetPrefix":"%s"}\n' \
  "$version" "$full_sha" "$branch_name" "$published_at" "$target_prefix" > "$preview_tmp/site/$target_prefix/preview-release.json"
test -s "$preview_tmp/site/$target_prefix/preview-release.json"
test -f "$preview_tmp/site/$target_prefix/assets/$version/web/game.js"
test -f "$preview_tmp/site/$target_prefix/assets/$version/web/notebook-view.js"
test -f "$preview_tmp/site/$target_prefix/assets/$version/src/runtime/views.js"
touch "$preview_tmp/site/.nojekyll"
git -C "$preview_tmp/site" add -A -- "$target_prefix" .nojekyll
if ! git -C "$preview_tmp/site" diff --cached --quiet; then
  git -C "$preview_tmp/site" commit -m "Publish $target_prefix $(git rev-parse --short HEAD)"
  git -C "$preview_tmp/site" push origin HEAD:refs/heads/gh-pages
else
  echo 'Preview already matches the published branch.'
fi
