import {createWaitingOverlay} from './web/loading-overlay.js';
import {fullSheetAssetUrl,fullSheetCrop} from './web/full-sheet-preview.js';
import {analyzePortraitSheet} from '../preview/web/student-portrait-layout.js';

const base = new URL('../preview/',import.meta.url);
const stage = document.getElementById('demo-stage'), underlay = document.getElementById('demo-underlay');
const start = document.getElementById('start'), end = document.getElementById('end');
const status = document.getElementById('demo-status');
const overlay = createWaitingOverlay({stage,underlay,base,avoid:[...underlay.querySelectorAll('.demo-dialog,.story-speaker')]});
let job;

// Read the same original 3×2 sheet and alpha crop as AVG, then paint a
// static sample. No story events, character records or game instance.
async function paintUniform(canvas) {
 const image = new Image();
 image.src = fullSheetAssetUrl(canvas.dataset.uniform,'uniform-summer',base);
 await image.decode();
 const crop = fullSheetCrop('calm',image.naturalWidth,image.naturalHeight);
 const b = analyzePortraitSheet(image).bounds[0];
 if (!b) throw new Error('靜態人物裁切失敗');
 canvas.width = b.width; canvas.height = b.height;
 canvas.getContext('2d').drawImage(image,crop.sx+b.x,crop.sy+b.y,b.width,b.height,0,0,b.width,b.height);
}

const scene = await Promise.allSettled([
 document.getElementById('demo-background').decode(),
 ...Array.from(document.querySelectorAll('[data-uniform]'),paintUniform),
]);
status.textContent = scene.some(v => v.status === 'rejected') ? '部分場景素材無法顯示，仍可測試等待層' : '就緒';
start.disabled = false;
start.addEventListener('click',() => {
 if (job) return;
 job = overlay.begin();
 start.disabled = true; end.disabled = false;
 status.textContent = '測試進行中';
 end.focus();
});
end.addEventListener('click',() => {
 if (!job) return;
 job.finish(); job = null;
 end.disabled = true; start.disabled = false;
 status.textContent = '測試已結束';
 start.focus();
});
addEventListener('pagehide',event => {
 if (!event.persisted) overlay.destroy();
 else if (job) end.click();
});
