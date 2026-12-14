"""Apply a narrowly scoped compatibility adapter to a COPY of the Pages planner."""
import argparse
from pathlib import Path
parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('planner_copy',type=Path)
a=parser.parse_args()
s=a.planner_copy.read_text()
old="""        for path in json.loads(old_manifest):
            logical = re.sub(r'\\.r-[a-f0-9]{16}(?=\\.(?:js|css)$)', '',path)
            if logical not in code:
                continue
            assert path in before and logical not in prior_paths
            prior_paths[logical] = path"""
new="""        # A layered Pages release may retain both the original and its
        # refinement under the same logical module name. Check every listed
        # file against the Git inventory; reuse only one unambiguous mapping.
        prior_aliases = {}
        for path in json.loads(old_manifest):
            assert path in before, ('previous manifest path missing from pinned Pages tree',path)
            logical = re.sub(r'\\.r-[a-f0-9]{16}(?=\\.(?:js|css)$)', '',path)
            if logical in code:
                prior_aliases.setdefault(logical, []).append(path)
        for logical, paths in prior_aliases.items():
            if len(paths) == 1:
                prior_paths[logical] = paths[0]
            else:
                release_aliases = [p for p in paths if '.r-'+old_seal['releaseId'][:16]+'.' in p]
                assert len(release_aliases) == 1, ('ambiguous prior aliases', logical, paths)
                prior_paths[logical] = release_aliases[0]
                print('prior alias refinement:', logical, '->', release_aliases[0], file=sys.stderr)"""
assert s.count(old)==1, 'Unexpected planner revision; refusing to adapt'
s=s.replace(old,new)
old = "    player_diff = json.loads(diff_path.read_bytes())"
new = """    # The catalog generator writes transport containers in its temp stage.
    # Carry only the catalog's verified content-addressed packs to the plan.
    generated_pack_paths = set()
    for pack in json.loads(staged[player_path]).get('packs', []):
        path = pack['path']
        assert re.fullmatch(r'preview/player-packs/[a-f0-9]{64}\\.bin', path)
        assert path not in generated_pack_paths and path not in staged
        data = (Path(directory)/path).read_bytes()
        assert len(data) == pack['size'] and path == 'preview/player-packs/'+sha(data)+'.bin'
        generated_pack_paths.add(path)
        staged[path] = data
    player_diff = json.loads(diff_path.read_bytes())"""
assert s.count(old)==1
s=s.replace(old,new)
old = '    is_versioned |= p in player_animation_pack'
assert s.count(old)==1
s=s.replace(old, '    is_versioned |= p in generated_pack_paths\n'+old)
a.planner_copy.write_text(s)
