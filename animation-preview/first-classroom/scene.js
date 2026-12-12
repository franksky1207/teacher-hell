'use strict';
const $ = selector => document.querySelector(selector);
const canvas = $('canvas');
const ctx = canvas.getContext('2d');
const duration = 7.5;
const layouts = {
  desktop: { w:1600, h:900, board:.377, font:63, pan:[.06,0],
    // horizontal centre, baseline, scale by depth
    seats:[[.145,1.08,.99],[.86,1.08,.99],[.63,1.22,1.18],[.38,1.22,1.18]] },
  mobile: { w:900, h:1600, board:.475, font:48, pan:[0,-.064],
    seats:[[.28,1.015,.82],[.72,1.015,.82],[.79,1.22,.87],[.23,1.22,.87]] }
};
// Alpha bounds from web/portrait-calibration.json, calm and happy (top row).
const cast = [
  ['015',1, [52,98,408,956],[64,98,384,956]],
  ['001',.91,[20,16,472,1134],[36,16,442,1134]],
  ['030',.87,[40,52,430,1050],[32,84,450,984]],
  ['021',.87,[48,48,418,1052],[18,44,444,1056]]
];
async function load(path) {
  const image = new Image();
  image.src = '../../preview/web/assets/' + path;
  await image.decode();
  return image;
}
let mode = innerWidth < innerHeight ? 'mobile' : 'desktop';
let time = 0, start, frame;
function ease(t) {
  const x = Math.max(0,Math.min(1,t));
  return x*x*(3-2*x);
}
function draw(t) {
  const {w,h,board,font,pan,seats,bg} = layouts[mode];
  const push = 1-(1-t/duration)**3;
  const zoom = 1.08+.16*push;
  const x = w*((1-zoom)/2+pan[0]*(push-.5));
  const y = h*((1-zoom)/2+pan[1]*(push-.5));
  ctx.drawImage(bg,x,y,w*zoom,h*zoom);
  ctx.save();
  ctx.translate(x+w*zoom/2,y+h*zoom*board);
  ctx.scale(zoom,zoom);
  ctx.globalAlpha = ease((t-.35)/.6)*(1-ease((t-2)/.55));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fffce6';
  ctx.font = 'bold '+font+'px "Noto Serif CJK TC",serif';
  ctx.fillText('第一次進教室',0,0);
  ctx.font = font*.47+'px serif';
  ctx.fillText('二〇二六・夏　｜　三年的開始',0,font*.85);
  ctx.restore();

  cast.forEach((student,i) => {
    const enter = ease((t-2.22-i*.51)/.95);
    if (!enter) return;
    const [cx,base,depth] = seats[i];
    const happy = Number(student[0] !== "021" && t >= 5.05+i*.35);
    const [,ratio,calm,smile] = student;
    const [left,top,width,height] = happy ? smile : calm;
    const s = h*depth*ratio/height*(.965+.035*enter);
    const shift = (cx-.5)*w*.24*(1-enter);
    const nod = Math.sin(Math.PI*ease((t-4.9-i*.35)/.52));
    ctx.globalAlpha = enter;
    ctx.drawImage(student.image,happy*512,0,512,1152,
      cx*w+shift-(left+width/2)*s,base*h-(top+height)*s+nod*h*.011,512*s,1152*s);
  });
  ctx.globalAlpha = 1;
  const light = ctx.createRadialGradient(0,h*.27,0,0,h*.27,w*.85);
  light.addColorStop(0,'#fff2bf');
  light.addColorStop(1,'#fff2bf00');
  ctx.globalAlpha = .12+.47*Math.sin(Math.PI*ease(t/2));
  ctx.fillStyle = light;
  ctx.fillRect(0,0,w,h);
  ctx.fillStyle = '#fffadd';
  ctx.globalAlpha = .76*ease(t)*(1-ease((t-5)/2));
  for(let i=0;i<42;i++) {
    ctx.beginPath();
    ctx.arc(w*((i*.618)%1)*.72+t*13,h*((i*.4371)%1)-t*(6+i%7),1+i%4,0,Math.PI*2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#142826';
  ctx.fillRect(w*ease(t/.86),0,w,h);
  $('input').value = t;
  $('output').value = t.toFixed(1)+' s';
}
function layout(next) {
  mode = next;
  canvas.width = layouts[mode].w;
  canvas.height = layouts[mode].h;
  $('#wide').setAttribute('aria-pressed',mode==='desktop');
  $('#tall').setAttribute('aria-pressed',mode==='mobile');
  draw(time);
}
function pause() {
  cancelAnimationFrame(frame);
  frame = null;
  $('#play').textContent = '播放';
}
function tick() {
  time = Math.min(duration,(performance.now()-start)/1000);
  draw(time);
  if(time===duration) pause();
  else frame = requestAnimationFrame(tick);
}
function play(from) {
  pause();
  start = performance.now()-from*1000;
  $('#play').textContent = '暫停';
  tick();
}
async function init() {
  await Promise.all([
    ...Object.entries(layouts).map(async ([key,view]) => {
      view.bg = await load('backgrounds/'+key+'/school-classroom-day.webp');
    }),
    ...cast.map(async student => {
      const id = 'student-'+student[0];
      student.image = await load('characters/students/'+id+'/'+id+'-full-sheet-uniform-summer.png');
    })
  ]);
  layout(mode);
  $('#wide').onclick = () => layout('desktop');
  $('#tall').onclick = () => layout('mobile');
  $('#again').onclick = () => play(0);
  $('#play').onclick = () => frame ? pause() : play(time===duration ? 0 : time);
  $('input').oninput = event => {
    pause();
    draw(time=Number(event.target.value));
  };
  $('fieldset').disabled = false;
  play(0);
}
init().catch(error => {
  $('header').textContent = '載入失敗，請確認 web/assets 素材完整並重新整理。';
  console.error(error);
});
