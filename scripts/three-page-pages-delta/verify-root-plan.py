"""Review a pinned, local 25-D Pages overlay and rehearse its backout.

Uses a temporary Git index only. No branches, pushes, published files, or save
data are touched. Takes: PAGES_COMMIT INVENTORY OVERLAY OVERLAY_PLAN.
"""
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys
import tempfile

base_commit, inv_file, overlay_dir, plan_file = sys.argv[1:]
assert re.fullmatch(r"[a-f0-9]{40}", base_commit)
inventory = json.loads(Path(inv_file).read_text())
plan = json.loads(Path(plan_file).read_text())
overlay = Path(overlay_dir).resolve()
original = {x["path"]: x for x in inventory["tree"] if x["type"] == "blob"}
assert not inventory["truncated"] and len(original)==sum(x["type"]=="blob" for x in inventory["tree"])
assert all(x["mode"] in ("100644","100755") for x in original.values())

def git(*args, data=None, env=None):
    return subprocess.check_output(["git", *args], input=data, env=env)

base_tree = git("rev-parse",base_commit+"^{tree}").decode().strip()
assert base_tree == inventory["sha"] == plan["base"]
raw = git("ls-tree","-rz",base_commit).decode("utf-8")
ls_tree = {}
for row in raw.split("\0"):
    if row:
        header,path = row.split("\t",1)
        mode,kind,sha = header.split()
        assert kind=="blob"
        ls_tree[path] = (mode,sha)
assert ls_tree=={p:(row["mode"],row["sha"]) for p,row in original.items()}

changes = plan["changes"]
assert len(changes)==len({r["path"] for r in changes})==plan["add"]+plan["replace"]
assert not plan["delete"]
assert plan["beforeBytes"]==sum(x["size"] for x in original.values())
assert plan["afterBytes"] < 1_000_000_000
assert plan["afterBytes"]-plan["beforeBytes"]==plan["growthBytes"]==sum(r["bytes"]-r["oldBytes"] for r in changes)
assert {"index.html","player-resource-sw.js","three-page-release.json","preview/index.html"} <= {r["path"] for r in changes}
assert not {"index.html","player-resource-sw.js"} & original.keys()
assert {p.relative_to(overlay).as_posix() for p in overlay.rglob("*") if p.is_file()}=={r["path"] for r in changes}
for r in changes:
    p=r["path"]
    assert p in {"index.html","player-resource-sw.js","three-page-release.json"} or p.startswith(("preview/","stories/","studio/"))
    assert "/web/assets/" not in p and not p.startswith("preview-p/")
    assert not any(x in {"",".",".."} for x in p.split("/"))
    b=(overlay/p).read_bytes()
    assert len(b)==r["bytes"]
    assert hashlib.sha1(f"blob {len(b)}\0".encode()+b).hexdigest()==r["sha"]
    old=original.get(p)
    assert (old or {}).get("sha")==r["oldSha"] and (old or {}).get("size",0)==r["oldBytes"]
assert sum(r["oldSha"] is None for r in changes)==plan["add"]
assert sum(r["oldSha"] is not None for r in changes)==plan["replace"]

with tempfile.TemporaryDirectory(prefix="phase25-tree-") as tmp:
    env={**os.environ,"GIT_INDEX_FILE":tmp+"/index","GIT_NO_LAZY_FETCH":"1"}
    git("read-tree",base_commit,env=env)
    def set_rows(rows):
        data="".join(f"{mode} {sha}\t{path}\0" for mode,sha,path in rows).encode()
        git("update-index","--info-only","-z","--index-info",data=data,env=env)
    def write_tree():
        return git("write-tree","--missing-ok",env=env).decode().strip()
    before = write_tree()
    assert before==base_tree
    set_rows([(original.get(r["path"],{}).get("mode","100644"),r["sha"],r["path"]) for r in changes])
    candidate=write_tree()
    assert candidate!=before
    inverse=[(original[r["path"]]["mode"],r["oldSha"],r["path"]) for r in changes if r["oldSha"]]
    remove_new=[("0","0"*40,r["path"]) for r in changes if not r["oldSha"]]
    # Restore mutable entry references, retain the extra versioned resources.
    # This is a dry tree exercise only; see 25-F procedure for retiring a
    # root worker already registered on real browsers after a future release.
    drop_root=[r for r in remove_new if r[2] in ("index.html","player-resource-sw.js")]
    set_rows(inverse+drop_root)
    retained=write_tree()
    set_rows(remove_new)
    assert write_tree()==base_tree

meta=json.loads((overlay/"three-page-release.json").read_text())
assert meta.get("runtimePinned") is True and meta["sourceCommit"]==plan["sourceCommit"] and meta["releaseId"]==plan["releaseId"]
result={
    "status":"isolated-nonpublishing-plan-verified","sourceCommit":plan["sourceCommit"],
    "pagesBaseCommit":base_commit,"baseTree":before,"projectedTree":candidate,
    "rootEntriesBackoutTreeRetainingNewResources":retained,"exactInverseTree":base_tree,
    "releaseId":plan["releaseId"],"previousReleaseId":plan["playerBaseline"],
    "commonSealSHA256":hashlib.sha256((overlay/"three-page-release.json").read_bytes()).hexdigest(),
    "moduleManifest":meta["moduleManifest"],"moduleManifestSHA256":meta["moduleManifestSHA256"],
    "playerManifest":plan["playerManifest"],"playerManifestSHA256":plan["playerManifestSHA256"],
    "beforeBytes":plan["beforeBytes"],"afterBytes":plan["afterBytes"],"growthBytes":plan["growthBytes"],
    "add":plan["add"],"replace":plan["replace"],"delete":plan["delete"],
    "assetReuse":plan["assetReuse"],"changedByArea":plan["changedByArea"],"changes":changes
}
print(json.dumps(result,ensure_ascii=False,indent=2))
