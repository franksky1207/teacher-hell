"""Set up bounded real UI tests. Requires an existing profile or verified snapshot."""
import argparse, shutil, textwrap
from pathlib import Path
p=argparse.ArgumentParser(description=__doc__);p.add_argument('repo',type=Path);p.add_argument('tools',type=Path);a=p.parse_args()
run=a.tools/'phase26v4-three-year';run.mkdir(parents=True,exist_ok=False)
for x in ('run.py','checkpoint.py','tap.js'):shutil.copyfile(a.repo/'research/phase26v4-three-year'/x,run/x)
(a.tools/'phase26test001').symlink_to((a.repo/'research/phase26test001').resolve())
f=run/'tap.js';s=f.read_text()
s=s.replace('const q=[],post=', 'window.yy.progressUrl=String(url);\n  const q=[],post=')
s=s.replace('plainToken:p.expectedToken??null,click','plainToken:p.expectedToken??null,request:p.request??null,click')
f.write_text(s)
f=run/'run.py';s=f.read_text()
s=s.replace("a.dist=a.dist.resolve();", """if a.expected_generation is None or a.stop_after_generation is None or not 1<=a.stop_after_generation-a.expected_generation<=32:
 q.error('Require a confirmed existing generation and bound the number of operations to at most 32')
if not a.restore and (not (a.work/'career.json').is_file() or not (a.work/'profile').is_dir()):
 q.error('No creation is permitted in this test')
a.dist=a.dist.resolve();""")
s=s.replace("baseline=m['token']['generation'];lastSnap=-1;","baseline=m['token']['generation'];lastSnap=baseline;")
s=s.replace("'src/runtime/model.js','src/runtime/transactions.js','src/storage/verified-import.js']", "'src/runtime/model.js','src/runtime/transactions.js','src/storage/verified-import.js','src/storage/session.js','src/runtime/tracked-cow.js']")
s=s.replace(" def log_message(self,*_):pass"," def log_message(self,*_):pass\n def end_headers(self):\n  self.send_header('Cache-Control','no-store');super().end_headers()")
s=s.replace("flags=['--no-sandbox'","flags=['--disk-cache-dir='+str(root/'fresh-network-cache'),'--no-sandbox'")
s=s.replace("   pg=ctx.new_page();pg.add_init_script((here/'tap.js').read_text())","""   pg=ctx.new_page();pg.add_init_script((here/'tap.js').read_text())
   cdp=ctx.new_cdp_session(pg);cdp.send('Network.enable');cdp.send('Network.setCacheDisabled',{'cacheDisabled':True})
   pg.on('pageerror',lambda e:print('PAGEERROR',e,flush=True))""")
marker="      if (root/'pause').exists() or (a.stop_after_generation is not None and gen>=a.stop_after_generation):ctx.close();sys.exit(0)"
assert s.count(marker)==1
s=s.replace(marker,textwrap.indent(textwrap.dedent('''\
 if a.stop_after_generation is not None and gen>=a.stop_after_generation:
  if gen!=a.stop_after_generation:raise RuntimeError('Observed automatic save past the requested test boundary')
  with pg.expect_download(timeout=300000) as f:
   pg.evaluate("""async()=>{const w=new Worker(window.yy.progressUrl,{type:'module'});try{const out=await new Promise((yes,no)=>{w.onmessage=e=>yes(e.data);w.onerror=no;w.postMessage({slot:1,export:true});});if(!out.ok)throw Error(out.message??out.code);const a=document.createElement('a');a.href=URL.createObjectURL(out.blob);a.download='paired.json';a.click();}finally{w.terminate();}}""")
  f.value.save_as(root/'paired.v3.json')
  ctx.close();sys.exit(0)
 if (root/'pause').exists():ctx.close();sys.exit(0)'''),'      '))
s=s.replace(" or (a.stop_after_generation is not None and gen>=a.stop_after_generation)):"," ):")
f.write_text(s)
