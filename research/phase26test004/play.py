"""Actual Chromium UI harness for materialized TEST-004 slots."""
from pathlib import Path
pre=Path(__file__).resolve().parent.parent/'phase26test002'/'play.py'
code=pre.read_text()
extra="""
swap("teacher-hell:test:preview-no-events:v1:slot1", "teacher-hell:test:preview-no-events:test004:slot1")
swap(" const tx=d.transaction(['state','pages'],'readonly'),h=tx.objectStore('state').get('save'),cnt=tx.objectStore('pages').count();", " const tx=d.transaction(['state','records'],'readonly'),h=tx.objectStore('state').get('save'),cnt=tx.objectStore('records').count();")
swap("rawBytes:v.rawBytes,pages:cnt.result,physicalSha256:v.sha256", "currentBytes:v.bytes,records:cnt.result,physicalSha256:v.digest")
swap("history:data.record?.payload?.world?.extensions?.['teacher-hell/world']?.history?.length??null", "history:R?.history?.length??null")
swap("    const w=data.record?.payload?.world,R=w?.extensions?.['teacher-hell/world'];",
 '''    let w=data.record?.payload?.world;
    if(w)window.test004Shadow=structuredClone(w);
    else if(data.worldDelta){
     let root=window.test004Shadow;
     for(const [k,p,v,length] of data.worldDelta){
      if(!p.length){if(k==='set')root=structuredClone(v);continue;}
      let parent=root;for(const key of p.slice(0,-1))parent=parent[key];
      const key=p.at(-1);
      if(k==='set')parent[key]=structuredClone(v);
      if(k==='del')delete parent[key];
      if(k==='append'){
       if(parent[key].length!==length)throw Error('Probe stale append');
       for(const x of v)parent[key].push(structuredClone(x));
      }
      if(k==='rows'){
       if(parent[key].length!==length)throw Error('Probe stale row list');
       for(const [i,x] of v.rows)parent[key][i]=structuredClone(x);
       parent[key].length=v.length;
      }
     }
     window.test004Shadow=w=root;
    }
    const R=w?.extensions?.['teacher-hell/world'];''')
swap("   ui(pg,'load:1');wait_ready(pg,'main.game')\\n  else:",
'''   reopenStart=time.monotonic()
   ui(pg,'load:1');wait_ready(pg,'main.game')
   receipt['coldUI']={'mainVisibleMs':(time.monotonic()-reopenStart)*1000}
   pg.wait_for_function("()=>!document.querySelector('.operation-status,[data-tg-career-loading],[data-p-career-loading]')&&[...document.querySelectorAll('main.game button:not(:disabled)')].some(e=>e.getClientRects().length>0)",timeout=95000)
   receipt['coldUI']['controlAvailableMs']=(time.monotonic()-reopenStart)*1000
   receipt['coldUI']['controlFromProcessStartMs']=(time.monotonic()-procStart)*1000
  else:''')
"""
assert code.count("globals()['__file__']=str(base)")==1
code=code.replace("globals()['__file__']=str(base)",extra+"\nglobals()['__file__']=str(base)")
globals()['__file__']=str(pre)
exec(compile(code,str(pre),'exec'),globals())
