"""Compute a non-deploying, additive public Pages overlay against a pinned tree."""
import hashlib
import json
import posixpath
import re
import subprocess
import sys
import tempfile
from collections import Counter
from pathlib import Path

base, candidate, out, legacy = [Path(p) for p in sys.argv[1:5]]
assert sys.argv[5:] in ([], ['--root-player'], ['--root-player', '--root-canonical']), 'unknown overlay option'
root_player = bool(sys.argv[5:])
root_canonical = '--root-canonical' in sys.argv[5:]
def sha(b):
    return hashlib.sha256(b).hexdigest()
def blob(b):
    return hashlib.sha1(b'blob ' + str(len(b)).encode() + b'\0' + b).hexdigest()
def dump(v):
    return (json.dumps(v, ensure_ascii=False, indent=2) + '\n').encode()

inv = json.loads(base.read_bytes())
assert not inv['truncated']
assert all(x['type'] in ('tree','blob') for x in inv['tree'])
before = {x['path']: x for x in inv['tree'] if x['type'] == 'blob'}
assert len(before) == sum(x['type'] == 'blob' for x in inv['tree'])
assert all(x['mode'] in ('100644','100755') for x in before.values())
assert not out.exists()
common = json.loads((candidate/'three-page-release.json').read_bytes())
assert common['status'] == 'isolated-candidate-do-not-publish'
rid = common['releaseId']
assert re.fullmatch(r'[a-f0-9]{64}',rid)
assert re.fullmatch(r'[a-f0-9]{40}',common['sourceCommit'])
assert blob(legacy.read_bytes()) == before['stories/data/index.json']['sha']
read_index = (candidate/'stories/formal-data/index.json').read_bytes()
p_index = (candidate/'stories/p-data/index.json').read_bytes()
assert sha(read_index) == common['tgIndexSHA256'] and sha(p_index) == common['pIndexSHA256']
assert sha(legacy.read_bytes()) == common['tgBaseIndexSHA256']
assert json.loads(read_index)['sourceBranch'] == 'main'
assert json.loads(read_index)['sourceCommit'] == common['sourceCommit']

# The approved inventory, including its registry, must come from the exact
# source commit. Logical URLs are addresses inside the painter contract only:
# every released WebP is instead published once under its content digest.
private_time_owner = 'preview/web/private-time-assets.js'
private_time_asset_root = 'web/assets/private-time/'
private_time_module_root = 'web/studio-animations/player/private-time/'
private_time_gallery = 'private-time-gallery.js'
private_time_enabled = (candidate/private_time_owner).is_file()
private_time_code = set()
private_time_media = {}
if private_time_enabled:
    assert root_player and common.get('runtimePinned') is True, 'P-23 requires a pinned root-player runtime'
    assert 'privateTimeAssets' not in common and 'privateTimeModules' not in common, 'P-23 authority belongs to this sealed overlay'
    assert not any(p.startswith('preview/'+private_time_asset_root) for p in before), 'unexpected published raw P-23 asset'
    source_rows = subprocess.check_output(['git','ls-tree','-r','-z',common['sourceCommit'],'--',
        private_time_owner.removeprefix('preview/'),private_time_asset_root,private_time_module_root])
    source_pins = {}
    for row in source_rows.decode().split('\0'):
        if row:
            pin = re.fullmatch(r'100(?:644|755) blob ([a-f0-9]{40})\t([^\n]+)',row)
            assert pin, ('invalid P-23 source tree entry', row)
            source_pins[pin[2]] = pin[1]

    def pinned_source(logical):
        source = candidate/'preview'/logical
        assert source.is_file() and not source.is_symlink(), ('missing P-23 input',logical)
        data = source.read_bytes()
        assert source_pins.get(logical) == blob(data), ('P-23 asset does not match pinned source bytes',logical)
        return data

    pinned_source(private_time_owner.removeprefix('preview/'))
    inventory = json.loads(subprocess.check_output([
        'node','--input-type=module','-e',
        'import {pathToFileURL} from "node:url";'
        'const m=await import(pathToFileURL(process.argv[1]));'
        'console.log(JSON.stringify({media:m.PRIVATE_TIME_ASSET_FILES,modules:m.PRIVATE_TIME_MODULE_FILES}));',
        str((candidate/private_time_owner).resolve())]))
    media, modules = inventory['media'], inventory['modules']
    assert len(media) == len(set(media)) == 339, 'P-23 inventory must contain 302 primary images and 37 layers'
    assert len(modules) == len(set(modules)) == 16, 'P-23 must declare all sixteen painter modules'
    module_name = re.compile(r'web/studio-animations/player/private-time/((?:0[0-9]|1[0-5]))-[a-z-]+\.js')
    module_ids = [module_name.fullmatch(p) for p in modules]
    assert all(module_ids) and sorted(m[1] for m in module_ids) == [f'{i:02d}' for i in range(16)]
    media_name = re.compile(r'web/assets/private-time/(?:desktop|mobile)/(?:0[0-9]|1[0-5])-[a-z-]+/(?:layers/)?[a-z0-9-]+\.webp')
    assert all(media_name.fullmatch(p) for p in media) and sum('/layers/' in p for p in media) == 37
    for logical_root, exact in [(private_time_asset_root, set(media)),(private_time_module_root, set(modules))]:
        source_root = candidate/'preview'/logical_root
        actual = set()
        for f in source_root.rglob('*'):
            assert not f.is_symlink(), ('symbolic link in pinned P-23 inputs', f)
            if f.is_file() and f != source_root/'README.md':
                actual.add(f.relative_to(candidate/'preview').as_posix())
        assert actual == exact, ('P-23 source inventory mismatch', sorted(exact-actual),sorted(actual-exact))
    source_notes = {private_time_asset_root+p for p in ('README.md','desktop/.gitkeep','mobile/.gitkeep')}
    assert {p for p in source_pins if p.startswith(private_time_asset_root) and p not in source_notes} == set(media)
    assert {p for p in source_pins if p.startswith(private_time_module_root) and p != private_time_module_root+'README.md'} == set(modules)
    for p in modules:
        pinned_source(p)
        private_time_code.add('preview/'+p)
    private_time_descriptors = {}
    for p in sorted(media):
        b = pinned_source(p)
        assert 12 <= len(b) <= 1_000_000 and b[:4] == b'RIFF' and b[8:12] == b'WEBP', ('invalid P-23 WebP',p)
        digest = sha(b)
        address = 'preview/private-time/'+digest+'.webp'
        if address in before:
            assert before[address]['sha'] == blob(b) and before[address]['size'] == len(b), ('P-23 content-address collision',address)
        assert private_time_media.setdefault(address,b) == b, ('P-23 digest collision',address)
        private_time_descriptors[p] = {'path':address,'sha256':digest,'size':len(b)}
    common['privateTimeAssets'] = private_time_descriptors

# P-29 narration bytes are pinned to the source commit and separately published
# at immutable, release-scoped addresses. Existing approved PNGs stay in place.
student_appearance_enabled = (candidate/'preview/web/student-appearance-view.js').is_file()
student_appearance_media = {}
student_appearance_descriptors = {}
if student_appearance_enabled:
    assert root_player and common.get('runtimePinned') is True
    assert 'studentAppearanceNarrations' not in common
    source_rows = subprocess.check_output(['git','ls-tree','-r','-z',common['sourceCommit'],'--','web/assets/characters/students'])
    source_pins = {m[2]:m[1] for row in source_rows.decode().split('\0') if row
                   for m in [re.fullmatch(r'100(?:644|755) blob ([a-f0-9]{40})\t([^\n]+)',row)] if m}
    wear = {'uniform-summer','uniform-winter','sports-summer','sports-winter'}
    expressions = {'calm','happy','angry','sad','surprised','embarrassed'}
    all_narrations = set()
    for n in range(1,45):
        ident = f'student-{n:03d}'
        logical = f'web/assets/characters/students/{ident}/{ident}-narrations.json'
        source = candidate/'preview'/logical
        assert source.is_file() and not source.is_symlink(), logical
        b = source.read_bytes()
        assert source_pins.get(logical) == blob(b) and 1 <= len(b) <= 16384, ('P-29 source pin mismatch',logical)
        data = json.loads(b)
        assert set(data) == {'studentId','narrations'} and data['studentId'] == ident, logical
        assert set(data['narrations']) == wear, logical
        for group in data['narrations'].values():
            assert set(group) == expressions and all(isinstance(t,str) and 45 <= len(re.findall(r'[\u3400-\u9fff]',t)) <= 65 for t in group.values()), logical
        for group in data['narrations'].values():
            for line in group.values():
                assert line not in all_narrations, ('duplicate P-29 narration',logical)
                all_narrations.add(line)
        for outfit in wear:
            png = f'preview/web/assets/characters/students/{ident}/{ident}-full-sheet-{outfit}.png'
            image = candidate/png
            assert image.is_file() and not image.is_symlink(), png
            assert source_pins.get(png.removeprefix('preview/')) == blob(image.read_bytes()) == before[png]['sha'], ('P-29 approved PNG changed',png)
        digest = sha(b)
        address = f'preview/releases/{rid}/student-narrations/{ident}.{digest}.json'
        assert address not in student_appearance_media and 'preview/'+logical not in before, logical
        student_appearance_media[address] = b
        student_appearance_descriptors[logical] = {'path':address,'sha256':digest,'size':len(b)}
    assert len(all_narrations) == 1056
    assert {p for p in source_pins if p.endswith('-narrations.json')} == set(student_appearance_descriptors)
    common['studentAppearanceNarrations'] = student_appearance_descriptors

# Leave the previous module graph intact. Publish changed modules and all
# importers that refer to them as immutable siblings. This keeps relative asset
# / data base URLs, and lets cache keep the old bytes under the old paths.
pages = ('preview','stories','studio')
entry = {'preview':'preview/web/game.js', 'stories':'stories/reader.js', 'studio':'preview/web/studio.js'}
code = {}
# The isolated workshop's srcdoc loads classic scripts and CSS by relative name.
# Keep this directory together instead of renaming individual files like ESM.
gallery_source = 'preview/web/studio-animations/'
gallery_files = {}
for directory in ('preview/src','preview/web','stories'):
    for f in sorted((candidate/directory).rglob('*')):
        if not f.is_file() or f.suffix not in ('.js','.css'):
            continue
        p = f.relative_to(candidate).as_posix()
        if p.startswith(('preview/web/assets/','stories/data/','stories/p-data/')) or f.name in ('candidate-entry.js','health.js','health.css','player-resource-sw.js'):
            continue
        if p.startswith(gallery_source) and p not in private_time_code:
            gallery_files[p.removeprefix(gallery_source)] = f.read_bytes()
        else:
            code[p] = f.read_bytes()

# Resolve static ESM exports/imports and explicit new URL('./*.js', import.meta.url)
# in the Worker, dynamic reader and story library. Parse actual JS, not comments.
js_files = [str(candidate/p) for p in code if p.endswith('.js')]
raw_refs = json.loads(subprocess.check_output(
    ['node', str(Path(__file__).with_name('module-refs.mjs').resolve())],
    input=json.dumps(js_files).encode()))
deps = {}
for f, refs in raw_refs.items():
    p = Path(f).relative_to(candidate).as_posix()
    deps[p] = []
    for start,end,spec in refs:
        target = posixpath.normpath(posixpath.join(posixpath.dirname(p),spec))
        assert target in code, (p, target)
        deps[p].append((start,end,target))
for p,b in code.items():
    if p.endswith('.css'):
        assert not re.search(rb'@import\b', b), ('CSS @import needs version graph support',p)
save_modules = {'preview/web/game.js','preview/web/progress-worker.js'}
player_animation_owner = 'preview/web/career-animation-player.js'
player_animation_source = 'player/'
player_animation_files = {'program.js','scene.js','encounters.js','cues.js','moments.js','player.js','style.css'}
player_animation_root = f'preview/releases/{rid}/animation-player/'
player_animation_pack = {}
if player_animation_owner in code:
    if not root_player:
        raise ValueError('A release with career animation must pin the complete root-player animation package')
    player_animation_pack = {player_animation_root+name:gallery_files[player_animation_source+name]
                             for name in sorted(player_animation_files)}

def pinned_blob(path):
    stored = before[path]['sha']
    data = subprocess.check_output(['git','cat-file','blob',stored])
    assert blob(data) == stored, ('mismatched pinned blob', path)
    return data

# An existing release may already use immutable siblings. Reuse their exact
# bytes and URLs instead of cloning that whole graph under the next release id.
prior_paths = {}
previous = None
if 'three-page-release.json' in before:
    old_seal = json.loads(pinned_blob('three-page-release.json'))
    prior_player = 'preview/player-resources-' + old_seal['releaseId'][:16] + '.json'
    if prior_player in before:
        data = pinned_blob(prior_player)
        assert sha(data) == pinned_blob(prior_player+'.sha256').decode().strip()
        previous = json.loads(data)
        for key in ('releaseId','sourceCommit'):
            assert previous[key] == old_seal[key], ('previous player seal mismatch', key)
    else:
        assert not any(p.startswith('preview/player-resources-') for p in before), 'missing previous player catalog'
    if old_manifest_path := old_seal.get('moduleManifest'):
        assert re.fullmatch(r'preview/manifest-[a-f0-9]{16}\.json', old_manifest_path)
        old_manifest = pinned_blob(old_manifest_path)
        assert sha(old_manifest) == old_seal['moduleManifestSHA256']
        # A layered Pages release may retain both the original and its
        # refinement under the same logical module name. Check every listed
        # file against the Git inventory; reuse only one unambiguous mapping.
        prior_aliases = {}
        for path in json.loads(old_manifest):
            assert path in before, ('previous manifest path missing from pinned Pages tree',path)
            logical = re.sub(r'\.r-[a-f0-9]{16}(?=\.(?:js|css)$)', '',path)
            if logical in code:
                prior_aliases.setdefault(logical, []).append(path)
        for logical, paths in prior_aliases.items():
            if len(paths) == 1:
                prior_paths[logical] = paths[0]
            else:
                release_aliases = [p for p in paths if '.r-'+old_seal['releaseId'][:16]+'.' in p]
                assert len(release_aliases) == 1, ('ambiguous prior aliases', logical, paths)
                prior_paths[logical] = release_aliases[0]
                print('prior alias refinement:', logical, '->', release_aliases[0], file=sys.stderr)

def prior_path(p):
    return prior_paths.get(p,p)

def render_module(p, path_for):
    b = code[p]
    for start,end,target in reversed(deps.get(p,[])):
        path = path_for(target)
        if path == target:
            continue
        relative = posixpath.relpath(path,posixpath.dirname(p))
        if not relative.startswith('.'):
            relative = './' + relative
        b = b[:start] + json.dumps(relative).encode() + b[end:]
    if p == player_animation_owner:
        anchor = b"new URL('./studio-animations/player/',import.meta.url)"
        assert b.count(anchor) == 1, ('invalid player animation package anchor',p)
        relative = posixpath.relpath(player_animation_root.rstrip('/'),posixpath.dirname(p))+'/'
        b = b.replace(anchor, f"new URL('{relative}',import.meta.url)".encode())
    # Apply namespace after the byte-range rewrites (it changes byte length).
    if p in save_modules:
        anchor = b'three-page-formal-candidate-v1'
        assert b.count(anchor) == 1
        b = b.replace(anchor,b'three-page-formal-integrated-v1')
    return b

versioned = {p for p in code if before.get(prior_path(p),{}).get('sha') != blob(render_module(p,prior_path))}
while True:
    new = {p for p,rows in deps.items() if any(t in versioned for _,_,t in rows)} - versioned
    if not new:
        break
    versioned |= new

def release_path(p):
    if p not in versioned:
        return prior_path(p)
    stem, ext = posixpath.splitext(p)
    return f'{stem}.r-{rid[:16]}{ext}'

staged = {release_path(p): render_module(p,release_path) for p in sorted(code)}
assert len(staged) == len(code)
if private_time_enabled:
    assert private_time_code <= set(code) and private_time_owner in code
    painters = [release_path(p) for p in sorted(private_time_code)]
    assert all(re.fullmatch(r'preview/web/studio-animations/player/private-time/(?:0[0-9]|1[0-5])-[a-z-]+\.r-[a-f0-9]{16}\.js',p)
               and p in staged for p in painters)
    common['privateTimeModules'] = painters
    assert private_time_gallery in gallery_files
    # Keep the one animation core and registry in preview's immutable ESM
    # graph. The studio adapter imports exactly those two shared instances.
    raw = gallery_files[private_time_gallery]
    for module in ('private-time-assets.js','private-time-player.js'):
        source = f"'../{module}'".encode()
        assert raw.count(source) == 1, ('missing/ambiguous P-23 Studio import',module)
        path = release_path('preview/web/'+module)
        assert path in staged
        raw = raw.replace(source, json.dumps('../../'+path).encode())
    gallery_files[private_time_gallery] = raw

# Pin the live workshop directory to this inventory. No independent asset update.
gallery_link = 'src="./web/studio-animations/gallery.js"'
live_studio = pinned_blob('studio/index.html').decode() if 'studio/index.html' in before else ''
gallery_roots = re.findall(r'src="\.\./(studio/animations-(?:v[0-9]+|r-[a-f0-9]{16})/)gallery\.js"',live_studio)
if gallery_files or gallery_roots:
    if len(gallery_roots) != 1 or 'gallery.js' not in gallery_files:
        raise ValueError('Missing or ambiguous studio animation gallery')
    gallery_root = gallery_roots[0]
    published = {p:before[p]['sha'] for p in before if p.startswith(gallery_root)}
    gallery = {gallery_root+p:b for p,b in gallery_files.items()}
    if private_time_enabled:
        expected = set(published) | {gallery_root+private_time_gallery}
        editable = {gallery_root+p for p in ('gallery.js','gallery.css',private_time_gallery)}
        assert set(gallery) == expected, 'unexpected addition/removal in Studio package'
        assert all(published[p] == blob(gallery[p]) for p in set(published)-editable), 'legacy studio animation package changed'
    if {p:blob(b) for p,b in gallery.items()} != published:
        if not root_player or (not private_time_enabled and set(gallery) != set(published)):
            raise ValueError('Studio gallery differs from published files; review separately')
        # The 25-B player shares the animation engine with the workshop. Keep the
        # old workshop package intact; stage a new content-pinned sibling only.
        gallery_root = f'studio/animations-r-{rid[:16]}/'
        gallery = {gallery_root+p:b for p,b in gallery_files.items()}
    staged.update(gallery)

staged.update(player_animation_pack)
manifest_path = 'preview/manifest-'+rid[:16]+'.json'
manifest = dump({p:sha(b) for p,b in sorted(staged.items())})
common.update(schema='teacher-hell-three-page-release/1', status='verified-source-public-layout',
              moduleManifest=manifest_path, moduleManifestSHA256=sha(manifest))
navigation_worker = (candidate/'preview/web/player-resource-sw.js').read_bytes()
worker_scripts = {'preview/player-resource-sw.js':navigation_worker}
if root_player:
    anchor = b"const entryMode = 'preview';"
    assert navigation_worker.count(anchor) == 1
    worker_scripts['player-resource-sw.js'] = navigation_worker.replace(anchor, b"const entryMode = 'root';")
    common['playerNavigationWorkers'] = {path:sha(data) for path,data in worker_scripts.items()}
if root_canonical:
    common['playerEntryPolicy'] = 'canonical-root'
commonbytes = dump(common)
staged[manifest_path] = manifest
assert not set(private_time_media) & staged.keys()
staged.update(private_time_media)
assert not set(student_appearance_media) & staged.keys()
staged.update(student_appearance_media)
staged['three-page-release.json'] = commonbytes
replaceable = {'three-page-release.json','preview/preview-release.json',
               'stories/formal-data/index.json','stories/p-data/index.json','preview/player-resource-sw.js'}
replaceable |= {f'{p}/{name}' for p in pages for name in ('index.html','release.json')}
for page in pages:
    p = candidate/page
    gate = 'release-entry-'+rid[:16]+'.js'
    h = (p/'index.html').read_text().replace('candidate-entry.js',gate)
    if page == 'studio' and (gallery_files or gallery_link in h):
        if not gallery_files or h.count(gallery_link) != 1 or '<base href="../preview/">' not in h:
            raise ValueError('Invalid studio animation gallery entry')
        h = h.replace(gallery_link, f'src="../{gallery_root}gallery.js"')
    assert '</head>' in h
    h = h.replace('</head>',f'<meta name="preview-version" content="{rid[:12]}"></head>',1)
    def stylesheet(m):
        basedir = 'preview' if page == 'studio' else page
        path = posixpath.normpath(posixpath.join(basedir,m[1]))
        assert path in code, (page,path)
        return f'href="./{posixpath.relpath(release_path(path),basedir)}"'
    h = re.sub(r'href="(\./[^"]+\.css)"',stylesheet,h)
    s = (p/'candidate-entry.js').read_text()
    guard = " if(!['localhost','127.0.0.1','[::1]'].includes(location.hostname))throw Error('隔離候選版不得在公開站啟用');\n"
    assert s.count(guard) == 1
    s = s.replace(guard,'').replace('候選版本驗證未通過：','發布版本驗證未通過，請重新整理：')
    s = s.replace('if(r.releaseId!==meta.releaseId',"if(r.status!=='verified-source-public-layout'||r.releaseId!==meta.releaseId")
    basedir = 'preview' if page == 'studio' else page
    old = './' + posixpath.relpath(entry[page],basedir)
    actual = './' + posixpath.relpath(release_path(entry[page]),basedir)
    assert s.count(json.dumps(old)) == 1
    s = s.replace(json.dumps(old),json.dumps(actual))
    anchor = ' document.documentElement.dataset.releaseId=r.releaseId;'
    assert s.count(anchor) == 1
    manifest_url = '../' + manifest_path
    s = s.replace(anchor,
       f' if(r.moduleManifest!=={json.dumps(manifest_path)}||await hex(await (await load({json.dumps(manifest_url)})).arrayBuffer())!==r.moduleManifestSHA256)throw Error("程式清冊與發布不符");\n'+anchor)
    p23_gate = ''
    p29_gate = ''
    if page in ('preview','studio'):
        store = './' + release_path('preview/web/player-resource-store.js').removeprefix('preview/')
        if private_time_enabled:
            cache_only = 'true' if page == 'preview' else 'false'
            p23_gate = (
                f' const privateTimeStore=await import(new URL({json.dumps(store)},document.baseURI).href);\n'
                f' document.privateTimeAsset=privateTimeStore.createSealedPrivateTimeAssetReader({{projectRoot:new URL("../",document.baseURI),'
                f'sealedRelease:{{...r,commonSHA256:meta.commonSHA256}},fromCacheOnly:{cache_only}}});\n')
        if student_appearance_enabled:
            cache_only = 'true' if page == 'preview' else 'false'
            p29_gate = (
                f' const studentAppearanceStore=await import(new URL({json.dumps(store)},document.baseURI).href);\n'
                f' document.studentAppearanceAsset=studentAppearanceStore.createSealedStudentAppearanceAssetReader({{projectRoot:new URL("../",document.baseURI),'
                f'sealedRelease:{{...r,commonSHA256:meta.commonSHA256}},fromCacheOnly:{cache_only}}});\n')
    if page == 'studio':
        # The gallery scripts are classic iframe scripts. Pass them a lazy
        # reader tied to the already verified release, not a second manifest.
        s = s.replace(anchor, p23_gate+p29_gate+
            (' void privateTimeStore.pinStudioPrivateTime(r.releaseId);\n' if p23_gate else '')+
            f' let studioReader; document.studioAnimationAsset = async (url,options) => (await '
            f'(studioReader ??= import(new URL({json.dumps(store)},document.baseURI).href).then(m=>m.createSharedAssetReader({{'
            f'projectRoot:new URL("../",document.baseURI),sealedRelease:{{...r,commonSHA256:meta.commonSHA256}}}}))))(url,options);\n'+anchor)
    if page == 'preview':
        launcher = './' + release_path('preview/web/player-download-ui.js').removeprefix('preview/')
        s = s.replace(anchor,
            f' await (await import({json.dumps(launcher)})).preparePlayerResources(r,meta);\n'+p23_gate+p29_gate+anchor)
        failure_anchor = "target.textContent='發布版本驗證未通過，請重新整理：'+e.message;"
        assert s.count(failure_anchor) == 1
        s = s.replace(failure_anchor, failure_anchor +
            ' const repair=document.createElement("a");const current=new URL(location.href);current.hash="";current.searchParams.set("repair-player-assets","1");repair.href=current.href;'
            'repair.textContent="重新檢查及修復遊戲資源";target.append(document.createElement("br"),repair);')
    meta = json.loads((p/'release.json').read_bytes())
    assert meta['sourceCommit'] == common['sourceCommit'] and meta['releaseId'] == rid
    meta['commonSHA256'] = sha(commonbytes)
    staged[f'{page}/{gate}'] = s.encode()
    staged[f'{page}/index.html'] = h.encode()
    staged[f'{page}/release.json'] = dump(meta)
    if page == 'preview' and root_player:
        # Keep canonical/OG identity correct without moving shared asset URLs.
        public = 'https://franksky1207.github.io/teacher-hell/'
        assert h.count('<head>') == 1 and h.count(public + 'preview/"') == 2
        root_html = h.replace(public + 'preview/"', public + '"').replace('<head>', '<head><base href="./preview/">', 1)
        staged['index.html'] = root_html.encode()

meta = json.loads((candidate/'preview/preview-release.json').read_bytes())
meta['sourceBranch'] = 'main'
staged['preview/preview-release.json'] = dump(meta)
staged['stories/formal-data/index.json'] = read_index
staged['stories/p-data/index.json'] = p_index
# This publication procedure preserves approved live raw content and assets.
# Any mismatch must be reviewed as an independent content/assets release.
immutable_names = []
unauthorized = []
narration = common.get('transitionNarration')
if narration is not None:
    exact = {f'preview/web/assets/narration/transitions/{name}.json' for name in
             ('weekday', 'holiday-morning', 'holiday-afternoon', 'holiday-evening')}
    exact |= {f'preview/web/assets/narration/transitions/p5/{name}.json' for name in
              ('teachers-day', 'halloween', 'clubs', 'university-fair', 'class-song', 'english-song')}
    assert set(narration) == exact and common.get('runtimePinned') is True
    assert all(re.fullmatch(r'[a-f0-9]{64}', h) and
               sha((candidate / p).read_bytes()) == h for p,h in narration.items())

for pattern in ('preview/web/assets/**/*','preview/content/events-v1/**/*','stories/p-data/story/*'):
    for f in (candidate).glob(pattern):
        if f.is_file():
            p = f.relative_to(candidate).as_posix()
            if private_time_enabled and p.startswith('preview/'+private_time_asset_root):
                continue  # validation above; never put logical source paths in the overlay
            if p.removeprefix('preview/') in student_appearance_descriptors:
                continue  # only immutable narration addresses may be published
            b = f.read_bytes()
            if before.get(p,{}).get('sha') != blob(b):
                if narration and p in narration and p not in before:
                    # Only allowlisted narration leaves from pinned source
                    # bytes. No overwrite of an existing raw leaf.
                    staged[p] = b
                    continue
                unauthorized.append(p)
            immutable_names.append(p)
if unauthorized:
    raise ValueError('Separate asset or manuscript release authorization required: ' + ', '.join(sorted(unauthorized)))
# Resolve the player closure only after immutable module names are final.
calibration = 'preview/web/portrait-calibration.json'
assert before[calibration]['sha'] == blob((candidate/calibration).read_bytes())
player_path = 'preview/player-resources-'+rid[:16]+'.json'
with tempfile.TemporaryDirectory(dir=candidate.parent) as directory:
    for path, data in staged.items():
        target = Path(directory)/path
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_bytes(data)
    diff_path = Path(directory)/'player-diff.json'
    graph = {'previous':previous,'rootCanonical':root_canonical,'paths': {p:release_path(p) for p in code},
             'edges': {p:[target for _,_,target in refs] for p,refs in deps.items()},
             'animation':{'owner':player_animation_owner,'files':sorted(player_animation_pack)} if player_animation_pack else None}
    staged[player_path] = subprocess.check_output(
        ['node', str(Path(__file__).resolve().parents[1]/'build-player-resources.mjs'),
         directory, candidate, legacy, diff_path], input=json.dumps(graph).encode())
    # The catalog generator writes transport containers in its temp stage.
    # Carry only the catalog's verified content-addressed packs to the plan.
    generated_pack_paths = set()
    for pack in json.loads(staged[player_path]).get('packs', []):
        path = pack['path']
        assert re.fullmatch(r'preview/player-packs/[a-f0-9]{64}\.bin', path)
        assert path not in generated_pack_paths and path not in staged
        data = (Path(directory)/path).read_bytes()
        assert len(data) == pack['size'] and path == 'preview/player-packs/'+sha(data)+'.bin'
        generated_pack_paths.add(path)
        staged[path] = data
    player_diff = json.loads(diff_path.read_bytes())
# The canonical deployment uses the preview HTML only to derive the
# shared entry links. Do not restore the retired preview player entrance.
if root_canonical:
    del staged['preview/index.html']
staged.update(worker_scripts)
if root_player:
    replaceable |= {'index.html', 'player-resource-sw.js'}
# Sidecar is outside the catalog because the catalog includes the entry and
# page bytes. Both use the immutable release-derived name; the game separately
# checks the seal and all shared index hashes before permitting installation.
staged[player_path + '.sha256'] = (sha(staged[player_path]) + '\n').encode()
after = dict(before)
changes = []
reused = list(immutable_names)
for p,b in sorted(staged.items()):
    prev = before.get(p)
    h = blob(b)
    if prev and prev['sha'] == h:
        assert prev['size'] == len(b)
        reused.append(p)
        continue
    is_versioned = p in {release_path(x) for x in versioned} or p in (manifest_path, player_path, player_path + '.sha256') or p in {f'{page}/release-entry-{rid[:16]}.js' for page in pages}
    is_versioned |= p in generated_pack_paths or p in private_time_media or p in student_appearance_media
    is_versioned |= narration is not None and p in narration
    is_versioned |= p in player_animation_pack or bool(root_player and p.startswith(f'studio/animations-r-{rid[:16]}/'))
    assert p in replaceable or (is_versioned and prev is None), ('unapproved path or immutable collision',p)
    assert prev is None or prev['mode'] == '100644'
    after[p] = {'path':p,'size':len(b),'sha':h,'mode':'100644','type':'blob'}
    changes.append({'path':p,'sha':h,'bytes':len(b),'oldSha':prev['sha'] if prev else None,'oldBytes':prev['size'] if prev else 0})
start = sum(x['size'] for x in before.values())
end = sum(x['size'] for x in after.values())
if end >= 1_000_000_000:
    raise ValueError('Pages must stay below 1,000,000,000 bytes')
assert all(x in after and after[x]['sha'] == before[x]['sha'] for x in before
           if x.startswith(('preview-p/','preview/web/assets/','preview/private-time/','studio/v-')))
for c in changes:
    f=out/c['path']
    f.parent.mkdir(parents=True,exist_ok=True)
    f.write_bytes(staged[c['path']])
generated_js = [str(out/c['path']) for c in changes if c['path'].endswith('.js')]
# Fail before emitting a verified overlay receipt if any rewrite produced invalid JS.
subprocess.run(['node', str(Path(__file__).with_name('module-refs.mjs').resolve())],
               input=json.dumps(generated_js).encode(),stdout=subprocess.DEVNULL,check=True)
# Inventory only. Never convert the complement into automatic deletions.
# staged includes the three entry gates, the module graph and the worker.
current = set(staged) | {row['path'] for row in json.loads(staged[player_path])['files']} | {'.nojekyll'}
assert current <= after.keys(), sorted(current - after.keys())
assert set(immutable_names) <= current, sorted(set(immutable_names) - current)
counts=Counter(c['path'].split('/')[0] for c in changes)
receipt={'currentPaths':sorted(current), 'reviewOnlyOutsideRelease':sorted(after.keys()-current),
    'playerManifest':player_path, 'playerManifestSHA256':sha(staged[player_path]),
    'playerBaseline':previous['releaseId'] if previous else None, 'playerDiff':player_diff,
    'base':inv['sha'], 'sourceCommit':common['sourceCommit'], 'releaseId':rid,
    'beforeBytes':start,'afterBytes':end,'growthBytes':end-start, 'playerEntries':['/'] if root_canonical else (['/','/preview/'] if root_player else ['/preview/']),
    'add':sum(x['oldSha'] is None for x in changes),'replace':sum(x['oldSha'] is not None for x in changes),'delete':0,
    'reuse':len(reused),'assetReuse':sum(p.startswith('preview/web/assets/') for p in reused),
    'changedByArea':dict(counts),'changes':changes,'reused':reused}
(out.parent/(out.name+'-plan.json')).write_bytes(dump(receipt))
print(dump({k:v for k,v in receipt.items() if k not in ('changes','reused','playerDiff','currentPaths','reviewOnlyOutsideRelease')}).decode())
