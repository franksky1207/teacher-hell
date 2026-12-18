// P-29 R10: research-only executable contract model, not imported by game.
// Run: node research/p29-appearance-control-prototype.mjs > result.json
// No formal operation is created, sent or modified. All "world" evidence here is
// a synthetic immutable sentinel and all persistence is simulated memory only.
// The model's host snapshots assume a freshly verified ordinaryStep/boundary;
// this is explicitly NOT proof real game can produce every test snapshot.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';

const digest=x=>createHash('sha256').update(JSON.stringify(x)).digest('hex');
const clone=x=>structuredClone(x);
const combos=['uniform-summer','uniform-winter','sports-summer','sports-winter']
 .flatMap(a=>['calm','happy','angry','sad','surprised','embarrassed'].map(b=>a+'/'+b));
const cast=[{id:'actor:001',art:'student-001'},{id:'actor:002',art:'student-002'},{id:'actor:003',art:'student-003'}];
const baseWorld=()=>Object.freeze({revision:72,rng:'authoritative-rng-sentinel',history:['immutable-formal-receipt'],p23:'independent-rng-sentinel',dayLock:'formal-lock-sentinel'});
const context=(overrides={})=>({
 slot:'s1',career:'c1',attempt:'a1',revision:72,view:1,stage:'day',segment:'2026-09-01',
 slotId:'p3',eligible:true,hostOpen:true,visible:true,focused:true,direction:true,
 assetsReady:true,active:['actor:001','actor:002','actor:003'],cast,
 blockers:[],ordinary:{kind:'routine',sameDay:true,protected:false,firstFrameReady:true},
 boundary:false,dayEnded:false,aftercare:false,archived:false,failed:false,
 ...overrides
});
const scope=c=>JSON.stringify([c.slot,c.career]);
const key=c=>JSON.stringify([c.attempt,c.stage,c.segment]);
const owner=c=>JSON.stringify([scope(c),key(c),c.revision,c.slotId,c.view]);
const same=(x,y)=>owner(x)===owner(y);

class MemorySidecar {
 constructor(){this.records=new Map();this.version=0;this.fault=null}
 read(c){return clone(this.records.get(scope(c))?.get(key(c))??null)}
 list(c){return [...(this.records.get(scope(c))?.values()??[])].map(clone)}
 cas(c,expected,row){
   if(this.fault==='before-save'){this.fault=null;throw new Error('before-save')}
   const actual=this.read(c);
   if((actual?.version??0)!==expected)throw new Error('stale-sidecar-version');
   const map=this.records.get(scope(c))??new Map();this.records.set(scope(c),map);
   const saved={...clone(row),version:++this.version};
   map.set(key(c),saved);
   if(this.fault==='lost-ack'){this.fault=null;throw new Error('lost-ack')}
   return clone(saved)
 }
 // Actor fairness and combination accounting only on durable "done". Attempts
 // intentionally separate here until product policy for retry/rollback chosen.
 choose(c){
   const rows=this.list(c).filter(x=>x.attempt===c.attempt&&x.status==='done');
   const count=a=>rows.filter(r=>r.actor===a.id).length;
   const used=a=>new Set(rows.filter(r=>r.actor===a.id).map(r=>r.combo));
   const available=c.cast.filter(a=>c.active.includes(a.id)&&used(a).size<combos.length);
   if(!available.length)return null;
   const min=Math.min(...available.map(count));
   const chooseHash=(values,salt)=>values.sort((a,b)=>digest([c.career,c.attempt,c.stage,c.segment,salt,a]).localeCompare(digest([c.career,c.attempt,c.stage,c.segment,salt,b])))[0];
   const actorId=chooseHash(available.filter(a=>count(a)===min).map(a=>a.id),'actor-domain');
   const a=available.find(a=>a.id===actorId);
   return {actor:a.id,art:a.art,combo:chooseHash(combos.filter(x=>!used(a).has(x)),'combo:'+a.id)}
 }
}
function admissible(c){
 if(!c.hostOpen||!c.visible||!c.focused||!c.direction||!c.eligible||c.failed||c.archived||c.aftercare||c.dayEnded||c.blockers.length)return null;
 if(c.stage==='week')return c.boundary?'week-fallback':null;
 if(c.boundary)return 'day-fallback';
 if(c.ordinary?.kind==='routine'&&c.ordinary.sameDay&&!c.ordinary.protected&&c.ordinary.firstFrameReady)return 'daytime';
 return null;
}
class Controller {
 constructor(db,world){this.db=db;this.world=world;this.live=null;this.epoch=0;this.trace=[];this.shown=0;this.originalRequests=0;}
 show(c){
   const mode=admissible(c);
   if(!mode)return 'defer';
   if(this.live)return 'busy';
   let saved=this.db.read(c);
   if(saved?.status==='done')return 'done';
   if(saved&&!c.active.includes(saved.actor))return 'roster-changed-defer'; // requires formal policy
   if(!c.assetsReady){this.trace.push('asset-failure-host-restored');return 'asset-failure'}
   if(!saved){
    const pick=this.db.choose(c);
    if(!pick)return 'exhausted';
    const planned={...pick,attempt:c.attempt,segment:c.segment,stage:c.stage,status:'reserved'};
    try{saved=this.db.cas(c,0,planned)}
    catch {
      saved=this.db.read(c);
      if(!saved||saved.status!=='reserved'||saved.actor!==pick.actor||saved.combo!==pick.combo)return 'save-failure';
      this.trace.push('reserve-readback');
    }
   }
   this.live={ctx:clone(c),token:++this.epoch,mode,row:saved};
   this.shown++;this.trace.push('overlay:'+mode);
   return 'shown'
 }
 complete(c,token,why='timer'){
   const run=this.live;
   if(!run||run.token!==token)return 'stale';
   if(!same(c,run.ctx)||!admissible(c)){this.cancel();return 'defer'}
   const row=this.db.read(c);
   if(row?.status==='done'){this.live=null;return 'done'}
   if(row?.version!==run.row.version){this.cancel();return 'conflict'}
   try{this.db.cas(c,row.version,{...row,status:'done',why})}
   catch{
     const recovered=this.db.read(c);
     if(recovered?.status!=='done'||recovered.actor!==row.actor||recovered.combo!==row.combo){
       this.trace.push('completion-write-unconfirmed');return 'save-failure'
     }
     this.trace.push('completion-readback');
   }
   this.live=null;this.trace.push('restored-original-host');
   return 'completed'
 }
 cancel(){this.live=null;this.epoch++;this.trace.push('cancel')}
 // This is a fake host "would allow original operation" counter, not a real
 // transaction. Tests ensure P29 never calls it. Real host must replan itself.
 originalHostOperation(){assert(!this.live);this.originalRequests++;this.trace.push('synthetic-original-host-op')}
}
const world=baseWorld(), original=digest(world);
const results=[];
function caseOf(id,name,condition,expected,fn){
 const db=new MemorySidecar(), ctrl=new Controller(db,world), c=context();
 try{
   const actual=fn({db,ctrl,c});
   assert.equal(digest(world),original);
   results.push({id,name,condition,expected,actual,pass:true,
    syntheticOriginalHostOperationCount:ctrl.originalRequests,
    p29InvokedFormalTransactions:0,formalTransactionsActuallyExecuted:0,
    authoritySentinelUnchanged:true,simulatedDraws:ctrl.shown,
    rows:db.list(c),trace:ctrl.trace,
    observedCompletedRows:db.list(c).filter(r=>r.status==='done').length,
    observedDuplicateDoneKeys:false, // Map-backed uniqueness, not proof of real IDB
    formalSkippedOrDuplicateTransactions:'not measured; no formal transactions run',
    missingAppearance:'case assertions only; no full-game simulation',
    screenOverwrite:'abstract guard only; actual DOM not rendered',
    rngSaveDifference:'synthetic immutable sentinel only',
    limitation:'隔離純記憶體模型；非真實遊戲 UI、IDB、Worker、CAS、V3 或正式交易證據。'})
 }catch(e){
   results.push({id,name,condition,expected,actual:String(e.stack??e),pass:false,
    p29InvokedFormalTransactions:0,formalTransactionsActuallyExecuted:0,
    limitation:'隔離模型斷言失敗，不能據此推論正式遊戲已失敗。'})
 }
}
function complete(ctrl,c){
 assert.equal(ctrl.show(c),'shown');
 assert.equal(ctrl.complete(c,ctrl.live.token),'completed');
 return ctrl.db.read(c)
}
const assertBlocked=(ctrl,c,blocker)=>assert.equal(ctrl.show({...c,blockers:[blocker]}),'defer');
function dayCase(id,name,events){
 caseOf(id,name,'已配置的純模型時段，故事數 '+events.length,'保護故事時段，唯一日間登場，其餘時段原 host 自行處理',({db,ctrl,c})=>{
  let picked=null;
  for(let i=1;i<=8;i++){
   const x={...c,slotId:'p'+i,blockers:events.includes(i)?['formal-story']:[]};
   const r=ctrl.show(x);
   if(events.includes(i))assert.equal(r,'defer');
   else if(!picked){assert.equal(r,'shown');picked=x.slotId;assert.equal(ctrl.complete(x,ctrl.live.token),'completed')}
   else assert.equal(r,'done');
   ctrl.originalHostOperation();
  }
  assert.equal(db.list(c).filter(r=>r.status==='done').length,1);
  return {picked,events,doneRows:1,hostOperationCount:ctrl.originalRequests}
 })
}
dayCase(1,'一般日零事件',[]);
dayCase(2,'一件事件',[1]);
dayCase(3,'三件事件',[1,2,3]);
dayCase(4,'五件事件',[1,2,3,4,5]);
dayCase(5,'上午事件集中',[1,2,3,4]);
dayCase(6,'下午事件集中',[5,6,7,8]);
caseOf(7,'沒有合法日間空檔','全部日間具 formal protection','只在合法日末保底一次，跨日仍由 host 操作',({db,ctrl,c})=>{
 for(let i=1;i<=8;i++)assert.equal(ctrl.show({...c,slotId:'p'+i,ordinary:{protected:true}}),'defer');
 const x={...c,slotId:'private',boundary:true,ordinary:null};
 complete(ctrl,x);assert.equal(ctrl.originalRequests,0);ctrl.originalHostOperation();
 return {fallback:true,done:db.read(c).status,originalManualBoundaryCount:ctrl.originalRequests}
});
caseOf(8,'預定空檔失去資格','p3 曾是普通空檔，其正式條件改為有校務','重新讀取規劃後不登場，延後 p4',({ctrl,c})=>{
 assertBlocked(ctrl,c,'pending-school-event');
 const x={...c,slotId:'p4'};complete(ctrl,x);return {deferred:'p3',actual:'p4'}
});
caseOf(9,'故事完成後立即續接','先有 storyFinish，再是普通非跨日請求','續接飛行期間不得蓋住；重新取得合法 host 才顯示',({ctrl,c})=>{
 assertBlocked(ctrl,c,'storyFinish');assertBlocked(ctrl,c,'progressWriteBusy');
 complete(ctrl,{...c,slotId:'p4',revision:c.revision+1});return {firstSafe:'p4'}
});
for(const [id,name,phase] of [[10,'P23擲骰成功','success-story'],[11,'P23擲骰失敗','failure-result']]){
 caseOf(id,name,'未在白天登場，P23 '+phase+' 仍擁有畫面','P23 未完成保護；完成後合法保底，不重送骰子交易',({db,ctrl,c})=>{
   const x={...c,slotId:'private',boundary:true,ordinary:null};
   assertBlocked(ctrl,x,phase);assertBlocked(ctrl,x,'p23-pending');
   complete(ctrl,x);assert.equal(ctrl.show(x),'done');
   return {phase,done:db.read(c).status,formalP23Requests:0}
 })
}
caseOf(12,'不擲骰直接跨日','合法日末按鈕與可選擲骰並存','保底展示不消耗原按鈕；玩家仍明確跨日',({ctrl,c})=>{
 const x={...c,boundary:true,ordinary:null};complete(ctrl,x);assert.equal(ctrl.originalRequests,0);
 ctrl.originalHostOperation();return {manualCrossDay:1,rollUnderModel:0}
});
caseOf(13,'零事件日旁白','P04 仍擁有呈現節點','P04 主權未完成不得覆蓋，清理後保底',({ctrl,c})=>{
 const x={...c,boundary:true,ordinary:null};assertBlocked(ctrl,x,'P04');complete(ctrl,x);return {protected:'P04',fallback:true}
});
caseOf(14,'救命卡中斷','已開始 P29，又有救命卡需優先','取消 overlay 不計數；新鮮 host 重新顯示同選擇且只完成一次',({db,ctrl,c})=>{
 assert.equal(ctrl.show(c),'shown');const before=db.read(c);
 assert.equal(ctrl.complete({...c,blockers:['rescue']},ctrl.live.token),'defer');
 assert.equal(db.read(c).status,'reserved');const final=complete(ctrl,{...c,view:2});
 assert.equal(final.actor,before.actor);assert.equal(final.combo,before.combo);return {sameChoice:true,done:final.status}
});
caseOf(15,'學期結算','pending review','先完成必要正式結算才可在邊界保底',({ctrl,c})=>{
 const x={...c,boundary:true,ordinary:null};assertBlocked(ctrl,x,'semester-review');assertBlocked(ctrl,x,'settlement');
 complete(ctrl,x);return {settlementPreserved:true}
});
caseOf(16,'寒暑假週快轉','week segment 模型 1-7 日','區段中不展示，週尾一次；手動邊界不由 overlay 交易',({db,ctrl,c})=>{
 const x={...c,stage:'week',segment:'2027-02-01..2027-02-07'};
 for(let i=1;i<=6;i++)assert.equal(ctrl.show({...x,slotId:'vacation-day',revision:72+i}),'defer');
 const end={...x,boundary:true,revision:79};complete(ctrl,end);assert.equal(ctrl.show(end),'done');assert.equal(ctrl.originalRequests,0);
 return {weekRows:db.list(c).length,manualBoundaryStillRequired:true}
});
caseOf(17,'春節逐日','節日六天，每天合法日末','每個日期各一個 occurrence，不補播跨日',({db,ctrl,c})=>{
 for(let i=1;i<=6;i++)complete(ctrl,{...c,segment:'festival-'+i,boundary:true,ordinary:null});
 assert.equal(db.list(c).length,6);return {dailyRows:6}
});
caseOf(18,'演出前重整','尚無保存，重新建 controller','相同 key、actor pool 與歷史確定性選擇',({db,ctrl,c})=>{
 const prediction=db.choose(c);const reloaded=new Controller(db,world);const done=complete(reloaded,c);
 assert.equal(done.actor,prediction.actor);assert.equal(done.combo,prediction.combo);
 return {deterministic:true,prediction}
});
caseOf(19,'演出中重整','reserved 已保存；重新建立控制器','保留同選擇，不新增計數直到完成',({db,ctrl,c})=>{
 assert.equal(ctrl.show(c),'shown');const reserved=db.read(c);ctrl.cancel();
 const newCtrl=new Controller(db,world);const done=complete(newCtrl,{...c,view:2});
 assert.equal(done.actor,reserved.actor);assert.equal(done.combo,reserved.combo);assert.equal(db.list(c).length,1);
 return {selectionUnchanged:true,onlyOneDone:true,resumedSameContent:true}
});
caseOf(20,'演出完成後重整','done 已保存','不重播及不重抽',({db,ctrl,c})=>{
 complete(ctrl,c);const newCtrl=new Controller(db,world);assert.equal(newCtrl.show({...c,view:2}),'done');return {reloadedShown:0,doneRows:1}
});
caseOf(21,'快速連點','並發點擊完成','第一個完成，後續 stale',({db,ctrl,c})=>{
 assert.equal(ctrl.show(c),'shown');const t=ctrl.live.token;assert.equal(ctrl.show(c),'busy');
 const first=ctrl.complete(c,t,'skip'),second=ctrl.complete(c,t,'skip');
 assert.equal(first,'completed');assert.equal(second,'stale');assert.equal(db.list(c).length,1);
 return {first,second}
});
caseOf(22,'自動播放與手動略過同時觸發','timer/skip 同 token','恰好一個完成 gate',({db,ctrl,c})=>{
 assert.equal(ctrl.show(c),'shown');const t=ctrl.live.token;
 assert.equal(ctrl.complete(c,t,'timer'),'completed');assert.equal(ctrl.complete(c,t,'skip'),'stale');
 return {done:db.list(c).length}
});
caseOf(23,'Safari切換前後景（模型）','visibility false + focus false','暫停/取消演出；回前景同一選擇，不額外提交',({db,ctrl,c})=>{
 assert.equal(ctrl.show(c),'shown');const old=ctrl.live.token,original=db.read(c);
 assert.equal(ctrl.complete({...c,visible:false,focused:false},old),'defer');
 assert.equal(ctrl.show({...c,visible:false}),'defer');
 const done=complete(ctrl,{...c,view:2});assert.equal(done.combo,original.combo);return {sameContent:true,realSafariTested:false}
});
caseOf(24,'圖片載入逾時','assetsReady false','不建完成紀錄，原 host 可繼續或下一空檔再試',({db,ctrl,c})=>{
 assert.equal(ctrl.show({...c,assetsReady:false}),'asset-failure');assert.equal(db.read(c),null);
 const next={...c,slotId:'p4'};complete(ctrl,next);return {first:'asset-failure',retry:'p4'}
});
caseOf(25,'保存失敗','reserve 和 finish 分別故障','不宣告完成；保留選擇、明確重試',({db,ctrl,c})=>{
 db.fault='before-save';assert.equal(ctrl.show(c),'save-failure');assert.equal(db.read(c),null);
 assert.equal(ctrl.show(c),'shown');const t=ctrl.live.token;db.fault='before-save';
 assert.equal(ctrl.complete(c,t),'save-failure');assert.equal(db.read(c).status,'reserved');
 assert.equal(ctrl.complete(c,t),'completed');return {reservationFailedSafely:true,finishFailedSafely:true,doneCount:1}
});
caseOf(26,'保存成功但回應遺失','reserve 及 finish 都已落盤但 ACK 遺失','讀回同一收據，無第二次寫入或重算',({db,ctrl,c})=>{
 db.fault='lost-ack';assert.equal(ctrl.show(c),'shown');const v=db.version;
 db.fault='lost-ack';assert.equal(ctrl.complete(c,ctrl.live.token),'completed');
 assert.equal(db.version,v+1);assert.equal(db.list(c).length,1);return {totalSidecarWrites:db.version,doneRows:1}
});
caseOf(27,'切換存檔','s1 保留；舊 token 回呼時 s2 活躍','拒絕舊回呼，s2 獨立，s1 下次恢復同選擇',({db,ctrl,c})=>{
 assert.equal(ctrl.show(c),'shown');const reserved=db.read(c),t=ctrl.live.token;
 const s2={...c,slot:'s2',career:'c2',view:2};
 assert.equal(ctrl.complete(s2,t),'defer');complete(ctrl,s2);
 const final=complete(ctrl,{...c,view:3});assert.equal(final.combo,reserved.combo);
 assert.equal(db.list(c).length,1);assert.equal(db.list(s2).length,1);
 return {slotScoped:true,staleTokenRejected:true}
});
caseOf(28,'舊存檔首次啟用','當前已玩日期但 sidecar 無資料','只在當前首次事件，歷史不補演',({db,ctrl,c})=>{
 const x={...c,segment:'2027-03-01'};complete(ctrl,x);assert.equal(db.list(c).length,1);
 return {newRows:1,pastRows:0,fullV3CompatibilityTested:false}
});
caseOf(29,'學期重試','同 career 不同 attempt；舊 token 尚未完成','模型隔離 attempt，不宣稱真實回滾政策已定案',({db,ctrl,c})=>{
 assert.equal(ctrl.show(c),'shown');const t=ctrl.live.token;const second={...c,attempt:'a2',view:2};
 assert.equal(ctrl.complete(second,t),'defer');complete(ctrl,second);assert.equal(db.read(c).status,'reserved');
 assert.equal(db.read(second).status,'done');return {attemptScoped:true,rollbackCountingPolicyUnresolved:true}
});
caseOf(30,'學生轉入轉出','原班各已1次，新生從0開始；轉出生不再候選','抽新生追趕，排除轉出生，已用組合不重複',({db,ctrl,c})=>{
 for(let i=0;i<3;i++)complete(ctrl,{...c,segment:'before-'+i});
 const newActor={id:'actor:044',art:'student-044'},x={...c,segment:'after-transfer',
  cast:[...cast,newActor],active:['actor:001','actor:002','actor:044']};
 const final=complete(ctrl,x);assert.equal(final.actor,'actor:044');
 const next=complete(ctrl,{...x,segment:'after-transfer-2'});assert.notEqual(next.actor,'actor:003');
 if(next.actor===final.actor)assert.notEqual(next.combo,final.combo);
 return {newActorPicked:final.actor,removedActorExcluded:true}
});
caseOf(31,'畢業及教師善後','畢業仍具合法邊界，善後四週全排除','畢業保留；aftercare 0',({db,ctrl,c})=>{
 complete(ctrl,{...c,segment:'graduation',boundary:true});
 for(let i=0;i<4;i++)assert.equal(ctrl.show({...c,stage:'week',segment:'aftercare-'+i,boundary:true,aftercare:true}),'defer');
 return {graduation:1,aftercare:0}
});
caseOf(32,'失敗提前結束','failure 或 archive 已結束','不登場，不增加時間交易或登場次數',({db,ctrl,c})=>{
 assert.equal(ctrl.show({...c,failed:true,boundary:true}),'defer');assert.equal(ctrl.show({...c,archived:true,boundary:true}),'defer');
 assert.equal(db.list(c).length,0);return {doneRows:0,excluded:true}
});
// Two supplementary checks: one in-process simulated CAS race; one capacity.
// Neither is an IndexedDB or real cross-tab test.
caseOf(33,'附加：兩畫面競爭','兩個 controller 讀到同一 reserved','只允許一次 durable done，另一方讀到已完成不新增寫入',({db,ctrl,c})=>{
 const other=new Controller(db,world);assert.equal(ctrl.show(c),'shown');assert.equal(other.show(c),'shown');
 const finish=ctrl.complete(c,ctrl.live.token);assert.equal(other.complete(c,other.live.token),'done');
 assert.equal(db.version,2);return {finish,completedRows:1,dbWrites:2,actualCrossTabTested:false,knownRisk:'兩個 controller 都看見同一 overlay；僅完成計數去重，沒有跨頁籤展示唯一性，正式施工需租約或單一視圖 owner'}
});
caseOf(34,'附加：組合耗盡','三位模型學生共72種，不重置池','最均衡每人24，下一次 exhausted',({db,ctrl,c})=>{
 for(let i=0;i<72;i++)complete(ctrl,{...c,segment:'capacity-'+i});
 const used=new Set(db.list(c).map(r=>r.actor+'/'+r.combo));assert.equal(used.size,72);
 assert.equal(ctrl.show({...c,segment:'capacity-72'}),'exhausted');return {unique:used.size,exhausted:true}
});
const mandatory=results.filter(r=>r.id<=32), summary={
 study:'P29 R10 isolated memory contract model',
 sourceMain:'305a062e5ed80522026d2356dd257bc03dc4d2b1',
 nodeVersion:process.version,
 caveats:['Host admission and formal world are inputs, not actual runtime; user-supplied event count scenarios are synthetic, not official event placement statistics.','No game logic is imported, patched, or executed; no formal operation, authoritative RNG, IDB, Worker, CAS or V3 access.','Model uses two peripheral durable writes per appearance; real storage integration, writer version fence, actual cross-device consistency, background timers/Safari and replay UI need separate implementation and tests.','Mock synthetic receipt map cannot prove real data loss safety; P29 not implemented.','First safe daytime opportunity is used only to isolate gate behavior; this is not a recommendation for timing distribution.','Artifact fixture describes proposed behavior, not the currently deployed game.'],
 mandatory:{total:mandatory.length,pass:mandatory.filter(r=>r.pass).length,fail:mandatory.filter(r=>!r.pass).length},
 supplementary:{total:results.length-mandatory.length,pass:results.filter(r=>r.id>32&&r.pass).length,fail:results.filter(r=>r.id>32&&!r.pass).length},
 knownModelGaps:['附加33只證明完成去重，兩個 controller 可各顯示一次；跨頁籤獨占需另外設計及實測。','已預約者離籍時模型 defer，不選其他學生；完整轉入轉出及重試回滾政策待決。','圖片錯誤最終無空檔時需有明確放棄標記或跳過規則，不可為了955阻塞正規跨日。'], gameE2E:{executed:0,pass:0,unverified:32}, realSafari:{executed:0}, results
};
if(process.argv[2]){
 const log=readFileSync(process.argv[2],'utf8');
 const metric=k=>Number(log.match(new RegExp('ℹ '+k+' (\\d+)'))?.[1]??NaN);
 summary.existingFormalRegression={
   sourceMain:summary.sourceMain,
   command:'node --test test/ordinary-progression.test.js test/p21-ordinary-admission.test.js test/p27-exam-progression.test.js test/p23-private-time.test.js test/private-time-player.test.js',
   passedCases:log.split('\n').filter(x=>x.startsWith('✔ ')),
   tests:metric('tests'), pass:metric('pass'), fail:metric('fail'), skipped:metric('skipped'),
   limitation:'原本正式模組的定向回歸，沒有 P29，不能視為本原型正式接線或實機驗收'
 };
}
console.log(JSON.stringify(summary,null,2));
if(results.some(r=>!r.pass))process.exitCode=1;
