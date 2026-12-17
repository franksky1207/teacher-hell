// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-13-01", "酒吧的午夜節奏", "今晚，不當老師。", [[[0.24, 0.104], [0.412, 0.53], [0.571, 0.33], [0.783, 0.48], [0.85, 0.62]], [0.53, 0.643, 0.169]], [[[0.484, 0.137], [0.69, 0.42], [0.3, 0.46], [0.677, 0.63]], [0.565, 0.587, 0.218]]],
  ["P23-13-02", "夜店燈球", "音樂再大聲一點。", [0.517, 0.179, 0.105, 0.77], [0.52, 0.178, 0.11, 0.725]],
  ["P23-13-03", "KTV 最後一句", "唱到沒聲音也值得。", [0.517, 0.376, 0.355, 0.307, 0.012], [0.539, 0.369, 0.565, 0.215, -0.009]],
  ["P23-13-04", "戶外音樂祭", "今晚的風，都是節拍。", [[0.148, 0.731, 0.13], [0.288, 0.654, 0.28], [0.435, 0.649, 0.46], [0.581, 0.65, 0.59], [0.719, 0.654, 0.72], [0.874, 0.73, 0.86]], [[0.15, 0.588, 0.11], [0.36, 0.534, 0.31], [0.49, 0.532, 0.48], [0.637, 0.547, 0.66], [0.835, 0.59, 0.83]]],
  ["P23-13-05", "跨年式倒數狂歡", "這一刻，只管開心。", [0.499, 0.414, 0.548, 0.407, 0.004], [0.503, 0.343, 0.659, 0.221, -0.002]],
  ["P23-13-06", "派對彩紙雨", "偶爾鬧一點也好。", [0.273, 0.614], [0.351, 0.562]],
  ["P23-13-07", "電音現場的低頻", "把今天的煩惱震掉。", [0.386, 0.439, 0.369, [[0.656, 0.773], [0.756, 0.76], [0.827, 0.727], [0.905, 0.766]]], [0.391, 0.442, 0.438, [[0.636, 0.605], [0.831, 0.611], [0.912, 0.623]]]],
  ["P23-13-08", "露天煙火晚會", "今晚的天空不想安靜。", [[0.307, 0.254, 0.159], [0.66, 0.286, 0.176], [0.503, 0.435, 0.18]], [[0.29, 0.272, 0.236], [0.662, 0.349, 0.262], [0.518, 0.46, 0.293]]],
  ["P23-13-09", "霓虹主題派對", "今晚換個顏色。", [[0.133, 0.555, 0.159, 0.228], [0.393, 0.435, 0.153, 0.34], [0.641, 0.383, 0.148, 0.281], [0.811, 0.462, 0.144, 0.283]], [[0.234, 0.491, 0.245, 0.295], [0.515, 0.439, 0.247, 0.222], [0.747, 0.457, 0.235, 0.242], [0.499, 0.599, 0.265, 0.176]]],
  ["P23-13-10", "慶祝的香檳塔", "不一定要有理由才值得慶祝。", [0.531, 0.17, [[0.477, 0.405], [0.586, 0.397], [0.443, 0.52], [0.626, 0.521], [0.372, 0.631], [0.694, 0.636], [0.276, 0.748], [0.748, 0.748]]], [0.509, 0.283, [[0.428, 0.442], [0.578, 0.438], [0.371, 0.518], [0.637, 0.514], [0.288, 0.607], [0.708, 0.612], [0.217, 0.694], [0.782, 0.693]]]],
];
// Original short synthesized cues, opt-in for a host. No assets, registration, or autoplay here.
const note = m => 440*2**((m-69)/12);
const clockBeat=(scene)=>[.493,.460,.517,.442,.479,.455,.410,.500,.458,.520][scene];
function score(c,dst,when,i){
 const bus=c.createGain();bus.gain.value=.72;bus.connect(dst);
 const end=when+5;bus.gain.setValueAtTime(.72,when);bus.gain.setValueAtTime(.72,end-.27);
 bus.gain.linearRampToValueAtTime(0,end);
 const nodes=[];
 function tint(f,shift,dur,volume,type='sine',to=f){
  const ts=when+shift;if(ts>=end)return;
  const te=Math.min(ts+dur,end),osc=c.createOscillator(),amp=c.createGain();
  osc.type=type;osc.frequency.setValueAtTime(f,ts);osc.frequency.exponentialRampToValueAtTime(to,te);
  amp.gain.setValueAtTime(.0001,ts);
  amp.gain.linearRampToValueAtTime(volume,ts+Math.min(.014,(te-ts)*.2));
  amp.gain.exponentialRampToValueAtTime(.0001,te);
  osc.connect(amp).connect(bus);osc.start(ts);osc.stop(te);nodes.push(osc);
 }
 function noise(shift,dur,volume,lowPass,seed){
  const ts=when+shift;if(ts>=end)return;
  const te=Math.min(ts+dur,end),m=Math.floor((te-ts)*c.sampleRate);
  if(m<2)return;
  const buf=c.createBuffer(1,m,c.sampleRate),arr=buf.getChannelData(0);
  let z=seed+7;
  for(let j=0;j<m;j++){z=(Math.imul(z,1664525)+1013904223)>>>0;arr[j]=(z/2147483648-1)*(1-j/m)**2}
  const source=c.createBufferSource();source.buffer=buf;
  const filt=c.createBiquadFilter(),amp=c.createGain();
  filt.type='lowpass';filt.frequency.value=lowPass;amp.gain.value=volume;
  source.connect(filt).connect(amp).connect(bus);source.start(ts);source.stop(te);nodes.push(source);
 }
 const beat=clockBeat(i);
 if(i===7){
  [0.64,1.86,3.16].forEach((t,j)=>{noise(t,.52,.21,720+j*650,17+j*8);tint(note(38+j*2),t,.51,.16,'sine',note(26+j*3));for(let k=0;k<6;k++)noise(t+.075+k*.041,.17,.033,3500,j*71+k*13)});
 }else if(i===9){
  for(let k=0;k<18;k++){let t=.29+.19*k;tint(note([72,76,79,81,84,86,88][k%7]),t,.28,.032,'sine');noise(t+.04,.11,.065,3100,k*17)}
 }else{
  for(let j=0;j<10;j++){
   const t=.12+j*beat;if(t>4.78)break;
   const down=j%2===0,bass=i===0?[45,45,48,47,43,43,45,48,50,52]:[40,40,43,43,45,45,38,38,40,43];
   if(down||i===6)tint(i===0?86:88,t,.20,down?.145:.095,'sine',42);
   noise(t+(down?beat*.48:0),.09,down?.033:.067,down?6100:1800,j*37+i);
   tint(note(bass[j]),t+.018,.15,i===0?.088:.072,i===0?'triangle':'sine',note(bass[j]));
   if(i===0||i===2||i===8){
    const voicing=i===0?[60,64,69,71]:i===2?[60,62,67,69]:[55,60,64,67];
    tint(note(voicing[j%4]+(j>=6?12:0)),t+(i===0?beat*.33:beat*.16),.247,.044,'triangle');
   }else if(i===5&&j>=5){noise(t-.038,.4,.072,1700,j*79)}
  }
 }
 return ()=>{for(const n of nodes){try{n.stop()}catch{}}bus.disconnect()};
}

// Single source of timing shared by visual choreography and optional original synthesized audio.
const clamp=x=>Math.max(0,Math.min(1,x));
const ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const step=(t,a,b)=>ease((t-a)/(b-a));
const tau=Math.PI*2;
const seed=i=>{const z=Math.sin(i*21.246+5.12)*43176.682;return z-Math.floor(z)};
const pal=['#e794ba','#b394f7','#7ac8d3','#efbe7f','#c0dfac'];
function ell(c,x,y,a,b){
 c.beginPath();c.ellipse(x,y,a,b,0,0,tau)
}
function pulse(t,offset,dt){
 const k=((t-offset)/dt+20)%1;
 return .30+.70*Math.sin(Math.PI*ease(k))**2;
}
function glow(c,x,y,rx,ry,color,a){
 if(a<=0||rx<=0||ry<=0)return;
 c.save();c.translate(x,y);c.scale(rx,ry);c.globalAlpha*=a;c.globalCompositeOperation='screen';
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(.26,color);g.addColorStop(1,'transparent');
 c.fillStyle=g;ell(c,0,0,1,1);c.fill();c.restore()
}
function beam(c,x,y,a,b,width,color,alpha){
 if(alpha<=0)return;const th=Math.atan2(b-y,a-x),s=Math.sin(th)*width,c0=Math.cos(th)*width;
 const g=c.createLinearGradient(x,y,a,b);g.addColorStop(0,color);g.addColorStop(.43,color+'85');g.addColorStop(1,color+'00');
 c.save();c.globalAlpha*=alpha;c.globalCompositeOperation='screen';c.fillStyle=g;
 c.beginPath();c.moveTo(x,y);c.lineTo(a-s,b+c0);c.lineTo(a+s,b-c0);c.closePath();c.fill();c.restore()
}
function stroke(c,x,y,a,b,w,col){
 c.lineWidth=w;c.lineCap='round';c.strokeStyle=col;c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();
}
function ink(c,str,x,y,size,color,max){
 c.font=`650 ${size}px "Noto Sans CJK TC",sans-serif`;c.fillStyle=color;c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y,max);
}
function jazz(c,img,t,w,h,[lights,cup]){
 const beat=clockBeat(0),intro=step(t,.28,.82),[u,v,r]=cup;
 for(let i=0;i<lights.length;i++){
  const [x,y]=lights[i];glow(c,x*w,y*h,w*.117,h*.094,pal[i%pal.length],intro*pulse(t,i*.155,beat*1.25)*.54);
 }
 const shimmer=step(t,1.09,3.66),R=r*Math.min(w,h);c.save();ell(c,u*w,v*h,R*.72,R*.84);c.clip();
 glow(c,u*w+R*(shimmer-.49),v*h-R*.20,R*.55,R*.96,'#ecc885',.68*Math.sin(Math.PI*shimmer));
 c.restore();
}
function disco(c,img,t,w,h,[u,v,r,floor]){
 const R=r*Math.min(w,h),x=u*w,y=(w<h?.171:v)*h;
 // Only the scale of the mirrored tiles changes with longitude. The
 // silhouette, cable and fixtures stay put; floor dots use this same angle.
 const angle=t*.73;
 const radius=R*(w<h?.94:.925),N=24,M=14;
 c.save();ell(c,x,y,radius,radius);c.clip();
 for(let row=0;row<M;row++){
  const yl=-1+2*row/M,yh=-1+2*(row+1)/M;
  const d=radius*Math.sqrt(Math.max(0,1-((yl+yh)*.5)**2));
  const py=y+yl*radius,dh=(yh-yl)*radius;
  for(let i=0;i<N;i++){
   const a=-1+2*i/N,b=-1+2*(i+1)/N;
   const q=(a+b)*.5;
   // Spherical horizontal flow tapers at the rim. Avoid wrapping a
   // photographed light hotspot across an artificial longitude seam.
   const bend=.108*Math.sin(angle+q*1.3)*(1-q*q);
   const srcX=x+Math.max(-.99,Math.min(.99,q+bend))*d,width=(b-a)*d;
   c.drawImage(img,srcX-width*.5,py,width,dh,x+a*d,py,width+.55,dh+.45);
  }
 }
 c.restore();
 glow(c,x,y,R*2.5,R*2.3,'#a7a7f5',.45*pulse(t,.04,clockBeat(1)));
 for(let i=0;i<39;i++){
  const ph=i*.328+angle,rad=.18+.40*seed(i*4+3);
  const xx=u+Math.cos(ph)*(rad+.062),yy=floor+Math.sin(ph)*rad*.38;
  glow(c,xx*w,yy*h,R*(.15+seed(i)*.26),R*.111,pal[i%pal.length],.43+.16*Math.sin(i+t*1.9));
 }
 const A=step(t,.85,2.58);
 beam(c,x,y,w*(.12+A*.89),h*.91,w*.17,'#9866cc',.33*A);
 beam(c,x,y,w*(.97-A*.90),h*.88,w*.19,'#7adae3',.31*A);
}
function karaoke(c,img,t,w,h,[u,v,rx,ry,rot]){
 const x=u*w,y=v*h,a=rx*w,b=ry*h,beat=clockBeat(2),k=step(t,.45,3.59);
 c.save();c.translate(x,y);c.rotate(rot);
 c.beginPath();c.roundRect(-a/2,-b/2,a,b,b*.092);c.clip();
 c.fillStyle='#18132f';c.fillRect(-a/2,-b/2,a,b);
 for(let i=0;i<18;i++){
  const x1=(-.40+i*.047)*a,he=b*(.16+.47*pulse(t,i*.032,beat*.95+seed(i)*.071));
  c.fillStyle=pal[(i+2)%pal.length]+(k>i/17?'ed':'57');
  c.fillRect(x1,-he*.5,a*.026,he);
 }
 stroke(c,-a*.41,b*.34,-a*.41+a*.82*k,b*.34,Math.max(2,b*.038),'#f8dbb4');
 c.restore();
 glow(c,x,y,a*h/w,b*1.12,'#bf8df3',Math.sin(Math.PI*step(t,3.43,4.44))*.52);
}
function festival(c,img,t,w,h,channels){
 const beat=clockBeat(3);
 for(let i=0;i<channels.length;i++){
  const [u,v,target]=channels[i],k=step(t,.47+.15*i,1.30+.21*i),x=u*w,y=v*h;
  beam(c,x,y,w*(target+.16*Math.sin(t*.55+i)),h*.06,w*.14,pal[i%5],k*.58*pulse(t,i*.19,beat));
  glow(c,x,y,w*.091,h*.075,pal[i%5],k*.55);
  for(let j=0;j<14;j++){
   const q=seed(i*73+j),a=((q+t*(.36+.38*q))%1);
   const xx=x+(seed(j+i*39)-.5)*w*.104*a,yy=y-a*h*(.09+.39*q);
   glow(c,xx,yy,3+q*6,3+q*4,'#f5dfbc',k*Math.sin(Math.PI*a)*.65)
  }
 }
}
function confetti(c,t,w,h,start,originX,originY,amp,fall=1){
 for(let i=0;i<77;i++){
  const phase=t-start-seed(i*7+6)*.44;if(phase<=0)continue;
  const x=(originX+(seed(i*3+2)-.5)*(.37+amp*phase))*w;
  const y=(originY-(.30+seed(i*5)*.42)*phase+(.38+seed(i*8+2)*.24)*phase**2*fall)*h;
  const a=(5+13*seed(i+3))*Math.min(w,h)/900;
  c.save();c.translate(x,y);c.rotate(seed(i*2)*tau+phase*(i%2?-5:7));c.globalAlpha=.93*step(phase,.013,.09);
  c.fillStyle=pal[i%5];c.fillRect(-a*.5,-a*.22,a,a*.44*(.51+.46*Math.abs(Math.cos(t*5.6+i))));c.restore();
 }
}
function countdown(c,img,t,w,h,[u,v,rx,ry,rot]){
 const a=rx*w,b=ry*h,x=u*w,y=v*h;
 c.save();c.translate(x,y);c.rotate(rot);c.beginPath();c.roundRect(-a*.5,-b*.5,a,b,Math.min(a,b)*.06);c.clip();
 c.fillStyle='#201a35';c.fillRect(-a*.5,-b*.5,a,b);
 const n=t<.96?3:t<1.83?2:1,k=step(t,2.45,3.12),elapsed=t-(n===3?0:n===2?.96:1.83);
 if(k<1){
  c.globalAlpha=1-k;c.shadowBlur=15;c.shadowColor='#ffcb92';ink(c,String(n),0,0,b*.60*(1+.10*Math.exp(-elapsed*5)),'#ffe2b4',a*.88);
 }
 if(k>0){c.globalAlpha=k;ink(c,'今夜',0,0,b*.38,'#ffe3ae',a*.88)}
 c.restore();
 glow(c,x,y,w*.45,h*.35,'#e7b375',.50*k);
 confetti(c,t,w,h,2.44,.50,.28,.57);
}
function party(c,img,t,w,h,[u,v]){
 const wide=step(t,.67,2.04);
 confetti(c,t,w,h,.79,u,v,.68,.57);
 confetti(c,t,w,h,1.33,1-u,v-.16,.42,.91);
 glow(c,u*w,v*h,w*.34,h*.37,'#f998b1',.49*Math.sin(Math.PI*wide));
}
function bass(c,img,t,w,h,[u,v,r,lights]){
 const beta=clockBeat(6),R=r*Math.min(w,h),x=u*w,y=v*h,A=step(t,.35,1.06);
 // The dust cap flexes in and returns on each audio beat; neither
 // speaker cabinet nor outer suspension doubles or scales.
 const phase=((t-.12)%beta+beta)%beta;
 const k=A*Math.sin(phase/beta*Math.PI*4)*Math.exp(-phase*18);
 const portrait=w<h,rx=R*(portrait?.285:.318),ry=R*(portrait?.325:.33);
 const cx=x+(portrait?1:-31),cy=y+(portrait?5:49);
 const boost=1+k*.064;
 c.save();ell(c,cx,cy,rx*1.07,ry*1.07);c.clip();
 c.translate(cx,cy);c.scale(boost,boost);
 c.drawImage(img,cx-rx*1.20,cy-ry*1.20,rx*2.4,ry*2.4,-rx*1.20,-ry*1.20,rx*2.4,ry*2.4);
 c.restore();
 glow(c,x,y,R*1.9,R*1.4,'#ad8be1',Math.max(0,k)*.39);
 for(let j=0;j<lights.length;j++){
  const [u,v]=lights[j],a=pulse(t,j*.11,beta)*step(t,1.22+j*.08,2.62);
  beam(c,u*w,v*h,u*w+w*.11*Math.cos(j+t),h*.09,w*.10,pal[j%5],a*.52);
 }
}
function fireworks(c,img,t,w,h,[point1,point2,point3]){
 const sets=[[.64,point1,0],[1.86,point2,1],[3.16,point3,2]];
 for(const [T,[u,v,size],mode] of sets){
  const x=u*w,y=v*h,R=size*Math.min(w,h),z=t-T;if(z<-.32||z>1.82)continue;
  if(z<0){glow(c,x,y-z*h*.31,4,12,'#ffd19c',.75);continue}
  glow(c,x,y,R*.87,R*.65,pal[mode],Math.exp(-z*5)*.78);
  // Reflected light arrives on the same burst, broken into horizontal
  // strips by moving water. It cannot illuminate the railing as a texture.
  const horizon=w<h?.594:.662;
  c.save();c.beginPath();c.moveTo(.14*w,(horizon-.001)*h);c.lineTo(w,(horizon-.001)*h);
  c.lineTo(w,(w<h?.635:.773)*h);c.lineTo(.14*w,(w<h?.618:.710)*h);c.closePath();c.clip();
  const flash=(1-Math.exp(-z*35))*Math.exp(-z*2.6);
  for(let i=0;i<15;i++){
   const X=x+Math.sin(1.8*i+z*8)*R*.32,Y=(horizon+.003+i*(w<h?.0025:.0044))*h;
   const span=R*(.12+seed(i+mode*14)*.37)*(.7+i*.024);
   glow(c,X,Y,span,1.3+1.3*seed(i),pal[(mode+i%2)%pal.length],flash*(.28+.39*seed(i+23)));
  }
  c.restore();
  for(let j=0;j<72;j++){
   const phi=j/72*tau+seed(mode)*.24,a=seed(j*7+mode),X=Math.cos(phi),Y=Math.sin(phi);
   const scale=(1-Math.exp(-z*2.8))*R*(.52+a*.61);
   const T1=R*z*z*(.09+.13*a);
   const x1=x+scale*X,y1=y+scale*Y+T1;
   const m=(.87+.038*a),x0=x+scale*X*m,y0=y+scale*Y*m+T1*.92;
   const bg=Math.max(0,1-z/(1.47+.31*a));c.save();c.globalAlpha=bg*.81;
   stroke(c,x0,y0,x1,y1,1+1.18*a,pal[(mode===2?3:mode+j%2)]);
   c.restore();glow(c,x1,y1,2+a*5,2+a*5,'#f7e0b4',bg*.72)
  }
 }
}
function neon(c,img,t,w,h,arches){
 const beat=clockBeat(8);
 for(let i=0;i<arches.length;i++){
  const [u,v,rx,ry]=arches[i],a=step(t,.35+i*.24,1.16+i*.34);
  glow(c,u*w,v*h,rx*w,ry*h,pal[i%5],a*pulse(t,i*.13,beat)*.65);
  for(let j=0;j<10;j++){
   const fi=j*.32+t*.24;
   glow(c,u*w+Math.cos(fi)*rx*w*.60,v*h+Math.sin(fi)*ry*h*.62,8,7,'#bacfee',a*.43)
  }
 }
}
// Native coordinates of the visible front coupes, not a nearest-cup search.
// Each run starts on the outside lip and lands just inside the next open
// ellipse. The stacked center coupes are not connected through their stems.
const champagneTowers={
 desktop:{
  feed:[801,74,804,146], crown:[804,137,57],
  left:[
   [747,139,738,246,709,247,55],
   [655,248,639,360,620,360,53],
   [567,362,549,472,509,474,55],
   [454,473,443,595,465,594,48],
  ],
  right:[
   [861,139,873,246,902,246,54],
   [954,247,966,360,987,360,53],
   [1036,361,1061,473,1093,474,53],
   [1144,474,1160,594,1186,595,43],
  ],
 },
 mobile:{
  feed:[448,304,452,418], crown:[451,414,61],
  left:[
   [390,415,382,535,385,535,51],
   [335,536,319,648,318,647,52],
   [266,648,252,773,233,773,50],
   [184,774,171,898,154,899,50],
   [103,900,100,1017,97,1016,53],
  ],
  right:[
   [512,415,521,535,520,535,51],
   [572,536,584,648,577,647,52],
   [630,649,644,774,661,774,50],
   [709,775,719,899,756,899,49],
   [803,898,806,1028,804,1027,48],
  ],
 },
};
function cascade(c,img,t,w,h){
 const tower=champagneTowers[w<h?'mobile':'desktop'];
 const pour=step(t,.27,.69)*(1-step(t,3.79,4.26));
 function thread([sx,sy,x,y],alpha,idx,head=1,tail=0){
  if(alpha<.003||head<=tail)return;
  const dx=x-sx,dy=y-sy;
  // A small release arc at the lip, then gravity. Glints are sampled on
  // exactly the same bezier as the stream, never along an independent ray.
  const ax=sx+.72*dx,ay=sy+.02*dy,bx=x-.04*dx,by=y-.37*dy;
  const at=q=>{
   const k=1-q;
   return [k*k*k*sx+3*k*k*q*ax+3*k*q*q*bx+q*q*q*x,
           k*k*k*sy+3*k*k*q*ay+3*k*q*q*by+q*q*q*y];
  };
  c.save();c.globalAlpha=alpha;c.lineCap='round';
  c.beginPath();c.moveTo(...at(tail));
  for(let j=1;j<=24;j++)c.lineTo(...at(tail+(head-tail)*j/24));
  c.strokeStyle='#ab672db8';c.lineWidth=w<h?4:4.5;c.stroke();
  c.strokeStyle='#f4c58eeb';c.lineWidth=w<h?1.75:2.1;c.stroke();
  for(let j=0;j<4;j++){
   const q=((t*(1.58+j*.24)+seed(idx*32+j))%1)**1.65;
   if(q<=tail||q>=head)continue;
   const [lx,ly]=at(q);
   c.fillStyle=j%2?'#e4b77dcc':'#ffe7ade0';
   c.beginPath();c.ellipse(lx,ly,1.05+j*.12,1.6+j*.28,0,0,tau);c.fill();
  }
  c.restore();
 }
 function bowl(x,y,r,start,idx){
  const fill=step(t,start,start+.49);
  if(fill<=0)return;
  c.save();
  c.beginPath();c.moveTo(x-r,y);c.quadraticCurveTo(x-r*.64,y+39,x,y+36);
  c.quadraticCurveTo(x+r*.64,y+39,x+r,y);c.closePath();c.clip();
  const height=y+27-17*fill;
  const g=c.createLinearGradient(0,height,0,y+36);
  g.addColorStop(0,'#e3a65f9e');g.addColorStop(.65,'#de98536e');g.addColorStop(1,'#84431d20');
  c.fillStyle=g;c.fillRect(x-r,height,r*2,31);
  c.strokeStyle='#fadbab91';c.lineWidth=1.4;
  c.beginPath();c.ellipse(x,height,r*(.56+.19*fill),3.5,0,0,Math.PI);c.stroke();
  c.fillStyle='#ffefbbb0';c.globalAlpha=(1-step(t,4.45,4.83))*.72;
  for(let m=0;m<5;m++){
   const f=((t*(.90+.05*m)+seed(idx*13+m))%1);
   c.beginPath();c.arc(x+(seed(m+idx*20)-.5)*r*1.3,y+29-f*(y+28-height),.8+seed(m+2)*.95,0,tau);c.fill();
  }
  c.restore();
 }
 thread(tower.feed,pour*.74,0);
 bowl(...tower.crown,.56,0);
 for(const [side,legs] of [tower.left,tower.right].entries()){
  legs.forEach((leg,index)=>{
   const [,,hitX,hitY,x,y,r]=leg;
   const start=1.17+index*.64+side*.036;
   const end=4.10+index*.055;
   const travel=.20;
   const head=Math.min(1,Math.max(0,(t-start)/travel))**2;
   const tail=Math.min(1,Math.max(0,(t-end)/travel))**2;
   const gate=step(t,start,start+.07);
   thread(leg,gate*.76,1+side*6+index,head,tail);
   bowl(x,y,r,start+travel,1+side*6+index);
   // The small landing ripple lives inside the receiving mouth ellipse.
   const impact=step(t,start+travel,start+travel+.10)*(1-step(t,end,end+travel));
   if(impact>0){
    c.save();c.beginPath();c.ellipse(x,y,r-2,9,0,0,tau);c.clip();
    const ring=2+3*((t-start)*3%1);
    c.beginPath();c.ellipse(hitX,hitY,ring,ring*.33,0,0,tau);
    c.strokeStyle='#f8d5a8';c.lineWidth=1;c.globalAlpha=impact*.47;c.stroke();c.restore();
   }
  });
 }
}
const tracks=[jazz,disco,karaoke,festival,countdown,party,bass,fireworks,neon,cascade];
function frame(c,img,t,r,i,p,a){
 const w=p?900:1600,h=p?1600:900,k=step(t,0,5),z=1.047+k*(i===6?.076:.056);
 const side=(i===8?.029:.018)*(i%2?1:-1);
 c.save();try{
  c.resetTransform();c.save();
  try{c.translate(w/2+w*(k-.5)*side,h/2+h*.012*(.5-k));c.scale(z,z);c.translate(-w/2,-h/2);c.drawImage(img,0,0,w,h);tracks[i](c,img,t,w,h,a)}
  finally{c.restore()}
  const b=step(t,3.61,4.24);
  if(b>0){
   const g=c.createLinearGradient(0,h*.724,0,h);g.addColorStop(0,'transparent');g.addColorStop(1,'#0f0b25e9');
   c.globalAlpha=b*.84;c.fillStyle=g;c.fillRect(0,h*.724,w,h*.276);c.globalAlpha=b;c.fillStyle='#fff1da';c.shadowColor='#130b21';c.shadowBlur=7;c.shadowOffsetY=3;
   c.textAlign='center';c.textBaseline='middle';c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';
   c.fillText(r.caption,w/2,h*.879+7*(1-b),w*.94);
  }
 }finally{c.restore()}
}
export const nightRevelry=shots.flatMap((r,i)=>{
 if(!r)return[];
 const [id,title,caption,desktop,mobile]=r,item={id,title,caption,seconds:5,sound(ctx,when=ctx.currentTime,destination=ctx.destination){return score(ctx,destination,when,i)}};
 for(const [l,a] of Object.entries({desktop,mobile}))item[l]={
   src:new URL(`../../../assets/private-time/${l}/13-night-revelry/${id.toLowerCase()}.webp`,import.meta.url).href,
   paint(c,img,t){frame(c,img,Math.max(0,Math.min(t,5)),item,i,l==='mobile',a)}
 };
 return [item];
});
