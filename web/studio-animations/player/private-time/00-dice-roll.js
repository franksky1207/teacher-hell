// An isolated presentation. The host owns the roll, persistence, event selection and playback clock.
const id = "P23-00-01";
const title = "夜間擲骰";
const caption = "今晚，會發生什麼？";
const seconds = 3;
const settleTimes = [1.46, 1.65, 1.80];
const launchTimes = [0.34, 0.41, 0.48];
const holdAt = 2.83;
const PI = Math.PI;
const clamp = (x) => Math.max(0, Math.min(1, x));
const ramp = (t, a, b) => clamp((t - a) / (b - a));
const ease = (x) => x * x * (3 - 2 * x);
const step = (t, a, b) => ease(ramp(t, a, b));
const mix = (a, b, t) => a + (b - a) * t;
const VIEW = [0, 0.81, 0.58643];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cos = Math.cos, sin = Math.sin;
const ax = (v, t) => [v[0], v[1] * cos(t) - v[2] * sin(t), v[1] * sin(t) + v[2] * cos(t)];
const ay = (v, t) => [v[0] * cos(t) + v[2] * sin(t), v[1], -v[0] * sin(t) + v[2] * cos(t)];
const az = (v, t) => [v[0] * cos(t) - v[1] * sin(t), v[0] * sin(t) + v[1] * cos(t), v[2]];
const upright = [
  null, (v) => v, (v) => ax(v, PI / 2), (v) => ay(v, -PI / 2),
  (v) => ay(v, PI / 2), (v) => ax(v, -PI / 2), (v) => ax(v, PI),
];

const b = 0.80;
const light = [-0.46, -0.32, 0.82825];
const mesh = [];
function buildMesh() {
  const uv = [[-b, -b], [b, -b], [b, b], [-b, b]];
  const pipFaces = [[3, 4], [2, 5], [1, 6]];
  for (let a = 0; a < 3; a++) for (const sign of [1, -1]) {
    const point = (u, v, d = 0) => {
      const q = [0, 0, 0];
      q[a] = sign * (1 + d); q[(a + 1) % 3] = u; q[(a + 2) % 3] = v;
      return q;
    };
    mesh.push({ normal: point(0, 0), points: uv.map(([u, v]) => point(u, v)), point, value: pipFaces[a][sign === 1 ? 0 : 1] });
  }
  // Chamfered edges and corners are real projected surfaces, rather than sprite swaps.
  for (let a = 0; a < 3; a++) {
    for (const s of [1, -1]) for (const t of [1, -1]) {
      const on = (x, y, z) => {
        const q = [0, 0, 0];
        q[a] = x * s; q[(a + 1) % 3] = y * t; q[(a + 2) % 3] = z;
        return q;
      };
      mesh.push({ normal: on(Math.SQRT1_2, Math.SQRT1_2, 0),
        points: [on(1, b, -b), on(b, 1, -b), on(b, 1, b), on(1, b, b)] });
    }
  }
  for (const x of [1, -1]) for (const y of [1, -1]) for (const z of [1, -1]) {
    mesh.push({ normal: [x / Math.sqrt(3), y / Math.sqrt(3), z / Math.sqrt(3)],
      points: [[x, y*b, z*b], [x*b, y, z*b], [x*b, y*b, z]] });
  }
}
buildMesh();

const a = .46;
const pair = [[-a, -a], [a, a]];
const pips = [null, [[0,0]], pair, [...pair,[0,0]], [...pair,[-a,a],[a,-a]],
  [...pair,[-a,a],[a,-a],[0,0]], [...pair,[-a,a],[a,-a],[-a,0],[a,0]]];

export function getDiceRollResult(dice) {
  if (!Array.isArray(dice) || dice.length !== 3) throw new TypeError("Pass exactly three dice.");
  const values = [dice[0], dice[1], dice[2]];
  if (!values.every((d) => Number.isInteger(d) && d >= 1 && d <= 6)) throw new RangeError("Each die must be an integer from 1 to 6.");
  const total = values[0] + values[1] + values[2];
  return Object.freeze({ dice: Object.freeze(values), total, success: total >= 13 });
}

function polygon(c, points) {
  c.beginPath();
  c.moveTo(points[0][0], points[0][1]);
  for (let i = 1; i < points.length; i++) c.lineTo(points[i][0], points[i][1]);
  c.closePath();
}
function oval(c, x, y, rx, ry) {
  c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, 2 * PI);
}
function haze(c, x, y, rx, ry, color, alpha) {
  if (alpha <= 0) return;
  c.save(); c.globalAlpha *= alpha; c.translate(x, y); c.scale(rx, ry);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, color); g.addColorStop(1, "transparent");
  c.fillStyle = g; oval(c, 0, 0, 1, 1); c.fill(); c.restore();
}
function bounce(u) {
  const beats = [[0,.38,.94],[.38,.66,.39],[.66,.86,.16],[.86,1,.051]];
  for (const [from, to, h] of beats) if (u >= from && u < to) {
    const k = ramp(u, from, to);
    return h * 4 * k * (1 - k);
  }
  return 0;
}
function pose(t, i, pip, L) {
  const u = ramp(t, launchTimes[i], settleTimes[i]);
  const slide = 1 - (1 - u) ** 2.6;
  const roll = (1 - u) ** 1.75;
  const sign = i === 1 ? -1 : 1;
  const yaw = [-.20, .17, -.14][i];
  const spin = (v) => {
    v = upright[pip](v);
    v = ay(v, sign * roll * (5.1 + i * .35));
    v = ax(v, roll * (10.5 - i * .64));
    return az(v, yaw + sign * roll * (3 + i * .85));
  };
  const [x, y, s] = L.lanes[i];
  const drift = L.drift[i];
  return { x: x + (1-slide)*drift, y: y + (1-slide)*L.approach + sin(PI*u)*L.arc*(i === 1 ? .4 : 1),
    s, spin, rise: bounce(u), alpha: step(t, launchTimes[i] - .035, launchTimes[i] + .12) };
}
function paintDie(c, q) {
  const { x, y, s, spin, rise, alpha } = q;
  if (!alpha) return;
  const offset = -Math.min(...mesh.flatMap((m) => m.points.map((v) => spin(v)[2])));
  const screen = (v) => {
    const [a,b,d] = spin(v);
    return [x + a*s, y + (b*VIEW[2] - (d + offset + rise)*VIEW[1])*s];
  };
  c.save(); c.globalAlpha *= alpha;

  // Contact shadow tightens again on each bounce. Warm light comes from upper left in both plates.
  haze(c, x+s*.36, y+s*.13, s*(1.72+rise*.64), s*(.68+rise*.38), "#0a0809", .76/(1+rise));
  haze(c, x+s*.15, y+s*.05, s*1.03, s*.30, "#100909", .38/(1+rise*2));
  c.globalCompositeOperation = "screen";
  haze(c, x-s*.24, y+s*.13, s*1.65, s*.41, "#a26736", .17/(1+rise));
  c.globalCompositeOperation = "source-over";

  const visible = mesh.map((m) => {
    const n = spin(m.normal);
    return {m,n,front:dot(n,VIEW),depth:m.points.reduce((a,v)=>a+dot(spin(v),VIEW),0)/m.points.length};
  }).filter(({front})=>front > .002).sort((a,b)=>a.depth-b.depth);
  for (const {m,n} of visible) {
    const points = m.points.map(screen);
    const shine = Math.max(0, dot(n, light));
    const top = Math.max(0, n[2]);
    const col = 102 + 107*shine+27*top;
    const hi = [col+18,col+2,col-20], lo = [col-4,col-22,col-47];
    const toRGB=(x)=>"rgb("+x.map((v)=>Math.max(0,Math.min(255,Math.round(v)))).join(",")+")";
    const xs = points.map(v=>v[0]), ys = points.map(v=>v[1]);
    const grad=c.createLinearGradient(Math.min(...xs),Math.min(...ys),Math.max(...xs)+.001,Math.max(...ys)+.001);
    grad.addColorStop(0, toRGB(hi)); grad.addColorStop(.70,toRGB(lo.map((v,i)=>mix(hi[i],v,.64)))); grad.addColorStop(1,toRGB(lo));
    polygon(c, points); c.fillStyle=grad; c.fill();
    c.lineWidth = .67; c.strokeStyle=toRGB(lo); c.stroke();

    if (!m.point) continue;
    // Pips share the face plane, so they foreshorten and flip with the cube.
    for (const [u,v] of pips[m.value]) {
      const disc = (r, dx=0, dy=0) => Array.from({length:18},(_,j)=>{
        const k=2*PI*j/18;
        return screen(m.point(u+dx+r*cos(k),v+dy+r*sin(k),.002));
      });
      polygon(c,disc(.141)); c.fillStyle=top>.8?"#332820":"#2a211b"; c.fill();
      polygon(c,disc(.095,-.011,.012)); c.fillStyle="#231c18"; c.fill();
      const glint=disc(.127);
      c.beginPath(); c.moveTo(...glint[2]); for (let j=3;j<9;j++) c.lineTo(...glint[j]);
      c.lineWidth=.9; c.strokeStyle="rgba(255,218,166,.45)"; c.stroke();
    }
  }
  c.restore();
}

const layouts = {
  desktop: { w:1600,h:900, lanes:[[536,528,59],[800,550,62],[1064,531,59]],
    drift:[-252,14,246],approach:96,arc:-30,capY:340,totalY:633,statusY:739 },
  mobile: { w:900,h:1600, lanes:[[231,974,52],[450,1004,57],[669,978,52]],
    drift:[-112,12,113],approach:145,arc:-49,capY:714,totalY:1120,statusY:1258 },
};
function drawText(c,x,y,s,text,color,opacity) {
  if(opacity<=0)return;
  c.save();
  c.globalAlpha *= opacity;
  c.fillStyle=color; c.textAlign="center"; c.textBaseline="middle";
  c.font=`600 ${s}px "Noto Sans CJK TC", "PingFang TC", sans-serif`;
  c.shadowColor="#0c0708"; c.shadowBlur=12; c.shadowOffsetY=3; c.fillText(text,x,y); c.restore();
}
function motes(c, t, l, success, energy) {
  if (energy<=0) return;
  c.save(); c.globalCompositeOperation="screen";
  for(let i=0;i<27;i++){
    const seed=sin(i*19.2+11)*1653; const f=seed-Math.floor(seed);
    const z=ramp(t,1.86+(i%5)*.035,2.76);
    const angle=i*2.39996;
    const x=l.w/2+cos(angle)*(50+f*l.w*.29)*(.4+z);
    const y=l.lanes[1][1]-50+sin(angle)*(9+f*56)-z*(30+f*111);
    haze(c,x,y,2+f*5,2+f*5,success?"#f4cf8e":"#b8b4c5",energy*f);
  }
  c.restore();
}
function paintFrame(c, image, t, l, result) {
  if (!Number.isFinite(t)) throw new TypeError("Playback time must be finite.");
  t = Math.min(holdAt, Math.max(0,t)); // Stable, identical tail even when sampled after 3 seconds.
  const {w,h} = l;
  c.save();
  try {
    c.resetTransform();
    c.globalAlpha=1; c.globalCompositeOperation="source-over";
    const tight = 1 + .024*step(t,0,1.7);
    c.drawImage(image,-w*(tight-1)/2,-h*(tight-1)*.57,w*tight,h*tight);
    const shade=c.createLinearGradient(0,h*.46,0,h);
    shade.addColorStop(0,"transparent");shade.addColorStop(.45,"#110b140a");shade.addColorStop(1,"#0c0914e8");
    c.fillStyle=shade;c.fillRect(0,h*.46,w,h*.54);

    const finish=step(t,2.34,2.75);
    if (!result.success && finish>0) {
      const cool=c.createLinearGradient(0,h*.33,0,h*.93);
      cool.addColorStop(0,"transparent");cool.addColorStop(.43,"#182034ba");cool.addColorStop(1,"#13172976");
      c.save();c.globalAlpha=.37*finish;c.fillStyle=cool;c.fillRect(0,h*.33,w,h*.67);c.restore();
    }
    c.globalCompositeOperation="screen";
    haze(c,w*.48,l.lanes[1][1]-28,w*.34,h*.15,"#9f602e",.31*step(t,0,.38)*(1-.38*finish));
    haze(c,w*.51,l.lanes[1][1]-44,w*.40,h*.17,result.success?"#bf8239":"#4e546d",finish*(result.success?.53:.22));
    c.globalCompositeOperation="source-over";

    const dice = result.dice.map((v,i)=>pose(t,i,v,l)).sort((a,b)=>a.y-b.y);
    for(const die of dice) paintDie(c,die);
    motes(c,t,l,result.success,step(t,1.81,2.02)*(1-step(t,2.37,2.82))*(result.success?.83:.30));

    const intro=step(t,.03,.34)*(1-step(t,1.35,1.73));
    drawText(c,w/2,l.capY+8*(1-intro),l===layouts.mobile?43:42,caption,"#fff0d7",intro);
    const revealed=step(t,1.85,2.14);
    if(revealed>0) {
      const statusColor=result.success?"#f9d697":"#e1dbe7";
      const y=l.totalY+9*(1-revealed);
      drawText(c,w/2,y, l===layouts.mobile?77:70,`合計 ${result.total} 點`,"#fff0dc",revealed);
      const barWidth=l===layouts.mobile?155:166;
      const rule=c.createLinearGradient(w/2-barWidth,0,w/2+barWidth,0);
      rule.addColorStop(0,"transparent"); rule.addColorStop(.5,result.success?"#edba76":"#aca2c0"); rule.addColorStop(1,"transparent");
      c.fillStyle=rule; c.globalAlpha=revealed*.70; c.fillRect(w/2-barWidth,y+55,barWidth*2,1.5); c.globalAlpha=1;
      drawText(c,w/2,l.statusY+8*(1-finish),l===layouts.mobile?37:34,
        result.success?"成功 · 隨機事件觸發":"未達 13 點 · 今晚沒有觸發",statusColor,finish);
    }
  } finally { c.restore(); }
}

/** Bind one authoritative outcome; replay the same object without rolling again. */
export function createDiceRoll(dice) {
  const result = getDiceRollResult(dice);
  const item = { id, title, caption, seconds, result };
  for (const [name, layout] of Object.entries(layouts)) {
    item[name] = Object.freeze({
      src: new URL(`../../../assets/private-time/${name}/00-dice-roll/p23-00-01.webp`, import.meta.url).href,
      paint(ctx, image, time) { paintFrame(ctx, image, time, layout, result); },
    });
  }
  return Object.freeze(item);
}
