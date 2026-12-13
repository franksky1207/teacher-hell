import assert from 'node:assert/strict';
import test from 'node:test';
import {requestSaveWorker,SaveWorkerRequestError} from '../web/save-worker-request.js';

class FakeWorker{
 handlers=new Map();
 messages=[];
 terminated=0;
 addEventListener(type,handler){this.handlers.set(type,handler);}
 removeEventListener(type,handler){if(this.handlers.get(type)===handler)this.handlers.delete(type);}
 postMessage(value){this.messages.push(value);}
 terminate(){this.terminated++;}
 emit(type,event){this.handlers.get(type)?.(event);}
}
const payload={slot:1,request:{id:'only-once'}};
const response={ok:true,record:{token:{generation:3},payload:{world:{}}}};
const checkError=(kind,mayHaveCommitted)=>e=>e instanceof SaveWorkerRequestError&&e.kind===kind&&e.mayHaveCommitted===mayHaveCommitted;
const assertClosed=w=>{assert.equal(w.terminated,1);assert.equal(w.handlers.size,0);};

test('sends once, terminates and removes all handlers, and ignores late or duplicate events',async()=>{
 const w=new FakeWorker(),p=requestSaveWorker(()=>w,payload);
 const late=w.handlers.get('message');
 assert.deepEqual(w.messages,[payload]);
 w.emit('message',{data:response});
 assert.equal(await p,response);
 late({data:{ok:false,message:'late'}});
 assertClosed(w);
});
test('worker protocol failures preserve the exact code/message rather than becoming transport errors',async()=>{
 const w=new FakeWorker(),p=requestSaveWorker(()=>w,payload);
 w.emit('message',{data:{ok:false,code:'STALE',message:'已更新'}});
 await assert.rejects(p,e=>checkError('rejected',true)(e)&&e.code==='STALE'&&e.message==='已更新');
 assertClosed(w);
});
test('setup, postMessage, error, messageerror and invalid replies never replay or silently succeed',async()=>{
 await assert.rejects(requestSaveWorker(()=>{throw Error('constructor')},payload),checkError('unknown',false));
 for(const failure of ['setup','send','error','messageerror','invalid','missing-payload','missing-event']){
  const w=new FakeWorker(),add=w.addEventListener.bind(w);
  if(failure==='setup')w.addEventListener=(type,h)=>{if(type==='error')throw Error('setup');add(type,h);};
  if(failure==='send')w.postMessage=()=>{throw Error('send');};
  const p=requestSaveWorker(()=>w,payload);
  if(['error','messageerror'].includes(failure))w.emit(failure,{});
  if(failure==='invalid')w.emit('message',{data:{ok:'yes'}});
  if(failure==='missing-payload')w.emit('message',{data:{ok:true}});
  if(failure==='missing-event')w.emit('message');
  await assert.rejects(p,checkError('unknown',failure!=='setup'));
  assert.ok(w.messages.length<=1);
  assertClosed(w);
 }
});
test('soft wait notifies once without terminating, settling or replaying',async()=>{
 const w=new FakeWorker();
 let called=0,notified;
 const notice=new Promise(resolve=>{notified=resolve;});
 let settled=false;
 const p=requestSaveWorker(()=>w,payload,{waitMs:1,onWait:()=>{called++;notified();throw Error('UI');}}).finally(()=>{settled=true;});
 await notice;
 assert.equal(called,1);assert.equal(settled,false);assert.equal(w.terminated,0);
 assert.deepEqual(w.messages,[payload]);
 w.emit('message',{data:response});
 assert.equal(await p,response);assertClosed(w);
});
test('abort always settles once, and aborting before setup never starts a worker',async()=>{
 const before=new AbortController();before.abort('already stopped');
 let created=0;
 await assert.rejects(requestSaveWorker(()=>{created++;return new FakeWorker();},payload,{signal:before.signal}),checkError('aborted',false));
 assert.equal(created,0);
 const during=new AbortController(),w=new FakeWorker();
 const p=requestSaveWorker(()=>w,payload,{signal:during.signal});
 const late=w.handlers.get('message');
 during.abort('stop waiting');
 late({data:response});
 await assert.rejects(p,e=>checkError('aborted',true)(e)&&e.cause==='stop waiting');
 assertClosed(w);
});
test('legitimate empty read views and acknowledgement-only operations succeed',async()=>{
 for(const [request,data] of [
  [{view:'ending'},{ok:true,projection:null}],
  [{summary:true},{ok:true,summary:null,token:null}],
  [{delete:true},{ok:true}],
  [{import:'{}'},{ok:true,nameMemoryWarning:false}],
  [{export:true},{ok:true,blob:new Blob(['{}'])}],
  [{reviewImport:'{}'},{ok:true,review:{}}],
 ]){
  const w=new FakeWorker(),p=requestSaveWorker(()=>w,request);
  w.emit('message',{data});
  assert.equal(await p,data);assertClosed(w);
 }
});

test('transport loss on a read does not imply a missed storage mutation',async()=>{
 const w=new FakeWorker(),p=requestSaveWorker(()=>w,{slot:2,summary:true});
 w.emit('error',{});
 await assert.rejects(p,checkError('unknown',false));
 assertClosed(w);
});

test('leased worker review remains available exactly until confirmation or transport failure',async()=>{
 const worker=new FakeWorker();
 const review=requestSaveWorker(()=>worker,{reviewImport:new Blob(['{}'])},{retainOnSuccess:true});
 worker.emit('message',{data:{ok:true,review:{reviewId:'single'}}});await review;
 assert.equal(worker.handlers.size,0);assert.equal(worker.terminated,0);
 const commit=requestSaveWorker(()=>worker,{reviewedImport:{id:'single'}});
 worker.emit('message',{data:{ok:true}});await commit;assertClosed(worker);
 const broken=new FakeWorker();
 const waiting=requestSaveWorker(()=>broken,{reviewedImport:{id:'x'}},{retainOnSuccess:true});
 broken.emit('error',{});await assert.rejects(waiting,checkError('unknown',true));assertClosed(broken);
});

test('a memoized projection requires affirmative same-token metadata and refuses an unrelated acknowledgement',async()=>{
 const w=new FakeWorker();
 const pending=requestSaveWorker(()=>w,{slot:1,checkViewToken:true,token:{generation:3}});
 w.emit('message',{data:{ok:true,viewTokenCurrent:true}});
 assert.equal((await pending).viewTokenCurrent,true);
 const bad=new FakeWorker(),invalid=requestSaveWorker(()=>bad,{slot:1,checkViewToken:true,token:{generation:3}});
 bad.emit('message',{data:{ok:true}});
 await assert.rejects(invalid,checkError('unknown',false));
 assertClosed(w);assertClosed(bad);
});
