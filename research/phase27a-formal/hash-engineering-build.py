import hashlib,json,pathlib,sys
root=pathlib.Path(sys.argv[1]); allh=hashlib.sha256()
fs=sorted(x for x in root.rglob('*') if x.is_file())
def sha(p):
 with p.open('rb') as f: return hashlib.file_digest(f,'sha256').hexdigest()
for x in fs: allh.update(f'{x.relative_to(root).as_posix()}\t{sha(x)}\n'.encode())
print(json.dumps({'files':len(fs),'manifestSHA256':sha(root/'manifest.json'),'sortedPathAndSHA256Digest':allh.hexdigest(),'bytes':sum(x.stat().st_size for x in fs)},indent=2))
