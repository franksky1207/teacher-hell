import assert from 'node:assert/strict';
import {parse} from 'acorn';
import {posix} from 'node:path';

// Only these URL producers/consumers have a corresponding catalog resolver,
// device selector or storage protocol in the player. Match the expression too,
// so adding an unrelated request in the same module fails closed.
const dynamic = new Map(Object.entries({
 'background-scenes.js': ["'./web/assets/backgrounds/'+(orientation==='mobile'?'mobile':'desktop')+'/'+entry.filename"],
 'career-guide.js': ["'./web/assets/backgrounds/'+variant+'/school-gate-day.webp'"],
 'game.js': ['location.href', "'./web/assets/backgrounds/'+gameDevice.profile.background+'/school-gate-day.webp'"],
 'full-sheet-preview.js': ['fullSheetAssetUrl(id,wear,document.baseURI,`${Date.now()}-${token}`)', '`./web/assets/characters/students/${id}/${id}-full-sheet-${wear}.png`'],
 'npc-silhouette-preview.js': ["npcSilhouetteAssetUrl(entry.id,document.baseURI,Date.now()+'-'+token)","'./web/assets/characters/adults/'+id+'.png'"],
 'p-career-view.js': ['`content/events-v1/P/${id.slice(0,2)}/${id}.json`','url'],
 'tg-career-view.js': ['path','url'],
 'progress-worker.js': ["data.storySourceBase??'../'",'path','url'],
 'scene-background.js': ['urls[orientation]','url','url','url'],
 'story-portraits.js': ['url'],
 'student-portrait-calibration.js': ['portraitCalibrationUrl(base)',"'./web/portrait-calibration.json'"],
 'studio-entry.js': ['path'],
 'player-download-ui.js': ['location.href',"'preview/player-resource-sw.js'","'player-resource-sw.js'","'preview/release.json'",'workerUrl'],
 'player-resource-settings.js': ['location.href'],
 'player-resource-store.js': ["'.player-cache/sha256/' + digest","'.player-cache/' + key","manifestPath + '.sha256'",'manifestPath','row.path']
}).map(([file,args])=>['preview/web/'+file,args]));

export function playerAssets(owner,source){
 const result=new Set();
 const registered=dynamic.get(owner)?.slice()??[];
 const fail=ref=>assert.fail(owner+': unregistered player dependency '+ref);
 const resolve=(ref,base)=>{
  if(/^(?:data:|#)/i.test(ref)) return;
  if(!ref || /^(?:\/|\w+:)/.test(ref)||/[\\%]/.test(ref)) fail(ref);
  const path=posix.join(base,ref.split(/[?#]/)[0]);
  if(!path.startsWith('preview/web/assets/') || /\/(?:backgrounds|test|tests|fixtures|research|studio|docs|evidence|debug|dev)\//i.test(path)
    || !/\.(?:webp|avif|png|svg|gif|jpe?g|ogg|wav|mp3|m4a|opus|mp4|webm|woff2?|json|bin)$/i.test(path)) fail(ref);
  result.add(path);
 };
 const dir=posix.dirname(owner);
 if(owner.endsWith('.html')){
  const markup=source.replace(/<!--[\s\S]*?-->/g,'');
  if(/\b(?:srcset|style)\s*=|<style\b/i.test(markup)) fail('inline style or srcset');
  // The canonical page identity is metadata. Keep all fetchable links subject to validation.
  const baseTag='<base href="./preview/">';
  if((owner==='index.html')!==markup.includes(baseTag) ||
     (markup.match(/<base\b/gi)??[]).length!==(owner==='index.html'?1:0)) fail('unexpected HTML base');
  const resources=markup.replace(baseTag,'').replace(/<link\s+rel="canonical"\s+href="https:\/\/[^"\s]+"\s*\/?>/gi,'');
  const rest=resources.replace(/\s(?:src|href|poster)\s*=\s*(["'])(.*?)\1/gi,(_,quote,ref)=>{
   if(/^\.\/[^?#]+\.(?:js|css)$/.test(ref))result.add('preview/'+ref.slice(2));
   else resolve(ref,dir);
   return '';
  });
  if(/\s(?:src|href|poster)\s*=/i.test(rest))fail('HTML attribute');
  return [...result];
 }
 if(owner.endsWith('.css')){
  const css=source.replace(/\/\*[\s\S]*?\*\//g,'');
  if(/@import\b|image-set\s*\(/i.test(css)) fail('CSS import/image-set');
  const rest=css.replace(/\burl\s*\(\s*(?:"([^"]*)"|'([^']*)'|([^\s()'"]+))\s*\)/gi,(_,a,b,c)=>{
   resolve(a??b??c,dir);return '';
  });
  if(/\burl\s*\(/i.test(rest)) fail('CSS url()');
  return [...result];
 }
 const text=n=>source.slice(n.start,n.end);
 const literal=n=>n?.type==='Literal'?n.value:n?.type==='TemplateLiteral'&&!n.expressions.length?n.quasis[0].value.cooked:null;
 const isURL=n=>n?.type==='NewExpression'&&n.callee.name==='URL';
 const moduleURL=node=>isURL(node)&&node.arguments[1]&&text(node.arguments[1])==='import.meta.url';
 function walk(n){
  if(!n?.type)return;
  const name=n.callee?.name??n.callee?.property?.name??n.callee?.property?.value;
  const arg=n.arguments?.[0], value=literal(arg);
  if(n.type==='ImportExpression'||n.type==='ImportDeclaration'||n.type.startsWith('Export')&&n.source){
   if(!/^\.\.?\/.*\.js$/.test(literal(n.source))) fail(text(n.source));
  }
  if(['Worker','SharedWorker'].includes(name)&&(!moduleURL(arg)||!/^\.\.?\/.*\.js$/.test(literal(arg.arguments[0])))) fail(text(n));
  const src=n.type==='AssignmentExpression'&&['src','poster'].includes(n.left.property?.name??n.left.property?.value);
  const attr=name==='setAttribute'&&['src','poster'].includes(value);
  if(isURL(n)||['fetch','fetcher','Audio'].includes(name)||src||attr){
   const target=src?n.right:attr?n.arguments[1]:arg;
   const index=target?registered.indexOf(text(target)):-1;
   if(index!==-1) registered.splice(index,1);
   else if(target&&!isURL(target)){
    const ref=literal(target);
    if(typeof ref!=='string') fail(text(target));
    const directory=isURL(n)&&ref.endsWith('/');
    const module=moduleURL(n)&&/^\.\.?\/.*\.js$/.test(ref);
    if(ref&&!directory&&!module){
     if(isURL(n)&&!moduleURL(n)&&(!n.arguments[1]||text(n.arguments[1])!=='document.baseURI')) fail(text(n));
     resolve(ref,moduleURL(n)?dir:'preview');
    }
   }
  }
  for(const child of Object.values(n)) Array.isArray(child)?child.forEach(walk):walk(child);
 }
 walk(parse(source,{ecmaVersion:'latest',sourceType:'module'}));
 return [...result];
}

// Shared by engineering copy, isolated candidate and final player graph.
export const pNarrationPaths=['P1','P4'].map(k=>'content/events-v1/P/'+k+'/零事件旁白.json');

export function verifyClosure({files,missing}){
 assert.deepEqual(missing,[]);
 const byPath=new Map(files.map(f=>[f.path,f]));
 const reachable=new Set(['preview/index.html',...byPath.has('index.html')?['index.html']:[]]);
 for(const path of reachable){
  assert(byPath.has(path),'Missing player root '+path);
  for(const p of byPath.get(path).dependencies) reachable.add(p);
 }
 for(const f of files)assert(reachable.has(f.path),'Unreachable player resource '+f.path);
}
