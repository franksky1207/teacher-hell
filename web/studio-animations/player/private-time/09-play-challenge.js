// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-09-01", "夾娃娃的最後一秒", "這次居然沒鬆手。", [[0.501, 0.624, 0.175, 0.144], 0.26, 0.21, 0.56, 0.813], [[0.495, 0.53, 0.204, 0.164], 0.28, 0.21, 0.287, 0.836]],
  ["P23-09-02", "扭蛋的未知色", "偏偏是最想要的那款。", [[[0, 0.42, 0.184], [0.18, 0.54, 0.265], [0.34, 0.44, 0.358], [0.49, 0.525, 0.451], [0.67, 0.456, 0.53], [0.82, 0.47, 0.647], [1, 0.441, 0.77]], 0.031, 0.454, 0.753], [[[0, 0.656, 0.148], [0.15, 0.729, 0.238], [0.34, 0.426, 0.321], [0.53, 0.69, 0.402], [0.7, 0.469, 0.493], [0.85, 0.566, 0.567], [1, 0.525, 0.705]], 0.044, 0.56, 0.708]],
  ["P23-09-03", "保齡球全倒", "今天這球，漂亮。", [0.366, 0.642, 0.499, 0.466, 0.102], [0.312, 0.568, 0.546, 0.413, 0.108]],
  ["P23-09-04", "飛鏢正中紅心", "終於不是差一點。", [0.682, 0.402, 0.231, 0.24, 0.65], [0.598, 0.345, 0.215, 0.19, 0.76]],
  ["P23-09-05", "撞球擦袋而入", "這角度也進得去。", [0.4196, 0.7614, 0.6262, 0.5782, 0.825, 0.471, 0.028], [0.2343, 0.6071, 0.626, 0.4143, 0.871, 0.356, 0.044]],
  ["P23-09-06", "彈珠檯最後一球", "還以為沒救了。", [[[0, 0.72, 0.89], [0.12, 0.72, 0.55], [0.27, 0.41, 0.33], [0.41, 0.54, 0.49], [0.55, 0.34, 0.56], [0.67, 0.52, 0.638], [0.81, 0.7, 0.516], [1, 0.56, 0.255]], 0.015, 0.408, 0.181], [[[0, 0.78, 0.778], [0.12, 0.812, 0.528], [0.27, 0.42, 0.31], [0.41, 0.61, 0.45], [0.55, 0.33, 0.498], [0.67, 0.51, 0.595], [0.81, 0.72, 0.476], [1, 0.56, 0.27]], 0.024, 0.571, 0.155]],
  ["P23-09-07", "籃球機壓秒", "最後一球，算數！", [0.504, 0.285, 0.062, 0.76, 0.875], [0.5, 0.276, 0.068, 0.72, 0.84]],
  ["P23-09-08", "遊樂園的急墜", "心臟差點留在上面。", [0.466, 0.597], [0.511, 0.588]],
  ["P23-09-09", "密室的最後機關", "原來答案就在這裡。", [0.674, 0.461, 0.236, 0.66, 0.669], [0.639, 0.484, 0.25, 0.621, 0.693]],
  ["P23-09-10", "投環剛好套中", "這也能中？", [0.481, 0.597, 0.137, 0.752, 0.859], [0.515, 0.586, 0.173, 0.237, 0.831]],
];
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const smooth=x=>{x=clamp(x);return x*x*(3-2*x)};
const step=(t,a,b)=>smooth((t-a)/(b-a));
const mix=(a,b,k)=>a+(b-a)*k;
const tau=Math.PI*2;
function ellipse(c,x,y,rx,ry){c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau)}
function light(c,x,y,rx,ry,ink,alpha=1){
 if(alpha<=0)return;c.save();c.translate(x,y);c.scale(rx,ry);c.globalCompositeOperation='screen';c.globalAlpha*=alpha;
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,ink);g.addColorStop(.22,ink);g.addColorStop(1,'transparent');
 c.fillStyle=g;ellipse(c,0,0,1,1);c.fill();c.restore();
}
function stroke(c,x,y,x2,y2,thickness,color){
 c.strokeStyle=color;c.lineWidth=thickness;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.stroke();
}
function moveArt(c,img,w,h,spec,x,y,z=1,rot=0,alpha=1){
 const [u,v,rx,ry]=spec,a=Math.min(w,h)*rx,b=Math.min(w,h)*ry;
 c.save();c.translate(x*w,y*h);c.rotate(rot);c.scale(z,z);c.globalAlpha*=alpha;
 ellipse(c,0,0,a,b);c.clip();c.drawImage(img,u*w-a,v*h-b,a*2,b*2,-a,-b,a*2,b*2);c.restore();
}
let maskCanvas;
function sampleCover(c,img,w,h,u,v,rx,ry,dx,dy,alpha){
 if(alpha<=0)return;const a=Math.ceil(rx*Math.min(w,h)),b=Math.ceil(ry*Math.min(w,h));
 maskCanvas??=typeof OffscreenCanvas==='function'?new OffscreenCanvas(1,1):document.createElement('canvas'); maskCanvas.width=a*2;maskCanvas.height=b*2;
 const m=maskCanvas.getContext('2d');
 m.drawImage(img,(u+dx)*w-a,(v+dy)*h-b,a*2,b*2,0,0,a*2,b*2);
 m.globalCompositeOperation='destination-in';
 m.save();m.translate(a,b);m.scale(a,b);const g=m.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,'#000');g.addColorStop(.77,'#000');g.addColorStop(1,'transparent');m.fillStyle=g;m.fillRect(-1,-1,2,2);m.restore();
 c.save();c.globalAlpha=alpha;c.drawImage(maskCanvas,u*w-a,v*h-b);c.restore();
}
function ball(c,x,y,r,colors){
 const g=c.createRadialGradient(x-r*.29,y-r*.43,r*.03,x,y,r);
 for(const [i,color] of colors.entries())g.addColorStop([0,.28,.69,1][i],color);
 c.fillStyle=g;ellipse(c,x,y,r,r);c.fill();
 const shade=c.createRadialGradient(x+r*.28,y+r*.54,r*.04,x,y,r);
 shade.addColorStop(0,'transparent');shade.addColorStop(1,'#291a241f');ellipse(c,x,y,r,r);c.fillStyle=shade;c.fill();
}
function path(t,points){
 if(t<=points[0][0])return [points[0][1],points[0][2]];
 for(let i=1;i<points.length;i++)if(t<=points[i][0]){
  const [a,x,y]=points[i-1],[b,X,Y]=points[i],k=(t-a)/(b-a);
  return [mix(x,X,k),mix(y,Y,k)];
 }
 return points.at(-1).slice(1);
}
function arcadeRing(c,x,y,s,alpha,ink='#ffbc75'){
 if(alpha<=0)return;
 for(let j=0;j<14;j++){
  const phi=j/14*tau;light(c,x+Math.cos(phi)*s,y+Math.sin(phi)*s,8,7,ink,Math.min(.8,alpha));
 }
}
function claw(c,img,t,w,h,[star,peakX,peakY,chuteX,chuteY],plate){
 const [u,v,rx]=star,s=rx*Math.min(w,h),seek=step(t,.21,1.28),down=step(t,.84,1.80),grab=step(t,1.75,2.09);
 const lift=step(t,2.17,2.70),slide=step(t,2.67,3.33),fall=step(t,3.30,3.95);
 const x=mix(mix(peakX,u,seek),chuteX,slide),y=mix(mix(peakY,v-s*.76/h,down),peakY,lift);
 const X=x*w,Y=y*h;
 const ok=plate?.complete&&plate.naturalWidth;
 if(ok){c.drawImage(plate,0,0,w,h);
   if(fall<.99){ const u1=mix(u,x,grab),v1=mix(v,mix(y+s*.80/h,chuteY,fall),grab);
   moveArt(c,img,w,h,star,u1,v1,1-.36*fall,.12*Math.sin((lift+fall)*7)*grab,1); }
 }
 c.save();stroke(c,X,0,X,Y-s*.20,s*.057,'#261b32');stroke(c,X-s*.022,0,X-s*.022,Y-s*.21,s*.016,'#efe9d0b0');
 const g=c.createLinearGradient(X-s*.2,Y,X+s*.2,Y);g.addColorStop(0,'#3e3652');g.addColorStop(.47,'#f0d5bf');g.addColorStop(.74,'#8e8aa7');g.addColorStop(1,'#372847');
 c.fillStyle=g;ellipse(c,X,Y-s*.16,s*.20,s*.12);c.fill();
 for(const n of [-1,1]){
  const spread=s*(.62-.28*grab+.34*step(t,3.24,3.51));
  c.beginPath();c.moveTo(X+s*.14*n,Y-s*.10);c.quadraticCurveTo(X+n*spread,Y+s*.22,X+n*spread*.61,Y+s*.71);
  c.strokeStyle='#312641';c.lineWidth=s*.12;c.stroke();
  c.strokeStyle='#bdb4c6';c.lineWidth=s*.056;c.stroke();
 }
 c.restore();
 if(!ok&&grab>0&&fall<.99)moveArt(c,img,w,h,star,x,mix(y+s*.8/h,chuteY,fall),1.02-.35*fall,.2*Math.sin(lift+fall*12),grab);
 light(c,chuteX*w,chuteY*h,s*1.3,s*.7,'#eea851',.75*Math.sin(Math.PI*step(t,3.45,4.6)));
}
function capsule(c,img,t,w,h,[pts,r,u,v],plate){
 const k=step(t,.1,2.03),[x,y]=path(k,pts),s=r*Math.min(w,h);
 c.save();c.translate(x*w,y*h);c.rotate(k*17);c.globalAlpha=step(t,.2,.45)*(1-step(t,1.94,2.23));
 ball(c,0,0,s,['#fff8f3','#f98ee6','#b037c5','#492372']);
 c.beginPath();c.ellipse(0,0,s,s*.19,0,0,tau);c.strokeStyle='#674575bb';c.lineWidth=s*.095;c.stroke();
 c.restore();
 const b=step(t,2.31,4.04);
 if(plate?.complete&&plate.naturalWidth){
  const p=step(t,1.98,2.38);c.save();c.globalAlpha=p;
  c.drawImage(plate,0,0,w,h);c.restore();
 }
 light(c,u*w,v*h,s*2.8,s*1.5,'#8ae3ff',Math.sin(Math.PI*b)*.84);
 for(let i=0;i<6;i++){
  const f=2.58+i*.108,z=step(t,f,f+.43),a=i*.91;
  light(c,u*w+Math.cos(a)*s*(1+z),v*h+Math.sin(a)*s*(1+z),11,10,'#f4bbf0',Math.sin(Math.PI*z)*.72);
 }
}
function bowling(c,img,t,w,h,[x0,y0,x1,y1,r],plate){
 const k=step(t,.30,2.40),s=r*Math.min(w,h),X=mix(x0,x1,k)*w,Y=mix(y0,y1,k)*h;
 const ok=plate?.complete&&plate.naturalWidth;
 if(ok){
  c.save();c.globalAlpha=step(t,2.27,2.63);c.drawImage(plate,0,0,w,h);c.restore();
  if(k<1){
   const R=s*(1-k*.77);
   sampleCover(c,img,w,h,x0,y0,r*1.20,r*1.14,-.072,.082,step(k,.019,.16));
   c.save();c.fillStyle='#0b101755';ellipse(c,X,Y+R*.84,R*1.22,R*.28);c.fill();c.restore();
   moveArt(c,img,w,h,[x0,y0,r*.84,r*.82],X/w,Y/h,1-k*.77,k*5.25,step(k,.017,.18));
  }
 }else if(k<1){
  const R=s*(1-k*.77);c.save();c.globalAlpha=step(t,.32,.55);
  c.fillStyle='#0b101755';ellipse(c,X,Y+R*.87,R*1.41,R*.34);c.fill();
  ball(c,X,Y,R,['#f6acd9','#bc307f','#451a60','#191023']);c.restore();
 }
 const j=step(t,2.30,2.93);
 light(c,x1*w,y1*h,s*3.7,s*1.5,'#ffe0ad',Math.sin(Math.PI*j)*.72);
}
function dart(c,img,t,w,h,[u,v,r,fromX,fromY]){
 const X=u*w,Y=v*h,s=r*Math.min(w,h),j=step(t,1.21,1.74),flash=step(t,1.70,2.10);
 const x=mix(fromX*w,X,j),y=mix(fromY*h,Y,j);
 const dx=(fromX-u)*w,dy=(fromY-v)*h,a=Math.atan2(dy,dx);
 if(t>1.12){
  c.save();c.translate(x,y);c.rotate(a+Math.sin((t-1.70)*37)*.11*(1-step(t,1.70,2.16)));
  stroke(c,0,0,s*.93,0,s*.036,'#f4ddb2');
  stroke(c,s*.17,s*.013,s*.50,s*.013,s*.069,'#44374f');
  c.beginPath();c.moveTo(s*.64,0);c.lineTo(s*.86,-s*.109);c.lineTo(s*1.05,0);c.lineTo(s*.78,s*.11);c.closePath();c.fillStyle='#bb4d63';c.fill();c.restore();
 }
 const ring=step(t,1.77,2.87);
 arcadeRing(c,X,Y,s*.91,Math.min(.61,ring)*(.68+.22*Math.sin(t*5)**2),'#eda07d');
 light(c,X,Y,s*.24,s*.24,'#ffd29d',Math.sin(Math.PI*flash)*.78);
}
function pool(c,img,t,w,h,[u,v,tx,ty,px,py,r]){
 const R=r*Math.min(w,h),impact=step(t,1.27,1.60),k=step(t,.51,1.44),f=step(t,1.45,2.92);
 const gone=step(t,.48,.73);
 sampleCover(c,img,w,h,u,v,r*1.73,r*1.75,.166,.021,gone);
 sampleCover(c,img,w,h,tx,ty,r*1.76,r*1.67,-.158,.026,step(t,1.42,1.65));
 c.save();c.globalAlpha=gone;
 const bx=mix(u,tx,k*.90),by=mix(v,ty,k*.90);
 moveArt(c,img,w,h,[u,v,r*1.29,r*1.23],bx,by,1,0);
 if(f<1){
  const x=mix(tx,px,f),y=mix(ty,py,f),b=1-.58*step(t,2.60,2.92);
  moveArt(c,img,w,h,[tx,ty,r*.97,r*1.07],x,y,b,0);
 }
 c.restore();
 light(c,px*w,py*h,R*3,R*2.3,'#ffc072',Math.sin(Math.PI*step(t,2.73,3.62))*.65);
}
function pinball(c,img,t,w,h,[pts,r,u,v]){
 const k=step(t,.36,3.21),[x,y]=path(k,pts),R=r*Math.min(w,h);
 if(k<1){c.save();c.globalAlpha=step(t,.28,.51);ball(c,x*w,y*h,R,['#fff3de','#d4f4ff','#718a9d','#303b56']);c.restore()}
 pts.slice(1,-1).forEach(([p,X,Y])=>{const a=clamp(1-Math.abs(k-p)*14);light(c,X*w,Y*h,R*6,R*4.4,'#fba1dd',a)});
 const a=step(t,3.18,3.61);
 light(c,u*w,v*h,w*.11,h*.07,'#ffca86',a*.70);
}
function basket(c,img,t,w,h,[u,v,r,sx,sy]){
 const k=step(t,.53,2.34),R=r*Math.min(w,h);
 const px=(w<h?.503:.437)*w,py=(w<h?.128:.141)*h;
 const seconds=t<2.32?'01':'00';
 c.save();c.globalAlpha=step(t,.15,.51);c.font=(w<h?'700 37px':'700 32px')+' monospace';c.textAlign='center';c.textBaseline='middle';
 c.fillStyle='#180d18';c.fillRect(px-w*.032,py-h*.022,w*.064,h*.044);c.fillStyle=t<2.32?'#ffc076':'#d4f1a6';c.shadowColor=c.fillStyle;c.shadowBlur=5;c.fillText(seconds,px,py,h*.061);c.restore();
 const x=mix(sx,u,k)*w,y=(mix(sy,v,k)-Math.sin(Math.PI*k)*.24)*h;
 if(k<1){
  c.save();c.globalAlpha=step(t,.49,.74);
  ball(c,x,y,R,['#ffdeaa','#df8d40','#a55c27','#512d26']);
  c.translate(x,y);c.rotate(t*4.7);c.beginPath();c.ellipse(0,0,R*.4,R*.98,0,0,tau);c.strokeStyle='#482b24';c.lineWidth=R*.07;c.stroke();
  stroke(c,-R*.9,0,R*.9,0,R*.062,'#482b24');c.restore();
 }
 light(c,u*w,v*h,R*3,R*2.2,'#c4f1a9',Math.sin(Math.PI*step(t,2.19,3.25))*.90);
}
function downhill(c,img,t,w,h,[u,v]){
 const k=step(t,1.21,2.75);
 if(k>0&&k<1){
  c.save();c.globalAlpha=Math.sin(k*Math.PI)*.34;
  for(let i=0;i<11;i++){
   const phi=(i*.654+t*.025)%tau,x=Math.cos(phi)*w,y=Math.sin(phi)*h;
   stroke(c,u*w+x*.25,v*h+y*.25,u*w+x*(.29+k*.11),v*h+y*(.29+k*.11),1.25,'#ffe1b8');}
  c.restore();
 }
}
function lock(c,img,t,w,h,[u,v,r,ix,iy],plate){
 const R=r*Math.min(w,h),a=step(t,.43,2.76);
 if(plate?.complete&&plate.naturalWidth){
  const p=step(t,2.58,3.06);c.save();c.globalAlpha=p;c.drawImage(plate,0,0,w,h);c.restore();
 }
 for(let i=0;i<3;i++){
  const rt=step(t,.49+i*.39,1.68+i*.43), rr=R*(.47+i*.22);
  c.save();c.globalAlpha=step(t,.32,.64)*(.55-rt*.15)*(1-step(t,2.58,3.05));
  for(let n=0;n<9;n++){
   const theta=n*tau/9+rt*(i%2?-1.08:1.27)+i;
   const x=u*w+rr*Math.cos(theta),y=v*h+rr*Math.sin(theta);
   stroke(c,x,y,x+R*.05*Math.cos(theta),y+R*.05*Math.sin(theta),R*.023,'#e9b272');
  }
  c.restore();
 }
 light(c,ix*w,iy*h,R*.84,R*.63,'#a7e5ad',step(t,2.78,3.32)*(.55+.13*Math.sin(t*4)));
 light(c,u*w,v*h,R*1.4,R*1.17,'#e7aa55',Math.sin(Math.PI*a)*.40);
}
function toss(c,img,t,w,h,[u,v,r,fx,fy]){
 const k=step(t,.48,2.25),bounce=t<2.25?0:(Math.abs(Math.sin((t-2.25)*10))*Math.max(0,1-(t-2.25)*1.45))*.058;
 const x=mix(fx,u,k)*w,y=(mix(fy,v,k)-Math.sin(Math.PI*k)*.18-bounce)*h,s=r*Math.min(w,h);
 c.save();c.translate(x,y);c.rotate((1-k)*3.77+bounce);c.globalAlpha=step(t,.39,.62);
 const g=c.createLinearGradient(-s,0,s,s*.36);g.addColorStop(0,'#794449');g.addColorStop(.4,'#ff906b');g.addColorStop(.7,'#d95e40');g.addColorStop(1,'#733746');
 ellipse(c,0,0,s,s*(.27+.37*(1-k)));c.strokeStyle=g;c.lineWidth=s*.18;c.stroke();
 c.restore();light(c,u*w,v*h,s*2.2,s*1.68,'#ffe09d',Math.sin(Math.PI*step(t,2.70,3.72))*.60);
}
const effects=[claw,capsule,bowling,dart,pool,pinball,basket,downhill,lock,toss];
const startCaption=[3.71,3.69,3.53,3.53,3.51,3.59,3.49,3.71,3.58,3.66];
function frame(c,img,t,item,i,p,a,plate){
 const w=p?900:1600,h=p?1600:900,k=step(t,0,5);
 const dive=i===7?step(t,1.16,3.06):0, z=1.045+.055*k+.38*dive;
 const dx=((i%3)-1)*w*.019*(k-.5),dy=h*(.008*k-(dive*.12));
 c.save();
 try{
  c.resetTransform();c.save();
  try{c.translate(w/2+dx,h/2+dy);c.scale(z,z);c.translate(-w/2,-h/2);c.drawImage(img,0,0,w,h);effects[i](c,img,t,w,h,a,plate);}
  finally{c.restore()}
  const b=step(t,startCaption[i],4.18);
  if(b>0){
   const grad=c.createLinearGradient(0,h*.70,0,h);grad.addColorStop(0,'transparent');grad.addColorStop(1,'#0d071be5');
   c.fillStyle=grad;c.globalAlpha=b*.85;c.fillRect(0,h*.70,w,h*.30);
   c.globalAlpha=b;c.fillStyle='#fff0da';c.shadowColor='#160822';c.shadowBlur=8;c.shadowOffsetY=3;
   c.textAlign='center';c.textBaseline='middle';c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';
   c.fillText(item.caption,w/2,h*.880+7*(1-b),w*.93);
  }
 }finally{c.restore()}
}
export const playChallenge=shots.flatMap((r,i)=>{
 if(!r)return [];
 const [id,title,caption,desktop,mobile]=r,item={id,title,caption,seconds:5};
 for(const [l,a] of Object.entries({desktop,mobile})){
  let plate=null;
  const asset=({0:'claw-clean',1:'capsule-reward',2:'strike-end',8:'lock-open'})[i]??null;
  const ensure=()=>{
   if(asset&&typeof Image!=='undefined'&&!plate){
     plate=new Image;plate.src=new URL(`../../../assets/private-time/${l}/09-play-challenge/layers/${asset}.webp`,import.meta.url).href;
   }
   return plate;
  };
  item[l]={prepare:async()=>{await ensure()?.decode()},src:new URL(`../../../assets/private-time/${l}/09-play-challenge/${id.toLowerCase()}.webp`,import.meta.url).href,
  paint(c,img,t){frame(c,img,clamp(t,0,5),item,i,l==='mobile',a,ensure())}};
 }
 return [item];
});
