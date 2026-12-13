"""TEST-003 actual UI on the native journal; preserve existing probes/receipts."""
from pathlib import Path
pre=Path(__file__).resolve().parent.parent/'phase26test002'/'play.py'
code=pre.read_text()
extra="""
swap("teacher-hell:test:preview-no-events:v1:slot1", "teacher-hell:test:preview-no-events:test003:slot1")
swap(" const tx=d.transaction(['state','pages'],'readonly'),h=tx.objectStore('state').get('save'),cnt=tx.objectStore('pages').count();", " const tx=d.transaction(['state','journal'],'readonly'),h=tx.objectStore('state').get('save'),cnt=tx.objectStore('journal').count();")
swap("rawBytes:v.rawBytes,pages:cnt.result,physicalSha256:v.sha256", "physicalTailBytes:v.bytes,journalRecords:cnt.result,physicalSha256:v.digest")
swap("history:data.record?.payload?.world?.extensions?.['teacher-hell/world']?.history?.length??null", "history:R?.history?.length??null")
swap("    const w=data.record?.payload?.world,R=w?.extensions?.['teacher-hell/world'];",
 '''    let w=data.record?.payload?.world;
    if(w)window.test003Shadow=structuredClone(w);
    else if(data.worldDelta){
     let root=window.test003Shadow;
     for(const [k,p,v,length] of data.worldDelta){
      if(!p.length){if(k==='set')root=structuredClone(v);continue;}
      let parent=root;for(const key of p.slice(0,-1))parent=parent[key];
      const key=p.at(-1);
      if(k==='set')parent[key]=structuredClone(v);
      if(k==='del')delete parent[key];
      if(k==='append'){
       if(parent[key].length!==length)throw Error('Probe stale journal patch');
       for(const x of v)parent[key].push(structuredClone(x));
      }
     }
     window.test003Shadow=w=root;
    }
    const R=w?.extensions?.['teacher-hell/world'];''')
"""
assert code.count("globals()['__file__']=str(base)")==1
code=code.replace("globals()['__file__']=str(base)",extra+"\nglobals()['__file__']=str(base)")
globals()['__file__']=str(pre)
exec(compile(code,str(pre),'exec'),globals())
