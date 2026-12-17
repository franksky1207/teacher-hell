// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-05-01", "夜市招牌全亮", "這條街，晚上才醒。", [[0.25, 0.27, 0.18], [0.34, 0.16, 0.054], [0.53, 0.145, 0.062], [0.9, 0.355, 0.128], [0.48, 0.464, 0.063], [0.54, 0.512, 0.048], [0.75, 0.57, 0.05], [0.62, 0.565, 0.035]], [[0.17, 0.41, 0.19], [0.4, 0.322, 0.062], [0.52, 0.319, 0.067], [0.65, 0.294, 0.072], [0.816, 0.27, 0.085], [0.43, 0.5, 0.071], [0.571, 0.544, 0.064], [0.73, 0.49, 0.041]]],
  ["P23-05-02", "河岸橋燈", "今晚繞遠一點。", [[0.263, 0.433, 0.07, 0.596], [0.365, 0.331, 0.066, 0.6], [0.435, 0.247, 0.071, 0.6], [0.526, 0.201, 0.071, 0.6], [0.617, 0.19, 0.066, 0.6], [0.696, 0.243, 0.07, 0.6], [0.766, 0.343, 0.068, 0.6], [0.805, 0.477, 0.072, 0.6]], [[0.352, 0.486, 0.07, 0.56], [0.417, 0.442, 0.079, 0.56], [0.506, 0.382, 0.073, 0.56], [0.606, 0.348, 0.077, 0.56], [0.71, 0.311, 0.07, 0.56], [0.818, 0.3, 0.073, 0.56], [0.938, 0.326, 0.07, 0.56]]],
  ["P23-05-03", "老街收攤後", "熱鬧也有散場的時候。", [[0.647, 0.217, 0.22], [0.623, 0.797, 0.29]], [[0.618, 0.262, 0.28], [0.571, 0.78, 0.4]]],
  ["P23-05-04", "高樓觀景台", "從這裡看，事情都變小了。", [[0.294, 0.531, 0.035], [0.372, 0.56, 0.028], [0.42, 0.516, 0.035], [0.48, 0.58, 0.04], [0.58, 0.546, 0.039], [0.789, 0.571, 0.035], [0.828, 0.609, 0.044], [0.679, 0.523, 0.038], [0.739, 0.508, 0.04], [0.875, 0.546, 0.039], [0.926, 0.603, 0.032], [0.899, 0.629, 0.039]], [[0.215, 0.426, 0.038], [0.288, 0.473, 0.034], [0.341, 0.454, 0.037], [0.419, 0.475, 0.033], [0.48, 0.485, 0.039], [0.561, 0.526, 0.04], [0.618, 0.49, 0.044], [0.666, 0.532, 0.041], [0.748, 0.502, 0.04], [0.816, 0.541, 0.042], [0.871, 0.577, 0.042], [0.931, 0.573, 0.038]]],
  ["P23-05-05", "廟埕夜燈", "路過，也能安靜一下。", [[0.223, 0.681, 0.13], [0.647, 0.409, 0.11]], [[0.183, 0.574, 0.21], [0.53, 0.393, 0.16]]],
  ["P23-05-06", "街角投影展", "今晚街上有點不一樣。", [0.094, 0.347, 0.978, 0.336, 0.978, 0.765, 0.085, 0.771], [0.03, 0.296, 0.96, 0.326, 0.963, 0.68, 0.022, 0.692]],
  ["P23-05-07", "書店打烊前", "這裡總讓人走慢一點。", [[0.601, 0.351, 0.12], [0.484, 0.154, 0.17], [0.089, 0.508, 0.18]], [[0.814, 0.135, 0.19], [0.335, 0.365, 0.18], [0.689, 0.393, 0.23]]],
  ["P23-05-08", "巷口自助洗衣店", "深夜還有地方亮著。", [[0.609, 0.482, 0.068, 0.96], [0.686, 0.478, 0.075, 0.98], [0.765, 0.474, 0.08, 0.99], [0.863, 0.465, 0.089, 0.98], [0.961, 0.455, 0.097, 1.0]], [[0.478, 0.51, 0.067, 0.92], [0.582, 0.503, 0.076, 1.01], [0.707, 0.492, 0.089, 1.03], [0.823, 0.48, 0.103, 1.08], [0.947, 0.474, 0.108, 1.12]]],
  ["P23-05-09", "廣場噴泉秀", "剛好趕上了。", [[0.55, 0.661, 0.39]], [[0.54, 0.585, 0.43]]],
  ["P23-05-10", "地下街的最後一盞燈", "城市也準備休息了。", [[0.551, 0.023, 0.25], [0.556, 0.147, 0.21], [0.571, 0.22, 0.18], [0.588, 0.291, 0.15], [0.603, 0.34, 0.12], [0.633, 0.407, 0.11], [0.718, 0.507, 0.13]], [[0.626, 0.066, 0.25], [0.631, 0.174, 0.22], [0.64, 0.271, 0.19], [0.657, 0.323, 0.15], [0.676, 0.371, 0.12], [0.697, 0.419, 0.09], [0.712, 0.484, 0.15]]],
];
const smooth=(v)=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
const pulse=(t,a,b)=>smooth((t-a)/(b-a));
const rand=i=>{const v=Math.sin(95.608*i+12.97)*46618.331;return v-Math.floor(v)};
const tau=2*Math.PI;
function solid(c,x,y,w,h,s){c.fillStyle=s;c.fillRect(x,y,w,h)}
function shape(c,x,y,rx,ry,s){
 if(rx<=0||ry<=0)return;
 c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau);
 if(s){c.fillStyle=s;c.fill();}
}
function gradient(c,x,y,rx,ry,col,alpha=1,blend='screen'){
 if(rx<=0||ry<=0||alpha<=0)return;
 c.save();c.translate(x,y);c.scale(rx,ry);c.globalAlpha*=alpha;c.globalCompositeOperation=blend;
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(.33,col);g.addColorStop(1,'transparent');
 shape(c,0,0,1,1,g);c.restore()
}
function line(c,p,color,weight=1){
 if(p.length<2)return;
 c.beginPath();c.moveTo(...p[0]);for(const q of p.slice(1))c.lineTo(...q);
 c.strokeStyle=color;c.lineJoin='round';c.lineCap='round';c.lineWidth=weight;c.stroke()
}
const tone=['#ffc778','#f0916a','#c090e6','#81d4e3','#b3dc97'];
function market(c,img,t,w,h,anchor){
 for(const [i,[u,v,r]] of anchor.entries()){
  const k=pulse(t,.35+i*.18,.78+i*.21),x=u*w,y=v*h,s=r*Math.min(w,h);
  gradient(c,x,y,s*1.55,s*1.31,'#483e53',.57*(1-k),'multiply');
  gradient(c,x,y,s,s*.75,tone[i%5],.55*k);
  gradient(c,x,y+s*2.4,s*1.7,s*.94,tone[i%5],.11*k);
 }
 const a=pulse(t,0,2.95);gradient(c,w*.56,h*.53,w*.45,h*.44,'#c87c47',.14*a);
}
function bridge(c,img,t,w,h,anchor){
 for(const [i,[u,v,r,refv]] of anchor.entries()){
  const s=r*Math.min(w,h),x=u*w,y=v*h;
  const rgb=(at)=>{
   const palette=[[204,214,251],[194,147,227],[135,213,237]];
   const first=pulse(at,2.09,2.39),second=pulse(at,4.11,4.45);
   const value=palette[0].map((x,j)=>Math.round(x+(palette[1][j]-x)*first+(palette[2][j]-palette[1][j])*second));
   return `rgb(${value.join(' ')})`;
  };
  const k=pulse(t,.31+i*.18,.95+i*.18),color=rgb(t);
  gradient(c,x,y,s*.77,s*.55,color,.64*k);
  for(let j=0;j<23;j++){
   const q=rand(j+33*i),xx=x+s*(rand(j+i*99)-.5)*(.9+q*1.2)+Math.sin(j*6.7+t*4.8)*s*.12;
   const yy=refv*h+q*s*2.6+Math.sin(j*2.45+t*2.9)*s*.039;
   c.save();c.globalCompositeOperation='screen';c.globalAlpha=k*(.08+.14*rand(j+55));
   line(c,[[xx-s*(.08+q*.13),yy],[xx+s*(.05+q*.16),yy]],rgb(t-.08-q*.10),s*.023);c.restore();
  }
 }
}
function alley(c,img,t,w,h,[[x,y,s],[u,v,r]]){
 const a=pulse(t,2.00,2.42);
 gradient(c,x*w,y*h,s*w,s*h*.80,'#54454b',a*.86,'multiply');
 gradient(c,x*w,y*h,s*w*.81,s*h,'#b6a091',a*.43,'multiply');
 gradient(c,u*w,v*h,r*w,r*h,'#524b59',a*.71,'multiply');
 gradient(c,x*w,y*h,s*w*.91,s*h*.77,'#ffc49a',(1-a)*.14);
}
function skyline(c,img,t,w,h,a){
 for(let j=0;j<a.length;j++){
  const [x,y,s]=a[j],rad=s*Math.min(w,h),k=pulse(t,.30+j*.083,1.02+j*.085);
  gradient(c,x*w,y*h,rad*2.40,rad*.70,tone[j%5],k*.36);
  c.save();c.globalAlpha=k*.61;c.globalCompositeOperation='screen';
  for(let i=0;i<3;i++){
   const xx=x*w+(i-1)*rad*.49, yy=y*h+rand(i+j*4)*rad*.24;
   shape(c,xx,yy,rad*.12,rad*.083,'#ffda9f');
  }
  c.restore();
 }
}
function temple(c,img,t,w,h,[[x,y,s],[lx,ly,lr]]){
 const a=pulse(t,.36,1.46);
 for(let i=0;i<12;i++){
  const q=(t*.33+rand(i*8))%1;
  gradient(c,x*w+s*w*.40*Math.sin(q*5-t*1.1+i),y*h-q*s*h,s*w*(.10+.49*q),s*h*(.08+.20*q),'#e1d7ba',a*.16*Math.sin(Math.PI*q));
 }
 gradient(c,lx*w+Math.sin(t*2.6)*lr*w*.09,ly*h,lr*w*.69,lr*h*.53,'#ea9b65',a*.31);
}
function projection(c,img,t,w,h,a){
 const [ux,uy,vx,vy,xx,xy,yx,yy]=a.map((n,i)=>n*(i%2?h:w));
 const reveal=pulse(t,.32,1.91),spread=pulse(t,1.57,3.55);
 c.save();c.beginPath();c.moveTo(ux,uy);c.lineTo(vx,vy);c.lineTo(xx,xy);c.lineTo(yx,yy);c.closePath();c.clip();
 const cx=(ux+vx+xx+yx)/4,cy=(uy+vy+xy+yy)/4,r=Math.min(vx-ux,yy-uy)*.47;
 gradient(c,cx,cy,r*1.7,r*1.25,'#6c7fb2',reveal*.61);
 c.globalCompositeOperation='screen';c.globalAlpha=reveal*.63;
 for(let i=0;i<7;i++){
  const radius=r*(.13+.16*i)*(.49+.51*spread),p=t*.34+i*.35;
  const points=Array.from({length:7},(_,j)=>[cx+Math.cos(p+j*tau/6)*radius,cy+Math.sin(p+j*tau/6)*radius*.61]);
  line(c,points,tone[i%5],Math.max(1,r*.018));
 }
 c.restore();
}
function books(c,img,t,w,h,anchors){
 for(const [i,[u,v,s]] of anchors.entries()){
  const k=pulse(t,.86+.67*i,1.22+.67*i);
  gradient(c,u*w,v*h,s*w,s*h,'#403e53',.95*k,'multiply');
  gradient(c,u*w,v*h,s*w*.58,s*h*.42,'#f3a762',.28*(1-k));
 }
}
function washers(c,img,t,w,h,a){
 const portrait=w===900;
 const centers=portrait?[[450,807,29,53],[565,797,38,62],[693,784,46,68],[840,771,55,75],[951,759,59,82]]:
  [[932,451,25,42],[997,445,31,47],[1071,440,35,55],[1149,434,39,58],[1253,429,43,64],[1385,423,46,67],[1521,415,50,69]];
 for(const [i,[x,y,rx,ry]] of centers.entries()){
  if(x-rx>=w)continue;
  const p=t*(1.02+(i%3)*.19);
  // Only the deeper gasket opening rotates. The door face, bolts and
  // glazing reflection remain from the fixed base exposure.
  c.save();shape(c,x,y,rx*.78,ry*.76);c.clip();
  const sx=rx*.90,sy=ry*.92;
  c.translate(x,y);c.scale(1,ry/rx);c.rotate(p);c.scale(1,rx/ry);
  c.drawImage(img,x-sx,y-sy,sx*2,sy*2,-sx,-sy,sx*2,sy*2);
  c.restore();
  c.save();shape(c,x,y,rx*.79,ry*.77);c.clip();
  const reflection=c.createLinearGradient(x-rx,y-ry,x+rx,y+ry);
  reflection.addColorStop(0,'#bce1f44a');reflection.addColorStop(.42,'transparent');
  reflection.addColorStop(.87,'#99d0ee28');reflection.addColorStop(1,'transparent');
  solid(c,x-rx,y-ry,rx*2,ry*2,reflection);c.restore();
 }
 for(let i=0;i<7;i++)gradient(c,w*(.04+i*.16),h*(.76+rand(i)*.16),w*.09,h*.037,tone[i%5],.045+.04*Math.sin(t*4+i)**2);
}
function fountain(c,img,t,w,h,[[x,y,s]]){
 const k=pulse(t,.39,1.23)*(1-pulse(t,4.32,4.95)),cx=x*w,cy=y*h,r=s*Math.min(w,h);
 for(let i=0;i<11;i++){
  const dx=(i-5)*r*.18,height=r*(.46+.54*k)*(.79+.13*Math.sin(t*3.2-.47*i))*Math.cos((i-5)*.16),x1=cx+dx,y1=cy+i*r*.012;
  const color=tone[(i+Math.floor(t*1.4))%5];
  c.save();c.globalCompositeOperation='screen';c.globalAlpha=.28+k*.42;
  const pts=Array.from({length:24},(_,j)=>{let f=j/23;return [x1+.19*r*f*Math.sin(t*2+i),y1-height*Math.sin(Math.PI*f)]});
  line(c,pts,'#c1dbef',2.15);
  if(k>0){c.save();c.globalAlpha*=k;line(c,pts,color,1.5);c.restore();}
  for(let j=0;j<12;j++){const q=(t*.75+rand(j+9*i))%1;shape(c,x1+.26*r*q*Math.sin(t*2+i)+rand(j+i)*r*.032,y1-height*Math.sin(Math.PI*q),r*.006,r*.010,'#c1dbef');}
  c.restore();
  gradient(c,x1,y1,r*.45,r*.16,color,k*.37);
 }
}
function underground(c,img,t,w,h,a){
 for(const [i,[u,v,s]] of a.slice(0,-1).entries()){
  const k=pulse(t,.56+.45*i,.84+.45*i);
  gradient(c,u*w,v*h,s*w,s*h,'#4e4b68',.97*k,'multiply');
  gradient(c,u*w,(v+.49)*h,s*w*.64,s*h*.68,'#5c526b',k*.32,'multiply');
 }
 const [x,y,s]=a[a.length-1];
 gradient(c,x*w,(y+.08)*h,s*w*.70,s*h*1.20,'#a1c7e7',pulse(t,2.4,3.7)*.22);
}
const effects=[market,bridge,alley,skyline,temple,projection,books,washers,fountain,underground];
const drift=[[.024,-.012,.051],[-.025,0,.026],[.017,-.003,.049],[-.033,.010,.024],[.001,-.009,.048],[-.024,.015,.054],[.015,-.006,.068],[.009,.002,.039],[0,.010,.053],[.006,-.013,.063]];
function paint(c,img,item,i,l,t,coord){
 const p=l==='mobile',w=p?900:1600,h=p?1600:900,e=pulse(t,0,5),[dx,dy,dz]=drift[i],z=1.045+dz*e;
 c.save();
 try{
  c.resetTransform();c.save();
  try{
   c.translate(w/2+w*dx*(e-.5),h/2+h*dy*(e-.5));c.scale(z,z);c.translate(-w/2,-h/2);
   c.drawImage(img,0,0,w,h);effects[i](c,img,t,w,h,coord);
  }finally{c.restore();}
  const text=pulse(t,[2.86,2.59,2.83,2.39,2.49,2.88,2.75,2.58,2.71,2.76][i],3.77);
  if(text>0){
   const shade=c.createLinearGradient(0,h*.71,0,h);
   shade.addColorStop(0,'transparent');shade.addColorStop(1,'#090615ee');
   c.globalAlpha=text*.76;solid(c,0,h*.71,w,h*.29,shade);
   c.globalAlpha=text;c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';
   c.textAlign='center';c.textBaseline='middle';c.fillStyle='#fff5e5';c.shadowColor='#05020a';c.shadowBlur=7;c.shadowOffsetY=2;
   c.fillText(item.caption,w/2,h*.876+8*(1-text),w*.93);
  }
 }finally{c.restore()}
}
export const cityNight=shots.flatMap((row,i)=>{
 if(!row)return [];
 const [id,title,caption,desktop,mobile]=row,item={id,title,caption,seconds:5};
 for(const[l,coords] of Object.entries({desktop,mobile})){
  item[l]={src:new URL(`../../../assets/private-time/${l}/05-city-night/${id.toLowerCase()}.webp`,import.meta.url).href,paint(c,img,t){paint(c,img,item,i,l,Math.max(0,Math.min(t,item.seconds)),coords);}};
 }
 return [item];
});
