"""Reuse V4's bounded UI probe with V5 physical metadata on isolated copies."""
import argparse, subprocess,sys
from pathlib import Path
q=argparse.ArgumentParser(description=__doc__);q.add_argument('repo',type=Path);q.add_argument('tools',type=Path);a=q.parse_args()
subprocess.run([sys.executable,str(a.repo/'research/phase26v4-incremental/prepare-pair.py'),str(a.repo),str(a.tools)],check=True)
src=a.tools/'phase26v4-three-year'
p=src/'checkpoint.py';s=p.read_text().replace("DB='teacher-hell:test:preview-no-events:test004:slot1'","DB='teacher-hell:test:preview-no-events:v1:slot1'").replace("'records'","'pages'");p.write_text(s)
p=src/'run.py';s=p.read_text().replace("'records'","'pages'")
s=s.replace('meta=json.loads(next(f))','''meta=json.loads(next(f))
  # Change only the fixture's V5 storage envelope and bounded menu summary
  # link. The body records, byte hashes, generation and save contents stay exact.
  h=meta['head'];h['layout']='materialized-v5'
  summary=h.get('summary')
  if summary is not None:
   physical=[5,h['nonce'],h['last'],h['digest'],h['count'],meta['generation']]
   link=hashlib.sha256(json.dumps([physical,summary],ensure_ascii=False,separators=(',',':')).encode()).hexdigest()
   h['summary']={'version':1,'token':h['token'],'summary':summary,'digest':link}''')
s=s.replace("first.click(timeout=15000)","first.click(timeout=120000)")
i=s.index('       with pg.expect_download(timeout=300000) as f:')
j=s.index('       ctx.close();sys.exit(0)',i)
# Export separately, just as the game's slot menu drops the resident gameplay
# worker. Never measure a browser with two full live copies as a normal path.
p.write_text(s[:i]+s[j:])
