import assert from 'node:assert/strict';
import {parse} from 'acorn';
import {posix} from 'node:path';
import {PRIVATE_TIME_MODULE_FILES} from '../web/private-time-assets.js';

// Only these URL producers/consumers have a corresponding catalog resolver,
// device selector or storage protocol in the player. Match the expression too,
// so adding an unrelated request in the same module fails closed.
const dynamic = new Map(Object.entries({
 'background-scenes.js': ["'./web/assets/backgrounds/'+(orientation==='mobile'?'mobile':'desktop')+'/'+entry.filename"],
 'career-guide.js': ["'./web/assets/backgrounds/'+variant+'/school-gate-day.webp'"],
 'transition-narration.js':['url'],
 'game.js': ['location.href','location.href', "'./web/assets/backgrounds/'+gameDevice.profile.background+'/school-gate-day.webp'"],
 'full-sheet-preview.js': ['fullSheetAssetUrl(id,wear,document.baseURI,`${Date.now()}-${token}`)', '`./web/assets/characters/students/${id}/${id}-full-sheet-${wear}.png`'],
 'npc-silhouette-preview.js': ["'./web/assets/characters/adults/'+id+'.png'"],
 'p-career-view.js': ['`content/events-v1/P/${id.slice(0,2)}/${id}.json`','url'],
 'tg-career-view.js': ['path','url'],
 'progress-worker.js': ["data.storySourceBase??'../'",'path','url'],
 'scene-background.js': ['urls[orientation]','url','url','url','source.url'],
 // Formal asset paths remain inventoried by their original producers.
 // The adapter only assigns their URL or a temporary, locally read Blob URL.
 'studio-media.js': ['url','source.url','url'],
 'music-player.js': ['source.url','url'],
 'student-portrait-calibration.js': ['portraitCalibrationUrl(base)',"'./web/portrait-calibration.json'"],
 'studio-entry.js': ['path'],
 'loading-overlay.js': ['url','local'],
 'player-download-ui.js': ['location.href',"'preview/player-resource-sw.js'","'player-resource-sw.js'","'preview/release.json'",'url'],
 'player-resource-settings.js': ['location.href'],
 'player-resource-store.js': ["'.player-cache/sha256/' + digest","'.player-cache/' + key","manifestPath + '.sha256'",'manifestPath','row.path','row.path','row.path','projectRoot','projectRoot','projectRoot'],
 'student-appearance-view.js': ["'./web/assets/characters/students/'+id+'/'+id+'-narrations.json'",'url']
}).map(([file,args])=>['preview/web/'+file,args]));

// These expressions produce logical keys only. Actual images are resolved
// through the closed, content-addressed P-23 table in the common release seal.
const privateTimeURL=new Map(PRIVATE_TIME_MODULE_FILES.map((path,index)=>{
 const folder=posix.basename(path,'.js');
 const prefix='../../../assets/private-time/';
 const layout=index===0?'name':index<4?'layout':'l';
 const image=index===0?'p23-00-01.webp':'${id.toLowerCase()}.webp';
 const main=index===1
  ? '"../../../assets/private-time/" +\n          layout +\n          "/01-food-drink/" +\n          item.id.toLowerCase() +\n          ".webp"'
  : '`'+prefix+'${'+layout+'}/'+folder+'/'+image+'`';
 const urls=[main];
 if(index===4)urls.push("'"+prefix+"desktop/04-hobbies-creation/layers/darkroom-print.webp'");
 if([7,8,9,11,12,14,15].includes(index))
  urls.push('`'+prefix+'${l}/'+folder+'/layers/${'+(index>=14?'file':'asset')+'}.webp`');
 return ['preview/'+path,urls];
}));

export function playerAssets(owner,source){
 const result=new Set();
 const registered=dynamic.get(owner)?.slice()??[];
 const logicalP23=privateTimeURL.get(owner)?.slice()??[];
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
   else if(moduleURL(n)&&logicalP23.includes(text(target))) {
    logicalP23.splice(logicalP23.indexOf(text(target)),1);
   }
   else if(src&&(owner==='preview/web/private-time-assets.js'&&text(n)==='image.src=objectUrl'||
     owner==='preview/web/private-time-layer.js'&&text(n)==='image.src=layer')) {
    // Scoped verified Blob URL, or standalone (not mounted by a sealed host).
   }
   else if(owner==='preview/web/player-resource-store.js'&&isURL(n)&&
     (text(n)==='new URL(path,root)'||text(n)==='new URL(input)')){
    // Manifest member/pack request or a Studio cache-only lookup. The former
    // uses catalog-owned paths, the latter checks its base before matching.
   }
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
 if(logicalP23.length)fail('missing declared P-23 logical URL '+logicalP23.join(', '));
 return [...result];
}

// Shared by engineering copy, isolated candidate and final player graph.
export const pNarrationPaths=['P1','P4'].map(k=>'content/events-v1/P/'+k+'/零事件旁白.json');

const retainedLegacyPaths=Object.freeze([
 'preview/manifest-6808d906964b912f.json',
 'preview/release-entry-6808d906964b912f.js',
 'preview/web/player-download-ui.r-7d1563d9b090e183.js'
]);

export const retainedLegacyRelease='663cc8d9281e8544b887db6918e849c0b6437457828fe4402d1cf09ac8c45082';

export function verifyClosure({files,missing}){
 assert.deepEqual(missing,[]);
 const byPath=new Map(files.map(f=>[f.path,f]));
 const reachable=new Set(['preview/index.html','index.html'].filter(path=>byPath.has(path)));
 assert(reachable.size>0,'Missing player root');
 for(const path of reachable){
  assert(byPath.has(path),'Missing player root '+path);
  for(const p of byPath.get(path).dependencies) reachable.add(p);
 }
 for(const f of files)assert(reachable.has(f.path),'Unreachable player resource '+f.path);
}

// For the already-published pinned predecessor only. Keep legacy files on
// Pages and in any existing cache; exclude these retained, unreachable
// rows from the release-to-release comparison, not from the old catalog.
export function playerDeltaBaseline(previous){
 if(previous?.releaseId!==retainedLegacyRelease)return previous;
 const retired=new Set(retainedLegacyPaths), retained=previous.files.filter(f=>retired.has(f.path));
 assert.equal(retained.length,retired.size,'Unexpected prior release inventory');
 for(const f of previous.files){
  if(!retired.has(f.path))assert(f.dependencies.every(path=>!retired.has(path)),'Legacy resource is still reachable: '+f.path);
 }
 for(const pack of previous.packs??[])assert(pack.files.every(path=>!retired.has(path)),'Legacy resource is still packed');
 return {...previous,files:previous.files.filter(f=>!retired.has(f.path))};
}

export const transitionNarrationPaths=[
 ...['weekday','holiday-morning','holiday-afternoon','holiday-evening']
  .map(id=>['content/narration/transitions/'+id+'.json','web/assets/narration/transitions/'+id+'.json']),
 ...['teachers-day','halloween','clubs','university-fair','class-song','english-song']
  .map(id=>['content/events-v1/P/P5/transitions/'+id+'.json','web/assets/narration/transitions/p5/'+id+'.json'])
];
