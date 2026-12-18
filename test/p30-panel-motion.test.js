import test from 'node:test';
import assert from 'node:assert/strict';
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {renderPanelSettlement,renderPanelValues,createPanelMotionSession,animatePanelValues} from '../web/panel-settlement-view.js';
import {renderNotebookReviews} from '../web/notebook-reviews.js';
const rows=[{name:STATE_NAMES[0],before:99,after:100,start:'99.0',end:'100.0',delta:'+1.0'},
 {name:ABILITY_NAMES[0],before:50.001,after:50.011,start:'50.00',end:'50.01',delta:'+0.01'},
 {name:ABILITY_NAMES[1],before:1,after:0,start:'1.00',end:'0.00',delta:'-1.00'}];
test('P30 real geometry, precision, order and original preview',()=>{
 const data={changes:rows};const html=renderPanelSettlement(data,{formal:true});
 assert.match(html,/50\.00.*50\.01.*\+0\.01/s);
 assert.match(html,/99\.0.*100\.0.*\+1\.0/s);
 assert.match(html,/data-direction="loss"/);
 assert.match(html,/left:0%;width:1%/);
 assert.ok(Math.abs(Number(html.match(/left:50\.001%;width:([0-9.]+)%/)[1])-.01)<1e-10);
 assert.ok(html.indexOf(ABILITY_NAMES[0])<html.indexOf(ABILITY_NAMES[1])&&html.indexOf(ABILITY_NAMES[1])<html.indexOf(STATE_NAMES[0]));
 assert.equal((html.match(/data-panel-value data-name/g)||[]).length,3);
 assert.doesNotMatch(renderPanelSettlement(data),/data-panel-values/);
 assert.match(renderPanelSettlement({changes:[]},{formal:true}),/未達目前顯示精度/);
 assert.doesNotMatch(renderPanelValues([rows[0]]),/長期能力/);
 assert.doesNotMatch(renderPanelValues([{name:'隱藏欄位',before:1,after:3}]),/隱藏欄位/);
});
test('P30 formal pending semester uses all six, including zero; static history remains unchanged',()=>{
 const abilities=Object.fromEntries(ABILITY_NAMES.map((name,i)=>[name,{start:50,end:i===0?50.01:50,delta:i===0?.01:0}]));
 const d={semesters:[{id:'s',date:'2027-01-22',periodId:'2026:autumn',status:'unread',abilities,events:[{summary:'重要事件測試'}],summary:'原總結'}],years:[],pendingId:'s'};
 const h=renderNotebookReviews(d,'s',true);
 assert.equal((h.match(/data-panel-value data-name/g)||[]).length,6);
 assert.equal((h.match(/data-direction="zero"/g)||[]).length,5);
 assert.match(h,/0\.00/);assert.match(h,/原總結/);assert.match(h,/重要事件測試/);assert.match(h,/review-ack:s/);
 assert.doesNotMatch(h,/即時狀態/);
 assert.doesNotMatch(renderNotebookReviews(d,'s'),/data-panel-values|review-ack/);
 assert.doesNotMatch(renderNotebookReviews({...d,pendingId:null},'s',true),/data-panel-values|review-ack/);
});
const world=(history,attemptId='a')=>({identity:{careerId:'c',attemptId},extensions:{'teacher-hell/world':{history}}});
const row=(type,id)=>({type,id,attemptId:'a',data:{receiptId:id}});
test('P30 tickets only for new local confirmed rows, one shot even on duplicate ACK, no replay on cold load',()=>{
 const before=world([row('panel-settlement-record','old')]),after=world([...before.extensions['teacher-hell/world'].history,
  ...['tg-career-finish','p-career-complete','panel-settlement-record','semester-review'].map((t,i)=>row(t,String(i)))]);
 const s=createPanelMotionSession();assert.equal(s.take(after,'settlement','old'),false);
 s.noteCommit(before,after);
 for(let i=0;i<3;i++){assert.equal(s.take(after,'settlement',String(i)),true);assert.equal(s.take(after,'settlement',String(i)),false);}
 assert.equal(s.take(after,'review','3'),true);s.noteCommit(before,after);assert.equal(s.take(after,'review','3'),false);
 s.clear();assert.equal(s.take(after,'review','3'),false);
 s.noteCommit(before,world(after.extensions['teacher-hell/world'].history,'b'));assert.equal(s.take(after,'settlement','0'),false);
});
function fake(){
 const style=()=>({setProperty(k,v){this[k]=v;}});
 const nodes=new Map();
 const node={dataset:{name:ABILITY_NAMES[0],before:'98.99',after:'100',direction:'gain'},style:style(),querySelector(s){if(!nodes.has(s))nodes.set(s,{style:style(),textContent:''});return nodes.get(s);}};
 const root={isConnected:true,querySelectorAll:()=>[node],setAttribute(k,v){this[k]=v;},removeAttribute(k){delete this[k];}};
 let next,now=0,reduced=false;
 const env={performance:{now:()=>now},matchMedia:()=>({matches:reduced}),requestAnimationFrame:fn=>{next=fn;}};
 return {node,root,env,nodes,setReduced:()=>{reduced=true;},step(t){now=t;const fn=next;next=null;fn?.(t);},scheduled:()=>!!next};
}
test('P30 one clock interpolates, finalizes on elapsed background, reduced motion and disconnected element',()=>{
 const f=fake();animatePanelValues(f.root,{fresh:true,env:f.env});
 assert.equal(f.nodes.get('[data-panel-end]').textContent,'98.99');assert.equal(f.nodes.get('.panel-value-change').style.width,'0%');
 f.step(500);assert.equal(f.nodes.get('[data-panel-end]').textContent,'99.50');
 f.step(1500);assert.equal(f.nodes.get('[data-panel-end]').textContent,'100.00');assert.equal(f.nodes.get('[data-panel-delta]').textContent,'+1.01');assert.equal(f.scheduled(),false);assert.equal(f.root['data-panel-moving'],undefined);
 const cold=fake();animatePanelValues(cold.root,{env:cold.env});assert.equal(cold.scheduled(),false);
 const reduced=fake();reduced.setReduced();animatePanelValues(reduced.root,{fresh:true,env:reduced.env});assert.equal(reduced.scheduled(),false);
 const removed=fake();animatePanelValues(removed.root,{fresh:true,env:removed.env});removed.root.isConnected=false;removed.step(50);assert.equal(removed.scheduled(),false);
});
