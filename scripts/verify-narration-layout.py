"""Chromium layout contract, using real CSS and module on an isolated HTTP origin."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from threading import Thread
import argparse
import json

from playwright.sync_api import sync_playwright

parser=argparse.ArgumentParser(description=__doc__)
parser.add_argument('--chromium', default=None)
args=parser.parse_args()
root=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass

server=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=root))
Thread(target=server.serve_forever,daemon=True).start()
base=f'http://127.0.0.1:{server.server_port}'
sample='講義上的空白不必都填滿，留給草稿也好。'
samples=[sample,'早餐店的煎台有自己的開工鐘聲。','黑板暫時不再是講解課程的地方，教室有了考試日的用途。','校務活動依序處理；這裡沒有新的插曲，教室也慢慢安靜下來。']
with sync_playwright() as pw:
    browser=pw.chromium.launch(executable_path=args.chromium,args=['--no-sandbox','--disable-dev-shm-usage'])
    for w,h,area,scale in [(1280,720,580,1),(844,390,510,1),
                           (844,390,330,1),(568,320,225,1),(568,320,155,2)]:
        page=browser.new_page(viewport={'width':w,'height':h})
        page.goto(base+'/web/game.css')
        page.set_content(f"""<!doctype html><html lang="zh-Hant">
        <link rel=stylesheet href="{base}/web/game.css">
        <style>.test-box{{width:{area}px}} [data-narration-copy]{{font-family:"Noto Sans CJK TC",sans-serif;font-size:{20*scale}px}}</style>
        <div class=test-box><main class="game"><div class=story--idle>
           <p data-ordinary-line class=daily-line><span data-narration-copy></span></p>
        </div></main></div>
        <main class="game game--active-dialogue"><p data-formal>正式故事不經過旁白排版。</p></main>""")
        result=page.evaluate("""async ([url,lines])=>{
          const {createNarrationLayout}=await import(url);
          await document.fonts.ready;
          const layout=createNarrationLayout(document);
          const n=document.querySelector('[data-narration-copy]');
          function rows(){
            const m=new Map();
            for(const child of n.childNodes){
              if(child.nodeType!==3)continue;
              for(let i=0;i<child.length;i++){
               const r=new Range();r.setStart(child,i);r.setEnd(child,i+1);
               const k=r.getBoundingClientRect().top;
               m.set(k,(m.get(k)||'')+child.data[i]);
              }
            }
            return [...m.values()];
          }
          let result=lines.map(line=>{
           layout.show(n,line);
           return {source:n.textContent,rows:rows(),cut:n.querySelector('br')?n.firstChild.textContent:null,
             width:n.clientWidth,scroll:n.scrollWidth,font:getComputedStyle(n).fontSize};
          });
          layout.show(n,lines[0]);
          document.querySelector('.test-box').style.width='600px';
          await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>requestAnimationFrame(r))));
          const resized={rows:rows(),cut:!!n.querySelector('br'),text:n.textContent};
          const formal=document.querySelector('[data-formal]');
          layout.clear();
          return {result,resized,formal:formal.textContent,remainingProbes:document.querySelectorAll('[data-narration-measure]').length};
        }""",[base+'/web/narration-layout.js',samples])
        rows=result['result']
        for line,row in zip(samples,rows,strict=True):
            assert row['source']==line and ''.join(row['rows'])==line,row
            assert row['scroll']<=row['width']+1 and row['font']==f'{20*scale}px',row
        if area>=510:
            assert rows[0]['rows']==[sample] and rows[0]['cut'] is None,rows[0]
        if area==330:
            assert rows[0]['rows']==['講義上的空白不必都填滿，','留給草稿也好。'],rows[0]
        if scale==2:
            assert len(rows[0]['rows'])>=3 and rows[0]['cut'] is None,rows[0]
        if scale==1:
            assert result['resized']=={'rows':[sample],'cut':False,'text':sample},result['resized']
        assert result['formal']=='正式故事不經過旁白排版。' and result['remainingProbes']==0
        print(json.dumps({'chromium':browser.version,'viewport':[w,h],'width':area,'scale':scale,**result},ensure_ascii=False))
        page.close()
    browser.close()
server.shutdown()
