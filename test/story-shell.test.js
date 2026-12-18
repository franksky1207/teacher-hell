import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {runInNewContext} from 'node:vm';
import {parse} from 'acorn';
import {labelParts} from '../web/ui-label.js';
import {renderStoryView} from '../web/story-view.js';
import {sameToken} from '../src/storage/format.js';
import {requestSaveWorker} from '../web/save-worker-request.js';
const read=path=>readFile(new URL('../'+path,import.meta.url),'utf8');
const moduleAST=source=>parse(source,{ecmaVersion:'latest',sourceType:'module'});
const declaration=(source,name)=>{
 const node=moduleAST(source).body.find(n=>n.type==='FunctionDeclaration'&&n.id.name===name);
 assert.ok(node,name+' missing from the game module');
 return source.slice(node.start,node.end);
};

// Evaluate the actual game's render expression with a projected world. The
// companion Chromium check exercises the real browser DOM and full showGame().
test('13-G: story main and header are valid HTML openings',async()=>{
 const source=await read('web/game.js'),show=declaration(source,'showGame');
 const render=moduleAST(show).body[0].body.body.find(n=>n.type==='ExpressionStatement'&&
  n.expression.type==='CallExpression'&&n.expression.callee.name==='set'&&
  n.expression.arguments[0]?.type==='TemplateLiteral');
 assert.ok(render,'showGame must emit the active game shell');
 const t=render.expression.arguments[0],template=show.slice(t.start,t.end);
 const visibleStory={page:{text:'<script>intrusion</script>',speaker:null,presentation:'narration',cast:[]},
  pageIndex:0,pageCount:2,canNext:true,canPrevious:false,choices:[],confirmation:null,canFinish:false,
  waiting:false,canResume:false,ended:false};
 const bindings={visibleStory,w:{position:{date:'2026-10-01',serviceYear:1},
  extensions:{'teacher-hell/world':{revision:1360}}},done:false,pView:null,tgView:null,pRecord:null,
  labelParts,weekday:()=>4,teacherTenure:()=>10,teacherDisplayName:()=>'<b>老師</b>',grade:1,
  aftercarePhase:false,period:'上學期',slotText:'晚自習第 2 節',button:()=>'',STATE_NAMES:[],
  rescueCardButton:()=>'',inv:null,renderStoryView,failed:false,openingPage:0,aftercare:null,day:{},
  renderScheduledNotice:()=>'',h4Controls:()=>'',progressionControls:()=>'',pAftermath:''};
 const html=runInNewContext(template,bindings);
 assert.match(html,/^<main class="[^"]*game--active-dialogue[^"]*" data-revision="1360" data-phase20-story>/);
 assert.match(html,/<div class="top">.*2026-10-01.*晚自習第 2 節.*<[/]div>/s);
 assert.match(html,/&lt;b&gt;老師&lt;[/]b&gt;/);
 assert.match(html,/&lt;script&gt;intrusion&lt;[/]script&gt;/);
 assert.doesNotMatch(html,/<script>|<b>老師/);
 const routine=runInNewContext(template,{...bindings,visibleStory:null});
 assert.match(routine,/<main class="game game--story[^"]*" data-revision="1360">/);
 assert.doesNotMatch(routine,/data-phase20-story|game--active-dialogue|intrusion/);
});

// Node tests the real executeProgress -> workerRead -> requestSaveWorker
// functions with a controllable transport. The browser companion checks that
// the DOM dispatch and the actual Worker/IndexedDB authority obey the same contract.
test('13-G: real transaction route and style entry are connected',async()=>{
 const [source,index]=await Promise.all([read('web/game.js'),read('web/index.html')]);
 const css=index.match(/<link rel="stylesheet" href="([^"]*story-view[.]css)">/);
 assert.ok(css,'story stylesheet absent from entrypoint');
 assert.ok((await read(css[1].replace(/^\.\//,''))).length>0);
 const executeSource=declaration(source,'executeProgress'), readSource=declaration(source,'workerRead');
 const token={careerId:'career',attemptId:'attempt',revision:1360,generation:6}, nextToken={...token,revision:1361,generation:7};
 const world=revision=>({position:{date:'2026-10-01'},extensions:{'teacher-hell/world':{revision,history:[],commits:[]}}});
 const before={token,payload:{world:world(1360)}}, after={token:nextToken,payload:{world:world(1361)}};
 const request={id:'story-choice',attemptId:'attempt',expectedRevision:1360,operations:[{type:'tg-career-confirm',storyId:'G0168',optionId:'A'}]};
 const endpoint=new URL('../web/game.js',import.meta.url);
 // Evaluate the original Worker factory, resolving import.meta.url as the
 // game module does. A recording class substitutes only the Worker host API.
 const factory=moduleAST(source).body.flatMap(n=>n.declarations??[]).find(d=>d.id.name==='makeSaveWorker');
 assert.ok(factory,'the save Worker factory must exist');
 const factorySource=source.slice(factory.init.start,factory.init.end).replaceAll('import.meta.url','moduleURL');
 const setup=({stale=false,missing=false,wrongDeltaBase=false}={})=>{
  const sent=[],opened=[],renders=[],observers=[];
  class WorkerHost extends EventTarget{
   constructor(url,options){super();opened.push([url.href,options.type]);if(missing)this.postMessage=undefined;}
   postMessage(data){
    sent.push(data);
    queueMicrotask(()=>this.dispatchEvent(new MessageEvent('message',{data:data.request&&stale?
     {ok:false,message:'stale',code:'STALE'}:data.request&&wrongDeltaBase?
     {ok:true,record:{...after,payload:{world:null}},worldDelta:[{}],baseToken:{...token,generation:5}}:
     {ok:true,record:data.request?after:before}})));
   }
   terminate(){}
  }
  const context={URL,moduleURL:endpoint.href,Worker:WorkerHost,AbortController,queueMicrotask,setTimeout,clearTimeout,
   current:{snapshot:()=>before},slot:1,displayedToken:token,screen:'game',document:{hidden:false,
    baseURI:'https://test.invalid/',querySelector:()=>null},
   resourceBlocked:false,progressWriteBusy:false,storyBusy:false,appearanceRun:null,gameDevice:{allowed:()=>true},
   transactionWorker:null,TRANSACTION_WORKER_IDLE_MS:5,changeClient:'13-g',localSaveWrites:0,recheckView:false,
   requestedBoundary:()=>false,lockControls:()=>()=>{},dropProjectionWorker:()=>{},
   dropTransactionWorker:()=>{context.transactionWorker=null;},sameToken,
   writesSave:data=>!!data.request,observeCommittedStory:(...args)=>observers.push(args),
   showGame:()=>renders.push(context.current.snapshot()),failureResult:()=>false,
   resumeBackgroundProgress:()=>{},gameData:()=>context.current.snapshot().payload.world,requestSaveWorker};
  const run=runInNewContext(readSource+';const makeSaveWorker='+factorySource+';'+executeSource+';executeProgress',context);
  return {run,opened,sent,renders,observers,context};
 };
 const held=setup();held.context.appearanceRun={};
 assert.equal(await held.run(request),'not-submitted','active P29 ownership must block an underlying story transaction');
 assert.equal(held.sent.length,0);
 const {run,opened,sent,renders,observers}=setup();
 const committed=run(request);
 assert.equal(await run(request),'not-submitted','second quick operation must not send');
 assert.equal(await committed,'confirmed');
 assert.deepEqual(opened,[[new URL('./progress-worker.js',endpoint).href,'module']]);
 assert.equal(sent.length,1);assert.equal(sent[0].slot,1);assert.equal(sent[0].expectedToken,token);
 assert.equal(sent[0].request,request);assert.equal(observers.length,1);
 assert.equal(renders.at(-1).token,nextToken);
 const stale=setup({stale:true});
 await assert.rejects(stale.run(request),e=>e.code==='STALE');
 assert.equal(stale.renders.at(-1).token,token);
 assert.equal(stale.observers.length,0);
 assert.equal(stale.sent.filter(s=>s.request).length,1,'STALE only permits read-back');
 const mismatched=setup({wrongDeltaBase:true});
 await assert.rejects(mismatched.run(request),e=>e.code==='STALE');
 assert.equal(mismatched.renders.at(-1).token,token);
 assert.equal(mismatched.observers.length,0);
 assert.equal(mismatched.sent.filter(s=>s.request).length,1);
 const missing=setup({missing:true});
 await assert.rejects(missing.run(request));
 assert.equal(missing.observers.length,0);
 assert.equal(missing.sent.length,0);

 // Exercise the actual delegated app click handler. The overlay must prevent
 // even a programmatically delivered underlying story click from dispatching.
 const listener=moduleAST(source).body.find(n=>{
  const e=n.expression;
  return e?.type==='CallExpression'&&e.callee.object?.name==='app'&&
    e.callee.property?.name==='addEventListener'&&e.arguments[0]?.value==='click';
 }).expression.arguments[1];
 const deliveries=[];
 let overlay=false;
 const click=runInNewContext('('+source.slice(listener.start,listener.end)+')',{
  current:{},screen:'game',app:{querySelector:()=>null},document:{querySelector:()=>overlay?{}:null},
  animationReturn:false,resourceBlocked:false,gameDevice:{allowed:()=>true},storyBusy:false,pVacationRunning:false,appearanceRun:null,
  endingPlayback:null,currentArchive:()=>null,gameData:()=>world(1360),currentStory:()=>({eventId:'story'}),
  makeStoryRequest:(_w,id,action)=>({id,action}),executeProgress:async command=>deliveries.push(command),
 });
 const event={target:{closest:selector=>selector==='[data-story-action]'?{dataset:{storyAction:'next'}}:null}};
 await click(event);
 assert.equal(deliveries.length,1);
 assert.equal(deliveries[0].action,'next');
 overlay=true;
 await click(event);
 assert.equal(deliveries.length,1,'story click passed through the overlay');
});
test('13-G: scoped portrait and desktop layout, accessible focus and scroll',async()=>{
 const [game,story]=await Promise.all([read('web/game.css'),read('web/story-view.css')]);
 assert.match(game,/\.game--story\{height:100dvh/);
 assert.match(game,/\.game--story \.story-reader\{[^}]*overflow-y:auto/);
 assert.match(game,/\.game--story \.story-choice-panel\{[^}]*overflow-y:auto/);
 assert.match(game,/\.game--story \.story-choice-grid\{grid-template-columns:repeat\(4/);
 assert.match(game,/\.game--story \.story-choice-grid\{grid-template-columns:repeat\(2/);
 assert.match(story,/focus-visible/);
});
test('13-G: scroll guard prevents story turning from messages',async()=>{
 const src=await read('web/game.js');
 assert.match(src,/const safeSurface=surface&&/);
 assert.match(src,/\.story-chat,\.story-document,\.story-phone/);
 assert.match(src,/if\(storyBusy\)return/);
});
