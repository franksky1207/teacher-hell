// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-07-01", "卡帶的倒帶聲", "以前要等好久。", [[0.405, 0.453, 0.05], [0.536, 0.453, 0.05]], [[0.35, 0.414, 0.05], [0.573, 0.412, 0.055]]],
  ["P23-07-02", "老電視的雪花", "那時候，轉台還要等。", [0.466, 0.218, 0.179, 0.244], [0.279, 0.296, 0.418, 0.162]],
  ["P23-07-03", "童年玻璃彈珠", "小時候的寶物。", [[0.645, 0.592, 0.053, 0.505, 0.744, 0.764, 0.823], [0.74, 0.648, 0.057, 0.642, 0.805, 0.782, 0.83], [0.807, 0.569, 0.058, 0.894, 0.698, 0.945, 0.79]], [[0.603, 0.593, 0.056, 0.473, 0.692, 0.709, 0.685], [0.745, 0.561, 0.055, 0.709, 0.733, 0.789, 0.683], [0.877, 0.521, 0.051, 0.855, 0.654, 0.919, 0.682]]],
  ["P23-07-04", "磁片與舊電腦", "有些東西，真的很久沒見了。", [0.397, 0.238, 0.213, 0.278, 0.772, 0.558], [0.274, 0.308, 0.354, 0.162, 0.841, 0.574]],
  ["P23-07-05", "舊公車票", "那時候的車票，還是紙的。", [0.494, 0.495, 0.357, 0.398, 0.468, [0.123, 0.312, 0.532, 0.396]], [0.485, 0.475, 0.405, 0.444, 0.426, [0.059, 0.369, 0.664, 0.14]]],
  ["P23-07-06", "相簿裡的空教室", "原來教室以前是這樣。", [0.541, 0.414, 0.19, 0.186, -0.054], [0.543, 0.461, 0.326, 0.139, -0.076]],
  ["P23-07-07", "街機投幣孔", "一枚硬幣就能玩很久。", [0.617, 0.215, 0.245, 0.284, 0.764, 0.807], [0.269, 0.258, 0.481, 0.168, 0.52, 0.611]],
  ["P23-07-08", "老式鐵皮玩具", "簡單的東西，也很好玩。", {"shape": [[0.141, 0.353], [0.149, 0.324], [0.21, 0.305], [0.26, 0.321], [0.295, 0.339], [0.332, 0.322], [0.383, 0.349], [0.398, 0.371], [0.416, 0.343], [0.445, 0.355], [0.441, 0.335], [0.453, 0.324], [0.486, 0.329], [0.495, 0.345], [0.48, 0.381], [0.49, 0.389], [0.514, 0.398], [0.53, 0.427], [0.527, 0.498], [0.543, 0.519], [0.557, 0.61], [0.54, 0.635], [0.481, 0.635], [0.466, 0.65], [0.454, 0.631], [0.41, 0.643], [0.334, 0.625], [0.294, 0.586], [0.225, 0.571], [0.179, 0.54], [0.151, 0.509], [0.143, 0.465]], "wheels": [[0.346, 0.572, 0.053], [0.404, 0.586, 0.05], [0.464, 0.614, 0.028]], "path": [0.234, 0.041, -0.018], "head": [0.517, 0.452]}, {"shape": [[0.152, 0.577], [0.181, 0.533], [0.211, 0.507], [0.216, 0.465], [0.236, 0.416], [0.255, 0.363], [0.284, 0.356], [0.303, 0.374], [0.329, 0.375], [0.328, 0.339], [0.316, 0.327], [0.342, 0.315], [0.412, 0.318], [0.424, 0.352], [0.417, 0.377], [0.426, 0.363], [0.45, 0.344], [0.472, 0.335], [0.491, 0.322], [0.545, 0.309], [0.633, 0.299], [0.694, 0.3], [0.746, 0.316], [0.785, 0.339], [0.788, 0.341], [0.837, 0.345], [0.907, 0.36], [0.924, 0.38], [0.93, 0.475], [0.901, 0.514], [0.853, 0.536], [0.797, 0.551], [0.718, 0.552], [0.692, 0.567], [0.653, 0.577], [0.603, 0.571], [0.579, 0.583], [0.544, 0.587], [0.492, 0.581], [0.457, 0.597], [0.403, 0.608], [0.347, 0.595], [0.247, 0.589], [0.193, 0.596], [0.16, 0.586]], "wheels": [[0.419, 0.551, 0.045], [0.54, 0.52, 0.068], [0.651, 0.496, 0.062]], "path": [-0.083, 0.032, 0.014], "head": [0.281, 0.382]}],
  ["P23-07-09", "褪色的日曆", "時間真的過得很快。", [0.688, 0.396, 0.146, 0.225, -0.05], [0.578, 0.404, 0.295, 0.184, -0.16]],
  ["P23-07-10", "舊書夾著乾花", "有些東西一直留著。", [0.499, 0.455, 0.083, 0.574, 0.703], [0.509, 0.495, 0.116, 0.679, 0.675]],
];
const smooth=(v)=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
const show=(t,a,b)=>smooth((t-a)/(b-a));
const fract=v=>v-Math.floor(v);
const random=i=>fract(Math.sin(i*89.531+46.44)*21487.16);
const turn=Math.PI*2;
function ellipse(c,x,y,rx,ry,m){
 if(rx<=0||ry<=0)return;
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,turn);
 if(m){c.fillStyle=m;c.fill()}
}
function box(c,x,y,w,h,m){c.fillStyle=m;c.fillRect(x,y,w,h)}
function line(c,x,y,u,v,w,color){
 c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.lineWidth=w;c.lineCap='round';c.strokeStyle=color;c.stroke();
}
function halo(c,x,y,rx,ry,color,a=1,mode='screen'){
 if(a<=0)return;
 c.save();c.translate(x,y);c.scale(rx,ry);c.globalCompositeOperation=mode;c.globalAlpha*=a;
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,color);g.addColorStop(.30,color);g.addColorStop(1,'transparent');
 ellipse(c,0,0,1,1,g);c.restore();
}
function crop(c,img,x,y,rx,ry,X,Y,ratio=1,spin=0,opacity=1){
 if(opacity<=0)return;
 c.save();c.translate(X,Y);c.rotate(spin);c.scale(ratio,ratio);ellipse(c,0,0,rx,ry);c.clip();c.globalAlpha*=opacity;
 c.drawImage(img,x-rx,y-ry,rx*2,ry*2,-rx,-ry,rx*2,ry*2);c.restore();
}
function cassette(c,img,t,w,h,data){
 // Oxide and deck stay put; just the exposed hub winds down and retains its final phase.
 const q=show(t,.25,3.70),phase=q*(Math.PI*6+.77);
 for(const [i,[u,v]] of data.entries()){
  const x=u*w,y=v*h,r=(w>h?.022:.024)*Math.min(w,h);
  crop(c,img,x,y,r,r,x,y,1,-phase*(i?.83:1),1);
 }
}
function staticTV(c,img,t,w,h,[u,v,a,b]){
 const x=u*w,y=v*h,ww=a*w,hh=b*h,k=show(t,.81,2.24);
 c.save();c.beginPath();c.roundRect(x,y,ww,hh,Math.min(ww,hh)*.065);c.clip();
 box(c,x,y,ww,hh,'#20232d');
 const frame=Math.floor(t*22);
 for(let j=0;j<169;j++){
  const n=j+frame*197;
  const xx=x+random(n)*ww,yy=y+random(n+9)*hh;
  const v=100+Math.floor(145*random(n+4));
  box(c,xx,yy,ww*(.016+.12*random(n+42)),Math.max(1,hh*.012),`rgba(${v},${v},${v},${(.2+random(n+31)*.6)*(1-k)})`);
 }
 c.save();c.globalAlpha=k;
 for(const [i,color] of ['#dad6bc','#d6c36c','#6ab4a8','#8cb375','#c1749a','#b86265','#748bae'].entries())box(c,x+i*ww/7,y,ww/7+1,hh*.77,color);
 box(c,x,y+hh*.77,ww,hh*.23,'#263d50');
 for(let i=0;i<4;i++)box(c,x+i*ww*.13,y+hh*.84,ww*.12,hh*.10,['#a3afd0','#7e9492','#486371','#20252f'][i]);
 c.restore();
 for(let i=0;i<22;i++)box(c,x,y+i*hh/22,ww,Math.max(1,hh*.008),'#090f242d');
 c.restore();
}
function marbles(c,img,t,w,h,_data,plate){
 if(!plate?.complete||!plate.naturalWidth)return;
 const D=w>h?[[1034,537,53,-87,58],[1183,584,56,-41,72],[1287,511,52,93,51]]:[[540,949,58,-80,76],[667,882,48,-38,104],[797,832,48,18,89]];
 c.drawImage(plate,0,0,w,h);
 for(const [i,[X,Y,R,dx,dy]] of D.entries()){
  const q=show(t,.49+i*.28,2.9+i*.22),x=X+dx*q,y=Y+dy*q;
  halo(c,x+R*.12,y+R*.86,R*1.15,R*.44,'#23141a',.72,'multiply');
  c.save();c.beginPath();c.arc(x,y,R,0,2*Math.PI);c.clip();
  c.translate(x,y);c.rotate(Math.hypot(dx,dy)*q/R);c.drawImage(img,X-R,Y-R,2*R,2*R,-R,-R,2*R,2*R);c.restore();
  halo(c,x-R*.35,y-R*.36,R*.32,R*.21,'#ffedc8',.28);
 }
}
function floppy(c,img,t,w,h,[u,v,ww,hh,dx,dy]){
 const x=u*w,y=v*h,a=ww*w,b=hh*h,load=show(t,.75,2.5);
 halo(c,dx*w,dy*h,w*.047,h*.037,'#c1efa8',.72*Math.sin(t*15)**6*(1-show(t,3.11,3.66)));
 c.save();c.beginPath();c.roundRect(x,y,a,b,b*.055);c.clip();
 box(c,x,y,a,b,'#142225');halo(c,x+a*.5,y+b*.55,a*.70,b*.75,'#3b6a58',.66);
 c.fillStyle='#b9d9b2';c.textBaseline='middle';c.font=`${Math.max(10,b*.078)}px monospace`;c.textAlign='left';
 if(load<.98){c.fillText('READING DISK',x+a*.13,y+b*.34);box(c,x+a*.13,y+b*.60,a*.73,b*.017,'#304338');box(c,x+a*.13,y+b*.60,a*.73*load,b*.017,'#8fcdb2');}
 else{
  const n=show(t,2.27,3.3);
  for(const [j,txt] of ['A:  /ARCHIVE','NOTES    TXT','STREET   BMP','1.44 MB'].entries()){
   c.globalAlpha=show(n,j*.19,.31+j*.19);c.fillText(txt,x+a*.13,y+b*(.24+.17*j));
  }
 }
 c.restore();
}
function ticket(c,img,t,w,h,[x,y,a,rx,ry,picture]){
 if(!picture)return;
 const k=show(t,.92,1.46)*(1-show(t,3.70,4.27));
 if(!k)return;
 const [u,v,aw,ah]=picture;
 const scale=Math.max(w/(aw*w),h/(ah*h))*1.13+show(t,1.12,3.72)*.13;
 // An optical cut: the memory takes the entire frame, never stretches the bus image.
 c.save();c.resetTransform();c.globalAlpha=k;
 c.fillStyle='#181718';c.fillRect(0,0,w,h);
 const sw=w/scale,sh=h/scale;
 c.drawImage(img,(u+aw*.52)*w-sw*.5,(v+ah*.54)*h-sh*.5,sw,sh,0,0,w,h);
 c.restore();
}
function album(c,img,t,w,h,[x,y,rx,ry,flip]){
 const q=show(t,.32,2.07),X=rx*w,Y=ry*h;
 if(q>=1)return;
 c.save();c.translate(x*w,y*h);c.rotate(flip);
 c.beginPath();c.roundRect(-X*.96,-Y*.91,X*1.94,Y*1.83,Y*.08);c.clip();
 const edge=-X*.95+X*1.91*Math.cos(q*Math.PI*.5);
 const bevel=Math.max(1,X*.082*Math.sin(Math.PI*q));
 const g=c.createLinearGradient(-X,0,edge+bevel+1,0);
 g.addColorStop(0,'#9c7f61');g.addColorStop(.60,'#dbc198');g.addColorStop(.94,'#edcf9b');g.addColorStop(1,'#9a6d48');
 c.beginPath();c.moveTo(-X,-Y*.93);c.quadraticCurveTo(edge-bevel,-Y*.94,edge+bevel,-Y*.78);
 c.quadraticCurveTo(edge+bevel*.25,0,edge-bevel,Y*.89);c.lineTo(-X,Y*.93);c.closePath();c.fillStyle=g;c.fill();
 halo(c,edge+bevel,0,Math.max(bevel*2,5),Y*.96,'#4a2f21',.65*Math.sin(q*Math.PI),'multiply');
 line(c,edge+bevel,-Y*.77,edge-bevel,Y*.86,Math.max(1,bevel*.12),'#af8656');
 c.restore();
}
function arcade(c,img,t,w,h,[u,v,a,b,dx,dy]){
 const x=u*w,y=v*h,ww=a*w,hh=b*h,wait=show(t,.53,1.16),on=show(t,1.15,1.88);
 halo(c,dx*w,dy*h,w*.057,h*.048,'#f680bd',.90*wait*(.5+.5*Math.sin(8*t)**6));
 c.save();c.beginPath();c.roundRect(x,y,ww,hh,hh*.075);c.clip();
 box(c,x,y,ww,hh,'#172239');c.globalAlpha=on;
 for(let j=0;j<26;j++){
  const X=x+ww*fract(random(j)+t*.17),Y=y+hh*random(j+4);
  box(c,X,Y,Math.max(1,ww*.015),Math.max(1,hh*.029),['#89beba','#c1a7e2','#c7ad89'][j%3]);
 }
 const r=Math.min(ww,hh)*.16,theta=t*1.28,cr=x+ww*.51,cv=y+hh*.45;
 for(let j=0;j<6;j++){
   box(c,cr+Math.cos(theta+j*turn/6)*r-r*.18,cv+Math.sin(theta+j*turn/6)*r*.66-r*.18,r*.36,r*.36,'#eeb7ba');
 }
 c.fillStyle='#d9c6e9';c.font=`${Math.max(10,hh*.11)}px monospace`;c.textAlign='center';c.fillText('READY',cr,y+hh*.80);
 c.restore();
}
const trainPlates={};
export const trainReady=typeof Image==='function'?Promise.all(['desktop','mobile'].map(async l=>{
 const im=new Image();im.src=new URL(`../../../assets/private-time/${l}/07-nostalgia/layers/train-clean.webp`,import.meta.url).href;
 try{await im.decode();trainPlates[l]=im;return true}catch{return false}
})).then(xs=>xs.every(Boolean)):Promise.resolve(false);
const wheelCache=new WeakMap();
function train(c,img,t,w,h,data){
 const {shape:mask,wheels,path,head}=data;
 const [px,py,angle]=path;
 const minX=Math.min(...mask.map(x=>x[0])),maxX=Math.max(...mask.map(x=>x[0])),minY=Math.min(...mask.map(x=>x[1])),maxY=Math.max(...mask.map(x=>x[1]));
 const k=show(t,.65,3.21),portrait=w<h;
 // Route follows the tangents at the existing front wheels on each plate.
 const route=portrait?[[0,0],[-18,7],[-40,17],[-67,32]]:[[0,0],[67,16],[139,27],[206,32]];
 const U=1-k;
 const bez=j=>U**3*route[0][j]+3*U*U*k*route[1][j]+3*U*k*k*route[2][j]+k**3*route[3][j];
 const tan=j=>U*U*(route[1][j]-route[0][j])+2*U*k*(route[2][j]-route[1][j])+k*k*(route[3][j]-route[2][j]);
 const shift=bez(0),rise=bez(1);
 const rotation=(Math.atan(tan(1)/tan(0))-Math.atan(route[1][1]/route[1][0]))*(portrait?1:.56);
 const plate=trainPlates[h>w?'mobile':'desktop'];
 const emit=show(t,.53,.83)*(1-show(t,3.30,3.86));
 if(plate&&k>.001){
   // The matching clean plate only replaces the genuinely occluded pixels.
   // The outer mask is feathered, keeping original surrounding props and grain.
   const x=Math.round((minX-.035)*w),y=Math.round((minY-.027)*h),ww=Math.round((maxX-minX+.07)*w),hh=Math.round((maxY-minY+.054)*h);
   let patch=wheelCache.get(c);
   if(patch&&(patch.width!==ww||patch.height!==hh))patch=null;
   if(!patch){
    patch=typeof OffscreenCanvas==='function'?new OffscreenCanvas(ww,hh):c.canvas.ownerDocument.createElement('canvas');
    patch.width=ww;patch.height=hh;wheelCache.set(c,patch);
    const p=patch.getContext('2d');
    p.drawImage(plate,x,y,ww,hh,0,0,ww,hh);
    p.globalCompositeOperation='destination-in';p.save();
    p.translate(ww/2,hh/2);p.scale(ww/2,hh/2);
    const alpha=p.createRadialGradient(0,0,0,0,0,1.4);
    alpha.addColorStop(0,'#000');alpha.addColorStop(.68,'#000');alpha.addColorStop(1,'transparent');
    p.fillStyle=alpha;p.fillRect(-1.1,-1.1,2.2,2.2);p.restore();
   }
   c.save();c.globalAlpha=show(k,0,.12);c.drawImage(patch,x,y);c.restore();
 }
 c.save();
 try{
  if(plate&&k>.001){
   const pivot=(maxX+minX)*w*.5,pivotY=maxY*h;
   c.translate(pivot+shift,pivotY+rise);c.rotate(rotation);c.translate(-pivot,-pivotY);
   c.beginPath();
   for(const [j,[u,v]] of mask.entries()){if(j)c.lineTo(u*w,v*h);else c.moveTo(u*w,v*h)}
   c.closePath();c.clip();c.drawImage(img,0,0,w,h);
  }
  for(const[u,v,r] of wheels){
    const x=u*w,y=v*h,s=r*Math.min(w,h);
    crop(c,img,x,y,s*.83,s,x,y,1,Math.hypot(shift,rise)/s,emit*.93);
  }
 }finally{c.restore()}
 const [hx,hy]=head;
 halo(c,hx*w+(plate?shift:0),hy*h+(plate?rise:0),w*.078,h*.063,'#e7ae6c',emit*.57);
}
function calendar(c,img,t,w,h,[x,y,rx,ry,flip]){
 const p=w>h?[[.542,.177],[.829,.166],[.796,.553],[.525,.592]]:[[.407,.263],[.881,.238],[.846,.516],[.335,.571]];
 const P=p.map(([u,v])=>[u*w,v*h]);
 const page=p=>{c.beginPath();p.forEach(([u,v],j)=>j?c.lineTo(u,v):c.moveTo(u,v));c.closePath()};
 const mix=(a,b,k)=>[a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k];
 const marks=[[.56,1.30],[1.55,2.35],[2.49,3.34]];
 const passed=marks.filter(([,b])=>t>=b).length;
 c.save();page(P);c.clip();
 if(passed){
  const [a,b,e,f]=P;
  const g=c.createLinearGradient(a[0],a[1],f[0],f[1]);
  g.addColorStop(0,'#f7dfad22');g.addColorStop(1,['#fff5c431','#c98a4230','#f5e3b749'][passed-1]);
  c.fillStyle=g;c.fill();
  const n=mix(f,e,.95-passed*.032);
  c.beginPath();c.moveTo(n[0],n[1]);c.lineTo(e[0],e[1]);c.lineTo(e[0]-2,e[1]-h*.008*passed);c.closePath();c.fillStyle='#98674266';c.fill();
 }
 for(const [a,b] of marks){
  if(t<=a||t>=b)continue;
  const q=show(t,a,b),r=1-q;
  const [a0,a1]=[mix(P[0],P[3],r),mix(P[1],P[2],r)];
  const [b0,b1]=[mix(P[0],P[3],Math.max(0,r-.14)),mix(P[1],P[2],Math.max(0,r-.14))];
  const curl=Math.sin(q*Math.PI)*h*.024;
  c.beginPath();c.moveTo(...b0);c.quadraticCurveTo((b0[0]+b1[0])*.5,(b0[1]+b1[1])*.5-curl,...b1);
  c.lineTo(...a1);c.quadraticCurveTo((a0[0]+a1[0])*.5,(a0[1]+a1[1])*.5-curl*.75,...a0);c.closePath();
  const g=c.createLinearGradient(b0[0],b0[1],a0[0]+1,a0[1]+1);
  g.addColorStop(0,'#ad875737');g.addColorStop(.74,'#ead09a');g.addColorStop(1,'#9c6e48');
  c.fillStyle=g;c.globalAlpha=Math.sin(q*Math.PI)**.42;c.fill();c.globalAlpha=1;
 }
 c.restore();
}
function flower(c,img,t,w,h){
 const P=w<h;
 // Only the loose outer petal leaves; the stalk and attached flowers stay pressed.
 const [u,v,rx,ry,tx,ty,donor]=P?[.607,.531,28,23,.647,.646,55]:[.538,.617,37,16,.583,.740,-108];
 const X=u*w,Y=v*h,f=show(t,.82,2.78),x=X+(tx*w-X)*f+Math.sin(f*7)*Math.sin(f*Math.PI)*12,y=Y+(ty*h-Y)*f*f;
 const shape=(x,y)=>{c.beginPath();c.moveTo(x-rx,y+ry*.32);c.bezierCurveTo(x-rx*.63,y-ry*1.23,x+rx*.72,y-ry,x+rx,y);c.bezierCurveTo(x+rx*.49,y+ry,x-rx*.28,y+ry,x-rx,y+ry*.32);c.closePath()};
 if(f<=0)return;
 c.save();shape(X,Y);c.clip();c.drawImage(img,X-rx+donor,Y-ry,rx*2,ry*2,X-rx,Y-ry,rx*2,ry*2);c.restore();
 halo(c,x+2,y+5,rx*1.03,ry*.61,'#442629',.43*show(f,.84,1),'multiply');
 c.save();c.translate(x,y);c.rotate((P?-.62:.01)+Math.sin(f*7)*.39);c.rotate(P?.62:0);shape(0,0);c.clip();
 c.drawImage(img,X-rx,Y-ry,rx*2,ry*2,-rx,-ry,rx*2,ry*2);c.restore();
}
const sig=[cassette,staticTV,marbles,floppy,ticket,album,arcade,train,calendar,flower];
const cam=[[.009,-.015,.054],[.004,-.007,.057],[-.021,.015,.039],[.014,-.010,.045],[.027,.013,.052],[-.015,.015,.032],[.010,-.014,.064],[-.021,.001,.049],[.013,.002,.046],[.016,.005,.050]];
function frame(c,img,t,item,i,p,a,plate){
 const w=p?900:1600,h=p?1600:900,[dx,dy,dz]=cam[i],k=show(t,0,5),z=1.046+dz*k;
 c.save();try{
  c.resetTransform();c.save();
  try{c.translate(w/2+w*dx*(k-.5),h/2+h*dy*(k-.5));c.scale(z,z);c.translate(-w/2,-h/2);c.drawImage(img,0,0,w,h);sig[i](c,img,t,w,h,a,plate);}finally{c.restore();}
  const q=show(t,[2.74,2.63,2.51,2.88,2.53,2.67,2.76,2.82,2.76,2.77][i],3.77);
  if(q>0){
   const g=c.createLinearGradient(0,h*.72,0,h);g.addColorStop(0,'transparent');g.addColorStop(1,'#130915e0');
   c.globalAlpha=q*.79;box(c,0,h*.72,w,h*.28,g);
   c.globalAlpha=q;c.fillStyle='#fff3df';c.shadowColor='#130815';c.shadowBlur=7;c.shadowOffsetY=2;c.textAlign='center';c.textBaseline='middle';c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';
   c.fillText(item.caption,w/2,h*.876+8*(1-q),w*.92);
  }
 }finally{c.restore()}
}
export const nostalgia=shots.flatMap((row,i)=>{
 if(!row)return [];
 const [id,title,caption,desktop,mobile]=row,item={id,title,caption,seconds:5};
 for(const[l,a] of Object.entries({desktop,mobile})){
  let plate=null;
  const ensure=()=>{
    if(i===2&&!plate&&typeof Image==='function'){
      plate=new Image();plate.src=new URL(`../../../assets/private-time/${l}/07-nostalgia/layers/marbles-clean.webp`,import.meta.url).href;
    }
    return plate;
  };
  item[l]={...(i===2?{prepare:async()=>{await ensure()?.decode()}}:{}),src:new URL(`../../../assets/private-time/${l}/07-nostalgia/${id.toLowerCase()}.webp`,import.meta.url).href,paint(c,img,t){frame(c,img,5* Math.max(0,Math.min(t/5,1)),item,i,l==='mobile',a,ensure());}};
 }
 return [item];
});
