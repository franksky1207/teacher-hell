"""No player profiles: test original V3 in new localhost Chromium contexts."""
import argparse
import functools
import gzip
import hashlib
import json
import pathlib
import shutil
import tempfile
import threading
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from playwright.sync_api import sync_playwright

p=argparse.ArgumentParser(description=__doc__)
for n in ('new','old','chrome','save','requests','sealed','out'):
    p.add_argument('--'+n,type=pathlib.Path,required=True)
args=p.parse_args()
qs=[json.loads(line).get('request') for line in args.requests.read_text().splitlines()]
q=next(x for x in qs if x and x['expectedRevision']==3616)

class ServerFiles(SimpleHTTPRequestHandler):
    def log_message(self,*_):pass
    def translate_path(self,path):
        if path.startswith('/prior/'):
            return str(args.old / pathlib.PurePosixPath(path.split('?')[0]).relative_to('/prior'))
        return super().translate_path(path)
    def end_headers(self):
        self.send_header('Cache-Control','no-store');super().end_headers()

def digest(f):
    with open(f,'rb') as f:return hashlib.file_digest(f,'sha256').hexdigest()

def compare_bytes(a,b):
    with open(a,'rb') as x,open(b,'rb') as y:
        while True:
            i,j=x.read(1048576),y.read(1048576)
            if i!=j:return False
            if not i:return True
origin=''
result={}
with tempfile.TemporaryDirectory(prefix='v5-review-') as area,ThreadingHTTPServer(('127.0.0.1',0),functools.partial(ServerFiles,directory=args.new)) as server,sync_playwright() as pw:
    thread=threading.Thread(target=server.serve_forever,daemon=True);thread.start()
    origin='http://127.0.0.1:'+str(server.server_port)
    area=pathlib.Path(area)
    early=area/'early.v3.json'
    with gzip.open(args.save,'rb') as f,early.open('wb') as dest:shutil.copyfileobj(f,dest)
    def open_profile(name):
        ctx=pw.chromium.launch_persistent_context(str(area/name),executable_path=str(args.chrome),ignore_default_args=['--disable-dev-shm-usage'],args=['--no-sandbox'],service_workers='block')
        pg=ctx.new_page()
        pg.goto(origin+'/health-fixture.json')
        pg.evaluate("()=>{const e=document.createElement('input');e.id='fixture';e.type='file';document.body.append(e);}")
        return ctx,pg
    def load_file(pg,path):
        pg.locator('#fixture').set_input_files(path)
    def export_worker(pg,slot,path):
        with pg.expect_download(timeout=300000) as event:
            fg=pg.evaluate("""async slot=>{
              const worker=new Worker('/web/progress-worker.js',{type:'module'});
              try{
                const r=await new Promise((yes,no)=>{worker.onmessage=e=>yes(e.data);worker.onerror=no;worker.postMessage({slot,export:true});});
                if(!r.ok)throw Error(r.code+':'+r.message);
                const a=document.createElement('a');a.href=URL.createObjectURL(r.blob);a.download='verified.v3.json';a.click();return r.blob.size;
              }finally{worker.terminate();}
            }""",slot)
        event.value.save_as(path);return fg
    ctx,pg=open_profile('migration')
    load_file(pg,early)
    initial=pg.evaluate("""async()=>{
       const {createIndexedDBStorage:oldStorage}=await import('/prior/src/storage/indexeddb.js');
       const {prepareVerifiedImport}=await import('/prior/src/storage/verified-import.js');
       const o=oldStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
       try{
        const v=await prepareVerifiedImport(document.getElementById('fixture').files[0]);
        const r=await o.writeVerified(1,v.capsule,null,{expectedGeneration:0});
        return r.token;
       }finally{await o.close();}
    }""")
    check=pg.evaluate("""async input=>{
      const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
      const cfg={factory:indexedDB,namespace:'test',testId:'preview-no-events'};
      const v=createIndexedDBStorage(cfg);const old=await v.inspect(1,{readView:true});
      if(JSON.stringify(old.token)!==JSON.stringify(input.initial)||old.authority[0]!=='legacy-pages')throw Error('not the old real layout');
      const w=new Worker('/web/progress-worker.js',{type:'module'});
      const send=cmd=>new Promise((yes,no)=>{w.onmessage=e=>yes(e.data);w.onerror=no;w.postMessage(cmd);});
      try{
        const cmd={slot:1,request:input.q,expectedToken:old.token,transactionLease:true,changeClient:'migration'};
        const applied=await send(cmd);if(!applied.ok)throw Error(applied.message);
        const after=await v.inspect(1,{readView:true});
        if(after.authority[0]!==5||after.token.generation!==old.token.generation+1||after.token.revision!==3617)throw Error('expected durable layout v5');
        const again=await send(cmd);if(!again.ok)throw Error(again.message);
        if(JSON.stringify(await v.inspect(1,{readView:true}))!==JSON.stringify(after))throw Error('duplicate wrote');
        return {before:{layout:old.authority[0],generation:old.generation,revision:old.token.revision},after:{layout:after.authority[0],generation:after.generation,revision:after.token.revision},verifiedReplay:true};
      }finally{w.terminate();await v.close();}
    }""",dict(initial=initial,q=q))
    ctx.close()
    ctx,pg=open_profile('migration')
    migrated=area/'migrated.v3.json'
    export_worker(pg,1,migrated)
    load_file(pg,migrated)
    pg2=ctx.new_page(); pg2.goto(origin+'/health-fixture.json')
    pg2.evaluate("()=>{const e=document.createElement('input');e.id='fixture';e.type='file';document.body.append(e);}")
    load_file(pg2,early)
    rollback=pg.evaluate("""async()=>{
      const cfg={factory:indexedDB,namespace:'test',testId:'preview-no-events'};
      const {createIndexedDBStorage:legacy}=await import('/prior/src/storage/indexeddb.js');
      const {prepareVerifiedImport}=await import('/prior/src/storage/verified-import.js');
      const {createIndexedDBStorage:modern}=await import('/src/storage/indexeddb.js');
      const a=legacy(cfg),b=modern(cfg);
      try{
        const prior=await b.inspect(1,{readView:true});let oldError=null;
        try{await a.read(1);}catch(e){oldError=e.code??e.name;}
        if(oldError!=='CORRUPT')throw Error('unexpected downgrade result '+oldError);
        if(JSON.stringify(prior)!==JSON.stringify(await b.inspect(1,{readView:true})))throw Error('failed legacy read changed slot');
        const backup=await prepareVerifiedImport(document.getElementById('fixture').files[0]);
        const empty=await a.inspect(2);
        if(empty.token)throw Error('rollback destination not empty');
        const r=await a.writeVerified(2,backup.capsule,null,{expectedGeneration:0});
        const proven=await a.read(2);const picked=await b.inspect(2,{readView:true});
        if(r.token.revision!==3617||proven.token.revision!==3617||picked.authority[0]!=='legacy-pages')throw Error('portable recovery failed');
        return {sameNativeSlot:'rejected',oldError,noWriteOnFailure:true,portableRecoverySlot:2,revision:r.token.revision,layout:picked.authority[0],token:r.token};
      }finally{await a.close();await b.close();}
    }""")
    old_export=area/'old-recovered.v3.json'
    with pg.expect_download(timeout=300000) as event:
        pg.evaluate("""async()=>{
          const {createIndexedDBStorage}=await import('/prior/src/storage/indexeddb.js');
          const {blobFromRestoredSave}=await import('/prior/web/save-export-blob.js');
          const s=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
          try{const p=await s.read(2);const e=document.createElement('a');e.href=URL.createObjectURL(blobFromRestoredSave(p.payload));e.download='old-recovered.json';e.click();}
          finally{await s.close();}
        }""")
    event.value.save_as(old_export)
    if not compare_bytes(migrated,old_export): raise ValueError('recovered V3 not bitwise equal')
    aba=pg.evaluate("""async ()=>{
        const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
        const {prepareVerifiedImport}=await import('/src/storage/verified-import.js');
        const cfg={factory:indexedDB,namespace:'test',testId:'preview-no-events'};
        const s=createIndexedDBStorage(cfg);
        try{const first=await s.inspect(2,{readView:true}),slot1=await s.inspect(1),slot3=await s.inspect(3);
          self.aba={token:first.token,generation:first.generation};
          return {firstRevision:first.token.revision,firstGeneration:first.generation,slot1:slot1.token,thirdEmpty:!slot3.token};
        }finally{await s.close();}
    }""")
    b=pg2.evaluate("""async()=>{
        const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
        const {prepareVerifiedImport}=await import('/src/storage/verified-import.js');
        const s=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
        try{const slot=await s.inspect(2);const p=await prepareVerifiedImport(document.getElementById('fixture').files[0]);
           const r=await s.writeVerified(2,p.capsule,slot.token,{expectedGeneration:slot.generation});return {g:r.token.generation,r:r.token.revision};}
        finally{await s.close();}
    }""")
    end=pg.evaluate("""async()=>{
        const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
        const {prepareVerifiedImport}=await import('/src/storage/verified-import.js');
        const s=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
        try{const old=self.aba, present=await s.inspect(2),f=document.getElementById('fixture').files[0];
            const back=await prepareVerifiedImport(f),r=await s.writeVerified(2,back.capsule,present.token,{expectedGeneration:present.generation});
            let stale;try{const p=await prepareVerifiedImport(f);await s.writeVerified(2,p.capsule,old.token,{expectedGeneration:old.generation});}catch(e){stale=e.code;}
            return {generation:r.token.generation,revision:r.token.revision,sameIdentities:r.token.careerId===old.token.careerId&&r.token.attemptId===old.token.attemptId,stale,slot1:(await s.inspect(1)).token,thirdEmpty:!(await s.inspect(3)).token};
        }finally{await s.close();}
    }""")
    assert b=={'g':2,'r':3616},b
    assert end['generation']==3 and end['revision']==3617 and end['sameIdentities'] and end['stale']=='STALE' and end['slot1']==aba['slot1'] and end['thirdEmpty'],end
    ctx.close()
    rollback.pop('token')
    result.update(migration=check,rollback=rollback,exactPortableSha256=digest(migrated),exactPortableBytes=migrated.stat().st_size,aba={'crossTab':True,'revisions':[3617,3616,3617],'generations':[1,2,3],'stale':end['stale'],'otherSlotsUnchanged':True})
    print('migration, cross-tab ABA, old-reader downgrade and exact portable recovery passed',flush=True)
    args.out.write_text(json.dumps(result,indent=2)+'\n')
    assert digest(args.sealed)=='2ba3f0efdce7eb796da5aca6728156b509b45260b499adabda05d5eed5df8e41'
    ctx,pg=open_profile('sealed')
    load_file(pg,args.sealed)
    written=pg.evaluate("""async()=>{
      const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
      const {prepareVerifiedImport}=await import('/src/storage/verified-import.js');
      const s=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
      try{
        const f=document.getElementById('fixture').files[0];
        const v=await prepareVerifiedImport(f);
        const w=await s.writeVerified(3,v.capsule,null,{expectedGeneration:0});
        return {revision:w.token.revision,generation:w.token.generation,stage:w.payload.postGraduation.stage};
      }finally{await s.close();}
    }""")
    assert written=={'revision':18701,'generation':1,'stage':'sealed'},written
    ctx.close()
    ctx,pg=open_profile('sealed')
    guard=pg.evaluate("""async()=>{
      const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
      const {createStoredSession}=await import('/src/storage/session.js');
      const s=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
      try{
       const a=await s.inspect(3,{readView:true});const session=await createStoredSession(s,3);
       let g1,g2;try{await session.captureOpening();}catch(e){g1=e.code;}
       try{await session.retry({});}catch(e){g2=e.code;}
       const b=await s.inspect(3,{readView:true});
       return {unchanged:JSON.stringify(a)===JSON.stringify(b),capture:g1,retry:g2};
      }finally{await s.close();}
    }""")
    assert guard=={'unchanged':True,'capture':'CAREER_COMPLETE','retry':'CAREER_COMPLETE'},guard
    ctx.close()
    ctx,pg=open_profile('sealed')
    final=area/'sealed-export.v3.json'
    result['sealedGuard']={**written,**guard}
    args.out.write_text(json.dumps(result,indent=2)+chr(10))
    # Avoid retaining a second realm during export of the archived 223 MB
    # fixture; verify with the same formal reader and V3 blob encoder.
    with pg.expect_download(timeout=300000) as event:
        pg.evaluate("""async()=>{
          const {createIndexedDBStorage}=await import('/src/storage/indexeddb.js');
          const {blobFromRestoredSave}=await import('/web/save-export-blob.js');
          const s=createIndexedDBStorage({factory:indexedDB,namespace:'test',testId:'preview-no-events'});
          try{const p=await s.read(3);const a=document.createElement('a');
           a.href=URL.createObjectURL(blobFromRestoredSave(p.payload));a.download='sealed.v3.json';a.click();}
          finally{await s.close();}
        }""")
    event.value.save_as(final)
    if not compare_bytes(args.sealed,final): raise ValueError('sealed V3 re-export not bitwise equal')
    ctx.close()
    result['sealed']={**written,**guard,'sha256':digest(final),'bytes':final.stat().st_size,'bitwise':True}
args.out.write_text(json.dumps(result,indent=2)+'\n')
print('sealed read-only and bitwise roundtrip passed')
