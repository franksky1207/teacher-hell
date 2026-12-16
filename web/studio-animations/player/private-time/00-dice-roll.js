// An isolated presentation. The host owns the roll, persistence, event selection and playback clock.
const id = "P23-00-01";
const title = "夜間擲骰";
const caption = "今晚，會發生什麼？";
const seconds = 3;
// One contact timeline for both orientations and the Web Audio score.
const tracks = [
  { entry:.11, landing:[.52,.759,.939], ticks:[1.097,1.245], stop:1.462, yaw:-.31, skew:-.23, turns:2.00 },
  { entry:.15, landing:[.601,.846,1.021], ticks:[1.160,1.327], stop:1.641, yaw:.21, skew:.17, turns:2.25 },
  { entry:.19, landing:[.679,.938,1.109], ticks:[1.257,1.474], stop:1.797, yaw:-.12, skew:-.16, turns:2.38 },
];
const revealAt=1.849, verdictAt=2.305, holdAt=2.87;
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
function orbit(v, yaw, tilt, skew, twist) {
  // A mainly forward tumble, with slight variation in launch angle and yaw.
  return az(az(ax(az(v,-skew),tilt),skew),yaw+twist);
}
const contactVertices = mesh.flatMap(m=>m.points);
function pose(t,i,pip,L) {
  const q=tracks[i], [first,second,third]=q.landing;
  if(t<q.entry) return null;
  const air=ramp(t,q.entry,first), on=ramp(t,first,q.stop);
  const [tx,ty,s]=L.lanes[i];
  // Entry and runout are position/velocity continuous at the first impact
  // (Hermite entry, cubic roll-out). Later motion is contact-driven.
  const run=[69,79,74][i], away=run*(1-on)**3;
  const span=first-q.entry, slope=3*run/(q.stop-first)*span;
  const t2=air*air, t3=t2*air;
  const start=L.entry-ty-run;
  const approach=(2*t3-3*t2+1)*start+(t3-2*t2+air)*(-1.28*start)+(t3-t2)*(-slope);
  const lane=[-.38,.46,-.20][i]*s;
  const y=ty+(t<first?run+approach:away);
  const x=tx+lane*(1-on)**2+sin(on*PI)*[.29,-.31,.37][i]*s;
  const size=s*(1+.16*clamp((y-ty)/(L.edge-ty)));
  let rise=0;
  if(t<first) rise=.86*(1-air)*(.76+air*1.7);
  else if(t<second) rise=4*.54*ramp(t,first,second)*(1-ramp(t,first,second));
  else if(t<third) rise=4*.20*ramp(t,second,third)*(1-ramp(t,second,third));
  else if(t<q.ticks[0]) rise=4*.067*ramp(t,third,q.ticks[0])*(1-ramp(t,third,q.ticks[0]));
  const sign=-1;
  const skid=(1-on)**2.05;
  const slopeTheta=sign*PI*q.turns*2.05/(q.stop-first)*span;
  const roll=t<first ? sign*PI*q.turns + (1-air)*slopeTheta : sign*PI*q.turns*skid;
  const rock=ramp(t,q.ticks[1],q.stop);
  const wobble=.17*sin(rock*2*PI)*sin(rock*PI);
  const twist=[-.51,.48,-.43][i]*(1-on)**1.7+.07*(second>t?sin(air*PI):0);
  const spin=v=>orbit(upright[pip](v),q.yaw,roll+wobble,q.skew,twist);
  const support=-Math.min(...contactVertices.map(v=>spin(v)[2]));
  return {x,y,s:size,spin,rise,support,alpha:1, desk:1-step(y,L.edge-46,L.edge)};
}
function paintDie(c, q) {
  const { x, y, s, spin, rise, support:offset, alpha, desk } = q;
  if (!alpha) return;
  const screen = (v) => {
    const [a,b,d] = spin(v);
    return [x + a*s, y + (b*VIEW[2] - (d + offset + rise)*VIEW[1])*s];
  };
  c.save(); c.globalAlpha *= alpha;

  // Contact shadow tightens again on each bounce. Warm light comes from upper left in both plates.
  haze(c, x+s*.36, y+s*.13, s*(1.72+rise*.64), s*(.68+rise*.38), "#0a0809", desk*.76/(1+rise));
  haze(c, x+s*.15, y+s*.05, s*1.16, s*.36, "#100909", desk*.56/(1+rise*2));
  c.globalCompositeOperation = "screen";
  haze(c, x-s*.24, y+s*.13, s*1.65, s*.41, "#a26736", desk*.17/(1+rise));
  c.globalCompositeOperation = "source-over";

  const visible = mesh.map((m) => {
    const n = spin(m.normal);
    return {m,n,front:dot(n,VIEW),depth:m.points.reduce((a,v)=>a+dot(spin(v),VIEW),0)/m.points.length};
  }).filter(({front})=>front > .002).sort((a,b)=>a.depth-b.depth);
  for (const {m,n} of visible) {
    const points = m.points.map(screen);
    const shine = Math.max(0, dot(n, light));
    const top = Math.max(0, n[2]);
    const col = 89 + 119*shine+29*top;
    const hi = [col+25,col+16,col+1], lo = [col-8,col-25,col-46];
    const toRGB=(x)=>"rgb("+x.map((v)=>Math.max(0,Math.min(255,Math.round(v)))).join(",")+")";
    const xs = points.map(v=>v[0]), ys = points.map(v=>v[1]);
    const grad=c.createLinearGradient(Math.min(...xs),Math.min(...ys),Math.max(...xs)+.001,Math.max(...ys)+.001);
    grad.addColorStop(0, toRGB(hi)); grad.addColorStop(.70,toRGB(lo.map((v,i)=>mix(hi[i],v,.64)))); grad.addColorStop(1,toRGB(lo));
    polygon(c, points); c.fillStyle=grad; c.fill();
    c.lineWidth = .72; c.strokeStyle=m.point?toRGB(lo):toRGB(hi); c.stroke();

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
  desktop: { w:1600,h:900, lanes:[[480,527,59],[800,550,62],[1120,528,59]],
    entry:1140,edge:792,capY:329,totalY:649,statusY:755 },
  mobile: { w:900,h:1600, lanes:[[186,963,50],[450,993,54],[714,966,50]],
    entry:1810,edge:1600,capY:667,totalY:1127,statusY:1263 },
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
    c.drawImage(image,0,0,w,h);
    const shade=c.createLinearGradient(0,h*.46,0,h);
    shade.addColorStop(0,"transparent");shade.addColorStop(.45,"#110b140a");shade.addColorStop(1,"#0c0914e8");
    c.fillStyle=shade;c.fillRect(0,h*.46,w,h*.54);

    const finish=step(t,verdictAt,2.67);
    if (!result.success && finish>0) {
      const cool=c.createLinearGradient(0,h*.33,0,h*.93);
      cool.addColorStop(0,"transparent");cool.addColorStop(.43,"#192339d1");cool.addColorStop(1,"#121a307d");
      c.save();c.globalAlpha=.51*finish;c.fillStyle=cool;c.fillRect(0,h*.33,w,h*.67);c.restore();
    }
    c.globalCompositeOperation="screen";
    haze(c,w*.48,l.lanes[1][1]-28,w*.34,h*.15,"#9f602e",.31*step(t,0,.38)*(1-.38*finish));
    haze(c,w*.51,l.lanes[1][1]-44,w*.40,h*.17,result.success?"#bf8239":"#4e546d",finish*(result.success?.73:.18));
    c.globalCompositeOperation="source-over";

    const dice = result.dice.map((v,i)=>pose(t,i,v,l)).filter(Boolean).sort((a,b)=>a.y-b.y);
    for(const die of dice) paintDie(c,die);
    motes(c,t,l,result.success,step(t,1.81,2.02)*(1-step(t,2.37,2.82))*(result.success?.83:.30));

    const intro=step(t,.03,.34)*(1-step(t,1.35,1.73));
    drawText(c,w/2,l.capY+8*(1-intro),l===layouts.mobile?43:42,caption,"#fff0d7",intro);
    const revealed=step(t,revealAt,2.10);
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
  const item = {
    id, title, caption, seconds, result,
    sound(ctx, when=ctx.currentTime, destination=ctx.destination) {
      return playSound(ctx, when, destination, result.success);
    },
  };
  for (const [name, layout] of Object.entries(layouts)) {
    item[name] = Object.freeze({
      src: new URL(`../../../assets/private-time/${name}/00-dice-roll/p23-00-01.webp`, import.meta.url).href,
      paint(ctx, image, time) { paintFrame(ctx, image, time, layout, result); },
    });
  }
  return Object.freeze(item);
}


// Original foley synthesis: a short resin click, damped walnut modes and
// a little broadband contact noise. Nothing is fetched or shared with music.
const activeSound = new WeakMap();
const sampleCache = new WeakMap();
function foley(ctx) {
  const cached=sampleCache.get(ctx);
  if(cached) return cached;
  function make(duration,fn) {
    const b=ctx.createBuffer(1,Math.ceil(duration*ctx.sampleRate),ctx.sampleRate);
    const a=b.getChannelData(0);
    let seed=0x497a12bd, lp=0;
    for(let i=0;i<a.length;i++){
      seed^=seed<<13;seed^=seed>>>17;seed^=seed<<5;
      const white=(seed>>>0)/2147483648-1;
      lp+=(white-lp)*.20;
      const t=i/ctx.sampleRate;
      a[i]=fn(t,white,lp)*Math.min(1,t*14000,(duration-t)*220);
    }
    return b;
  }
  const ring=(t,f,k)=>sin(2*PI*f*t)*Math.exp(-t*k);
  const contact=make(.144,(t,n,lp)=>
    .39*ring(t,183,47)+.224*ring(t,363,67)+.140*ring(t,728,104)
    +.150*ring(t,1847,205)+.096*ring(t,2735,313)
    +(.36*lp+.16*(n-lp))*Math.exp(-t*173));
  const clack=make(.088,(t,n,lp)=>
    .18*ring(t,305,69)+.23*ring(t,504,93)+.19*ring(t,1230,140)
    +.12*ring(t,3101,235)+(.36*lp+.17*(n-lp))*Math.exp(-t*205));
  const grain=make(.24,(t,n,lp)=>
    (.48*lp+.12*n)*(.6+.4*sin(2*PI*37*t)**2)*Math.exp(-t*17)
    +.10*ring(t,190,25));
  // Felt-damped bronze and softly struck wood, respectively.
  const bell=make(.5,(t)=>.45*ring(t,587.33,11)+.19*ring(t,1177,17)
    +.08*ring(t,1758,26)+.051*ring(t,2493,37));
  const felt=make(.44,(t,n,lp)=>.46*ring(t,174.61,16)+.22*ring(t,261.63,23)
    +.11*ring(t,696,42)+.14*lp*Math.exp(-t*82));
  const data={contact,clack,grain,bell,felt};
  sampleCache.set(ctx,data);
  return data;
}

/**
 * Same host-owned Web Audio contract as the private-time sound scenes:
 * schedule on the host clock and route through its destination/GainNode.
 * Start/resume audio in the trusted gesture on Safari; no autoplay workaround.
 * Call the returned cleanup on skip, visibility loss, pause or slot switch.
 */
function playSound(ctx, when, destination, success) {
  if (!Number.isFinite(when)) throw new TypeError("Audio start time must be finite.");
  const data=foley(ctx);
  activeSound.get(ctx)?.(); // A replay replaces even a still-scheduled take.
  const base=Math.max(ctx.currentTime,when), bus=ctx.createGain();
  bus.gain.value=.69;
  bus.connect(destination);
  const voices=new Set();
  let closed=false;
  function cleanup() {
    if(closed) return;
    closed=true;
    for(const voice of [...voices]) voice(true);
    bus.disconnect();
    if(activeSound.get(ctx)===cleanup) activeSound.delete(ctx);
  }
  activeSound.set(ctx,cleanup);
  function hit(sample,time,level,pan,rate=1) {
    const node=ctx.createBufferSource(), gain=ctx.createGain();
    const stereo=typeof ctx.createStereoPanner==="function" ? ctx.createStereoPanner() : null;
    node.buffer=sample; node.playbackRate.value=rate; gain.gain.value=level;
    node.connect(gain);
    if(stereo){stereo.pan.value=pan;gain.connect(stereo);stereo.connect(bus);}
    else gain.connect(bus);
    const end=(abort=false)=>{
      if(!voices.delete(end)) return;
      node.onended=null;
      if(abort) {try{node.stop();}catch{}}
      node.disconnect(); gain.disconnect(); stereo?.disconnect();
      if(!voices.size && !closed) cleanup();
    };
    voices.add(end); node.onended=()=>end();
    node.start(base+time);
  }
  try {
    tracks.forEach((q,i)=>{
      const pan=[-.46,0,.46][i], tint=[1.06,.91,1.01][i];
      q.landing.forEach((time,j)=>hit(j===0?data.contact:data.clack,time,[.72,.46,.28][j],pan,tint+j*.046));
      q.ticks.forEach((time,j)=>hit(data.clack,time,[.21,.14][j],pan,tint+.12+j*.065));
      hit(data.grain,q.landing[2]+.018,.20,pan,tint);
      hit(data.clack,q.stop,.18,pan,tint*.9);
    });
    // Small total cue followed by the distinct verdict, leaving breathing room.
    hit(data.felt,revealAt,.17,0,1.34);
    if(success){
      hit(data.bell,verdictAt,.31,-.11);
      hit(data.bell,verdictAt+.105,.25,.12,1.5);
    } else hit(data.felt,verdictAt,.34,0,.89);
  } catch(error) {cleanup(); throw error;}
  return cleanup;
}
