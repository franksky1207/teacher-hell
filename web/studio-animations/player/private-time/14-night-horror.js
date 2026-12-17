// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-14-01", "多出一層", "這棟樓有這一層嗎？", [0.506, 0.162, 0.123, 0.064, -0.013], [0.511, 0.258, 0.207, 0.061, 0.0]],
  ["P23-14-02", "鏡中的燈沒熄", "等等……", [0.55, 0.445, 0.366, 0.484, -0.01], [0.553, 0.437, 0.566, 0.429, 0]],
  ["P23-14-03", "門外第三聲", "誰在外面？", [0.493, 0.832, 0.129, 0.506, 0.411], [0.53, 0.721, 0.189, 0.504, 0.412]],
  ["P23-14-04", "倒走的時鐘", "剛剛是不是倒退了？", [0.513, 0.465, 0.176, 0.334], [0.498, 0.409, 0.283, 0.178]],
  ["P23-14-05", "收音機的陌生頻道", "這是哪一台？", [0.382, 0.498, 0.157, 0.133, 0.032], [0.541, 0.564, 0.644, 0.153, -0.028]],
  ["P23-14-06", "走廊盡頭的感應燈", "明明沒有人。", [[0.507, 0.423, 0.034, 0.026], [0.506, 0.349, 0.046, 0.037], [0.507, 0.265, 0.056, 0.042], [0.504, 0.206, 0.068, 0.054], [0.5, 0.113, 0.081, 0.07]], [[0.481, 0.467, 0.061, 0.026], [0.482, 0.372, 0.068, 0.03], [0.482, 0.282, 0.081, 0.04], [0.476, 0.198, 0.109, 0.052], [0.475, 0.093, 0.126, 0.07]]],
  ["P23-14-07", "影子慢了半拍", "不太對勁。", [0.395, 0.593, 0.198, 0.329, -0.34], [0.659, 0.465, 0.278, 0.204, -0.178]],
  ["P23-14-08", "封住的抽屜", "剛才是關好的吧？", [0.297, 0.624, 0.407, 0.06, -0.105], [0.536, 0.508, 0.671, 0.098, -0.055]],
  ["P23-14-09", "窗外多一盞燈", "那扇窗呢？", [0.569, 0.392, 0.042, 0.069], [0.568, 0.402, 0.066, 0.053]],
  ["P23-14-10", "無人琴鍵", "誰碰了琴？", [0.676, 0.849, 0.02, 0.095, -0.677], [0.526, 0.684, 0.039, 0.052, -0.548]],
];
const hz=m=>440*2**((m-69)/12);
function sound(c,dst,when,i){
 const master=c.createGain();
 master.gain.value=.76;master.connect(dst);
 master.gain.setValueAtTime(.76,when);master.gain.setValueAtTime(.76,when+4.78);master.gain.linearRampToValueAtTime(0,when+5);
 const entries=[];
 function tone(f,ts,dur,vol,type='sine',end=f){
  const a=when+ts,b=Math.min(a+dur,when+5),o=c.createOscillator(),amp=c.createGain();
  if(a>=b)return;
  o.type=type;o.frequency.setValueAtTime(f,a);o.frequency.exponentialRampToValueAtTime(end,b);
  amp.gain.setValueAtTime(.0001,a);amp.gain.linearRampToValueAtTime(vol,a+Math.min(.009,dur*.13));amp.gain.exponentialRampToValueAtTime(.0001,b);
  o.connect(amp).connect(master);o.start(a);o.stop(b);entries.push(o);
 }
 function texture(ts,dur,level,type,f,seed){
  const a=when+ts,b=Math.min(a+dur,when+5),len=Math.floor((b-a)*c.sampleRate);
  if(len<2)return;
  const buffer=c.createBuffer(1,len,c.sampleRate),d=buffer.getChannelData(0);
  let z=seed*17+1;for(let j=0;j<len;j++){z=(Math.imul(z,1664525)+1013904223)>>>0;d[j]=(z/2147483648-1)*(1-j/len)**1.89}
  const q=c.createBufferSource(),m=c.createBiquadFilter(),g=c.createGain();
  q.buffer=buffer;m.type=type;m.frequency.value=f;g.gain.value=level;
  q.connect(m).connect(g).connect(master);q.start(a);q.stop(b);entries.push(q);
 }
 if(i===0){tone(55,.19,3.73,.071);tone(128,2.23,.147,.078,'sine',91);tone(679,2.71,.294,.063,'sine',601);}
 else if(i===1){tone(60,.13,3.53,.079);texture(1.55,.11,.11,'highpass',1800,62);tone(214,2.57,.53,.056,'triangle',148);}
 else if(i===2){
  [0.81,1.60,2.39].forEach((t,j)=>{tone(106-j*6,t,.28,.117,'sine',43);texture(t,.183,.31,'lowpass',880,j*7);});
  tone(90,2.77,1.74,.059,'sine',74);
 }else if(i===3){
  for(let n=0;n<10;n++){const t=.14+n*.45;tone(n<4?492:279,t,.06,.073,'triangle',n<4?284:574);}
  tone(63,1.83,2.65,.046);
 }else if(i===4){
  [0.32,.82,1.49,2.69].forEach((t,j)=>texture(t,.47+.09*j,.16,'bandpass',1100+j*79,j+17));
  for(let n=0;n<7;n++)tone(121+n*30,1.94+n*.175,.18,.045,'triangle',91+n*9);
 }else if(i===5){
  for(let n=0;n<5;n++){const t=.49+n*.46;texture(t,.080,.115,'highpass',2500,n+71);tone(64+n*4,t,.21,.061,'sine',55);}
 }else if(i===6){
  texture(.29,2.14,.10,'lowpass',860,23);tone(98,2.53,.55,.11,'triangle',54);
 }else if(i===7){
  texture(1.07,1.53,.16,'lowpass',260,43);tone(78,.93,1.49,.067,'sine',101);texture(2.71,.26,.15,'bandpass',930,44);
 }else if(i===8){
  tone(60,.16,2.45,.081);tone(391,1.53,.66,.037,'sine',388);tone(67,2.91,1.72,.062,'triangle',58);
 }else if(i===9){
  const n=hz(65);[0,1,2,3].forEach((j)=>tone(n*(j+1),2.04,.84/(1+j*.39),.16/(j+1)**1.4,'sine'));
  texture(2.04,.067,.033,'highpass',2000,16);
 }
 return ()=>{for(const n of entries){try{n.stop()}catch{}}master.disconnect()};
}

const clamp=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=clamp(x);return x*x*(3-2*x)};
const T=(t,a,b)=>ease((t-a)/(b-a)), tau=Math.PI*2;
const seed=i=>{const z=Math.sin(i*16.75+.82)*49143.25;return z-Math.floor(z)};
function rect(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function ell(c,x,y,a,b){c.beginPath();c.ellipse(x,y,a,b,0,0,tau)}
function glow(c,x,y,a,b,ink,alpha){
 if(alpha<=0||a<=0||b<=0)return;c.save();c.translate(x,y);c.scale(a,b);c.globalAlpha*=alpha;c.globalCompositeOperation='screen';
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,ink);g.addColorStop(.21,ink);g.addColorStop(1,'transparent');
 c.fillStyle=g;ell(c,0,0,1,1);c.fill();c.restore();
}
function stroke(c,x,y,a,b,width,col){
 c.lineWidth=width;c.strokeStyle=col;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke()
}
function text(c,s,x,y,d,col,w){
 c.font=`650 ${d}px "Noto Sans CJK TC",sans-serif`;c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.fillText(s,x,y,w)
}
function elevator(c,img,t,w,h,[u,v,rx,ry,turn]){
 const x=u*w,y=v*h,a=rx*w,b=ry*h;
 const states=['1','2','3','4','5','6','–','∷'];let i=Math.min(states.length-1,Math.floor(t/.405));
 c.save();c.translate(x,y);c.rotate(turn);rect(c,-a/2,-b/2,a,b,'#191921');
 c.globalAlpha=.81+.09*Math.sin(t*13);c.shadowColor=i===7?'#bd5279':'#cda56e';c.shadowBlur=7;
 text(c,states[i],0,b*.01,b*.65,i===7?'#f092a9':'#f0d1a0',a*.89);c.restore();
 if(i===7)glow(c,x,y,a*1.8,b*1.3,'#b05879',Math.sin(Math.PI*T(t,2.8,4.25))*.46);
}
function bath(c,img,t,w,h,[u,v,rx,ry]){
 const done=T(t,1.49,1.69),late=T(t,2.48,2.74),x=u*w,y=v*h,a=rx*w,b=ry*h;
 c.save();c.globalAlpha=.74*done;rect(c,0,0,w,h,'#120e28');c.restore();
 if(done>late+.001){
  c.save();c.globalAlpha=done-late;c.beginPath();c.roundRect(x-a*.5,y-b*.5,a,b,Math.min(a,b)*.062);c.clip();c.drawImage(img,0,0,w,h);c.restore();
 }
}
function knock(c,img,t,w,h,[u,v,r,px,py],alt){
 const R=r*Math.min(w,h),x=u*w,y=v*h;
 let beat=0;[.81,1.60,2.39].forEach(k=>{beat+=Math.max(0,1-Math.abs(t-k)*13)});
 glow(c,x,y,R*3.4,R*.32,'#ab9e9e',beat*.65);
 const k=T(t,2.61,3.52),p=T(t,2.75,3.61),edge=R*.75+k*w*.65;
 if(k>0){
  c.save();ell(c,px*w,py*h,edge,edge*.79);c.clip();
  if(alt?.complete&&alt.naturalWidth){c.globalAlpha=p;c.drawImage(alt,0,0,w,h)}
  else{
    c.globalAlpha=p;rect(c,0,0,w,h,'#12121e');c.globalAlpha=p*.73;
    glow(c,px*w,py*h,edge*.76,edge*.53,'#5f7590',.74)
  }
  const g=c.createRadialGradient(px*w,py*h,edge*.58,px*w,py*h,edge*1.02);
  g.addColorStop(0,'transparent');g.addColorStop(1,'#0b0b20');c.globalAlpha=p;rect(c,0,0,w,h,g);
  c.restore();
 }
}
function clock(c,img,t,w,h,[u,v,rx,ry]){
 const x=u*w,y=v*h,a=rx*w,b=ry*h,s=Math.min(a,b);
 c.save();ell(c,x,y,a*.90,b*.88);c.clip();
 const g=c.createRadialGradient(x,y,s*.04,x,y,s*1.30);g.addColorStop(0,'#d1bea2e9');g.addColorStop(1,'#776c67ee');rect(c,x-a,y-b,a*2,b*2,g);
 for(let i=0;i<12;i++){const th=i*tau/12;stroke(c,x+a*.74*Math.cos(th),y+b*.75*Math.sin(th),x+a*.80*Math.cos(th),y+b*.81*Math.sin(th),s*.022,'#3c3340')}
 const staticHands=[[-1.74,.64,.050],[-2.79,.49,.066]];
 for(const [ang,len,width] of staticHands){stroke(c,x,y,x+a*len*Math.cos(ang),y+b*len*Math.sin(ang),s*width,'#372f35')}
 const ticks=t<1.83?Math.floor(t/.448):4-Math.floor((t-1.80)/.415),theta=-.17+ticks*.109;
 stroke(c,x,y,x+a*.79*Math.cos(theta),y+b*.79*Math.sin(theta),s*.018,'#7d3841');ell(c,x,y,s*.055,s*.055);c.fillStyle='#3b3439';c.fill();c.restore()
}
function radio(c,img,t,w,h,[u,v,rx,ry,rot]){
 const x=u*w,y=v*h,a=rx*w,b=ry*h,k=T(t,.44,2.39),wander=-.39+.83*k+.055*Math.sin(t*31)*(1-k);
 c.save();c.translate(x,y);c.rotate(rot);
 c.beginPath();c.rect(-a*.59,-b*.53,a*1.2,b*1.06);c.clip();
 glow(c,0,0,a*.78,b*.72,'#e4ae68',(.20+.37*Math.sin(t*13)**8)*T(t,.24,.64));
 stroke(c,a*wander,-b*.27,a*wander,b*.32,Math.max(1,a*.012),'#fbd3a1');
 if(t>1.12){for(let i=0;i<21;i++){const y=(seed(i*7)-.5)*b;stroke(c,(seed(i)-.5)*a,y,(seed(i+3)-.5)*a,y,.8,'#ffcf9933')}}
 c.restore();
}
function hall(c,img,t,w,h,lightPositions){
 for(let i=0;i<lightPositions.length;i++){
  const [u,v,rx,ry]=lightPositions[i],x=u*w,y=v*h,a=rx*w,b=ry*h;
  const k=i===lightPositions.length-1?0:T(t,.48+i*.44,.80+i*.46);
  c.save();c.translate(x,y);c.scale(a*1.42,b*1.53);
  const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'#100e20f1');g.addColorStop(.39,'#111222bf');g.addColorStop(1,'transparent');
  c.globalAlpha=1-k*.95;c.fillStyle=g;ell(c,0,0,1,1);c.fill();c.restore();
  glow(c,x,y,a,b,'#b7cdd3',k*.70);
  glow(c,x,y+.115*h,a*2.2,b*3.4,'#a5bdc6',k*.32);
 }
}
function traceHorror(c,points,dx=0,dy=0){
 c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x+dx,y+dy):c.moveTo(x+dx,y+dy));c.closePath();
}
const shadowWall=new WeakMap();
const shadowGeometry={
 desktop:{box:[605,382,342,281],boundary:[[664,391],[726,382],[865,400],[875,410],[856,423],
  [881,414],[917,421],[936,454],[931,487],[902,546],[877,568],[887,646],[638,650],[618,622],[628,583],[653,512],[682,453],[691,423]]},
 mobile:{box:[471,666,235,326],boundary:[[484,754],[504,727],[551,706],[615,686],[673,676],[689,689],
 [657,714],[641,757],[644,819],[601,824],[591,877],[592,985],[499,981],[493,952],[491,924],[490,880],[478,824],[475,779]]},
};
function shadowCanvas(w,h){
 const b=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas');
 b.width=w;b.height=h;return b;
}
function shadowPlates(img,alt,w,h,G){
 let saved=shadowWall.get(img);if(saved?.alt===alt)return saved;
 const [X,Y,W,H]=G.box;
 const wall=shadowCanvas(W,H),shade=shadowCanvas(W,H),shape=shadowCanvas(W,H);
 const a=wall.getContext('2d',{willReadFrequently:true}),b=shade.getContext('2d');
 const mask=shape.getContext('2d',{willReadFrequently:true});
 mask.fillStyle='#fff';mask.strokeStyle='#fff';mask.lineWidth=18;mask.lineJoin='round';
 traceHorror(mask,G.boundary,-X,-Y);mask.fill();mask.stroke();
 const region=mask.getImageData(0,0,W,H).data;
 a.drawImage(img,X,Y,W,H,0,0,W,H);
 const orig=a.getImageData(0,0,W,H).data;
 a.drawImage(alt,X,Y,W,H,0,0,W,H);
 const rgb=a.getImageData(0,0,W,H),clean=rgb.data,sd=b.createImageData(W,H);
 for(let yy=0;yy<H;yy++)for(let xx=0;xx<W;xx++){
  const k=(yy*W+xx)*4;
  let opacity=(region[k+3]/255)*T(Math.min(xx,yy,W-1-xx,H-1-yy),0,9);
  const O=.22*orig[k]+.67*orig[k+1]+.11*orig[k+2];
  const C=.22*clean[k]+.67*clean[k+1]+.11*clean[k+2];
  const muted=Math.max(0,Math.min(.82,(C-O)/Math.max(12,C-19)));
  clean[k+3]=opacity*255;
  sd.data[k]=19;sd.data[k+1]=15;sd.data[k+2]=21;
  sd.data[k+3]=opacity*muted*255;
 }
 a.putImageData(rgb,0,0);b.putImageData(sd,0,0);
 saved={wall,shade,alt};shadowWall.set(img,saved);return saved;
}
function shadow(c,img,t,w,h,_geometry,alt){
 const mobile=w<h,G=shadowGeometry[mobile?'mobile':'desktop'],[x,y,W,H]=G.box;
 const on=T(t,.68,1.05)*(1-T(t,2.83,3.09));
 if(on<=0||!alt?.complete||!alt.naturalWidth)return;
 const late=T(t,1.37,2.09)*(1-T(t,2.40,2.88));
 const lightTurn=T(t,.69,1.34)*(1-T(t,2.46,2.81));
 const {wall,shade}=shadowPlates(img,alt,w,h,G);
 // Reconstruction is for the cast shadow only; pitcher and light fixture
 // remain in the original frame. The shadow travels a beat after the light.
 c.save();c.globalAlpha=on;c.drawImage(wall,x,y);c.restore();
 c.save(); c.globalAlpha=on;traceHorror(c,G.boundary);
 // Allow only wall pixels, never the table, jar or pitcher's real outline.
 c.beginPath();c.rect(mobile?478:530,mobile?645:348,mobile?245:445,mobile?177:301);
 if(mobile)c.rect(497,820,104,165);
 c.clip();
 c.drawImage(shade,x+(mobile?22:-34)*late,y-9*late,W,H+9*late);c.restore();
 glow(c,x+W*(mobile?.98:.18),y+H*.39,W*.72,H*.47,'#e1a976',lightTurn*.21);
}
const fronts={
 desktop:[[87,553],[708,539],[700,788],[94,868]],
 mobile:[[204,749],[661,725],[659,932],[204,969]],
};
function drawer(c,img,t,w,h,_geometry,_alternate){
 const move=T(t,.84,1.59)*(1-T(t,2.15,3.13));
 if(move<=0)return;
 const mobile=w<h,front=fronts[mobile?'mobile':'desktop'],[[x,y],[rx,ry]]=front;
 const drop=(mobile?19:23)*move,shift=(mobile?-4:5)*move;
 c.save();c.fillStyle='#140b10';traceHorror(c,front);c.fill();
 c.beginPath();c.moveTo(x+shift,y+drop);c.lineTo(rx+shift,ry+drop);c.lineTo(rx,ry);c.lineTo(x,y);c.closePath();
 const dark=c.createLinearGradient(0,y-8,0,y+drop);dark.addColorStop(0,'#1c1217');dark.addColorStop(1,'#321d17');
 c.fillStyle=dark;c.fill(); c.restore();
 c.save();c.translate(shift,drop);traceHorror(c,front);c.clip();
 c.drawImage(img,0,0,w,h);c.restore();
}
function windowLight(c,img,t,w,h,_geometry,alt){
 const mobile=w<h;
 // Actual window panes; light stops at stone/glass strips, not a solid
 // rectangular overlay. Wall texture is sampled from the same facade.
 const box=mobile?[360,698,242,114]:[742,317,236,140];
 const [x,y,W,H]=box;
 const k=T(t,1.27,1.60)*(1-T(t,2.51,2.69));
 if(t>=2.70){
  const yy=mobile?824:468,strip=mobile?33:37;
  c.save();c.beginPath();c.roundRect(x,y,W,H,3);c.clip();
  if(alt?.complete&&alt.naturalWidth)c.drawImage(alt,0,0,w,h);
  else for(let dy=0;dy<H;dy+=strip){
   const phase=dy%2===0?0:3;
   c.drawImage(img,x,yy+phase,W,Math.min(strip,H-dy),x,y+dy,W,Math.min(strip,H-dy));
  }
  // Constant tile texture, without panning a patch edge or changing the
  // adjacent grille. Ambient shading follows the existing wall surface.
  const dark=c.createLinearGradient(0,y,0,y+H);
  dark.addColorStop(0,'#111c2b36');dark.addColorStop(.35,'transparent');dark.addColorStop(1,'#06102018');
  c.fillStyle=dark;c.fillRect(x,y,W,H);c.restore();
  return;
 }
 if(k<=0)return;
 c.save();c.globalAlpha=k*.85;
 const panes=mobile?[[401,723,69,63],[476,723,63,63],[545,723,18,63]]:
  [[752,346,44,102],[831,348,56,100],[896,348,42,100]];
 for(const [u,v,a,b] of panes){
  c.beginPath();c.rect(u,v,a,b);c.save();c.clip();
  const g=c.createRadialGradient(u+a*.57,v+b*.54,4,u+a*.48,v+b*.51,b*.76);
  g.addColorStop(0,'#ffe2aa');g.addColorStop(.42,'#d49c70');g.addColorStop(1,'#6f4d47');
  c.fillStyle=g;c.fillRect(u,v,a,b);c.restore();
 }
 c.restore();
 glow(c,x+W*.51,y+H*.47,W*.98,H*1.55,'#a07b62',k*.19);
}
function piano(c,img,t,w,h,[u,v,rx,ry,tilt]){
 const k=T(t,1.94,2.08)*(1-T(t,2.57,2.92)),x=u*w,y=v*h,a=rx*w,b=ry*h;
 if(k<.004)return;
 c.save();c.translate(x,y);c.rotate(tilt);c.beginPath();c.roundRect(-a*.52,-b*.52,a*1.04,b*1.04,a*.08);c.clip();
 c.drawImage(img,x-a*.5,y-b*.53,a,b,-a*.52,-b*.45+a*.71*k,a*1.04,b*(1-k*.10));c.globalAlpha=k*.38;
 rect(c,-a*.53,-b*.47,a*1.08,b*.72,'#352b40');c.restore();
}
const effect=[elevator,bath,knock,clock,radio,hall,shadow,drawer,windowLight,piano];
function frame(c,img,t,item,i,p,a,alt){
 const w=p?900:1600,h=p?1600:900,k=T(t,0,5),z=1.046+.045*k;
 c.save();try{
  c.resetTransform();c.save();try{
   const jitter=i===2?[.81,1.60,2.39].reduce((a,v)=>a+Math.max(0,1-Math.abs(t-v)*16),0)*Math.sin(t*63):0;
   c.translate(w/2+w*.005*jitter,h/2-h*.010*k);c.scale(z,z);c.translate(-w/2,-h/2);c.drawImage(img,0,0,w,h);effect[i](c,img,t,w,h,a,alt);
  }finally{c.restore()}
  const A=T(t,3.51,4.22);
  if(A>0){
   const g=c.createLinearGradient(0,h*.72,0,h);g.addColorStop(0,'transparent');g.addColorStop(1,'#111521f2');
   c.globalAlpha=A*.83;rect(c,0,h*.72,w,h*.28,g);
   c.globalAlpha=A;c.textAlign='center';c.textBaseline='middle';c.shadowColor='#050b13';c.shadowBlur=7;c.shadowOffsetY=3;c.fillStyle='#f3e4d5';
   c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';c.fillText(item.caption,w/2,h*.879+7*(1-A),w*.94);
  }
 }finally{c.restore()}
}
export const nightHorror=shots.flatMap((r,i)=>{
 if(!r)return[];
 const [id,title,caption,desktop,mobile]=r,item={id,title,caption,seconds:5,sound(c,when=c.currentTime,out=c.destination){return sound(c,out,when,i)}};
 for(const [l,a] of Object.entries({desktop,mobile})){
  let photo=null;
  const file=({2:'empty-hall',6:'shadow-wall-clean',7:'drawer-open',8:'window-wall-clean'})[i];
  const ensure=()=>{
   if(file&&typeof Image!=='undefined'&&!photo){photo=new Image;photo.src=new URL(`../../../assets/private-time/${l}/14-night-horror/layers/${file}.webp`,import.meta.url).href}
   return photo;
  };
  item[l]={src:new URL(`../../../assets/private-time/${l}/14-night-horror/${id.toLowerCase()}.webp`,import.meta.url).href,
   prepare:async()=>{await ensure()?.decode()},
   paint(c,img,t){frame(c,img,Math.max(0,Math.min(t,5)),item,i,l==='mobile',a,ensure())}
  };
 }
 return [item];
});
