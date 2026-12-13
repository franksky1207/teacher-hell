# Matched AVG studio benchmark

Use Python Playwright and psutil. `--site` takes the previously verified
89ef72442a64e341 sealed site tree (with its release metadata, assets and
versioned workshop directory). `--base` points to the baseline source checkout,
`--candidate` to this source checkout. Use either `--chrome <path>` or
`--webkit` on a Linux host with browser dependencies. Run each engine alone for
less timing interference.

The seeded trial verifies the exact SHA and writes only the two selected
animations’ files using the actual downloader's digest key and metadata. It
asserts the active marker before and after navigation; the prefill fetch uses
`no-store` so the tested HTTP cache starts cold. The release gate still
verifies ordinary seal and dependencies; the small studio reader glue is
emitted by the actual overlay code, pointing at the source-side store in the
local harness. No new published release is created. Background/art assets can
stay linked to the sealed tree.

The earlier WebKit ephemeral first pass is diagnostic: the seeded marker
was present on the seed page but Cache Storage returned a miss on the studio
page. An explicit assertion reproduced the disappearance before player
execution. The harness now uses persistent WebKit profiles for the downloaded
case. Neither engine is native iOS Safari, and no iPhone RSS is inferred.
