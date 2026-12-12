"""Build an isolated Pages-layout tree, not deployable output.

Only files enumerated in the overlay's measured release closure are copied.
Immutable assets are hard-linked when possible. Unchanged bytes must match the
pinned baseline's Git blob and size, not a file's branch/name/date.
"""
import argparse
import hashlib
import json
import os
import shutil
import subprocess
from pathlib import Path, PurePosixPath

parser=argparse.ArgumentParser(description=__doc__)
for k in ('inventory','candidate','overlay','site'):
    parser.add_argument(k,type=Path)
args=parser.parse_args()
root=args.site/'teacher-hell'
assert not root.exists(), 'refusing to overwrite an existing local site'
assert not args.site.is_symlink()
baseline=json.loads(args.inventory.read_bytes())
assert not baseline['truncated']
plan=json.loads(args.overlay.with_name(args.overlay.name+'-plan.json').read_bytes())
assert plan['base']==baseline['sha'] and plan['delete']==0
paths=plan['currentPaths']
assert paths==sorted(set(paths))
changes={c['path']:c for c in plan['changes']}
prior={p['path']:p for p in baseline['tree'] if p['type']=='blob'}
reuse=0
def blob(b):
    return hashlib.sha1(b'blob '+str(len(b)).encode()+b'\0'+b).hexdigest()
for p in paths:
    key=PurePosixPath(p)
    assert p==key.as_posix() and not key.is_absolute() and '..' not in key.parts
    changed=changes.get(p)
    src=(args.overlay if changed else args.candidate)/p
    row=changed or prior[p]
    if changed: assert src.is_file(),p
    expected=row['bytes'] if changed else row['size']
    data=src.read_bytes() if src.is_file() else None
    if data is None or len(data)!=expected or blob(data)!=row['sha']:
        if changed: raise ValueError('overlay content does not match plan: '+p)
        src=None
        data=subprocess.check_output(['git','cat-file','blob',row['sha']])
        if len(data)!=expected or blob(data)!=row['sha']:
            raise ValueError('baseline content does not match pin: '+p)
    out=root/p
    out.parent.mkdir(parents=True,exist_ok=True)
    if src is None:
        out.write_bytes(data)
    else:
        try: os.link(src,out)
        except OSError: shutil.copyfile(src,out)
        else: reuse+=1
print(json.dumps({'files':len(paths),'hardlinks':reuse,'sourceCommit':plan['sourceCommit'],
                  'releaseId':plan['releaseId'],'baselineTree':plan['base'],'path':str(root)}))
