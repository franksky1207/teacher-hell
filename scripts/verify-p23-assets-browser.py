"""Native Canvas resource/lease smoke for all 151 P-23 scenes in both modes.
Run from a checkout with its planned WebPs, Python Playwright and Chromium.
Set CHROMIUM_BIN only when a specific executable is necessary. This probes
the shared loader, not the production SHA manifest or formal playback UI.
"""
import json
import os
from pathlib import Path
from playwright.sync_api import sync_playwright

root = Path(__file__).resolve().parents[1]
html = """<!doctype html><meta charset=utf-8><canvas></canvas>
<script type=module>
import {loadPrivateTimeScene,PRIVATE_TIME_GALLERY,PRIVATE_TIME_ASSET_FILES} from '/web/private-time-assets.js';
const paths=new Set(PRIVATE_TIME_ASSET_FILES.map(p=>'/'+p));
const touched=new Set();
const canvas=document.querySelector('canvas');
const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true});
let requests=0,created=0,released=0;
const create=URL.createObjectURL,revoke=URL.revokeObjectURL;
URL.createObjectURL=blob=>{created++;return create.call(URL,blob)};
URL.revokeObjectURL=url=>{released++;return revoke.call(URL,url)};
async function readAsset(url,{signal}){
 const key=new URL(url);
 if(key.origin!==location.origin||!paths.has(key.pathname))throw Error('Unknown or unsealed path: '+url);
 requests++;touched.add(key.pathname);
 const response=await fetch(url,{signal});
 if(!response.ok)throw Error('Could not load '+url);
 return response.blob();
}
window.check=async(start,end)=>{
 let variants=0, frames=0;
 for(const {id} of PRIVATE_TIME_GALLERY.slice(start,end))for(const orientation of ['desktop','mobile']){
  const before=requests;
  const {scene,variant,image,release}=await loadPrivateTimeScene({id,dice:[6,5,3],orientation,readAsset});
  canvas.width=image.width;canvas.height=image.height;
  let last;
  try{
   for(const time of [0,scene.seconds/2,scene.seconds,scene.seconds+1]){
    ctx.reset();
    variant.paint(ctx,image,time);frames++;
    const pix=ctx.getImageData(canvas.width/3,canvas.height/3,8,8).data;
    if(pix.every(v=>v===0))throw Error('Empty paint '+id);
    if(time===scene.seconds)last=Array.from(pix);
    if(time>scene.seconds&&last.some((v,i)=>pix[i]!==v))throw Error('Unstable tail '+id);
   }
   if(id==='P23-00-01'&&(scene.result.total!==14||!scene.result.success))throw Error('Dice were rerolled');
  }finally{release();release();}
  if(requests-before!==(scene[orientation].layer?2:1)||created!==released)throw Error('Lease did not release or loaded other art '+id);
  variants++;
 }
 return {variants,frames,requests,created,released,inventoryCoverage:touched.size};
}
window.negative=async()=>{
 const call=(read,signal)=>loadPrivateTimeScene({id:'P23-07-08',orientation:'mobile',signal,readAsset:read});
 let missing=false,aborted=false;
 try{await call((url,opts)=>url.includes('/layers/')?Promise.resolve(null):readAsset(url,opts))}
 catch(error){missing=error.message.includes('已驗證');}
 const c=new AbortController();
 try{
  await call((url,opts)=>{c.abort();return Promise.resolve(new Blob(['x']));},c.signal);
 }catch(error){aborted=error.name==='AbortError'}
 if(!missing||!aborted||created!==released)throw Error('Missing or aborted image incorrectly allowed');
 return {missing,aborted,created,released};
}
window.ready=true;
</script>"""

with sync_playwright() as pw:
    browser = pw.chromium.launch(
        executable_path=os.environ.get("CHROMIUM_BIN"),
        args=["--no-sandbox", "--disable-dev-shm-usage", "--disable-gpu"],
    )
    page = browser.new_page()
    errors, unexpected = [], []
    page.on("pageerror", lambda e: errors.append(str(e)))
    page.on("requestfailed", lambda r: unexpected.append(r.url) if r.failure != "net::ERR_ABORTED" else None)

    def assets(route):
        path = route.request.url.removeprefix("https://p23.invalid/")
        target = root / path
        if path == "":
            route.fulfill(body=html, content_type="text/html")
        elif path.startswith("web/") and target.is_file() and target.suffix in (".js", ".webp"):
            # All real WebPs must pass through the reader (fetch), never Image.
            if target.suffix == ".webp" and route.request.resource_type != "fetch":
                unexpected.append(path)
                route.abort()
            else:
                route.fulfill(path=str(target), content_type="image/webp" if target.suffix == ".webp" else "text/javascript")
        else:
            route.abort()

    page.route("https://p23.invalid/**", assets)
    page.goto("https://p23.invalid/")
    page.wait_for_function("window.ready")
    verified = frames = 0
    for offset in range(0, 151, 10):
        r = page.evaluate("([a,b])=>window.check(a,b)", [offset, offset + 10])
        verified += r["variants"]
        frames += r["frames"]
        print(json.dumps({"offset": offset, "verified": verified, "frames": frames, **r}), flush=True)
    assert verified == 302 and r["inventoryCoverage"] == 339 and r["created"] == r["released"]
    assert not errors and not unexpected, (errors, unexpected)
    print(json.dumps({"chromium": browser.version, "verified": verified, "frames": frames, "negative": page.evaluate("negative()")}), flush=True)
    browser.close()
