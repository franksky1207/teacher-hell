/** Present an already committed receipt. Only its host can acknowledge the
 * original transaction; this module never writes or schedules game progress. */
import {ABILITY_NAMES,STATE_NAMES} from '../src/player/panel.js';
import {playerValueComparison} from './phase20-panel-format.js';
const esc=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const valid=n=>typeof n==='number'&&Number.isFinite(n)&&n>=0&&n<=100;
const percent=n=>String(n)+'%';
const rowGeometry=(start,current,changed)=>({
 base:changed?Math.min(start,current):current,
 left:Math.min(start,current),width:changed?Math.abs(current-start):0
});
function normalized(row){
 const before=valid(row.before)?row.before:Number(row.start);
 const after=valid(row.after)?row.after:Number(row.end);
 if(!valid(before)||!valid(after))return null;
 const comparison=playerValueComparison(row.name,before,after);
 return {name:row.name,before,after,...comparison};
}
function renderRow(row){
 const r=normalized(row);
 if(!r)return `<div class="panel-value-row"><strong>${esc(row.name)}</strong><span>${esc(row.start)} → ${esc(row.end)}（${esc(row.delta)}）</span></div>`;
 const direction=!r.changed?'zero':r.after>r.before?'gain':'loss';
 const g=rowGeometry(r.before,r.after,r.changed);
 return `<div class="panel-value-row" data-panel-value data-name="${esc(r.name)}" data-before="${r.before}" data-after="${r.after}" data-direction="${direction}">
 <div class="panel-value-label"><strong>${esc(r.name)}</strong><span class="panel-value-numbers"><span>${r.start}</span> → <span data-panel-end>${r.end}</span><strong class="panel-value-delta" data-panel-delta>${r.delta}</strong></span></div>
 <div class="panel-value-track" aria-hidden="true"><span class="panel-value-base" style="width:${percent(g.base)}"></span><span class="panel-value-change" style="left:${percent(g.left)};width:${percent(g.width)}"></span><span class="panel-value-glow" style="left:${percent(r.after)}"></span></div>
 </div>`;
}
/** The formal semester view uses all six abilities; a settlement uses only
 * the existing UI-visible changes. Unknown names can never reveal hidden data. */
export function renderPanelValues(rows,{semester=false}={}){
 const byName=new Map(rows.map(r=>[r.name,r]));
 const groups=[['長期能力',ABILITY_NAMES],...(!semester?[['即時狀態',STATE_NAMES]]:[])];
 return `<div class="panel-value-list" data-panel-values>${groups.map(([label,names])=>{
  const selected=names.flatMap(name=>byName.has(name)?[byName.get(name)]:[]);
  return selected.length?`<section class="panel-value-group">${semester?'':`<h4>${label}</h4>`}${selected.map(renderRow).join('')}</section>`:'';
 }).join('')}</div>`;
}
export function renderPanelSettlement(receipt,{formal=false}={}){
 if(!receipt)return '';
 const close='<button type="button" data-action="panel-settlement-close">關閉結算</button>';
 if(!receipt.changes.length)return '<div class="panel-settlement" data-panel-settlement><p>此筆已保存結算未達目前顯示精度。</p>'+close+'</div>';
 // Existing studio preview stays static and unchanged.
 if(!formal)return `<div class="panel-settlement" data-panel-settlement><ul>${receipt.changes.map(({name,start,end,delta})=>
 `<li>${esc(name)}：${esc(start)} → ${esc(end)}（${esc(delta)}）</li>`).join('')}</ul>${close}</div>`;
 return `<div class="panel-settlement panel-settlement--formal" data-panel-settlement><div class="panel-value-scroll">${renderPanelValues(receipt.changes)}</div><div class="panel-value-footer">${close}</div></div>`;
}
// Local, one-shot presentation tickets. Only a confirmed *new* journal row
// from this page's transaction qualifies. Loading, rechecking or retrying an
// existing receipt cannot create a ticket. Nothing here is persisted.
export function createPanelMotionSession(){
 const fresh=new Set(),seen=new Set();
 const key=(w,kind,id)=>JSON.stringify([w.identity.careerId,w.identity.attemptId,kind,id]);
 return {
  clear(){fresh.clear();seen.clear();},
  noteCommit(before,after){
   if(before.identity.careerId!==after.identity.careerId||before.identity.attemptId!==after.identity.attemptId)return;
   const old=before.extensions['teacher-hell/world'].history,now=after.extensions['teacher-hell/world'].history;
   for(const h of now.slice(old.length)){
    if(h.attemptId!==after.identity.attemptId)continue;
    const ticket=h.type==='semester-review'?key(after,'review',h.id):
     ['panel-settlement-record','tg-career-finish','p-career-complete'].includes(h.type)&&h.data?.receiptId?key(after,'settlement',h.data.receiptId):null;
    if(ticket&&!seen.has(ticket)){seen.add(ticket);fresh.add(ticket);}
    // Old non-visible receipts cannot keep accumulating motion tickets.
    if(fresh.size>32)fresh.delete(fresh.values().next().value);
    if(seen.size>64)seen.delete(seen.values().next().value);
   }
  },
  take(w,kind,id){return fresh.delete(key(w,kind,id));}
 };
}
/** Paint all rows on one clock. Geometry is always based on real 0–100
 * values, not the glow's display width or the displayed decimal precision. */
export function animatePanelValues(root,{fresh=false,env=globalThis,ready=()=>true}={}){
 if(!fresh||!root||env.matchMedia('(prefers-reduced-motion: reduce)').matches)return;
 const rows=[...root.querySelectorAll('[data-panel-value]')].map(node=>({
  node,name:node.dataset.name,before:Number(node.dataset.before),after:Number(node.dataset.after),
  direction:node.dataset.direction,end:node.querySelector('[data-panel-end]'),delta:node.querySelector('[data-panel-delta]'),
  base:node.querySelector('.panel-value-base'),change:node.querySelector('.panel-value-change'),glow:node.querySelector('.panel-value-glow')
 }));
 if(!rows.some(r=>r.direction!=='zero'))return;
 let start=null;
 const paint=t=>{
  const p=Math.max(0,Math.min(1,t)),eased=p*p*(3-2*p);
  for(const row of rows){
   const changed=row.direction!=='zero',current=p===1?row.after:row.before+(row.after-row.before)*eased;
   const g=rowGeometry(row.before,current,changed),v=playerValueComparison(row.name,row.before,current);
   row.end.textContent=v.end;row.delta.textContent=v.delta;
   row.base.style.width=percent(g.base);row.change.style.left=percent(g.left);row.change.style.width=percent(g.width);
   row.glow.style.left=percent(current);
   row.node.style.setProperty('--panel-motion',changed?String(Math.sin(Math.PI*p)*.9):'0');
  }
  if(p===1)root.removeAttribute('data-panel-moving');
  else root.setAttribute('data-panel-moving','');
 };
 const frame=now=>{
  if(!root.isConnected)return;
  if(start===null){
   if(!ready()){env.requestAnimationFrame(frame);return;}
   start=now;
  }
  const p=env.matchMedia('(prefers-reduced-motion: reduce)').matches?1:(now-start)/1000;
  paint(p);
  if(p<1)env.requestAnimationFrame(frame);
 };
 if(ready()){start=env.performance.now();paint(0);}
 env.requestAnimationFrame(frame);
}
