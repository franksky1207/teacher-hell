import {privateTimeLayer} from "../../../private-time-layer.r-5840387379504759.js";
// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-08-01", "期待已久的包裹", "總算送到了。", [0.505, 0.531, 0.35, 0.015, [0.327, 0.041, 0.37, 0.352]], [0.483, 0.565, 0.395, -0.042, [0.193, 0.275, 0.521, 0.15]]],
  ["P23-08-02", "新鍵盤試光", "這錢花得還算值得。", [0.294, 0.503, 0.04, 0.063, -0.018], [0.303, 0.526, 0.039, 0.04, -0.039]],
  ["P23-08-03", "超市買回的水果", "挑得不錯。", [[0.376, 0.568, 0.116], [0.503, 0.671, 0.107], [0.607, 0.616, 0.111], [0.77, 0.588, 0.094]], [[0.307, 0.537, 0.108], [0.526, 0.662, 0.106], [0.762, 0.638, 0.123], [0.454, 0.542, 0.099]]],
  ["P23-08-04", "新杯子的釉色", "比照片還好看。", [0.554, 0.593, 0.307], [0.417, 0.575, 0.365]],
  ["P23-08-05", "鞋盒裡的新鞋", "明天換雙新的。", [[0.579, 0.566, 0.22], [0.529, 0.596, 0.39]], [[0.518, 0.56, 0.259], [0.595, 0.578, 0.412]]],
  ["P23-08-06", "文具店的戰利品", "本來只想買一支筆。", [[0.336, 0.343, 0.104], [0.507, 0.518, 0.118], [0.772, 0.513, 0.105], [0.573, 0.689, 0.128], [0.649, 0.768, 0.094]], [[0.537, 0.308, 0.114], [0.7, 0.474, 0.098], [0.561, 0.679, 0.111], [0.611, 0.735, 0.105], [0.201, 0.751, 0.09]]],
  ["P23-08-07", "耳機開箱", "終於不用再忍雜音。", [0.506, 0.557, 0.232, 0.516, 0.681], [0.467, 0.557, 0.286, 0.499, 0.607]],
  ["P23-08-08", "買到合適的收納盒", "尺寸剛剛好。", [[0.32, 0.59], [0.67, 0.43], [0.86, 0.55], [0.837, 0.746], [0.461, 0.886], [0.293, 0.781]], [[0.256, 0.528], [0.638, 0.479], [0.876, 0.552], [0.888, 0.635], [0.551, 0.701], [0.296, 0.617]]],
  ["P23-08-09", "新鮮花束", "買花也不必有理由。", [[0.451, 0.39, 0.136], [0.566, 0.232, 0.105], [0.65, 0.41, 0.131], [0.367, 0.284, 0.13]], [[0.459, 0.319, 0.101], [0.639, 0.401, 0.091], [0.339, 0.495, 0.11], [0.649, 0.536, 0.105], [0.79, 0.476, 0.091]]],
  ["P23-08-10", "二手書的好品相", "比預期保存得好多了。", [0.579, 0.658, 0.388, -0.08], [0.586, 0.588, 0.332, 0.07]],
];
const curve=v=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
const time=(t,a,b)=>curve((t-a)/(b-a));
const tau=Math.PI*2;
const rand=i=>{const z=Math.sin(i*18.673+29.14)*44011.839;return z-Math.floor(z)};
function paintBox(c,x,y,w,h,fill){c.fillStyle=fill;c.fillRect(x,y,w,h)}
function ellipse(c,x,y,a,b,fill){if(a<=0||b<=0)return;c.beginPath();c.ellipse(x,y,a,b,0,0,tau);if(fill){c.fillStyle=fill;c.fill()}}
function lamp(c,x,y,rx,ry,ink,a=1,m='screen'){
 if(a<=0||rx<=0||ry<=0)return;
 c.save();c.translate(x,y);c.scale(rx,ry);c.globalAlpha*=a;c.globalCompositeOperation=m;
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,ink);g.addColorStop(.20,ink);g.addColorStop(1,'transparent');
 ellipse(c,0,0,1,1,g);c.restore();
}
function line(c,x,y,a,b,w,color){
 c.strokeStyle=color;c.lineWidth=w;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(a,b);c.stroke();
}
function filmPatch(c,img,x,y,a,b,X,Y,zoom,rot,alpha){
 if(alpha<=0||a<=0||b<=0)return;
 c.save();c.translate(X,Y);c.rotate(rot);c.scale(zoom,zoom);ellipse(c,0,0,a,b);c.clip();c.globalAlpha*=alpha;
 c.drawImage(img,x-a,y-b,a*2,b*2,-a,-b,a*2,b*2);c.restore();
}
function parcel(c,img,t,w,h,[u,v,r,angle,source]){
 const x=u*w,y=v*h,s=r*Math.min(w,h);
 const open=time(t,.52,1.41);
 if(open<1&&source){
  const [a,b,f,g]=source, reach=Math.cos(open*Math.PI*.5);
  c.save();c.translate(x,y-s*.15);c.rotate(angle);
  c.beginPath();c.moveTo(-s*.84,-s*.12);c.lineTo(s*.77,-s*.19);
  c.lineTo(s*.77+s*.14*reach,-s*.19+s*.98*reach);c.lineTo(-s*.84+s*.11*reach,-s*.12+s*1.03*reach);c.closePath();c.clip();
  c.drawImage(img,a*w,b*h,f*w,g*h,-s*.88,-s*.23,s*1.88,s*(.15+reach*1.13));
  const shade=c.createLinearGradient(0,-s*.24,0,s*.86);
  shade.addColorStop(0,'#694b343f');shade.addColorStop(1,'#20171655');
  paintBox(c,-s*.94,-s*.30,s*2.02,s*1.44,shade);
  line(c,-s*.84+s*.11*reach,-s*.12+s*1.03*reach,s*.77+s*.14*reach,-s*.19+s*.98*reach,s*.009,'#7e5a39');
  c.restore();
 }
 const light=time(t,1.43,2.35);
 lamp(c,x,y+s*.26,s*.88,s*.78,'#f4b77d',.57*light);lamp(c,x,y+s*.71,s*1.15,s*.29,'#e0a46f',.22*light);
}
function keys(c,img,t,w,h,[x,y,sx,sy,skew]){
 const phase=time(t,.62,3.0);
 for(let row=0;row<4;row++)for(let i=0;i<13;i++){
  const a=curve((phase-(i+row*.63)/16)*5);
  const xx=(x+i*sx+row*skew)*w,yy=(y+row*sy+i*skew*.17)*h;
  const hue=196+i*3.4+row*4;
  lamp(c,xx,yy,sx*w*.56,sy*h*.52,`hsl(${hue},58%,62%)`,a*.77);
 }
}
function fruit(c,img,t,w,h,coords){
 const mix=time(t,.47,3.43);
 for(const [i,[u,v,r]] of coords.entries()){
  const a=time(t,.78+i*.19,1.17+i*.32),s=r*Math.min(w,h),x=u*w+(mix-.5)*s*.84,y=v*h;
  lamp(c,x,y,s*.63,s*.44,['#ffdbc0','#fcda91','#f6c28f','#f2d7ba'][i%4],Math.sin(Math.PI*a)*.74+a*.20);
  for(let j=0;j<5;j++){
   const px=x+(rand(j+i*7)-.5)*s*.64,py=y+(rand(j*3+i)-.4)*s*.44;
   ellipse(c,px,py,s*.014,s*.022,`rgba(247,236,219,${a*.72})`);
  }
 }
}
function glaze(c,img,t,w,h,[u,v,r]){
 const x=u*w,y=v*h,s=r*Math.min(w,h),k=time(t,.63,3.74);
 c.save();ellipse(c,x,y,s*.67,s*.51);c.clip();
 lamp(c,x+s*(k-.60)*1.23,y,s*.46,s*.64,'#acd7d4',Math.sin(Math.PI*k)*.76);
 lamp(c,x+s*.41,y+s*.24,s*.22,s*.40,'#ffd185',k*.38);
 c.restore();
}
function shoes(c,img,t,w,h,coords){
 const flip=time(t,.47,1.63),spot=time(t,1.69,3.58);
 for(const [u,v,r] of coords){
  const x=u*w,y=v*h,s=r*Math.min(w,h);
  lamp(c,x,y-s*.1,s*1.13,s*.71,'#565061',(1-flip)*.67,'multiply');
  lamp(c,x+(spot-.52)*s*.54,y,s*.80,s*.37,'#f5d2a9',.43*Math.sin(Math.PI*spot)*flip);
 }
 // A cut to a detail, then a cut back: the shoes never occupy two scales in one frame.
 if(t>=1.57&&t<3.58){
  const [u,v]=coords.at(-1),s=time(t,1.63,3.27),z=1.49+s*.16;
  c.save();c.resetTransform();
  c.drawImage(img,w*Math.max(0,Math.min(1-1/z,u-.5/z)),h*Math.max(0,Math.min(1-1/z,v-.5/z)),w/z,h/z,0,0,w,h);
  c.restore();
 }
}
function stationery(c,img,t,w,h,coords){
 for(const [i,[u,v,r]] of coords.entries()){
  const k=time(t,.51+i*.26,1.20+i*.29),x=u*w,y=v*h,s=r*Math.min(w,h);
  lamp(c,x,y,s*.72,s*.45,'#645262',.43*(1-k),'multiply');
  lamp(c,x,y,s*.61,s*.27,'#ffdeb0',Math.sin(Math.PI*k)*.72);
  if(k>.02&&k<.98){
   const a=Math.sin(Math.PI*k);
   line(c,x-s*.08,y,x+s*.08,y,1.5,`rgba(255,242,208,${a*.71})`);
   line(c,x,y-s*.08,x,y+s*.08,1.5,`rgba(255,242,208,${a*.71})`);
  }
 }
}
function earbuds(c,img,t,w,h,[u,v,r,ex,ey]){
 const k=time(t,.47,1.42),x=u*w,y=v*h,s=r*Math.min(w,h),a=time(t,1.48,2.07);
 lamp(c,x,y,s*1.1,s*.78,'#8f85b8',.31*k);
 const X=ex*w,Y=ey*h;
 c.save();c.globalAlpha=a;ellipse(c,X,Y,s*.033,s*.020,'#b0e2c9');c.restore();
 lamp(c,X,Y,s*.27,s*.21,'#7dddba',.62*a);
}
function organizer(c,img,t,w,h,coords,plate){
 if(!plate?.complete||!plate.naturalWidth)return;
 const P=w<h,k=time(t,.61,2.46),fall=time(t,2.46,2.95);
 // Hold the outer box in world space. Remove only the divider tray and
 // reconstruct its transmissive walls as strokes, rather than moving table pixels.
 const poly=points=>{c.beginPath();points.forEach(([x,y],i)=>i?c.lineTo(x*w,y*h):c.moveTo(x*w,y*h));c.closePath()};
 c.drawImage(plate,0,0,w,h);
 const base=P?[[.263,.528],[.635,.478],[.878,.551],[.548,.628]]:[[.322,.591],[.677,.43],[.860,.554],[.461,.727]];
 const dest=P?[[.092,.333],[.587,.280],[.736,.325],[.226,.403]]:[[.18,.374],[.535,.292],[.622,.341],[.263,.446]];
 const points=base.map(([x,y],i)=>[x+(dest[i][0]-x)*k,y+(dest[i][1]-y)*k+.025*fall]);
 const side=P?.045:.068;
 const lerp=(a,b,f)=>a.map((x,i)=>x+(b[i]-x)*f);
 function edge(a,b,ink,n){
  c.beginPath();c.moveTo(a[0]*w,a[1]*h);c.lineTo(b[0]*w,b[1]*h);c.strokeStyle=ink;c.lineWidth=n;c.stroke()
 }
 c.save();
 for(let j=0;j<4;j++){
  const a=points[j],b=points[(j+1)%4],A=[a[0],a[1]+side],B=[b[0],b[1]+side];
  poly([a,b,B,A]);c.fillStyle=j>=2?'#f2fbff18':'#b8e9ff0d';c.fill();
  edge(A,B,'#fff1cf88',3);edge(a,A,'#f2fcffbf',2);edge(a,b,'#fff6deee',2.8);
 }
 for(const q of [.25,.5,.75]){
  edge(lerp(points[0],points[1],q),lerp(points[3],points[2],q),'#f1faff9c',2);
  edge(lerp(points[0],points[3],q),lerp(points[1],points[2],q),'#f1faff82',2);
 }
 c.restore();
}function flowers(c,img,t,w,h,coords){
 for(const [i,[u,v,r]] of coords.entries()){
  const onset=time(t,.62+i*.14,1.42+i*.14),end=time(t,3.35,4.20);
  const x=u*w,y=v*h,s=r*Math.min(w,h),A=s*.72,B=s*.88;
  if(!onset||end>=1)continue;
  // A single local texture warp displaces the painted petal, not an overlaid second bloom.
  const motion=onset*(1-end)*Math.sin((t-.58)*2+i*.61);
  c.save();c.beginPath();c.ellipse(x,y,A,B,0,0,tau);c.clip();
  const dy=Math.max(2,Math.ceil(B/24));
  for(let j=Math.floor(y-B);j<y+B;j+=dy){
   const est=(j-y)/B, dx=Math.max(0,1-est*est)*motion*s*.045;
   c.drawImage(img,x-A-dx,j,A*2,dy,x-A,j,A*2,dy);
  }
  c.restore();
 }
}
function book(c,img,t,w,h,[u,v,r,flip]){
 const a=time(t,.48,2.24),b=time(t,1.79,3.63),x=u*w,y=v*h,s=r*Math.min(w,h);
 c.save();c.translate(x,y);c.rotate(flip);
 if(a<1){
  const point=s*(1-2*a);
  const g=c.createLinearGradient(point-s*.31,0,point+s*.29,0);
  g.addColorStop(0,'#a77a5a26');g.addColorStop(.40,'#e3c9a186');g.addColorStop(.77,'#98755d8a');g.addColorStop(1,'transparent');
  ellipse(c,point,0,s*.56,s*.77,g);
 }
 lamp(c,s*(b-.30),0,s*1.3,s*.54,'#f1c99a',.39*Math.sin(Math.PI*b));
 c.restore();
}
const effect=[parcel,keys,fruit,glaze,shoes,stationery,earbuds,organizer,flowers,book];
const camera=[[.011,-.006,.044],[-.023,.003,.047],[.017,-.009,.035],[.020,-.013,.055],[.013,-.012,.046],[-.017,.002,.039],[.008,-.010,.061],[.013,-.006,.041],[.018,.014,.039],[-.020,-.009,.049]];
function frame(c,img,t,item,n,p,a,plate){
 const w=p?900:1600,h=p?1600:900,[dx,dy,zz]=camera[n],k=time(t,0,5),z=1.047+zz*k;
 c.save();
 try{
  c.resetTransform();c.save();try{c.translate(w/2+dx*w*(k-.5),h/2+dy*h*(k-.5));c.scale(z,z);c.translate(-w/2,-h/2);c.drawImage(img,0,0,w,h);effect[n](c,img,t,w,h,a,plate);}finally{c.restore();}
  const impact=time(t,[2.76,2.62,2.58,2.87,2.63,2.70,2.75,2.79,2.66,2.72][n],3.67);
  if(impact>0){
   const shade=c.createLinearGradient(0,h*.73,0,h);shade.addColorStop(0,'transparent');shade.addColorStop(1,'#10091be2');
   c.globalAlpha=impact*.8;paintBox(c,0,h*.73,w,h*.27,shade);
   c.globalAlpha=impact;c.textAlign='center';c.textBaseline='middle';c.shadowColor='#110a18';c.shadowBlur=7;c.shadowOffsetY=3;c.fillStyle='#fff5e6';
   c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';c.fillText(item.caption,w/2,h*.878+7*(1-impact),w*.94);
  }
 }finally{c.restore();}
}
export const shoppingUnboxing=shots.flatMap((r,i)=>{
 if(!r)return [];
 const [id,title,caption,desktop,mobile]=r,item={id,title,caption,seconds:5};
 for(const[l,a] of Object.entries({desktop,mobile})){
  const asset=i===7?'storage-clean':null;
  const src=new URL(`../../../assets/private-time/${l}/08-shopping-unboxing/${id.toLowerCase()}.webp`,import.meta.url).href;
  const drawShot=(c,img,t,plate)=>frame(c,img,Math.max(0,Math.min(t,5)),item,i,l==='mobile',a,plate);
  item[l]=asset?privateTimeLayer(src,new URL(`../../../assets/private-time/${l}/08-shopping-unboxing/layers/${asset}.webp`,import.meta.url).href,drawShot):{src,paint:drawShot};
 }
 return [item];
});
