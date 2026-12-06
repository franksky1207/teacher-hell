#!/usr/bin/env bash
# Publish only /preview-p. Shared official backgrounds remain at their V1 URLs.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
export LC_ALL=C
build_backgrounds() {
 local out=$1 p_sha=$2 main_sha=$3 art_sha=$4 pages_sha=$5 file id tag
 [[ "$p_sha" =~ ^[0-9a-f]{40}$ && "$main_sha" =~ ^[0-9a-f]{40}$ && "$pages_sha" =~ ^[0-9a-f]{40}$ && ( "$art_sha" == none || "$art_sha" =~ ^[0-9a-f]{40}$ ) ]]
 for id in "$p_sha" "$main_sha" "$pages_sha"; do git cat-file -e "$id^{commit}"; done
 if [[ "$art_sha" != none ]]; then git cat-file -e "$art_sha^{commit}"; fi
 mkdir -p "$out/web"
 git show "$p_sha:web/p-background-preview.html" > "$out/index.html"
 for file in web/p-background-preview.css web/background-preview.js; do git show "$p_sha:$file" > "$out/$file"; done
 git show "$main_sha:web/background-scenes.js" > "$out/web/background-scenes.js"
 # Keep caches from pairing a new UI with an old catalog or styles.
 tag="${p_sha:0:12}-${main_sha:0:12}-${art_sha:0:12}"
 sed -i "s|./web/background-preview.js'|./web/background-preview.js?v=$tag'|;s|./web/p-background-preview.css\"|./web/p-background-preview.css?v=$tag\"|" "$out/index.html"
 sed -i "s|./background-scenes.js'|./background-scenes.js?v=$tag'|" "$out/web/background-preview.js"
 printf '{}\n' > "$out/manifest.json"
 P_SHARED_PAGES_SHA="$pages_sha" P_PREVIEW_COMMIT="$p_sha" node scripts/assemble-p-preview-backgrounds.mjs "$out" "$main_sha" "$art_sha"
 P_SHARED_PAGES_SHA="$pages_sha" P_PREVIEW_COMMIT="$p_sha" node scripts/verify-p-preview-backgrounds.mjs "$out" "$main_sha" "$art_sha"
}
if [[ "${1:-}" == --build-only ]]; then
 [[ "$#" == 6 && "$2" == /* && ! -e "$2" ]]
 build_backgrounds "$2" "$3" "$4" "$5" "$6"
 exit
fi
[[ "$#" == 0 && "$(git branch --show-current)" == work/p-events-pilot-20261205 ]] || { echo 'Checkout the P working branch first' >&2; exit 1; }
git fetch --no-tags origin main gh-pages art/p-backgrounds
main_sha="$(git rev-parse 'refs/remotes/origin/main^{commit}')"
pages_sha="$(git rev-parse 'refs/remotes/origin/gh-pages^{commit}')"
p_sha="$(git rev-parse HEAD)"
art_sha="$(git rev-parse 'refs/remotes/origin/art/p-backgrounds^{commit}')"
site_tmp="$(mktemp -d)"
trap 'rm -rf "$site_tmp"' EXIT
build_backgrounds "$site_tmp/build" "$p_sha" "$main_sha" "$art_sha" "$pages_sha"
# Do not checkout, package or regenerate the V1 site. Replace just this subtree in an isolated Git index.
export GIT_INDEX_FILE="$site_tmp/pages.index"
git read-tree "$pages_sha"
git ls-files -z -- preview-p/ | git update-index --force-remove -z --stdin
while IFS= read -r -d '' absolute; do
 rel="preview-p/${absolute#"$site_tmp/build/"}"
 blob="$(git hash-object -w -- "$absolute")"
 printf '100644 %s\t%s\0' "$blob" "$rel"
done < <(find "$site_tmp/build" -type f -print0) | git update-index -z --index-info
site_tree="$(git write-tree)"
[[ -z "$(git diff-tree --no-commit-id --name-only -r "$pages_sha" "$site_tree" -- . ':!preview-p')" ]]
site_bytes="$(git ls-tree -rl "$site_tree" | awk '{s+=$4} END {printf "%.0f",s}')"
[[ "$site_bytes" -lt 1000000000 ]] || { echo "ERROR: Pages site exceeds 1 GB ($site_bytes bytes)" >&2; exit 1; }
if [[ "$(git rev-parse "$pages_sha^{tree}")" != "$site_tree" ]]; then
 commit="$(git -c user.name=background-preview -c user.email=background-preview@users.noreply.github.com commit-tree "$site_tree" -p "$pages_sha" -m "Publish P background QA ${p_sha:0:12} main ${main_sha:0:12} art ${art_sha:0:12}")"
 git push origin "$commit:refs/heads/gh-pages"
fi
