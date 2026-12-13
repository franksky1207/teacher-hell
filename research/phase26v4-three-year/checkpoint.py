"""Atomic read-only native snapshot and independently checkable payload."""
import gzip,hashlib,json,os,time
from pathlib import Path
DB='teacher-hell:test:preview-no-events:test004:slot1'
JS=r"""async({db,last,limit,headOnly})=>{
 const names=await indexedDB.databases();
 if(!names.some(x=>x.name===db))return null;
 const d=await new Promise((yes,no)=>{const r=indexedDB.open(db);r.onsuccess=()=>yes(r.result);r.onerror=()=>no(r.error);});
 try{return await new Promise((yes,no)=>{
  const t=d.transaction(['state','records'],'readonly'),s=t.objectStore('state'),v=t.objectStore('records');
  const h=s.get('save'),g=s.get('generation');
  const rows=headOnly?null:v.getAll(last===null?null:IDBKeyRange.lowerBound(last,true),limit);
  t.oncomplete=()=>yes({head:h.result??null,generation:g.result??null,rows:rows?.result??[]});
  t.onabort=()=>no(t.error);
 });}finally{d.close();}
}"""
def pull(page,last=None,head=False):return page.evaluate(JS,dict(db=DB,last=last,limit=96,headOnly=head))
class CheckpointAdvanced(RuntimeError):
 def __init__(self,before,after):
  super().__init__('Official UI saved while the test checkpoint was being read')
  self.before=before;self.after=after

def check_head(before,part):
 after=(part.get('head') or {}).get('token') if part else None
 if (after and before['careerId']==after['careerId'] and
     after['generation']>before['generation'] and part['generation']==after['generation']):
  raise CheckpointAdvanced(before,after)
 raise RuntimeError('Native checkpoint authority mismatch')

def capture(page,dir,mark,stage):
 t=time.monotonic()
 dir=Path(dir); first=pull(page,head=True)
 if not first or not first['head']:raise RuntimeError('No original native save head')
 h=first['head']; rev=h['token']['revision']; gen=first['generation']
 if h['last']!=gen or h['token']['generation']!=gen:raise RuntimeError('Inconsistent native checkpoint generation')
 if mark['token']!=h['token']:check_head(mark['token'],first)
 name=f'r{rev:06d}-g{gen:06d}'
 target=dir/(name+'.native.jsonl.gz')
 tmp=target.with_suffix('.tmp')
 check=hashlib.sha256();last=None;count=0;total=0;joined=0
 def write(f,o):
  b=(json.dumps(o,ensure_ascii=False,separators=(',',':'))+'\n').encode()
  f.write(b);check.update(b)
 with tmp.open('wb') as raw:
  with gzip.GzipFile(fileobj=raw,mode='wb',compresslevel=2,mtime=0) as f:
   write(f,{'head':h,'generation':gen,'mark':mark,'stage':stage})
   while True:
    part=pull(page,last)
    if not part or part['head']!=h:
     tmp.unlink(missing_ok=True)
     check_head(h['token'],part)
    for row in part['rows']:
     key=row['key'];body=row['body'].encode()
     rh=hashlib.sha256(key.encode()+b'\x00'+body).hexdigest()
     if rh!=row['hash'] or len(body)!=row['bytes']:raise RuntimeError('Native record integrity mismatch')
     joined^=int(rh,16);count+=1;total+=len(body);last=key
     write(f,row)
    if len(part['rows'])<96:break
  raw.flush();os.fsync(raw.fileno())
 if h['count']!=count or h['bytes']!=total or h['digest']!=format(joined,'064x'):raise RuntimeError('Native collection integrity mismatch')
 os.replace(tmp,target)
 fd=os.open(dir,os.O_DIRECTORY)
 try:os.fsync(fd)
 finally:os.close(fd)
 row=dict(file=target.name,sha256=check.hexdigest(),nativeDigest=h['digest'],snapshotBytes=target.stat().st_size,
   nativeBytes=total,records=count,durationMs=(time.monotonic()-t)*1000,stage=stage,**mark)
 with (dir/'index.jsonl').open('a') as f:f.write(json.dumps(row,ensure_ascii=False)+'\n');f.flush();os.fsync(f.fileno())
 return row
