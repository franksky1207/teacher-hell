"""Read only the identified native checkpoint. Never initialize a game."""
import ast, gzip, hashlib, json, sys, tempfile, threading, time
from pathlib import Path
from short import H, R, ThreadingHTTPServer, functions, measure, select, sync_playwright, tap
import functools

restore_bodies = {}
for file, names in [('checkpoint.py', ['DB']), ('bounded-ui.py', ['restore'])]:
    for node in ast.parse((R/file).read_text()).body:
        if (isinstance(node, ast.FunctionDef) and node.name in names or
            isinstance(node, ast.Assign) and getattr(node.targets[0], 'id', None) in names):
            exec(compile(ast.Module([node], type_ignores=[]), file, 'exec'))
if DB != 'teacher-hell:test:preview-no-events:v1:slot1' or not callable(restore):
    raise RuntimeError('Review legacy restore protocol')

class Handler(H):
    def do_GET(self):
        if self.path not in restore_bodies:
            return super().do_GET()
        self.send_response(200)
        self.end_headers()
        self.wfile.write(restore_bodies[self.path])

def check(source):
    data = source.read_bytes()
    if len(data)!=14206955 or hashlib.sha256(data).hexdigest()!='ef1c3a96cd9b05ca6cbe6adb664a8f606a651c7a83d458c106bb7d0b5995cb7c':
        raise ValueError('Wrong gzip')
    raw = gzip.decompress(data)
    if hashlib.sha256(raw).hexdigest()!='334f36c7b7c443b6335d9f05804ccaa244dc8d7957bc6eb8e79388d88ffa5ea6':
        raise ValueError('Wrong JSONL')
    m = json.loads(raw.split(b'\n',1)[0])
    if m['generation']!=10197 or m['head']['token']['revision']!=10197:
        raise ValueError('Wrong checkpoint')
    return data

def replay(source, out):
    data = check(source)
    with tempfile.TemporaryDirectory(prefix='codex-02a-') as tmp, ThreadingHTTPServer(
            ('127.0.0.1',0), functools.partial(Handler,directory='dist')) as srv, sync_playwright() as pw:
        threading.Thread(target=srv.serve_forever,daemon=True).start()
        path=Path(tmp)/'copy.gz'
        path.write_bytes(data)
        url='http://127.0.0.1:'+str(srv.server_port)
        ctx=pw.chromium.launch_persistent_context(str(Path(tmp)/'profile'),executable_path='/usr/bin/chromium',
            args=['--no-sandbox','--enable-precise-memory-info'],service_workers='block',viewport={'width':1366,'height':820})
        p=ctx.new_page()
        p.goto(url+'/codex.html')
        restore(p,path)
        p.add_init_script(script=tap+"\nwindow.cv=[];window.phase26gPerf=(n,t)=>cv.push([n,t,performance.now()]);")
        p.goto(url)
        for a in ('slots','load:1'):
            p.locator('[data-action="'+a+'"]').first.click(timeout=120000)
        p.wait_for_function('window.yy?.last?.token',timeout=600000)
        m=p.evaluate('yy.last')
        if m['token']['generation']!=10197 or m['position']['date']!='2028-02-21':
            raise RuntimeError('Unexpected official load')
        actions=[]
        deadline=time.monotonic()+120
        for _ in range(8000):
            g=p.evaluate('yy.last.token.generation')
            if g>=10206 or time.monotonic()>deadline or len(actions)>48:
                break
            a=p.evaluate(select.replace('if(y.pending)', 'if(y.last.token.generation>=10206||y.pending)'))
            if a:
                actions.append(a)
                if a.get('frame'):break
            p.wait_for_timeout(15)
        result=p.evaluate("""()=>({origin:performance.timeOrigin,main:cv,rows:yy.done.filter(r=>r.ops.length)
            .map(({ops,t,arrived,parsed,elapsed,click,stages,ok,token,at})=>
            ({ops,t,arrived,parsed,elapsed,click,stages,ok,g:token?.generation,r:token?.revision,position:at?.position}))})""")
        rows=result['rows']
        ok=([r['g'] for r in rows]==list(range(10198,10207)) and all(r['ok'] and r['r']==r['g'] for r in rows)
            and [r['ops'] for r in rows[-3:]]==[['school-action'],['tg-career-draw'],['tg-career-start']]
            and rows[-3]['click']==rows[-2]['click'] and rows[-1]['click']['id']==rows[-2]['click']['id']+1)
        with out.open('x') as f:
            json.dump(dict(result,actions=actions,matched=ok,chrome=ctx.browser.version),f)
        ctx.close()
        srv.shutdown()
        if not ok:raise RuntimeError('Trace mismatch, do not pool')

if sys.argv[1:]==['--check']:
    for key, names in functions.items():
        s=(Path('dist/web' if key=='game' else 'dist/src/runtime')/(key+'.js')).read_text()
        for n in names.split():s=measure(s,n)
    try:check(Path(__file__))
    except ValueError:print('Hooks located, unrelated input rejected. No replay.')
    else:raise RuntimeError('Invalid file accepted')
else:
    source,out=map(Path,sys.argv[1:])
    if out.exists():raise FileExistsError(out)
    replay(source,out)
