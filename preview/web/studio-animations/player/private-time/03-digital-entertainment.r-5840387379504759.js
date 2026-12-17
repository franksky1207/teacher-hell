// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-03-01", "最後一關過了", "這關卡了好久。", [0.306, 0.278, 0.678, 0.274, 0.68, 0.617, 0.306, 0.619], [0.202, 0.231, 0.787, 0.229, 0.788, 0.414, 0.202, 0.415]],
  ["P23-03-02", "片頭音樂響起", "下一集，就一集。", [0.357, 0.247, 0.666, 0.247, 0.666, 0.538, 0.357, 0.538], [0.272, 0.225, 0.737, 0.225, 0.737, 0.369, 0.272, 0.369]],
  ["P23-03-03", "耳機裡的低音", "這首剛好。", [0.578, 0.422, 0.792, 0.424, 0.796, 0.487, 0.567, 0.488], [0.117, 0.164, 0.875, 0.164, 0.874, 0.393, 0.117, 0.393]],
  ["P23-03-04", "連線終於穩了", "今晚終於不會卡。", [0.301, 0.218, 0.694, 0.215, 0.694, 0.62, 0.301, 0.62], [0.198, 0.303, 0.745, 0.303, 0.745, 0.471, 0.198, 0.471]],
  ["P23-03-05", "電子書的下一頁", "再讀一頁。", [0.468, 0.279, 0.635, 0.279, 0.635, 0.691, 0.468, 0.691], [0.505, 0.283, 0.803, 0.278, 0.814, 0.541, 0.502, 0.545]],
  ["P23-03-06", "一局方塊消除", "剛剛那手漂亮。", [0.364, 0.244, 0.636, 0.244, 0.636, 0.549, 0.364, 0.549], [0.239, 0.225, 0.766, 0.225, 0.766, 0.414, 0.239, 0.414]],
  ["P23-03-07", "私人歌單洗牌", "原來還有這首。", [0.448, 0.365, 0.543, 0.365, 0.543, 0.667, 0.448, 0.667], [0.445, 0.411, 0.609, 0.411, 0.609, 0.58, 0.445, 0.58]],
  ["P23-03-08", "舊存檔重新載入", "好久沒回來了。", [0.365, 0.173, 0.636, 0.173, 0.636, 0.524, 0.365, 0.524], [0.294, 0.221, 0.713, 0.221, 0.713, 0.4, 0.294, 0.4]],
  ["P23-03-09", "線上直播的煙火", "隔著螢幕也很熱鬧。", [0.271, 0.174, 0.737, 0.174, 0.737, 0.625, 0.271, 0.625], [0.153, 0.224, 0.854, 0.224, 0.854, 0.454, 0.153, 0.454]],
  ["P23-03-10", "桌面終於整理好", "清爽多了。", [0.321, 0.22, 0.709, 0.22, 0.709, 0.627, 0.321, 0.627], [0.222, 0.252, 0.83, 0.252, 0.83, 0.464, 0.222, 0.464]],
];
const clip01=v=>Math.max(0,Math.min(1,v));
const blend=v=>{v=clip01(v);return v*v*(3-2*v)};
const span=(t,a,b)=>blend((t-a)/(b-a));
const seed=i=>{const n=Math.sin(i*63.617+41.013)*14399.831;return n-Math.floor(n)};
const tau=Math.PI*2;
const fill=(c,x,y,w,h,color)=>{c.fillStyle=color;c.fillRect(x,y,w,h)};
function dot(c,x,y,r,color){if(r<=0)return;c.fillStyle=color;c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
function path(c,points,color,w=1){
  if(points.length<2)return;
  c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.lineJoin='round';
  c.beginPath();c.moveTo(...points[0]);for(const p of points.slice(1))c.lineTo(...p);c.stroke();
}
function label(c,txt,x,y,size,color='#e1efff',family='monospace'){
  c.textBaseline='middle';c.textAlign='center';c.font=`${size}px ${family}`;c.fillStyle=color;c.fillText(txt,x,y);
}
function glow(c,x,y,r,color,a=1){
  c.save();c.globalAlpha*=a;c.globalCompositeOperation='screen';
  const grd=c.createRadialGradient(x,y,0,x,y,r);
  grd.addColorStop(0,color);grd.addColorStop(1,'transparent');dot(c,x,y,r,grd);c.restore();
}
function star(c,x,y,r,color){
 c.beginPath();
 for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,d=r*(i%2?.44:1);if(i)c.lineTo(x+Math.cos(a)*d,y+Math.sin(a)*d);else c.moveTo(x+Math.cos(a)*d,y+Math.sin(a)*d)}
 c.closePath();c.fillStyle=color;c.fill();
}
function boss(c,t){
 const hit=span(t,1.0,1.28),win=span(t,2,2.6);
 fill(c,0,0,1000,600,`rgba(12,13,33,${.48+.40*win})`);
 for(let j=0;j<4;j++){
   const a=hit*(1+j*.08);
   const points=Array.from({length:7},(_,i)=>[480+Math.cos(i*tau/6)*125*(1+a*.8),285+Math.sin(i*tau/6)*95*(1+a*.8)]);
   path(c,points,`rgba(255,156,190,${(1-hit)*.70})`,5);
 }
 for(let j=0;j<92;j++){
  const a=seed(j)*tau,r=(70+300*seed(j+413))*hit;
  dot(c,480+Math.cos(a)*r,290+Math.sin(a)*r,4*(1-hit*.9),`rgba(255,199,223,${Math.sin(Math.PI*hit)*.84})`);
 }
 c.save();c.globalAlpha=win;
 glow(c,495,282,350,'#704194',.84);
 path(c,[[140,335],[862,335]],'#ac7ccb',2);
 for(let i=0;i<3;i++){
  const s=span(t,2.03+i*.17,2.38+i*.17);
  star(c,350+i*145,280,52*s,i===1?'#fff4cb':'#ffd582');
 }
 label(c,'STAGE CLEAR',500,420,44,'#e9dcff');c.restore();
}
function credits(c,t){
 const a=span(t,.35,1.3),z=span(t,1.6,3.4);
 fill(c,0,0,1000,600,'#0b1938');
 for(let j=0;j<18;j++){
  const x=(seed(j)*1180-t*(30+j*2)+14000)%1180;
  path(c,[[x-170,610],[x+140,-5]],`rgba(${128+j*4},${171+j*3},247,${(.06+seed(j+9)*.16)*a})`,13+j*2);
 }
 glow(c,710-170*z,180+85*z,380,'#b97ac3',.8);
 c.save();c.globalAlpha=z;
 label(c,'｜夜間放映｜',500,292,83,'#f1d8ef','serif');
 path(c,[[245,365],[755,365]],'#cdb9dd',2);c.restore();
}
function spectrum(c,t){
 fill(c,0,0,1000,600,'#111d2c');
 for(let i=0;i<32;i++){
  const beat=Math.sin(9.4*t+i*.19)**6,rolling=Math.sin(t*(3+seed(i)*4)+i*.7)**2;
  const power=(34+350*(.23+.77*rolling)*(.36+.64*beat))*span(t,.2,.8);
  for(let n=0;n<12;n++){
   const q=n*29;
   fill(c,54+i*28,501-q,16,12,q<power?`hsl(${171+n*4+i*.65} 64% ${55-q*.023}%)`:'#20334a');
  }
 }
 path(c,[[36,530],[960,530]],'#335975',3);
}
function ping(c,t){
 fill(c,0,0,1000,600,'#121d2c');
 const a=span(t,.48,2.85),ok=span(t,2.35,3.5),y=[];
 for(let i=0;i<27;i++){
  const f=i/26;
  const d=(Math.sin(i*2.1+t*3)+1)*54*(1-f*a);
  y.push([85+31*i,486-326*(1-f*a)-d]);
 }
 for(let j=0;j<5;j++)path(c,[[85,120+j*90],[932,120+j*90]],'#26394d',2);
 path(c,y,ok>.5?'#7cdbb2':'#f99395',7);
 const raw=180-Math.floor(151*a);
 fill(c,665,72,251,77,'#152537');
 label(c,String(raw)+' ms',792,112,52,ok>.5?'#abf6cb':'#fdacb2');
 dot(c,y[y.length-1][0],y[y.length-1][1],11,ok>.5?'#b2ffce':'#ffc4b6');
}
function paper(c,t,aspect){
 const moment=span(t,1.45,1.94),band=span(t,1.25,2.1);
 fill(c,0,0,1000,600,'#d9dad0');
 const lines=t<1.68?['沿著河岸走了一段，','風把路燈的影子吹散。','對岸的窗還亮著，','好像有一封信沒有寄出。']:['她把書籤留在這一頁，','讓窗外的雨先翻過去。','夜晚不需要結局，','只需要稍微安靜一點。'];
 const scan=Math.sin(Math.PI*band);
 c.save(); c.globalAlpha=1-.86*scan;
 if(aspect<1){c.translate(500,0);c.scale(Math.min(1.48,.92/aspect),1);c.translate(-500,0);}
 for(let i=0;i<4;i++)label(c,lines[i],495,135+i*84,43,'#3b433d','"Noto Serif CJK TC",serif');
 label(c,t<1.68?'108':'109',500,527,25,'#656c63');c.restore();
 if(moment>0&&moment<1)fill(c,0,540*moment,1000,50,`rgba(65,72,66,${.22*scan})`);
}
function blocks(c,t){
 fill(c,0,0,1000,600,'#14223b');
 const colors=['#dcab64','#5a99bb','#9982be','#72b09f','#d07f8b'];
 const sx=290,sy=21,k=42,settled=t>=2.15,stackHeight=[2,3,5,3,2,0,0,3,4,2];
 for(let xx=0;xx<10;xx++)for(let yy=0;yy<13;yy++)fill(c,sx+xx*k,sy+yy*k,k-2,k-2,'#1c2e4a');
 const cell=(xx,yy,color)=>fill(c,sx+xx*k,sy+yy*k,k-3,k-3,color);
 const fallA=span(t,2.43,2.57),fallB=span(t,2.72,2.86);
 for(let yy=8;yy<=12;yy++)for(let xx=0;xx<10;xx++){
  if(yy<=10&&yy<13-stackHeight[xx])continue;
  if(!settled&&yy>=11&&(xx===5||xx===6))continue;
  if(yy>=11){
   const start=yy===12?2.26:2.59,end=yy===12?2.43:2.72;
   if(t>=end)continue;
   const flash=span(t,start,start+.05)*(1-span(t,end-.05,end));
   const color=xx===5||xx===6?'#f2dd82':colors[(xx+yy)%5];
   cell(xx,yy+(yy===11?fallA:0),color);
   if(flash){c.save();c.globalAlpha=flash*.89;cell(xx,yy+(yy===11?fallA:0),'#fff0a8');c.restore();}
  }else cell(xx,yy+fallA+fallB,colors[(xx+yy)%5]);
 }
 if(!settled){
  // Finish the sideways correction before the piece reaches the stack.
  const y=1+span(t,.52,2.15)*10,x=3+2*span(t,.42,1.25);
  for(const [a,b] of [[0,0],[1,0],[0,1],[1,1]])cell(x+a,y+b,'#f2dd82');
 }
 label(c,t>=2.72?'2640':t>=2.43?'2340':'2040',840,305,65,'#9cdeeb');
 label(c,'SCORE',839,239,32,'#7a97b0');
}
function album(c,t,aspect){
  fill(c,0,0,1000,600,'#162332');
  const narrow=aspect<1;
  const f=span(t,.28,2.30),move=f*2400;
  const coverW=narrow?606:450,coverH=narrow?258:270,pitch=800;
  for(let i=0;i<4;i++){
    const x=(1000-coverW)/2+i*pitch-move,top=106;
    c.save();c.beginPath();c.rect(x,top,coverW,coverH);c.clip();
    const g=c.createLinearGradient(x,top,x,top+coverH);
    g.addColorStop(0,['#514065','#314f77','#956a4b','#0d244b'][i]);
    g.addColorStop(1,['#d58d82','#74a7b2','#e2b172','#31578a'][i]);
    fill(c,x,top,coverW,coverH,g);
    glow(c,x+coverW*.72,top+95,130,['#ed997e','#95c6f5','#f9bc80','#ccc0ff'][i],.89);
    dot(c,x+coverW*.70,top+76,narrow?34:20,i===3?'#ede4c7':'#efd6cf');
    for(let j=0;j<11;j++){
      const y=top+coverH*.53+j*9;
      path(c,[[x-8,y+16],[x+coverW*.22,y-42],[x+coverW*.58,y+18],[x+coverW+4,y-16]],`rgba(24,41,69,${.18+j*.034})`,9);
    }
    c.restore();
  }
  const a=span(t,2.2,3.18);c.save();c.globalAlpha=a;
  if(narrow){c.translate(500,0);c.scale(1.47,1);c.translate(-500,0)}
  label(c,'夜色留聲',500,447,narrow?59:45,'#cfe7ed','serif');
  path(c,[[262,523],[738,523]],'#91bbc7',4);dot(c,365+85*a,523,7,'#e7c9a3');c.restore();
}
function save(c,t){
 const p=span(t,.27,1.95),a=span(t,1.86,3.15);
 fill(c,0,0,1000,600,'#122037');c.save();c.globalAlpha=a;
 fill(c,0,0,1000,600,'#293756');
 for(let i=0;i<52;i++)fill(c,15+seed(i)*968,20+seed(i+56)*235,3,3,'#dce0e0');
 for(let i=0;i<22;i++){
  const x=i*47,y=388-seed(i)*150;
  fill(c,x,y,40,590-y,'#16243b');
  for(let r=0;r<5;r++) if(seed(i+98*r)<a)fill(c,x+8,y+16+24*r,8,4,'#d9a681');
 }
 path(c,[[0,540],[110,504],[330,510],[480,460],[725,483],[1000,450]],'#667484',18);c.restore();
 c.save();c.globalAlpha=1-a;
 fill(c,170,439,660,13,'#293b51');fill(c,170,439,660*p,13,'#80d4d6');
 label(c,'LOADING',500,395,38,'#adbed1');c.restore();
}
function concert(c,t){
 // Tame the fixed highlights in the upper screen only. Keep the original
 // live stage, monitor reflections, casement and keyboard as photographed.
 const shade=c.createLinearGradient(0,0,0,600);
 shade.addColorStop(0,'rgba(12,10,31,.90)');shade.addColorStop(.46,'rgba(12,10,31,.78)');
 shade.addColorStop(.78,'rgba(13,12,32,.26)');shade.addColorStop(1,'transparent');
 fill(c,0,0,1000,600,shade);
 for(let i=0;i<4;i++){
  const a=t-(.70+i*.94);if(a<0||a>1.16)continue;
  const x=170+seed(i+66)*690,y=95+seed(i+72)*190;
  for(let j=0;j<46;j++){
   const theta=j*tau/46, r=(75+130*seed(j+i*90))*blend(a);
   const x1=x+Math.cos(theta)*r,y1=y+Math.sin(theta)*r+a*a*60;
   const tail=r*.17;
   path(c,[[x1-Math.cos(theta)*tail,y1-Math.sin(theta)*tail],[x1,y1]],`hsla(${[326,53,192,300][i]+j%9},85%,73%,${Math.sin(Math.PI*a/1.16)*.75})`,3+seed(j)*2);
  }
 }
 for(let i=0;i<28;i++)fill(c,30+i*13,550,9,-(10+26*seed(i)*(.42+.58*Math.sin(4*t+i*.64)**2)),'#a2ced1');
}
function clearDesktop(c,t){
 const boxes=[[65,70,470,294],[445,146,460,286],[224,261,491,258]];
 for(let i=0;i<3;i++){
   const progress=span(t,.55+i*.56,1.27+i*.56),[x,y,w,h]=boxes[i];
   if(progress>=1)continue;
   c.save();c.translate(x+(530-x)*progress,y+(524-y)*progress);c.scale(1-progress*.93,1-progress*.91);
   c.globalAlpha=1-progress*.65;
   fill(c,0,0,w,h,['#d9e2eb','#e6d7eb','#c9dcd9'][i]);
   fill(c,0,0,w,39,['#62778e','#88667e','#567780'][i]);
   for(let j=0;j<3;j++)dot(c,21+j*20,20,4,'#cbd2df');
   for(let j=0;j<7;j++)fill(c,29,62+j*26,145+seed(i*20+j)*165,7,'#8ca1ab');
   c.restore();
 }
 glow(c,500,530,325,'#87b9d0',.16*span(t,2.1,3.2));
}
const effects=[boss,credits,spectrum,ping,paper,blocks,album,save,concert,clearDesktop];
const moves=[[.012,-.010,.055],[.022,0,.042],[.028,-.004,.018],[0,0,.046],[-.013,-.005,.034],[.008,-.011,.065],[-.018,0,.027],[.008,-.003,.053],[0,-.014,.047],[.013,.004,-.013]];
const layers = new WeakMap();
function screenQuad(c,quad,fn,t,w,h){
  const [ax,ay,bx,by,cx,cy,dx,dy]=quad.map((v,i)=>v*(i%2?h:w));
  if(ax>bx||ay>dy||cx<dx||by>cy)return;
  // Small affine strip map preserves the original display corners and bezel,
  // including gently tilted devices in the portrait compositions.
  c.save();c.beginPath();c.moveTo(ax,ay);c.lineTo(bx,by);c.lineTo(cx,cy);c.lineTo(dx,dy);c.closePath();c.clip();
  // For hard orthogonal edges, the painter is composed into an isolated surface.
  let buffer=layers.get(c);
  if(!buffer){
    const layer=typeof OffscreenCanvas==="function"?new OffscreenCanvas(1000,600):c.canvas.ownerDocument.createElement('canvas');
    layer.width=1000;layer.height=600;buffer={layer,context:layer.getContext('2d')};layers.set(c,buffer);
  }
  const {layer,context}=buffer;context.clearRect(0,0,1000,600);fn(context,t,Math.hypot(bx-ax,by-ay)/Math.hypot(dx-ax,dy-ay));
  for(let k=0;k<32;k++){
   const f=k/32,g=(k+1)/32,r=(g+f)/2;
   const lx=ax+(dx-ax)*r,ly=ay+(dy-ay)*r,rx=bx+(cx-bx)*r,ry=by+(cy-by)*r;
   const lm=ax+(dx-ax)*f,lmy=ay+(dy-ay)*f;
   c.save();
   c.transform((rx-lx)/1000,(ry-ly)/1000,(dx-ax)/600,(dy-ay)/600,lm,lmy);
   c.drawImage(layer,0,600*f,1000,600/32+1,0,0,1000,600/32+1);
   c.restore();
  }
  c.restore();
}
function shotFrame(c,im,t,item,index,p,quad){
 const w=p?900:1600,h=p?1600:900,[dx,dy,dz]=moves[index],e=span(t,0,5),z=1.04+dz*e;
 c.save();
 try{
   c.resetTransform();c.save();
   try{
    c.translate(w/2+w*dx*(e-.5),h/2+h*dy*(e-.5));c.scale(z,z);c.translate(-w/2,-h/2);
    c.drawImage(im,0,0,w,h);
    if(index===2){
      const intensity=.36*Math.sin(9.4*t)**8;
      glow(c,(quad[0]+quad[2])*w*.5,(quad[1]+quad[5])*h*.5,Math.min(w,h)*.43,'#8a63b3',intensity);
    }
    screenQuad(c,quad,effects[index],t,w,h);
   }finally{c.restore();}
   const a=span(t,[2.8,2.68,2.52,2.75,2.45,2.83,2.56,2.84,2.98,2.65][index],3.76);
   if(a>0){
    const mid=c.createLinearGradient(0,h*.71,0,h);
    mid.addColorStop(0,'transparent');mid.addColorStop(1,'#080819eb');
    c.globalAlpha=a*.71;fill(c,0,h*.71,w,h*.29,mid);
    c.globalAlpha=a;c.shadowColor='#05040a';c.shadowBlur=7;c.shadowOffsetY=2;
    label(c,item.caption,w/2,h*.878+8*(1-a),p?41:38,'#fff5e5','"Songti TC","Noto Serif CJK TC",serif');
   }
 }finally{c.restore();}
}
export const digitalEntertainment=shots.flatMap((row,i)=>{
 if(!row)return [];
 const [id,title,caption,desktop,mobile]=row,item={id,title,caption,seconds:5};
 for(const [layout,quad] of Object.entries({desktop,mobile})){
  item[layout]={src:new URL(`../../../assets/private-time/${layout}/03-digital-entertainment/${id.toLowerCase()}.webp`,import.meta.url).href,paint(c,im,t){shotFrame(c,im,5*clip01(t/5),item,i,layout==='mobile',quad)}};
 }
 return [item];
});
