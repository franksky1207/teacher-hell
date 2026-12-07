#!/usr/bin/env bash
# Build the background-only QA candidate. No commit, push, or Pages update.
set -Eeuo pipefail
cd "$(dirname "$0")/.."
export LC_ALL=C
build_backgrounds() {
 local out=$1 v1_sha=$2 main_sha=$3 art_sha=$4 pages_sha=$5 file id tag
 [[ "$v1_sha" =~ ^[0-9a-f]{40}$ && "$main_sha" =~ ^[0-9a-f]{40}$ && "$pages_sha" =~ ^[0-9a-f]{40}$ && ( "$art_sha" == none || "$art_sha" =~ ^[0-9a-f]{40}$ ) ]]
 for id in "$v1_sha" "$main_sha" "$pages_sha"; do git cat-file -e "$id^{commit}"; done
 if [[ "$art_sha" != none ]]; then git cat-file -e "$art_sha^{commit}"; fi
 mkdir -p "$out/web"
 git show "$v1_sha:web/p-background-preview.html" > "$out/index.html"
 for file in web/p-background-preview.css web/background-preview.js; do git show "$v1_sha:$file" > "$out/$file"; done
 git show "$main_sha:web/background-scenes.js" > "$out/web/background-scenes.js"
 # Keep caches from pairing a new UI with an old catalog or styles.
 tag="${v1_sha:0:12}-${main_sha:0:12}-${art_sha:0:12}"
 sed -i "s|./web/background-preview.js'|./web/background-preview.js?v=$tag'|;s|./web/p-background-preview.css\"|./web/p-background-preview.css?v=$tag\"|" "$out/index.html"
 sed -i "s|./background-scenes.js'|./background-scenes.js?v=$tag'|" "$out/web/background-preview.js"
 printf '{}\n' > "$out/manifest.json"
 P_SHARED_PAGES_SHA="$pages_sha" V1_PREVIEW_COMMIT="$v1_sha" node scripts/assemble-p-preview-backgrounds.mjs "$out" "$main_sha" "$art_sha"
 P_SHARED_PAGES_SHA="$pages_sha" V1_PREVIEW_COMMIT="$v1_sha" node scripts/verify-p-preview-backgrounds.mjs "$out" "$main_sha" "$art_sha"
}
if [[ "${1:-}" == --build-only ]]; then
 [[ "$#" == 6 && "$2" == /* && ! -e "$2" ]]
 build_backgrounds "$2" "$3" "$4" "$5" "$6"
 exit
fi
printf '%s\n' 'This legacy deploy entry point is now build-only. Use --build-only NEW_ABSOLUTE_DIR V1_SHA MAIN_SHA ART_SHA_OR_NONE PAGES_SHA.' >&2
exit 2
