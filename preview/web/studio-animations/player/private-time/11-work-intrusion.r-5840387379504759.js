import {privateTimeLayer} from "../../../private-time-layer.r-5840387379504759.js";
// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-11-01", "家長訊息又亮了", "我不是已經下班了嗎？", [[0.591, 0.286], [0.698, 0.293], [0.705, 0.761], [0.597, 0.759]], [[0.35, 0.329], [0.624, 0.33], [0.624, 0.686], [0.349, 0.682]]],
  ["P23-11-02", "明早交的表單", "又是明天早上。", [[0.501, 0.324], [0.775, 0.326], [0.795, 0.67], [0.486, 0.667]], [[0.311, 0.324], [0.769, 0.329], [0.794, 0.616], [0.305, 0.621]]],
  ["P23-11-03", "改不完的考卷", "到底還有幾張？", [0.453, 0.645, 0.356, 0.173, -0.048], [0.508, 0.576, 0.336, 0.124, 0.045]],
  ["P23-11-04", "印表機偏偏缺紙", "連它都不想加班。", [0.44, 0.635, 0.183, 0.037, 0.587, 0.555], [0.368, 0.557, 0.235, 0.028, 0.623, 0.519]],
  ["P23-11-05", "備課檔案的第七版", "最後一版，真的。", [[0.328, 0.327], [0.677, 0.331], [0.676, 0.69], [0.327, 0.692]], [[0.267, 0.408], [0.708, 0.404], [0.728, 0.595], [0.27, 0.589]]],
  ["P23-11-06", "凌晨前的校務信", "怎麼現在才寄？", [[0.374, 0.441], [0.64, 0.421], [0.665, 0.746], [0.408, 0.772]], [[0.384, 0.443], [0.745, 0.435], [0.75, 0.595], [0.326, 0.608]]],
  ["P23-11-07", "臨時調課", "明天的節奏又變了。", [[0.291, 0.402], [0.589, 0.408], [0.625, 0.725], [0.306, 0.734]], [[0.273, 0.434], [0.685, 0.441], [0.716, 0.636], [0.258, 0.633]]],
  ["P23-11-08", "書包比下班前還重", "怎麼又帶回來了。", [0.791, 0.521, 0.178, 0.138, -0.083], [0.42, 0.5, 0.258, 0.124, -0.068]],
  ["P23-11-09", "職業病的算式", "連吃飯都在算。", [0.603, 0.702, 0.221, 0.094, -0.362], [0.521, 0.664, 0.303, 0.145, -0.489]],
  ["P23-11-10", "會議通知改時間", "至少先讓我吃完飯吧。", [[0.664, 0.299], [0.806, 0.306], [0.812, 0.784], [0.652, 0.785]], [[0.363, 0.359], [0.744, 0.367], [0.758, 0.582], [0.382, 0.582]]],
];
const cap=(x)=>Math.max(0,Math.min(1,x));
const ease=x=>{x=cap(x);return x*x*(3-2*x)};
const step=(t,a,b)=>ease((t-a)/(b-a));
function shade(c,x,y,w,h,color){
 c.fillStyle=color;c.fillRect(x,y,w,h)
}
function round(c,x,y,w,h,r,color){
 c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,Math.min(w/2,h/2,r));c.fill();
}
function glow(c,x,y,a,b,color,k){
 if(k<=0)return;c.save();c.translate(x,y);c.scale(a,b);c.globalCompositeOperation='screen';c.globalAlpha=k;
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,'transparent');
 c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function label(c,str,x,y,sz,col,max){
 c.font=`600 ${sz}px "Noto Sans CJK TC",sans-serif`;c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y,max);
}
function printPanel(c,w,h,box,render){
 c.save();
 if(Array.isArray(box[0])){
  const [a,b,d,e]=box.map(([x,y])=>[x*w,y*h]);
  c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(...d);c.lineTo(...e);c.closePath();c.clip();
  const dx=(b[0]-a[0]+d[0]-e[0])/2,dy=(b[1]-a[1]+d[1]-e[1])/2,ex=(d[0]-b[0]+e[0]-a[0])/2,ey=(d[1]-b[1]+e[1]-a[1])/2;
  const u=Math.hypot(dx,dy),v=Math.hypot(ex,ey),X=(a[0]+b[0]+d[0]+e[0])/4,Y=(a[1]+b[1]+d[1]+e[1])/4;
  shade(c,0,0,w,h,'#182333');c.transform(dx/u,dy/u,ex/v,ey/v,X,Y);
  try{render(u,v)}finally{c.restore()}
 }else{
  const [u,v,rx,ry,rot=0]=box,x=rx*w,y=ry*h;c.translate(u*w,v*h);c.rotate(rot);
  c.beginPath();c.roundRect(-x*.5,-y*.5,x,y,Math.min(x,y)*.065);c.clip();
  try{render(x,y)}finally{c.restore()}
 }
}
function tone(c,w,h,a,n){
 const [u,v]=Array.isArray(a[0])?a[0]:a;
 glow(c,u*w,v*h,w*.54,h*.44,'#697bb4',n);
}
function messages(c,img,t,w,h,a){
 const times=[.62,1.10,1.72,2.48],a1=step(t,.51,1.18);
 tone(c,w,h,a,.35*a1);printPanel(c,w,h,a,(x,y)=>{
  shade(c,-x/2,-y/2,x,y,'#162331');const r=Math.min(x,y)*.053;
  for(let i=0;i<4;i++){
   const k=step(t,times[i],times[i]+.32),Y=(i*.185-.336)*y+(1-k)*y*.044;
   c.globalAlpha=k;round(c,-x*.40,Y,x*.80,y*.126,r,'#42516b');
   c.fillStyle='#adc9d1';c.beginPath();c.arc(-x*.28,Y+y*.061,r*.65,0,Math.PI*2);c.fill();
   round(c,-x*.17,Y+y*.033,x*(i%2?.44:.46),y*.013,r,'#d3e4d1');
   round(c,-x*.17,Y+y*.071,x*(i%2?.31:.50),y*.010,r,'#96aab8');
  }
  c.globalAlpha=1;
 });
}
function due(c,img,t,w,h,a){
 printPanel(c,w,h,a,(x,y)=>{
  shade(c,-x/2,-y/2,x,y,'#2b3548');const k=step(t,.42,1.14);
  c.globalAlpha=k;round(c,-x*.44,-y*.35,x*.88,y*.18,y*.026,'#745263');
  label(c,'明早截止',0,-y*.26,Math.min(x,y)*.146,'#ffe1bd',x*.85);
  for(let i=0;i<5;i++){
   const Y=(i*.109-.098)*y,A=step(t,.92+i*.22,1.52+i*.23);
   c.globalAlpha=A;round(c,-x*.4,Y,x*.80,y*.073,y*.009,'#43556b');
   round(c,-x*.365,Y+y*.025,x*.186,y*.016,y*.008,'#b9bea8');
  }
  c.globalAlpha=1;
 });
}
function paper(c,img,t,w,h,[u,v,r,rot],plate){
 const x=u*w,y=v*h,b=r*Math.min(w,h),p=[.74,1.38,2.03].filter(k=>t>k).length;
 if(!p)return;
 if(p>=3&&plate?.complete&&plate.naturalWidth){c.drawImage(plate,0,0,w,h);return}
 for(let i=1;i<=p;i++){
  const k=i*.032; c.save();c.translate(x+b*k,y-b*k);c.rotate(rot+i*.033);
  c.shadowColor='#14101691';c.shadowBlur=b*.052;c.shadowOffsetY=b*.034;
  c.drawImage(img,x-b*.58,y-b*.37,b*1.09,b*.73,-b*.58,-b*.37,b*1.09,b*.73);
  c.restore();
 }
 const K=step(t,1.95,3.37);
 glow(c,x,y,b*.72,b*.53,'#8e9fc2',Math.sin(Math.PI*K)*.34);
}
function printer(c,img,t,w,h){
 const portrait=w<h,S=Math.min(w,h), feed=step(t,.48,1.59)-.11*step(t,1.68,1.84);
 const x=(portrait?.338:.431)*w,y=(portrait?.546:.625)*h;
 const paper=(portrait?.195:.107)*w, run=S*(portrait?.078:.057)*feed;
 if(feed>0){
  // Four corners stay attached to the slot; projection brings the leading edge onto the tray.
  const endX=x-run*(portrait?.50:.37),endY=y+run*(portrait?.39:.53);
  const g=c.createLinearGradient(x,y,endX-3,endY+3);
  g.addColorStop(0,'#55504b');g.addColorStop(.55,'#ad9e8e');g.addColorStop(1,'#d0bdab');
  c.save();c.shadowColor='#23160a9c';c.shadowBlur=2.5;c.shadowOffsetY=2;
  c.fillStyle=g;c.beginPath();c.moveTo(x,y);c.lineTo(x+paper,y+S*.002);c.lineTo(endX+paper*1.035,endY+S*.007);c.lineTo(endX,endY);c.closePath();c.fill();
  c.shadowColor='transparent';c.strokeStyle='#eadaca';c.lineWidth=1.0;c.beginPath();c.moveTo(endX,endY);c.lineTo(endX+paper*1.035,endY+S*.007);c.stroke();c.restore();
 }
 const k=step(t,1.84,2.15);
 if(k>0){
  const ax=(portrait?.678:.640)*w,ay=(portrait?.476:.516)*h;
  glow(c,ax,ay,S*.027,S*.019,'#f8ad65',k*(.44+.32*Math.sin((t-1.84)*7)**2));
  c.save();c.globalAlpha=k*.87;label(c,'缺紙',(portrait?.681:.669)*w,(portrait?.443:.477)*h,S*.024,'#ffe1af',S*.105);c.restore();
 }
}
function revision(c,img,t,w,h,a){
 printPanel(c,w,h,a,(x,y)=>{
  shade(c,-x*.5,-y*.5,x,y,'#29354a');
  const j=1+Math.min(6,Math.floor(Math.max(0,t-.44)*2.33)),hy=y*.081;
  const tone=['#a89583','#b6a7a0','#918a76','#9fa7a0','#a098ba','#8c83ac','#954b63'];
  for(let i=0;i<3;i++)for(let s=0;s<2;s++){
   const X=(i*.252-.383)*x,Y=(s*.235-.267)*y;
   round(c,X,Y,x*.205,y*.181,hy*.18,tone[(i+s+j-1)%7]);
   if(i+j+s===9)glow(c,X+x*.09,Y+y*.088,x*.16,y*.128,'#e7bba8',.31);
   round(c,X+x*.029,Y+y*.046,x*.11,y*.017,hy*.14,'#e9dfca99');
   round(c,X+x*.029,Y+y*.089,x*.155,y*.013,hy*.13,'#685e6b9c');
  }
  label(c,`final_${j}`,0,y*.332,Math.min(x,y)*.178,'#f4d4bd',x*.66);
 });
}
function mail(c,img,t,w,h,a){
 const k=step(t,.75,1.47);
 tone(c,w,h,a,k*.26);
 printPanel(c,w,h,a,(x,y)=>{
  shade(c,-x/2,-y/2,x,y,'#202d3e');
  for(let i=0;i<3;i++){
   const Y=(i*.19-.35)*y+k*.162*y;
   round(c,-x*.35,Y,x*.70,y*.121,y*.014,'#3d4e60');
   round(c,-x*.29,Y+y*.05,x*.42,y*.019,y*.005,'#9fa9a46d');
  }
  c.globalAlpha=k;round(c,-x*.38,-y*.375,x*.76,y*.150,y*.022,'#627c82');
  label(c,'請協助確認',0,-y*.298,Math.min(x,y)*.139,'#f7e8cf',x*.67);c.globalAlpha=1;
 });
}
function schedule(c,img,t,w,h,a){
 const k=step(t,.63,2.14);
 printPanel(c,w,h,a,(x,y)=>{
  shade(c,-x*.5,-y*.5,x,y,'#222d40');
  const palette=['#87667c','#618c90','#b28d66','#524c68','#9c8f70'];
  for(let i=0;i<5;i++)for(let j=0;j<3;j++){
   if((i===2&&j===1)||(i===3&&j===2))continue;
   round(c,(i*.162-.404)*x,(j*.224-.32)*y,x*.128,y*.165,y*.017,palette[(i+j*2)%5]);
  }
  round(c,(-.08+.162*k)*x,(-.096+.226*k)*y,x*.128,y*.165,y*.017,'#ca9ca1');
  round(c,(.082-.162*k)*x,(.130-.226*k)*y,x*.128,y*.165,y*.017,'#55606d');
 });
}
function tote(c,img,t,w,h){
 const p=w<h, X=(p?.45:.80)*w, Y=(p?.515:.475)*h, S=Math.min(w,h);
 const papers=[
  {x:-.008,y:.012,a:.150,b:.038,tilt:.139,face:'#baa385',edge:'#e5ceb0'},
  {x:.006,y:-.013,a:.149,b:.036,tilt:.122,face:'#857f73',edge:'#decda8'},
  {x:.020,y:-.039,a:.150,b:.036,tilt:.102,face:'#aa8a70',edge:'#eed7b2'},
 ];
 // A fixed slit around the opening reveals just the suspended paper above the bag lip.
 c.save();c.translate(X,Y);c.scale(S,S);
 const lip=p?[[ -.10,.025],[-.054,.038],[.060,.030],[.115,.009]]:[[-.11,.009],[-.044,.036],[.056,.046],[.115,.032]];
 c.beginPath();c.moveTo(-.13,-1.15);c.lineTo(.16,-1.15);c.lineTo(lip[3][0],lip[3][1]);
 for(let i=2;i>=0;i--) c.lineTo(...lip[i]);c.closePath();c.clip();
 for(const [i,f] of papers.entries()){
  const start=.60+i*.60;if(t<start)continue;
  const q=cap((t-start)/.64), settle=step(t,start+.36,start+.64);
  c.save();c.translate(f.x-.018*(1-q),f.y-(p?1.03:.65)*(1-q*q)+.010*Math.sin(settle*Math.PI));
  c.rotate((p?-.13:f.tilt)+.17*(1-q));c.shadowColor='#29201688';c.shadowBlur=3;c.shadowOffsetY=1.3;
  const g=c.createLinearGradient(0,-f.b,0,f.b);g.addColorStop(0,f.edge);g.addColorStop(.34,f.face);g.addColorStop(1,'#786856');
  c.fillStyle=g;c.beginPath();c.moveTo(-f.a/2,-f.b/2);c.lineTo(f.a/2,-f.b/2);c.lineTo(f.a/2+.004,f.b/2);c.lineTo(-f.a/2,f.b/2);c.closePath();c.fill();
  c.shadowColor='transparent';c.strokeStyle=f.edge;c.lineWidth=.0013;
  for(let j=0;j<3;j++){c.beginPath();c.moveTo(-f.a*.47,-f.b*(.39-j*.10));c.lineTo(f.a*.46,-f.b*(.39-j*.10));c.stroke();}
  c.restore();
 }
 c.restore();
 // Redraw the foreground handle along its original contour; it never follows the paper.
 if(p){
  c.save(); c.beginPath();c.moveTo(.255*w,.535*h);c.bezierCurveTo(.318*w,.483*h,.468*w,.383*h,.528*w,.379*h);
  c.bezierCurveTo(.569*w,.38*h,.580*w,.432*h,.568*w,.470*h);c.lineTo(.548*w,.480*h);
  c.bezierCurveTo(.552*w,.436*h,.555*w,.395*h,.529*w,.397*h);
  c.bezierCurveTo(.458*w,.404*h,.347*w,.488*h,.286*w,.544*h);c.closePath();c.clip();c.drawImage(img,0,0,w,h);c.restore();
 }
}
function mental(c,img,t,w,h,[u,v,rx,ry,ro=0]){
 const k=step(t,.68,1.69)*(1-step(t,2.64,3.88));
 c.save();c.globalAlpha=k;c.translate(u*w,v*h);c.rotate(ro);
 const a=Math.min(rx*w,ry*h);
 label(c,'175 ＋ 65',0,0,a*.68,'#e1c8a8',rx*w);
 label(c,'240 ÷ 2',rx*w*.12,ry*h*.78,a*.53,'#ecdfbac9',rx*w);
 c.restore();
}
function meetings(c,img,t,w,h,a){
 printPanel(c,w,h,a,(x,y)=>{
  shade(c,-x*.5,-y*.5,x,y,'#283141');
  const n1=step(t,.75,1.61),n2=step(t,1.84,2.75);
  for(let i=0;i<4;i++){
   const Y=(i*.186-.351)*y;
   round(c,-x*.36,Y,x*.72,y*.104,y*.014,'#414e64');
  }
  round(c,-x*.36,(-.351+n1*.186+n2*.186)*y,x*.72,y*.104,y*.014,'#ad878c');
  label(c,n2>.45?'20:20':n1>.45?'19:40':'19:10',0,(-.296+n1*.186+n2*.186)*y,Math.min(x,y)*.126,'#f6e8d9',x*.59);
 });
}
const effects=[messages,due,paper,printer,revision,mail,schedule,tote,mental,meetings];
function draw(c,img,t,item,i,p,a,plate){
 const w=p?900:1600,h=p?1600:900,k=step(t,0,5),z=1.046+.052*k;
 c.save();try{
  c.resetTransform();c.save();
  try{c.translate(w/2+w*(k-.5)*((i%3)-1)*.015,h/2-h*k*.008);c.scale(z,z);c.translate(-w/2,-h/2);c.drawImage(img,0,0,w,h);effects[i](c,img,t,w,h,a,plate)}
  finally{c.restore()}
  const b=step(t,3.47,4.16);
  if(b>0){
   const g=c.createLinearGradient(0,h*.72,0,h);g.addColorStop(0,'transparent');g.addColorStop(1,'#0b0a19ed');c.globalAlpha=b*.84;shade(c,0,h*.72,w,h*.28,g);
   c.globalAlpha=b;c.fillStyle='#f9e7d7';c.shadowColor='#071020';c.shadowBlur=7;c.shadowOffsetY=3;
   c.textAlign='center';c.textBaseline='middle';c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';
   c.fillText(item.caption,w/2,h*.881+7*(1-b),w*.94);
  }
 }finally{c.restore()}
}
export const workIntrusion=shots.flatMap((r,i)=>{
 if(!r)return [];
 const [id,title,caption,desktop,mobile]=r,item={id,title,caption,seconds:5};
 for(const [l,a] of Object.entries({desktop,mobile})){
  const asset=i===2?'exam-stack':null;
  const src=new URL(`../../../assets/private-time/${l}/11-work-intrusion/${id.toLowerCase()}.webp`,import.meta.url).href;
  const drawShot=(c,img,t,plate)=>draw(c,img,Math.max(0,Math.min(t,5)),item,i,l==='mobile',a,plate);
  item[l]=asset?privateTimeLayer(src,new URL(`../../../assets/private-time/${l}/11-work-intrusion/layers/${asset}.webp`,import.meta.url).href,drawShot):{src,paint:drawShot};
 }
 return [item];
});
