#!/usr/bin/env python3
"""Read-only 27-A checks for two build folders and a materialized Pages draft.
Usage: verify-preflight.py DIST_A DIST_B ISOLATED_PAGES_ROOT PINNED_LIVE_COMMON_JSON
Run the project's verify-player-resources.mjs as well for full device selection.
"""
import hashlib
import json
from pathlib import Path
import sys

def read(path):
    return json.loads(path.read_bytes())

def sha(path):
    with path.open('rb') as src:
        return hashlib.file_digest(src, 'sha256').hexdigest()

def file_set(root):
    return {p.relative_to(root).as_posix(): sha(p) for p in root.rglob('*') if p.is_file()}

first, second, draft, baseline_common = map(Path, sys.argv[1:])
a, b = file_set(first), file_set(second)
assert a == b and a, "Engineering build trees differ"
common_file = draft / 'three-page-release.json'
common_hash = sha(common_file)
common = read(common_file)
old_common = read(baseline_common)
assert common['releaseId'] != old_common['releaseId'], 'Dry run accidentally uses old source version'
assert common['fingerprints'] == old_common['fingerprints'], 'Published story fingerprints differ'
manifest_path = draft / common['moduleManifest']
assert sha(manifest_path) == common['moduleManifestSHA256']
modules = read(manifest_path)
assert modules
for path, expected in modules.items():
    assert sha(draft / path) == expected, path
for page in ('preview', 'stories', 'studio'):
    release = read(draft / page / 'release.json')
    assert (release['releaseId'], release['sourceCommit'], release['commonSHA256']) == (
        common['releaseId'], common['sourceCommit'], common_hash
    )
runtime = common['releaseId'][:16]
for path in ('index.html', 'preview/index.html', 'stories/index.html', 'studio/index.html'):
    assert 'release-entry-' + runtime + '.js' in (draft / path).read_text()
for path, expected in common['playerNavigationWorkers'].items():
    assert sha(draft / path) == expected, path
print(json.dumps({
    'engineeringBuildFilesIncludingManifest': len(a),
    'engineeringBuildManifestSha256': a['manifest.json'],
    'allBuildBytesReproducible': True,
    'moduleManifestEntriesRehashed': len(modules),
    'commonFingerprintsMatchPinnedPublishedRelease': True,
    'sameVersionHtmlEntrypoints': 4,
    'canonicalPageMetadataMatches': 3,
    'navigationWorkersRehashed': sorted(common['playerNavigationWorkers']),
}))
