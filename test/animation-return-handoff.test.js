import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';

// Exercise the shipped browser wiring with a controlled frame and save authority.
const game=readFileSync(new URL('../web/game.js',import.meta.url),'utf8');
const handoff=game.slice(game.indexOf('async function returnFromCareerAnimation'),game.indexOf('function delayForCareerAnimation'));
function fixture(){
 const runs=[],alerts=[],frames=[],focus=[];
 const owner={snapshot:()=>({token:{careerId:'career',attemptId:'try',revision:1}})};
 const view={hasAttribute:()=>false,focus:()=>focus.push(true)};
 const document={hidden:false,hasFocus:()=>true,activeElement:{},body:{}};
 const c={
  current:owner,slot:1,screen:'game',animationViewEpoch:8,animationReturn:null,resourceBlocked:false,
  gameDevice:{allowed:()=>true},app:{inert:false,querySelector:s=>s.startsWith('main')?view:null},
  document,requestAnimationFrame:f=>frames.push(f),checkOpenView:()=>runs.push(c.current.snapshot().token.revision),
  alert:value=>alerts.push(value),
 };
 vm.createContext(c);vm.runInContext(handoff,c);
 return {c,runs,frames,owner,focus,alerts,start:resume=>c.returnFromCareerAnimation(owner,1,8,resume),
  paint:()=>{for(const f of frames.splice(0))f();}};
}
test('return waits for original callback then asks authority check about the new revision',async()=>{
 const f=fixture();let finish;
 const done=f.start(()=>new Promise(resolve=>{finish=resolve;}));
 assert.ok(f.c.animationReturn);
 f.paint();assert.deepEqual(f.runs,[]);
 f.c.current={snapshot:()=>({token:{careerId:'career',attemptId:'try',revision:2}})};
 f.c.document.activeElement=f.c.document.body;
 finish();await done;assert.ok(f.c.animationReturn);
 f.paint();assert.equal(f.c.animationReturn,null);assert.deepEqual(f.runs,[2]);assert.deepEqual(f.focus,[true]);
});
test('stale ticket, changed slot or attempt, lost foreground and overlays do not release progression',async()=>{
 for(const change of [
  f=>{f.c.animationViewEpoch++;},
  f=>{f.c.current={snapshot:()=>({token:{careerId:'career',attemptId:'new'}})};},
  f=>{f.c.slot++;},
  f=>{f.c.document.hidden=true;},
  f=>{f.c.gameDevice.allowed=()=>false;},
  f=>{f.c.app.querySelector=()=>({});},
 ]){
  const f=fixture();await f.start(()=>{});change(f);f.paint();assert.deepEqual(f.runs,[]);
 }
});
test('normal callback rejection never retries or invokes the next command',async()=>{
 const f=fixture();let sent=0;
 await f.start(async()=>{sent++;throw Error('missing ACK');});
 assert.equal(sent,1);f.paint();assert.deepEqual(f.runs,[]);assert.match(f.alerts[0],/missing ACK/);
});
