/** Local V1 dual-preview acceptance; no network, no GitHub/Pages or P ref. */
import { createServer } from 'node:http';
import { execFileSync } from 'node:child_process';
import { mkdir, mkdtemp, readFile, realpath, rm } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { exportReaderData } from '../export-story-reader.mjs';
import { PREVIEW_CAPS } from './taxonomy.mjs';
import { prepareV1P, writeV1PData } from './v1-release.mjs';

const [rawPort='4174', modeFlag,...extra]=process.argv.slice(2);
const port=Number(rawPort);
const p6Flag=/^--with-p6(?:=([1-4]))?$/.exec(modeFlag??'');
if(!/^\d+$/.test(rawPort)||port>65535||port<0||extra.length||(modeFlag&&modeFlag!=='--synthetic-test'&&!p6Flag))
 throw new TypeError('usage: node scripts/p-event-stage-a/v1-loopback.mjs [PORT] [--synthetic-test|--with-p6[=WEEKS_1-4]]');
const root=await realpath(fileURLToPath(new URL('../../',import.meta.url)));
const sourceCommit=process.env.ISOLATED_SOURCE_COMMIT??execFileSync('git',['-C',root,'rev-parse','HEAD'],{encoding:'utf8'}).trim();
if(!/^[a-f0-9]{40}$/.test(sourceCommit))throw new Error('Expected commit SHA for the isolated source snapshot');
await mkdir(resolve(root,'work'),{recursive:true});
const cache=await mkdtemp(resolve(root,'work/.v1-loopback-'));
const readers=new Set(['index.html','reader.js','reader.css','reader-core.js','p-reader.js']);
const mime={'.css':'text/css; charset=utf-8','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8',
 '.json':'application/json; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg'};
const dataPrefix='/teacher-hell/';
const mode=modeFlag==='--synthetic-test'?'synthetic-test':'production';
try{
 const result=await prepareV1P({sourceCommit,mode,...(p6Flag?{categories:Object.keys(PREVIEW_CAPS),previewP6Weeks:Number(p6Flag[1]??4)}:{})});
 const assets=result.info;
 await writeV1PData(result,resolve(cache,'p-data'));
 const sourceBranch=p6Flag?'work/phase19-22-integration':'main';
 const tg=await exportReaderData({sourceCommit,sourceBranch,output:resolve(cache,'tg-data')});
 if(tg.count!==2400)throw new Error('The V1 T/G output must contain 2400 stories; found '+tg.count);
 const previewMeta=Buffer.from(JSON.stringify({sourceCommit,previewVersion:sourceCommit.slice(0,12),canonicalBackgroundRelease:assets}));
 const readerMeta=Buffer.from(JSON.stringify({sourceCommit,sourceBranch,count:tg.count}));
 async function allowedFile(base,pathname){
  const path=await realpath(resolve(base,pathname));
  if(!path.startsWith(base+sep))throw new Error('Outside permitted directory');
  return readFile(path);
 }
 const server=createServer(async(req,res)=>{
  try{
   if(!['GET','HEAD'].includes(req.method??'')){res.writeHead(405,{Allow:'GET, HEAD'}).end();return;}
   let path=decodeURIComponent(new URL(req.url,'http://127.0.0.1').pathname);
   if(!path.startsWith(dataPrefix)||path.split('/').some(p=>p==='..'||p==='.'||p.startsWith('.'))||path.includes('\\'))throw new Error('invalid path');
   path=path.slice(dataPrefix.length);
   if(path.endsWith('/'))path+='index.html';
   let bytes;
   if(path==='preview/index.html')bytes=await allowedFile(root,'web/index.html');
   else if(path==='studio/index.html')bytes=await allowedFile(root,'web/studio.html');
   else if(path==='preview/preview-release.json')bytes=previewMeta;
   else if(path==='stories/release.json')bytes=readerMeta;
   else if(path==='stories/p-story-library.js')bytes=await allowedFile(root,'web/p-story-library.js');
   else if(path.startsWith('stories/')&&readers.has(path.slice(8)))bytes=await allowedFile(root,'story-reader/'+path.slice(8));
   else if(/^stories\/p-data\/(?:index\.json|story\/[a-zA-Z0-9_-]+\.[a-f0-9]{64}\.json)$/.test(path))
    bytes=await allowedFile(cache,path.slice(8));
   else if(/^stories\/data\/(?:index\.json|stories\/(?:[TG][\d-]+)\.json)$/.test(path))
    bytes=await allowedFile(cache,'tg-data/'+path.slice(13));
   else if(/^preview\/content\/events-v1\/P\/P6\/P6-0(?:0[1-9]|1[0-2])\.json$/.test(path))
    bytes=await allowedFile(root,path.slice(8));
   else if(/^preview\/content\/events-v1\/P\/P[1-5]\/(?:P[1-5]-\d{3}|零事件旁白)\.json$/.test(path))
    bytes=await allowedFile(root,path.slice(8));
   else if(/^preview\/(?:web|src|data)\/.+\.(?:js|css|json|png|webp|svg|ogg)$/.test(path))
    bytes=await allowedFile(root,path.slice(8));
   else if(/^src\/.+\.js$/.test(path))
    bytes=await allowedFile(root,path);
   else throw new Error('not found');
   res.writeHead(200,{'Content-Type':mime[extname(path)]??'application/octet-stream','Content-Length':bytes.length,
     'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
   res.end(req.method==='HEAD'?undefined:bytes);
  }catch{
   res.writeHead(404,{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}).end('Not found in local V1 preview');
  }
 });
 for(const signal of ['SIGINT','SIGTERM'])process.once(signal,()=>server.close(async()=>{await rm(cache,{recursive:true,force:true});}));
 server.listen(port,'127.0.0.1',()=>console.log('V1 loopback: http://127.0.0.1:'+server.address().port+dataPrefix+
  'preview/ ; /stories/ ('+result.manifest.stories.length+' P; '+tg.count+' T/G)'));
}catch(error){ await rm(cache,{recursive:true,force:true}); throw error; }
