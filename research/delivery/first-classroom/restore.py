"""Recreate the original standalone root from the archived sources and pinned main blobs."""
import argparse,json,subprocess
from pathlib import Path
home=Path(__file__).resolve().parent
p=argparse.ArgumentParser(description=__doc__)
p.add_argument("source_repository",type=Path)
p.add_argument("new_bare_repository",type=Path)
args=p.parse_args()
source=args.source_repository.resolve()
out=args.new_bare_repository.resolve()
if out.exists():p.error("Restore requires a new disposable destination")
def run(directory,*cmd,data=None):
    return subprocess.run(["git","-C",str(directory),*cmd],input=data,stdout=subprocess.PIPE,check=True).stdout
m=json.loads((home/"manifest.json").read_text())
out.mkdir()
run(out,"init","--bare","--object-format=sha1")
entries=[]
for f in m["files"]:
    data=((home/f["archivedSourcePath"]).read_bytes() if f.get("archivedSourcePath") else
          run(source,"show",m["mainReference"]+":"+f["mainPath"]))
    actual=run(out,"hash-object","-w","--stdin",data=data).decode().strip()
    if (len(data),actual)!=(f["bytes"],f["blob"]):raise ValueError(f["path"])
    entries.append(f'{f["mode"]} {actual}\t{f["path"]}\0')
run(out,"update-index","-z","--index-info",data="".join(entries).encode())
tree=run(out,"write-tree").decode().strip()
if tree!=m["sourceTree"]:raise ValueError(tree)
commit=run(out,"hash-object","-w","-t","commit","--stdin",data=(home/"root-commit.raw").read_bytes()).decode().strip()
if commit!=m["sourceCommit"]:raise ValueError(commit)
if run(out,"rev-list","--count",commit).strip()!=b"1":raise ValueError("Expected a unique root commit")
run(out,"fsck","--full","--no-reflogs",commit)
run(out,"update-ref","refs/archive/first-classroom",commit)
print(json.dumps({"commit":commit,"tree":tree,"files":len(entries),"verified":True}))
