import assert from 'node:assert/strict';
import test from 'node:test';
import {allowsArchivedSlotAction} from '../web/archived-slot-view.js';
import {requestSaveWorker} from '../web/save-worker-request.js';
import {ratingAnimationForCompletion} from '../web/career-animation-triggers.js';

test('completed slot routes only presentation actions, not progression or mutation',()=>{
 for(const action of ['notebook','notebook-tab:career','notebook-academic-student:x','calendar','ending-open','menu-choose-slot','panel','home'])
  assert.equal(allowsArchivedSlotAction(action),true,action);
 for(const action of ['progress','routine:test','summer-advance:seal','ending-seal','phase20-retry','year-retry','review-ack:x','p-vacation-run','rescue-use:test','restart','delete:1','import:1','new:1','continue','opening-next'])
  assert.equal(allowsArchivedSlotAction(action),false,action);
});
test('read-only opening cannot confuse a normal worker snapshot with a verified archive projection',async()=>{
 function receive(reply){
  let handler;
  const worker={addEventListener(type,fn){if(type==='message')handler=fn;},removeEventListener(){},terminate(){},postMessage(){queueMicrotask(()=>handler({data:reply}));}};
  return requestSaveWorker(()=>worker,{openArchive:true,slot:2,token:{generation:1}});
 }
 const record={archive:{position:{date:'2029-06-29'}},token:{generation:1},payload:{graduationStage:'sealed',summer:{stage:'sealed'}}};
 assert.equal((await receive({ok:true,record})).record,record);
 await assert.rejects(receive({ok:true,record:{token:record.token,payload:{world:{}}}}),{kind:'unknown',mayHaveCommitted:false});
 await assert.rejects(receive({ok:false,code:'CORRUPT',message:'Invalid fragment'}),{kind:'rejected',code:'CORRUPT',mayHaveCommitted:false});
});
test('archived rating animation accepts only the original rated result',()=>{
 assert.equal(ratingAnimationForCompletion({id:'completion',rating:{status:'pending',grade:'S'}},'2029-06-29'),null);
 const projection=ratingAnimationForCompletion({id:'completion',rating:{status:'rated',grade:'S'}},'2029-06-29');
 assert.equal(projection.key,'A09/completion');assert.equal(projection.date,'2029-06-29');
});
