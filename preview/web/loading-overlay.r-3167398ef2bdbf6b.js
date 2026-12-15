import {FULL_SHEET_CASUAL_SCENES, STUDENT_ART_IDS, fullSheetAssetUrl, fullSheetCrop} from "./full-sheet-preview.r-3167398ef2bdbf6b.js";
import {analyzePortraitSheet} from './student-portrait-layout.js';

export const WAITING_LINES = Object.freeze([
 '老師，等一下啦，真的有在處理。',
 '還沒好喔！你一直看它也不會比較快啦。',
 '老師，這個不能催啦，又不是催我們交作業。',
 '再等一下嘛，至少這次不用你寫檢討報告。',
 '老師，你先不要一直按，這不是電梯按鈕耶。',
 '還在忙啦，連電腦都知道當老師很累。',
 '等一下啦，我們也很想趕快放學好不好。',
 '老師，你不是說要有耐心嗎？換你了。',
 '還在處理啦，這次真的不是我們拖時間。',
 '老師，你先喝口水啦，事情又不會自己跑掉。',
 '再等一下，這個速度已經比行政流程快了。',
 '老師，快好了沒我不知道，但它還在努力啦。',
]);
const SHOW_AFTER = 3000, ROTATE_EVERY = 1000, LINE_EVERY = 5000, FADE = 200;
const WIDTH = 1536, HEIGHT = 2304, END = Symbol('finished');
const GRID = Object.freeze([.12,.24,.36,.50,.64,.76,.88].flatMap(x =>
 [.13,.25,.36,.64,.75,.87].map(y => ({x,y}))));
const randomItem = (list, rng) => list[Math.floor(rng() * list.length)];
const intersects = (a,b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;

// Only decoded resources explicitly supplied by the host can be borrowed.
// A same-release readAsset can be injected without creating another downloader.
export async function loadWaitingSheet(id, {base, signal, readAsset, getReadySheet}) {
 if (!STUDENT_ART_IDS.includes(id)) throw new Error('等待人物素材不在核准清單');
 const url = fullSheetAssetUrl(id, 'casual', base);
 const borrowed = getReadySheet?.(url);
 let image = borrowed, owned = false, releaseUrl = () => {};
 try {
  if (!image) {
   let blob;
   try { blob = await readAsset?.(url, {signal}); } catch { signal.throwIfAborted(); }
   if (!blob) {
    const response = await fetch(url, {signal, priority:'low'});
    if (!response.ok) throw new Error('等待人物素材無法讀取');
    blob = await response.blob();
   }
   signal.throwIfAborted();
   owned = true;
   if (typeof createImageBitmap === 'function') image = await createImageBitmap(blob);
   else {
    image = new Image();
    const local = URL.createObjectURL(blob);
    const abort = () => image.removeAttribute('src');
    signal.addEventListener('abort', abort, {once:true});
    releaseUrl = () => { signal.removeEventListener('abort', abort); URL.revokeObjectURL(local); };
    image.src = local;
    await image.decode();
   }
  }
  signal.throwIfAborted();
  if ((image.naturalWidth ?? image.width) !== WIDTH || (image.naturalHeight ?? image.height) !== HEIGHT)
   throw new Error('等待人物圖集尺寸不正確');
  const {bounds} = analyzePortraitSheet(image, undefined, id);
  if (bounds.some(b => !b)) throw new Error('等待人物圖集缺少可見格');
  let released = false;
  return {id, image, bounds, release() {
   if (released) return;
   released = true;
   if (owned) {
    image.close?.();
    if ('src' in image) image.removeAttribute('src');
   }
  }};
 } catch (error) {
  if (owned) {
   image?.close?.();
   if (image && 'src' in image) image.removeAttribute('src');
  }
  throw error;
 } finally { releaseUrl(); }
}

// Start/settle are presentation only. No job scheduler, store, game state or
// game RNG. Each handle settles exactly its own run; new runs supersede old ones.
export function createWaitingOverlay({stage, underlay, base, readAsset, getReadySheet, avoid = [],
 rng = Math.random, loadSheet = loadWaitingSheet}) {
 const doc = stage.ownerDocument, win = doc.defaultView;
 const el = (name, cls) => Object.assign(doc.createElement(name), {className:cls});
 const layer = el('div','wait-layer'), copy = el('div','wait-copy');
 const title = el('div','wait-title'), line = el('p','wait-line'), sprites = el('div','wait-sprites');
 title.textContent = '正在處理中…';
 title.setAttribute('role','status');
 sprites.setAttribute('aria-hidden','true');
 copy.append(title, line);
 layer.append(sprites, copy);
 layer.hidden = true;
 layer.tabIndex = -1;
 stage.append(layer);
 const motion = win.matchMedia('(prefers-reduced-motion: reduce)');
 const compact = (win.navigator.deviceMemory ?? 4) <= 2;
 let run, pending, disposed = false;
 let peakHeld = 0, peakPending = 0, peakTimers = 0;
 const readyCount = r => r.ready.length + r.cast.length + Number(Boolean(pending));
 const timers = r => r.timers.size + Number(Boolean(r.idle));
 const observeCounts = r => {
  peakHeld = Math.max(peakHeld, readyCount(r));
  peakPending = Math.max(peakPending, Number(Boolean(pending)));
  peakTimers = Math.max(peakTimers, timers(r));
 };
 function schedule(r, key, callback, delay, repeat = false) {
  const id = (repeat ? win.setInterval : win.setTimeout).call(win, () => {
   if (!repeat) r.timers.delete(key);
   if (run === r) callback();
  }, delay);
  r.timers.set(key,{id,repeat});
  observeCounts(r);
 }
 function dropIdle(r) {
  if (!r.idle) return;
  if (r.idle.native) win.cancelIdleCallback(r.idle.id);
  else win.clearTimeout(r.idle.id);
  r.idle = null;
 }
 function clearTimers(r) {
  dropIdle(r);
  for (const {id,repeat} of r.timers.values()) (repeat ? win.clearInterval : win.clearTimeout).call(win,id);
  r.timers.clear();
 }
 function reset(r) {
  clearTimers(r);
  r.abort.abort();
  for (const sheet of r.ready.splice(0)) sheet.release();
  for (const actor of r.cast.splice(0)) actor.sheet.release();
  sprites.replaceChildren();
  layer.hidden = true;
  layer.classList.remove('wait-layer--ending');
  if (r.locked) {
   underlay.inert = r.wasInert;
   if (doc.activeElement === layer && r.focus?.isConnected && !r.wasInert) r.focus.focus();
  }
  if (run === r) run = null;
 }
 function stop(r) {
  if (run !== r || r.phase === END) return false;
  const onScreen = r.phase === 'shown';
  r.phase = END;
  clearTimers(r);
  r.abort.abort();
  for (const sheet of r.ready.splice(0)) sheet.release();
  if (!onScreen || motion.matches) reset(r);
  else {
   layer.classList.add('wait-layer--ending');
   schedule(r,'fade',() => reset(r),FADE);
  }
  return true;
 }
 const target = () => motion.matches ? 0 : compact ? 2 : 3;
 const reserve = () => compact ? 1 : 2;
 function nextId(r) {
  const used = new Set([...r.cast.map(a => a.sheet.id), ...r.ready.map(s => s.id)]);
  const eligible = STUDENT_ART_IDS.filter(id => !used.has(id) && !r.failed.has(id));
  const fresh = eligible.filter(id => !r.recent.includes(id));
  return randomItem(fresh.length ? fresh : eligible, rng);
 }
 function prepare(r) {
  // One in-flight decode across runs, even when a previous decode cannot be
  // interrupted mid-flight. Recheck eligibility at the idle callback.
  if (run !== r || r.phase === END || !target() || pending || r.idle || doc.hidden ||
      readyCount(r) >= target() + reserve() || (r.phase === 'shown' && r.ready.length >= reserve())) return;
  const go = async deadline => {
   r.idle = null;
   if (run !== r || r.phase === END || pending || doc.hidden || !target()) return;
   if (deadline && deadline.timeRemaining() < 4) { prepare(r); return; }
   const id = nextId(r);
   if (!id) return;
   pending = {id,r};
   observeCounts(r);
   try {
    const sheet = await loadSheet(id, {base, signal:r.abort.signal, readAsset, getReadySheet});
    if (run !== r || r.phase === END || !target()) sheet.release();
    else r.ready.push(sheet);
   } catch { if (!r.abort.signal.aborted) r.failed.add(id); }
   finally {
    pending = null;
    if (run && run.phase !== END) prepare(run);
   }
  };
  // The small delay also bounds error recovery requests and fallback-idle work.
  const request = win.setTimeout(() => {
   r.idle = null;
   if (run !== r || r.phase === END) return;
   if (win.requestIdleCallback) r.idle = {id:win.requestIdleCallback(go),native:true};
   else void go();
  }, 90);
  r.idle = {id:request,native:false};
  observeCounts(r);
 }
 function dimensions() {
  const screen = stage.getBoundingClientRect(), {width:w,height:h} = screen;
  const safe = [copy,...avoid].map(e => {
   const c = e.getBoundingClientRect();
   return {left:c.left-screen.left-10,right:c.right-screen.left+10,
    top:c.top-screen.top-10,bottom:c.bottom-screen.top+10};
  });
  const ratio = w < h ? .17 : w < 1150 ? .22 : .25;
  return {w,h,safe,ratio};
 }
 function placement(actor, others, preferred) {
  const {w,h,safe,ratio} = dimensions();
  const height = h*ratio, width = height*actor.bounds.width/actor.bounds.height;
  const usable = [];
  for (const point of GRID) {
   const x = point.x*w, y = point.y*h;
   // Include entrance overshoot and an eight-pixel separation margin.
   const b = {left:x-width*.52-4,right:x+width*.52+4,
    top:y-height*.53-4,bottom:y+height*.51+4};
   if (b.left < 3 || b.right > w-3 || b.top < 3 || b.bottom > h-3 ||
       safe.some(zone => intersects(b,zone)) || others.some(a => a.box && intersects(b,a.box))) continue;
   usable.push({point,x,y,width,height,box:b});
  }
  return usable.find(p => p.point === preferred) ?? randomItem(usable,rng);
 }
 function apply(actor,p) {
  actor.place = p?.point;
  actor.box = p?.box;
  actor.node.hidden = !p;
  if (p) Object.assign(actor.node.style,{left:p.x+'px',top:p.y+'px',width:p.width+'px',height:p.height+'px'});
 }
 function reflow() {
  if (run?.phase !== 'shown') return;
  const placed = [];
  for (const actor of run.cast) {
   apply(actor, placement(actor,placed,actor.place));
   if (actor.box) placed.push(actor);
  }
 }
 function admit(r, delay = 0) {
  const sheet = r.ready.find(s => !r.recent.includes(s.id)) ?? r.ready[0];
  if (!sheet || r.cast.length >= target()) return;
  const cell = Math.floor(rng()*6), bounds = sheet.bounds[cell];
  const node = el('div','wait-actor');
  const actor = {sheet,node,bounds};
  const p = placement(actor,r.cast);
  if (!p) return;
  const crop = fullSheetCrop(FULL_SHEET_CASUAL_SCENES[cell][0],WIDTH,HEIGHT);
  const canvas = doc.createElement('canvas'), scale = Math.min(1,384/bounds.height);
  canvas.width = Math.ceil(bounds.width*scale); canvas.height = Math.ceil(bounds.height*scale);
  canvas.getContext('2d').drawImage(sheet.image,crop.sx+bounds.x,crop.sy+bounds.y,bounds.width,bounds.height,
   0,0,canvas.width,canvas.height);
  node.dataset.student = sheet.id; node.dataset.cell = String(cell);
  node.style.setProperty('--wait-entry-delay',delay+'ms');
  node.append(canvas);
  r.ready.splice(r.ready.indexOf(sheet),1);
  r.cast.push(actor);
  r.recent.push(sheet.id);
  if (r.recent.length > 5) r.recent.shift();
  apply(actor,p);
  sprites.append(node);
 }
 function rotate(r) {
  if (!target() || !r.ready.length || r.timers.has('retire')) return;
  if (r.cast.length < target()) { admit(r); prepare(r); return; }
  const oldest = r.cast[0];
  oldest.node.classList.add('wait-actor--leaving');
  schedule(r,'retire',() => {
   r.cast.shift(); oldest.node.remove(); oldest.sheet.release();
   admit(r); prepare(r);
  },FADE);
 }
 function reveal(r) {
  r.phase = 'shown'; layer.hidden = false;
  r.focus = underlay.contains(doc.activeElement) ? doc.activeElement : null;
  r.wasInert = underlay.inert; r.locked = true; underlay.inert = true;
  if (r.focus) layer.focus({preventScroll:true});
  line.textContent = WAITING_LINES[0];
  for (let i=0; i<target(); i++) admit(r,i*100);
  // If the viewport cannot fit the initial cast, release surplus candidates.
  for (const extra of r.ready.splice(Math.max(0,reserve()-Number(pending?.r === r)))) extra.release();
  schedule(r,'rotate',() => rotate(r),ROTATE_EVERY,true);
  schedule(r,'line',() => {
   r.line = (r.line+1)%WAITING_LINES.length;
   line.textContent = WAITING_LINES[r.line];
  },LINE_EVERY,true);
  prepare(r);
 }
 const resize = new win.ResizeObserver(reflow); resize.observe(stage); resize.observe(copy);
 for (const element of avoid) resize.observe(element);
 const onVisibility = () => { if (run && !doc.hidden) prepare(run); };
 const onMotion = () => {
  if (!run) return;
  if (run.phase === END && motion.matches) { reset(run); return; }
  if (motion.matches) {
   dropIdle(run);
   const retire = run.timers.get('retire');
   if (retire) { win.clearTimeout(retire.id); run.timers.delete('retire'); }
   for (const sheet of run.ready.splice(0)) sheet.release();
   for (const actor of run.cast.splice(0)) { actor.node.remove(); actor.sheet.release(); }
  } else prepare(run);
 };
 doc.addEventListener('visibilitychange',onVisibility);
 motion.addEventListener('change',onMotion);
 return {
  begin() {
   if (disposed) throw new Error('等待圖層已卸載');
   if (run) reset(run);
   const r = {phase:'delay', ready:[], cast:[], recent:[], failed:new Set(),
    timers:new Map(), idle:null, abort:new AbortController(), line:0};
   run = r;
   schedule(r,'reveal',() => reveal(r),SHOW_AFTER);
   prepare(r);
   const settle = () => stop(r);
   return Object.freeze({finish:settle,cancel:settle,fail:settle});
  },
  inspect() {
   return {phase:run ? (run.phase === END ? 'ending' : run.phase) : 'idle',
    visible:run?.cast.length ?? 0, ready:run?.ready.length ?? 0, pending:Number(Boolean(pending)),
    timers:run ? timers(run) : 0, peakHeld, peakPending, peakTimers};
  },
  destroy() {
   if (disposed) return;
   disposed = true;
   if (run) reset(run);
   resize.disconnect(); doc.removeEventListener('visibilitychange',onVisibility);
   motion.removeEventListener('change',onMotion); layer.remove();
  }
 };
}
