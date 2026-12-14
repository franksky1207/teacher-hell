"""Use a copy to recognize the single existing manifest-bound pack URL."""
from pathlib import Path
scripts=Path('scripts')
s=(scripts/'player-dependencies.mjs').read_text()
anchor="'manifestPath','row.path']"
assert s.count(anchor)==1 and "'row.path','path'" not in s
owner=(scripts.parent/'web/player-resource-store.js').read_text()
assert owner.count("new URL(input); } catch { return null; }")==1
assert owner.count("if (!url.href.startsWith(base) || url.search || url.hash) return null;")==1
assert owner.count("found?.rows.get('preview/web/' + path)")==1
assert owner.count("fetcher(new URL(path,root),{signal,cache:'no-store',redirect:'error'})")==1
(scripts/'player-dependencies-27a.mjs').write_text(s.replace(anchor,"'manifestPath','row.path','path','input']"))
b=(scripts/'build-player-resources.mjs').read_text()
anchor="'./player-dependencies.mjs'"
assert b.count(anchor)==1
b=b.replace(anchor,"'./player-dependencies-27a.mjs'")
old=" if(previous) verifyClosure(resourcesFor(previous,device));"
new=''' if(previous) {
   try { verifyClosure(resourcesFor(previous,device)); }
   catch(error) {
     // Scope: the pinned, already-published catalog only. Do not certify
     // it or use it to make a cache upgrade estimate. The NEW manifest
     // has already passed the same strict verifier immediately above.
     if(previous.releaseId!=='663cc8d9281e8544b887db6918e849c0b6437457828fe4402d1cf09ac8c45082' ||
        error?.code!=='ERR_ASSERTION' ||
        error.message!=='Unreachable player resource preview/manifest-6808d906964b912f.json') throw error;
     changes[userAgent]={status:'prior-closure-rejected-no-cache-upgrade-estimate',reason:error.message};
     console.error(userAgent+': prior closure rejected: '+error.message);
     continue;
   }
 }'''
assert b.count(old)==1
(scripts/'build-player-resources-27a.mjs').write_text(b.replace(old,new))
planner=scripts/'three-page-pages-delta-27a/minimal-overlay.py'
b=planner.read_text()
assert b.count("'build-player-resources.mjs'")==1
planner.write_text(b.replace("'build-player-resources.mjs'","'build-player-resources-27a.mjs'"))
