/** One browser worker and one message per storage operation. An interrupted
 * transport says nothing about whether the storage transaction committed. */
export class SaveWorkerRequestError extends Error {
 constructor(kind,message,{code,cause,mayHaveCommitted=false}={}){
  super(message,{cause});this.name='SaveWorkerRequestError';this.kind=kind;
  this.mayHaveCommitted=mayHaveCommitted;
  if(code!==undefined)this.code=code;
 }
}
const record=value=>value!==null&&typeof value==='object'&&!Array.isArray(value);
const owns=(value,key)=>Object.hasOwn(value,key);
const mutationKeys=['request','initialize','restart','replaceOpening','import','reviewedImport','delete','retry','summerAdvance','recoveryImport'];
function validSuccess(reply,request){
 if(owns(request,'reviewedImport')||owns(request,'import')||request.delete)return true; // These are acknowledgement-only.
 if(owns(request,'recoveryImport'))return record(reply.token);
 if(owns(request,'recoveryReview'))return record(reply.review);
 if(owns(request,'writeCheck')&&!['committed','not-committed','unknown'].includes(reply.writeOutcome))return false;
 if(request.export)return typeof Blob!=='undefined'&&reply.blob instanceof Blob&&
  (!owns(reply,'stagedJSON')||request.export==='json'&&reply.stagedJSON===true&&reply.blob.type==='application/gzip');
 if(owns(request,'reviewImport'))return record(reply.review);
 if(request.openArchive)return record(reply.record)&&record(reply.record.archive)&&record(reply.record.token);
 if(request.checkViewToken)return reply.viewTokenCurrent===true;
 if(request.view)return owns(reply,'projection'); // null is a legitimate locked projection.
 if(request.summary)return owns(reply,'token')&&owns(reply,'summary')&&(reply.summary===null||record(reply.summary));
 return record(reply.record)&&owns(reply.record,'payload')&&owns(reply.record,'token');
}

export function requestSaveWorker(makeWorker,data,{signal,onWait,waitMs=20_000,retainOnSuccess=false}={}){
 return new Promise((resolve,reject)=>{
  let worker,timer,done=false,potentialCommit=false;
  const observers={message:receive,error:transportError,messageerror:decodeError};
  function finish(error,reply){
   if(done)return;
   done=true;
   if(timer!==undefined)clearTimeout(timer);
   try{signal?.removeEventListener('abort',abort);}catch{/* No effect on the outcome. */}
   if(worker){
    for(const [type,handle] of Object.entries(observers)){
     try{worker.removeEventListener(type,handle);}catch{/* Allow cleanup after partial setup. */}
    }
    try{if(error||!retainOnSuccess)worker.terminate();}catch{/* Transport cleanup must not override settlement. */}
   }
   if(error)reject(error);else resolve(reply);
  }
  function receive(event){
   if(done)return;
   const reply=event?.data;
   if(record(reply)&&owns(reply,'ok')&&reply.ok===true&&validSuccess(reply,data))return finish(null,reply);
   if(record(reply)&&owns(reply,'ok')&&reply.ok===false&&typeof reply.message==='string'&&reply.message.trim())
    return finish(new SaveWorkerRequestError('rejected',reply.message,{code:typeof reply.code==='string'?reply.code:undefined,mayHaveCommitted:potentialCommit}));
   fail('存檔工具回傳的資料無法確認。');
  }
  function fail(message,cause){finish(new SaveWorkerRequestError('unknown',message,{cause,mayHaveCommitted:potentialCommit}));}
  function transportError(event){fail('存檔工具連線中斷，未收到結果確認。',event);}
  function decodeError(event){fail('存檔工具的回覆無法讀取，未收到結果確認。',event);}
  function abort(){finish(new SaveWorkerRequestError('aborted','已停止等待存檔工具回覆。',{cause:signal?.reason,mayHaveCommitted:potentialCommit}));}
  try{
   if(signal?.aborted)return abort();
   worker=makeWorker();
   for(const [type,handle] of Object.entries(observers))worker.addEventListener(type,handle);
   signal?.addEventListener('abort',abort,{once:true});
   if(signal?.aborted)return abort();
   if(typeof onWait==='function'&&Number.isFinite(waitMs)&&waitMs>=0){
    timer=setTimeout(()=>{
     if(!done){
      // A UI-only notice, not a timeout, cancellation or retry.
      try{Promise.resolve(onWait()).catch(()=>{});}catch{/* UI notice must not settle the operation. */}
     }
    },waitMs);
   }
   potentialCommit=mutationKeys.some(key=>owns(data,key));
   worker.postMessage(data);
  }catch(error){fail('無法確認存檔工具是否已收到請求。',error);}
 });
}
