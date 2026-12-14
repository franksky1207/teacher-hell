"""Generate and validate only a localhost source-pinned three-page candidate."""
import hashlib
import json
from pathlib import Path
import subprocess
import sys
root=Path(sys.argv[1]).resolve()
build=Path(sys.argv[2]).resolve()
def digest(path):
    with path.open("rb") as f:return hashlib.file_digest(f,"sha256").hexdigest()
def run(*args):
    return subprocess.check_output(args,cwd=root,text=True)
m=json.loads((build/"manifest.json").read_text())
for rel,wanted in m.items():
    p=build/rel
    if digest(p)!=wanted:raise ValueError("stale engineering build "+rel)
actual={str(p.relative_to(build)) for p in build.rglob("*") if p.is_file()}-{"manifest.json"}
if actual!=set(m):raise ValueError("unsealed engineering build path")
sha=run("git","rev-parse","HEAD").strip()
work="work/phase26-27-integration-static"
inputs=work+"/inputs"
candidate=work+"/candidate"
source=json.loads(run("node","scripts/three-page-release.mjs",sha,inputs))
out=json.loads(run("node","scripts/assemble-three-page-candidate.mjs",inputs,candidate,"--require-source-pin"))
cand=root/candidate
common_path=cand/"three-page-release.json"
common=json.loads(common_path.read_text())
assert common["sourceCommit"]==sha and common["runtimePinned"] is True
for name in ("preview","stories","studio"):
    meta=json.loads((cand/name/"release.json").read_text())
    assert meta["page"]==name and meta["commonSHA256"]==digest(common_path)
    assert meta["releaseId"]==common["releaseId"] and meta["sourceCommit"]==sha
assert digest(cand/"stories/data/index.json")==common["tgIndexSHA256"]
assert digest(cand/"stories/p-data/index.json")==common["pIndexSHA256"]
assert digest(cand/"source-contract.json")==common["sourceContractSHA256"]
extra=run("node","--input-type=module","-e",'''
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {join} from "node:path";
import {createHash} from "node:crypto";
import {registerMedia} from "./scripts/player-catalogs.mjs";
import {buildPlayerPacks} from "./scripts/player-download-packs.mjs";
import {careerAnimationRendererFiles} from "./web/career-animation-player.js";
const path=process.argv[1], hash=x=>createHash("sha256").update(x).digest("hex");
const rows=new Map(), edges=new Map();
const read=p=>readFileSync(join(path,p));
registerMedia((owner,deps)=>edges.set(owner,[...(edges.get(owner)??[]),...deps]),(key,category,expected,background="all")=>{
  const file=read(key),sha256=hash(file);
  if(expected)assert.equal(sha256,expected);
  rows.set(key,{path:key,category,background,sha256,size:file.length});
  return key;
});
for(const [owner,deps] of edges){
  read("preview/"+owner);
  for(const file of deps)assert(rows.has(file),file);
}
for(const name of careerAnimationRendererFiles) assert(read("preview/web/studio-animations/player/"+name).length>0);
const packs=buildPlayerPacks([...rows.values()].sort((a,b)=>a.path.localeCompare(b.path)),read,(key,bytes)=>{
  assert.equal(key,"preview/player-packs/"+hash(bytes)+".bin");
});
console.log(JSON.stringify({media:rows.size,owners:edges.size,animationRenderer:careerAnimationRendererFiles,packDryRun:packs.length,packBytes:packs.reduce((n,p)=>n+p.size,0)}));
''',candidate)
doc={"sourceCommit":sha,"engineeringManifestFiles":len(m),"counts":source["counts"],"coverage":json.loads(extra),"commonSha256":digest(common_path),"candidate":out,"boundary":"localhost source-pinned static closure; not an overlay or publication"}
print(json.dumps(doc,ensure_ascii=False,indent=2))
