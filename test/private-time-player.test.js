import test from 'node:test';
import assert from 'node:assert/strict';
import {createPrivateTimePlayer} from '../web/private-time-player.js';

function harness({duration=3,resource=null,withSound=false}={}){
 let current=0,index=0,enabled=true,volume=.55,allow=true;
 const frames=new Map(),paints=[],states=[],ends=[],errors=[],offsets=[],sources=[],volumeValues=[];
 let releases=0,offlineCalls=0,context;
 const doc=Object.assign(new EventTarget(),{hidden:false});
 const win=Object.assign(new EventTarget(),{
  performance:{now:()=>current*1000},
  requestAnimationFrame:fn=>{frames.set(++index,fn);return index;},
  cancelAnimationFrame:n=>frames.delete(n),
 });
 doc.defaultView=win;
 win.AudioContext=class extends EventTarget{
  constructor(){super();this.state='suspended';this.currentTime=0;this.destination={};context=this;}
  createGain(){return {connect(){},disconnect(){},gain:{setValueAtTime:n=>volumeValues.push(n)}};}
  createBufferSource(){
   const row={stopped:false};sources.push(row);
   return {connect(){},start:(_,offset)=>offsets.push(offset),stop:()=>{row.stopped=true;},disconnect(){}};
  }
  async resume(){this.state='running';this.dispatchEvent(new Event('statechange'));}
  async close(){this.state='closed';}
 };
 win.OfflineAudioContext=class{
  constructor(_,length,rate){offlineCalls++;this.duration=length/rate;this.destination={};}
  async startRendering(){return {duration:this.duration};}
 };
 const ctx={reset(){}};
 const canvas={ownerDocument:doc,getContext:()=>ctx};
 const load=async ({id})=>({scene:{id,seconds:duration,...(withSound?{sound:()=>()=>{}}:{})},
  image:{id},variant:{paint:(_,image,t)=>paints.push([image.id,t])},release(){releases++;}});
 const player=createPrivateTimePlayer({canvas,load:resource??load,settings:()=>({enabled,volume}),allowed:()=>allow,
  onState:v=>states.push(v),onEnded:v=>ends.push(v),onError:v=>errors.push(v)});
 return {player,canvas,paints,states,ends,errors,offsets,sources,volumeValues,doc,win,
  get releases(){return releases;},get offlineCalls(){return offlineCalls;},get context(){return context;},
  set enabled(v){enabled=v;},set volume(v){volume=v;},set allowed(v){allow=v;},
  advance(delta){current+=delta;const rows=[...frames];frames.clear();for(const [,fn] of rows)fn(current*1000);},
 };
}
const args={id:'P23-00-01',orientation:'desktop'};
const drain=()=>new Promise(resolve=>setImmediate(resolve));
test('natural ending draws exactly the tail before notifying; seek and restoring tail do not notify',async()=>{
 const h=harness();const p=h.player;
 await p.open({...args,mode:'tail'});
 assert.deepEqual(h.paints.at(-1),[args.id,3]);assert.equal(h.ends.length,0);
 await p.open({...args,orientation:'mobile'});
 assert.deepEqual([h.canvas.width,h.canvas.height],[900,1600]);
 h.advance(1);assert.deepEqual(h.paints.at(-1),[args.id,1]);
 h.allowed=false;h.win.dispatchEvent(new Event('resize'));h.advance(10);
 assert.equal(h.paints.at(-1)[1],1);assert.equal(h.states.at(-1).phase,'paused');
 h.allowed=true;h.win.dispatchEvent(new Event('resize'));h.advance(2);
 assert.equal(h.paints.at(-1)[1],3);assert.equal(h.ends.length,1);h.advance(5);
 assert.equal(h.ends.length,1);
 p.seek(1);p.seek(3);assert.equal(h.ends.length,1);
 p.destroy();assert.equal(h.releases,2);
});
test('late and cancelled loads cannot paint or publish stale results and release their resources',async()=>{
 const pending={};const released=[];
 const resource=({id,signal})=>new Promise(resolve=>{
  pending[id]={signal,done:()=>resolve({scene:{seconds:2},image:{},variant:{paint(){assert.fail('stale paint');}},
   release:()=>released.push(id)})};
 });
 const {player:p,ends}=harness({resource});
 const first=p.open({...args,id:'first'}),second=p.open({...args,id:'second'});
 assert.equal(pending.first.signal.aborted,true);
 p.stop();assert.equal(pending.second.signal.aborted,true);
 pending.second.done();pending.first.done();
 assert.deepEqual(await Promise.all([first,second]),[false,false]);
 assert.deepEqual(released,['second','first']);assert.equal(ends.length,0);
 p.destroy();
});
test('sound pre-renders only once, pauses on hidden page, restarts at elapsed offset with live gain',async()=>{
 const h=harness({withSound:true});const p=h.player;
 await p.unlock();await p.open(args);await drain();
 assert.equal(h.offlineCalls,1);assert.deepEqual(h.offsets,[0]);
 h.advance(.5);h.doc.hidden=true;h.doc.dispatchEvent(new Event('visibilitychange'));
 assert.equal(h.sources[0].stopped,true);h.advance(10);assert.equal(h.ends.length,0);
 h.volume=.2;h.doc.hidden=false;h.doc.dispatchEvent(new Event('visibilitychange'));
 assert.deepEqual(h.offsets,[0,.5]);
 assert.equal(h.volumeValues.at(-1),.2);
 h.enabled=false;p.sync();assert.equal(h.volumeValues.at(-1),0);
 h.advance(2.5);assert.equal(h.ends.length,1);assert.equal(h.sources[1].stopped,true);
 assert.equal(h.offlineCalls,1);
 const audio=h.context;p.destroy();assert.equal(audio.state,'closed');
});
test('a genuinely blocked audio start never completes on its own; explicit silence resumes without changing settings',async()=>{
 const h=harness({withSound:true});const p=h.player;
 await p.open(args);
 assert.equal(h.errors.length,1);assert.equal(h.errors[0].kind,'audio');
 h.advance(100);assert.equal(h.ends.length,0);
 p.useSilent();h.advance(3);
 assert.equal(h.ends.length,1);assert.equal(h.offlineCalls,0);assert.deepEqual(h.offsets,[]);
});
