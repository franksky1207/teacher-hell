"""Pure completion-review renderer smoke. No player app, storage, or completed save.
Run from repository root: CHROMIUM_BIN=/path/to/chromium python scripts/verify-completion-review-browser.py
"""
import os
import http.server,threading
from playwright.sync_api import sync_playwright
class Handler(http.server.SimpleHTTPRequestHandler):
 def do_GET(self):
  if self.path!='/review':return super().do_GET()
  self.send_response(200); self.send_header('Content-Type','text/html; charset=utf-8'); self.end_headers()
  self.wfile.write(b'<!doctype html><meta charset=utf-8><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/web/game.css"><link rel="stylesheet" href="/web/story-view.css"><link rel="stylesheet" href="/web/phase20-responsive.css"><div id="app"></div>')
 def log_message(self, *args):pass
httpd=http.server.ThreadingHTTPServer(('127.0.0.1',0),Handler)
threading.Thread(target=httpd.serve_forever,daemon=True).start()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM_BIN'),args=['--no-sandbox'])
 for w,h in [(1366,768),(1024,768),(393,852)]:
  c=b.new_context(viewport={'width':w,'height':h},has_touch=w<1200)
  page=c.new_page();errors=[];page.on('pageerror',lambda err:errors.append(str(err)))
  page.goto(f'http://127.0.0.1:{httpd.server_port}/review')
  result=page.evaluate("""async () => {
     const {savedEndingView,savedEndingPageIndex}=await import('/web/phase22-ending-view.js');
     const {renderSummerAdmissions}=await import('/web/summer-admissions-view.js');
     const {ENDING_RATING_PREVIEWS}=await import('/web/ending-preview-copy.js');
     const {renderPhase20Menu}=await import('/web/phase20-menu.js');
     const {renderPhase20Career}=await import('/web/phase20-career-view.js');
     const app=document.getElementById('app');
     const seq={pages:[{act:'destinations',title:'學生最終去向'},{act:'rating',title:'三年總評'}]};
     const preview={preview:true,completion:null,previewTerminal:ENDING_RATING_PREVIEWS[0].terminal};
     app.innerHTML=savedEndingView(seq,0,preview).html;
     const destinations=app.innerText.includes('未載入正式存檔');
     app.innerHTML=savedEndingView(seq,1,preview).html;
     const rating=app.innerText.includes('87.95')&&app.querySelectorAll('.phase20-rating dl dt').length===4&&
        !app.querySelector('[data-action="ending-seal"]');
     // Deliberately only render projections: no constructed world or v3 terminal save.
     const reviewProjection={stages:['高一上','高一下','高二上','高二下','高三上','高三下'].map(title=>({
       title,status:'已完成',summary:'介面驗收投影',date:'保存日期',abilities:[],states:[],
       events:[],classGrades:null,arrivals:0,departures:0
     })),markers:[],album:[{id:'sample',name:'介面驗收學生',seat:1,
       art:'student-001',graduate:'結屆驗收',admissions:'確認結果驗收'}],season:'summer'};
     const timeline=reviewProjection.stages.every((stage,i)=>{
       app.innerHTML=renderPhase20Career(reviewProjection,{stageIndex:i});
       return app.querySelectorAll('[data-action^="notebook-career-stage:"]').length===6&&
         app.querySelectorAll('.phase20-career__terms [aria-pressed="true"]').length===1&&
         app.querySelector('[data-action="notebook-career-stage:'+i+'"]').getAttribute('aria-pressed')==='true'&&
         app.querySelector('article h4').textContent===stage.title;
     });
     app.innerHTML=renderPhase20Career(reviewProjection,{mode:'album',albumId:'sample'});
     const album=app.querySelectorAll('[data-action="notebook-album-person:sample"]').length===1&&
       app.querySelector('figure canvas')?.getAttribute('data-story-wear')==='uniform-summer'&&
       app.innerText.includes('確認結果驗收');
     const replay={pages:[{act:'farewell',title:'謝幕介面驗收',paragraphs:['此為唯讀驗收投影。'],
       background:'school-classroom-day.webp'},...seq.pages]};
     const sealed={completion:{at:{date:'2029-06-29'},rating:{status:'rated',score:87.95,grade:'S'}},summer:{stage:'sealed'}};
     app.innerHTML=savedEndingView(replay,0,sealed).html;
     const displayed=app.innerText.includes('此為唯讀驗收投影。');
     const nav=savedEndingPageIndex(replay,0,'next')===1&&savedEndingPageIndex(replay,1,'previous')===0&&
       savedEndingPageIndex(replay,2,'finish')===null;
     app.innerHTML=savedEndingView(replay,2,sealed).html;
     const readonlyReplay=displayed&&nav&&app.querySelector('[data-story-action="finish"]')!==null&&
       app.querySelector('[data-action="ending-seal"]')===null;
     const screens=['teacher-frozen','admissions-pending','sealed'];
     const token={generation:1};
     const menu=screens.map((graduationStage,i)=>{
       return renderPhase20Menu({slot:1,position:{date:'2029-06-29'},summary:{date:'2029-06-29',completed:true,
         graduationStage,summerNextId:i===1?'seal':null},savedToken:token,currentToken:token,sameToken:(a,b)=>a===b});
     });
     const stages=menu[0].includes('升學未封存')&&menu[1].includes('等待封存')&&menu[2].includes('完成槽・唯讀');
     app.innerHTML=renderSummerAdmissions({stage:'admissions-pending',date:'2029-07-30',
        next:{id:'distribution-preferences-close',date:'2029-08-05'},
        publication:{sample:{published:true,date:'2029-07-30',subjects:{地理:{raw:83.17,grade:55,status:'present'}}}}},{readOnly:true});
     app.querySelector('details').open=true;
     const summer=app.innerText.includes('83.17 分／55 級分')&&!app.querySelector('button');
     return {destinations,rating,stages,summer,timeline,album,readonlyReplay,overflow:document.documentElement.scrollWidth>innerWidth,
       databases:(await indexedDB.databases()).length};
  }""")
  assert result==dict(destinations=True,rating=True,stages=True,summer=True,timeline=True,album=True,readonlyReplay=True,overflow=False,databases=0),(w,h,result)
  assert not errors,errors
  print(b.version,w,h,result)
  c.close()
