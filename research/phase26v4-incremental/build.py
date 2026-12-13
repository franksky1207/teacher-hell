"""Apply a pinned V4 incremental-engine patch in an isolated output tree."""
import argparse,hashlib,os,shutil,subprocess
from pathlib import Path,PurePosixPath
p=argparse.ArgumentParser(description=__doc__)
p.add_argument('retained',type=Path);p.add_argument('dest',type=Path)

a=p.parse_args();here=Path(__file__).resolve().parent
base,dest=a.retained.resolve(),a.dest.resolve()
if dest.exists() or dest.is_relative_to(base) or base.is_relative_to(dest):
 p.error('Output must be a new isolated directory, not the base or its ancestor/descendant')
paths={}
for row in (here/'incremental.sha256').read_text().splitlines():
 old,new,name=row.split(' ',2);part=PurePosixPath(name)
 assert not part.is_absolute() and '..' not in part.parts and name.startswith('src/')
 source=base/name
 if old=='-':assert not source.exists(),name
 else:assert hashlib.sha256(source.read_bytes()).hexdigest()==old,name
 paths[name]=new
# The build is an internal localhost candidate. The unchanged assets can
# stay linked; every patched file is an independent copy.
dest.mkdir()
for source in base.rglob('*'):
 rel=source.relative_to(base);target=dest/rel
 if source.is_dir():target.mkdir(parents=True,exist_ok=True)
 elif source.is_file():
  target.parent.mkdir(parents=True,exist_ok=True)
  if str(rel) in paths:shutil.copyfile(source,target)
  else:target.symlink_to(source)
with (here/'incremental.patch').open('rb') as stdin:
 subprocess.run(['patch','--batch','--fuzz=0','-p1'],cwd=dest,stdin=stdin,check=True)
for name,sha in paths.items():
 assert hashlib.sha256((dest/name).read_bytes()).hexdigest()==sha,name
