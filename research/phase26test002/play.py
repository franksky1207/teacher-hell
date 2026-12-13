"""Extend the TEST-001 UI harness without changing the original evidence."""
from pathlib import Path
base=Path(__file__).resolve().parent.parent/'phase26test001'/'semester-ui.py'
s=base.read_text()
def swap(a,b):
 global s
 assert s.count(a)==1,a
 s=s.replace(a,b,1)
swap("parser.add_argument('--export-checkpoint',action='store_true')",
     "parser.add_argument('--export-checkpoint',action='store_true')\nparser.add_argument('--limit-events',type=int,default=100)")
swap("   announced=add_groups(pg,announced)\n   if output",
     "   announced=add_groups(pg,announced)\n   if len(receipt.get('events',[]))>=a.limit_events:\n    receipt['stopReason']='event-limit';break\n   if output")
swap("recordWorld:Boolean(data.record?.payload?.world),history:",
     "commits:R?.commits.length??null,errorCode:data.error?.code??data.code??null,recordWorld:Boolean(data.record?.payload?.world),history:")
swap("   if len(receipt['actions'])%8==0 or not row['ok']:",
     """   row['clickToReady']=pg.evaluate(r'''choices=>{
       const click=window.visualMark();if(!click)return null;
       const overlay=document.querySelector('.overlay:last-of-type');
       const enabled=s=>[...document.querySelectorAll(s)].some(e=>!e.disabled&&e.getClientRects().length&&getComputedStyle(e).visibility!=='hidden');
       const next=overlay?.getClientRects().length?enabled('.overlay button'):choices.some(enabled);
       const blocked=document.querySelector('[data-p-career-loading],[data-tg-career-loading],.operation-status');
       return next&&!blocked?{ms:performance.now()-click.t,t:click.t,paint:click.paint??null,worker:window.rows.filter(r=>r.interaction===click&&r.ops.length).map(r=>r.opId)}:null;
     }''',[x[1] for x in selectors]) if label not in ['animation-skip','create-career'] else None
   if len(receipt['actions'])%8==0 or not row['ok']:""")
globals()['__file__']=str(base)
exec(compile(s,str(base),'exec'),globals())
