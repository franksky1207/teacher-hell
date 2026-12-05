#!/usr/bin/env bash
# Publish P engineering preview at /preview-p/ without changing the existing /preview/.
# The P program comes from the current checkout; all official background art and
# the background catalog are taken from exactly one pinned origin/main commit.
set -euo pipefail
cd "$(dirname "$0")/.."
if [[ "$(git branch --show-current)" != "work/p-events-pilot-20261205" ]]; then
  echo "ERROR: P preview publication requires work/p-events-pilot-20261205 checkout" >&2
  exit 1
fi
git fetch origin main gh-pages
main_sha="$(git rev-parse 'refs/remotes/origin/main^{commit}')"
p_sha="$(git rev-parse HEAD)"
npm run build
rm -rf dist/web/assets/backgrounds
mkdir -p dist/web/assets/backgrounds
git archive "$main_sha" web/assets/backgrounds | tar -x -C dist
git show "$main_sha:web/background-scenes.js" > dist/web/background-scenes.js
node scripts/verify-p-preview-backgrounds.mjs dist "$main_sha"

site_tmp="$(mktemp -d)"
cleanup(){ git worktree remove --force "$site_tmp/site" >/dev/null 2>&1 || true; rm -rf "$site_tmp"; }
trap cleanup EXIT
git worktree add --detach "$site_tmp/site" origin/gh-pages
# Preserve the Pages root, V1 /preview/, and any other independently deployed paths.
rm -rf "$site_tmp/site/preview-p"
mkdir -p "$site_tmp/site/preview-p"
cp -R dist/. "$site_tmp/site/preview-p/"
version="${p_sha:0:12}-${main_sha:0:12}"
mkdir -p "$site_tmp/site/preview-p/assets/$version"
cp -R dist/src dist/web "$site_tmp/site/preview-p/assets/$version/"
# Keep only one copy of large original images in the stable P preview asset tree.
rm -rf "$site_tmp/site/preview-p/assets/$version/web/assets/backgrounds"
rm -rf "$site_tmp/site/preview-p/assets/$version/web/assets/characters/students"
rm -rf "$site_tmp/site/preview-p/assets/$version/web/assets/music"
sed "s#\\./web/#./assets/$version/web/#g" dist/index.html > "$site_tmp/site/preview-p/index.html"
test -s "$site_tmp/site/preview-p/assets/$version/web/background-scenes.js"
test -s "$site_tmp/site/preview-p/web/assets/backgrounds/desktop/school-classroom-day.webp"
test -s "$site_tmp/site/preview-p/p-preview-background-source.json"
test -e "$site_tmp/site/preview/index.html"
touch "$site_tmp/site/.nojekyll"
git -C "$site_tmp/site" add -A -- preview-p .nojekyll
if ! git -C "$site_tmp/site" diff --cached --quiet; then
 git -C "$site_tmp/site" -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" commit -m "Publish isolated P preview ${p_sha:0:12} with main art ${main_sha:0:12}"
 git -C "$site_tmp/site" push origin HEAD:refs/heads/gh-pages
else
 echo "P preview already up to date"
fi
