/** Loopback-only QA overlay. Reuses pinned Pages assets through read-only Git; never copies or deploys them. */
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { dirname, resolve, extname } from 'node:path';
import { fileURLToPath } from 'node:url';

const [gitDir,pagesSHA,dataDir,rawPort]=process.argv.slice(2);
if(!gitDir||!/^[a-f0-9]{40}$/.test(pagesSHA??'')||!dataDir||!/^\d+$/.test(rawPort??''))
  throw new TypeError('Usage: serve-isolated.mjs READ_ONLY_REPO PINNED_PAGES_SHA EXISTING_P_DATA_DIR PORT');
const port=Number(rawPort);
if(port<1024||port>65535)throw new TypeError('Port must be 1024–65535');
const root=resolve(dirname(fileURLToPath(import.meta.url)),'../..');
const run=promisify(execFile);
const git=async p=>(await run('git',['-C',gitDir,'show',pagesSHA+':'+p],{encoding:'buffer',maxBuffer:120*1024*1024,timeout:20000})).stdout;
const local=p=>readFile(resolve(root,p));
const manifest=JSON.parse(await readFile(resolve(dataDir,'index.json'),'utf8'));
if(manifest.mode!=='synthetic-test'||manifest.assetCommit!==pagesSHA)throw new Error('Loopback QA requires a matching pinned synthetic export');
await git('preview/preview-release.json');

const allowedReader=new Set(['index.html','reader.js','reader-core.js','p-reader.js','reader.css']);
const mime={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8',
  '.json':'application/json; charset=utf-8','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml','.ogg':'audio/ogg'};
const sharedCatalog='preview/web/background-scenes.js';
const rootPath='/teacher-hell';
createServer(async(req,res)=>{
  if(!['GET','HEAD'].includes(req.method??'')){res.writeHead(405).end();return;}
  let p;
  try {
    const raw=(req.url??'').split('?')[0];
    const url=decodeURIComponent(raw);
    if(!url.startsWith(rootPath+'/')||!/^[A-Za-z0-9_\/.:-]+$/.test(url)||url.split('/').some(x=>x==='..'||x==='.'))throw new Error('invalid path');
    p=url.slice(rootPath.length+1);
    if(p.endsWith('/'))p+='index.html';
    let bytes;
    if(p==='preview/index.html')bytes=await local('web/index.html');
    else if(p===sharedCatalog){
      const published=await git(p);
      bytes=published.toString('utf8').includes('export const BACKGROUND_PREVIEW_STATES')?published:
        Buffer.concat([published,Buffer.from('\nexport const BACKGROUND_PREVIEW_STATES=Object.freeze({});\n')]);
    }
    else if(p.startsWith('preview/web/assets/')||p==='preview/web/portrait-calibration.json'||p==='preview/preview-release.json'||p==='preview/manifest.json')
      bytes=await git(p);
    else if(/^preview\/(?:web|src|data)\/.*\.(?:js|css|json)$/.test(p))bytes=await local(p.slice('preview/'.length));
    else if(p==='stories/p-story-library.js')bytes=await local('web/p-story-library.js');
    else if(p.startsWith('stories/')&&allowedReader.has(p.slice('stories/'.length)))bytes=await local('story-reader/'+p.slice('stories/'.length));
    else if(/^stories\/p-data\/(?:index\.json|story\/[a-z0-9_-]+\.[a-f0-9]{64}\.json)$/.test(p))
      bytes=await readFile(resolve(dataDir,p.slice('stories/p-data/'.length)));
    else if(/^src\/.*\.js$/.test(p))bytes=await local(p);
    else if(p.startsWith('stories/data/')||p==='stories/release.json'||p.startsWith('preview-p/'))bytes=await git(p);
    else throw new Error('not found');
    res.writeHead(200,{'Content-Type':mime[extname(p)]??'application/octet-stream','Content-Length':bytes.length,'Cache-Control':'no-store','X-Content-Type-Options':'nosniff'});
    res.end(req.method==='HEAD'?undefined:bytes);
  } catch {
    res.writeHead(404,{'Content-Type':'text/plain','Cache-Control':'no-store'}).end('Not found in Stage A test overlay');
  }
}).listen(port,'127.0.0.1',()=>console.log('Stage A loopback QA: http://127.0.0.1:'+port+rootPath+'/'));
