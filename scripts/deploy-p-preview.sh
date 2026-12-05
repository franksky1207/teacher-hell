#!/usr/bin/env bash
# Publish only the P background QA page. The three source commits never float during build.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
export LC_ALL=C
build_backgrounds() {
 local out=$1 p_sha=$2 main_sha=$3 art_sha=$4 pages_sha=$5 file id published_sha source_sha
 [[ "$p_sha" =~ ^[0-9a-f]{40}$ && "$main_sha" =~ ^[0-9a-f]{40}$ && "$pages_sha" =~ ^[0-9a-f]{40}$ && ( "$art_sha" == none || "$art_sha" =~ ^[0-9a-f]{40}$ ) ]]
 for id in "$p_sha" "$main_sha" "$pages_sha"; do git cat-file -e "$id^{commit}"; done
 if [[ "$art_sha" != none ]]; then git cat-file -e "$art_sha^{commit}"; fi
 mkdir -p "$out/web/assets/backgrounds/"{desktop,mobile}
 git show "$p_sha:web/p-background-preview.html" > "$out/index.html"
 for file in web/p-background-preview.css web/background-preview.js; do git show "$p_sha:$file" > "$out/$file"; done
 git show "$main_sha:web/background-scenes.js" > "$out/web/background-scenes.js"
 official_count=0
 while IFS= read -r file; do
  [[ "$file" =~ ^web/assets/backgrounds/(desktop|mobile)/[a-z0-9-]+\.webp$ ]] || continue
  source_sha="$(git rev-parse "$main_sha:$file")"
  published_sha="$(git rev-parse "$pages_sha:preview/$file")" || { echo "ERROR: V1 missing $file" >&2; return 1; }
  [[ "$source_sha" == "$published_sha" ]] || { echo "ERROR: V1/main background mismatch $file" >&2; return 1; }
  ((official_count+=1))
 done < <(git ls-tree -r --name-only "$main_sha" -- web/assets/backgrounds)
 [[ "$official_count" == 146 ]]
 if [[ "$art_sha" != none ]]; then
  while IFS= read -r line; do
   serial="$(cut -d '|' -f 2 <<<"$line" | xargs)"
   [[ "$serial" =~ ^[0-9]{2}$ ]] || continue
   filename="$(cut -d '|' -f 8 <<<"$line" | xargs)"
   filename="${filename:1:${#filename}-2}"
   [[ "$filename" =~ ^[a-z0-9-]+\.webp$ ]]
   desktop="web/assets/backgrounds/desktop/$filename"
   mobile="web/assets/backgrounds/mobile/$filename"
   if git cat-file -e "$art_sha:$desktop" 2>/dev/null && git cat-file -e "$art_sha:$mobile" 2>/dev/null; then
    if [[ ! -e "$out/$desktop" && ! -e "$out/$mobile" ]]; then
     git show "$art_sha:$desktop" > "$out/$desktop"
     git show "$art_sha:$mobile" > "$out/$mobile"
    fi
   elif git cat-file -e "$art_sha:$desktop" 2>/dev/null || git cat-file -e "$art_sha:$mobile" 2>/dev/null; then
    echo "ERROR: incomplete candidate pair $filename" >&2; return 1
   fi
  done < <(git show "$p_sha:docs/story-production-v1/P背景素材-候選名冊.md")
 fi
 printf '{}\n' > "$out/manifest.json"
 P_SHARED_PAGES_SHA="$pages_sha" node scripts/assemble-p-preview-backgrounds.mjs "$out" "$main_sha" "$art_sha"
 P_SHARED_PAGES_SHA="$pages_sha" P_PREVIEW_COMMIT="$p_sha" node scripts/verify-p-preview-backgrounds.mjs "$out" "$main_sha" "$art_sha"
}
if [[ "${1:-}" == --build-only ]]; then
 [[ "$#" == 6 && ! -e "$2" ]]
 build_backgrounds "$2" "$3" "$4" "$5" "$6"
 exit
fi
[[ "$(git branch --show-current)" == work/p-events-pilot-20261205 ]] || { echo 'Checkout the P working branch first' >&2; exit 1; }
git fetch origin main gh-pages
main_sha="$(git rev-parse 'refs/remotes/origin/main^{commit}')"
pages_sha="$(git rev-parse 'refs/remotes/origin/gh-pages^{commit}')"
p_sha="$(git rev-parse HEAD)"
art_sha=none
if git ls-remote --exit-code --heads origin art/p-backgrounds >/dev/null 2>&1; then
 git fetch origin refs/heads/art/p-backgrounds:refs/remotes/origin/art/p-backgrounds
 art_sha="$(git rev-parse 'refs/remotes/origin/art/p-backgrounds^{commit}')"
fi
site_tmp="$(mktemp -d)"
cleanup(){ git worktree remove --force "$site_tmp/site" >/dev/null 2>&1 || true; rm -rf "$site_tmp"; }
trap cleanup EXIT
build_backgrounds "$site_tmp/build" "$p_sha" "$main_sha" "$art_sha" "$pages_sha"
git worktree add --detach "$site_tmp/site" "$pages_sha"
test -s "$site_tmp/site/preview/index.html"
test -f "$site_tmp/site/.nojekyll"
rm -rf "$site_tmp/site/preview-p"
mv "$site_tmp/build" "$site_tmp/site/preview-p"
site_bytes="$(find "$site_tmp/site" -type f ! -name .git -printf '%s\n' | awk '{s+=$1} END {printf "%.0f",s}')"
[[ "$site_bytes" -lt 1000000000 ]] || { echo "ERROR: Pages site exceeds 1 GB ($site_bytes bytes)" >&2; exit 1; }
git -C "$site_tmp/site" add -A -- preview-p
if ! git -C "$site_tmp/site" diff --cached --quiet; then
 git -C "$site_tmp/site" -c user.name="github-actions[bot]" -c user.email="41898282+github-actions[bot]@users.noreply.github.com" commit -m "Publish P background QA ${p_sha:0:12} main ${main_sha:0:12} art ${art_sha:0:12}"
 git -C "$site_tmp/site" push origin HEAD:refs/heads/gh-pages
fi
