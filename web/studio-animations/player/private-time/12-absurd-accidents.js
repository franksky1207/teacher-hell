// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-12-01", "紙巾抽出整串", "我只需要一張。", [0.573, 0.526, 0.128, 0.179, 0.352], [0.585, 0.411, 0.174, 0.1, 0.423]],
  ["P23-12-02", "自動販賣機卡住", "現在是怎樣？", [0.602, 0.637, 0.029, 0.028, 0.638, 0.84], [0.506, 0.583, 0.04, 0.023, 0.57, 0.774]],
  ["P23-12-03", "泡沫失控", "好像太多了。", [0.53, 0.678, 0.26, 0.21, 0.822], [0.533, 0.538, 0.223, 0.235, 0.81]],
  ["P23-12-04", "雨傘翻面", "風比我有意見。", [0.527, 0.357, 0.247, 0.228], [0.506, 0.376, 0.318, 0.188]],
  ["P23-12-05", "桌腳一高一低", "到底是哪一腳？", [0.44, 0.42, 0.307, 0.132, 0.401, 0.836], [0.514, 0.441, 0.284, 0.1, 0.441, 0.749]],
  ["P23-12-06", "隔壁的鑽牆聲", "晚上也要施工？", [[0.765, 0.18, 0.113, 0.12], [0.729, 0.62, 0.067]], [[0.654, 0.216, 0.144, 0.118], [0.603, 0.6, 0.077]]],
  ["P23-12-07", "膠帶找不到頭", "它是不是故意的。", [0.486, 0.464, 0.31, 0.279], [0.43, 0.445, 0.245, 0.283]],
  ["P23-12-08", "充電線太短", "就差那一公分。", [0.56, 0.668, 0.913, 0.497, 0.835, 0.589], [0.637, 0.668, 0.173, 0.493, 0.258, 0.551]],
  ["P23-12-09", "遙控器電池沒電", "偏偏是現在。", [0.717, 0.247, 0.293, 0.205, 0.731, 0.349], [0.597, 0.223, 0.485, 0.163, 0.628, 0.381]],
  ["P23-12-10", "風扇吹飛收據", "連帳單都想逃。", [0.59, 0.742, 0.035, 0.016, 0.812, 0.387, 0.327], [0.486, 0.503, 0.054, 0.027, 0.625, 0.339, 0.303]],
];
const unit=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{x=unit(x);return x*x*(3-2*x)};
const t2=(t,a,b)=>smooth((t-a)/(b-a));
const mix=(x,y,a)=>x+(y-x)*a, tau=Math.PI*2;
function r(i){const a=Math.sin(i*13.932+.435)*43210.996;return a-Math.floor(a)}
function oval(c,x,y,a,b){c.beginPath();c.ellipse(x,y,a,b,0,0,tau)}
function glow(c,x,y,a,b,ink,alpha){
 if(alpha<.002)return;c.save();c.translate(x,y);c.scale(a,b);c.globalAlpha*=alpha;c.globalCompositeOperation='screen';
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,ink);g.addColorStop(.20,ink);g.addColorStop(1,'transparent');
 oval(c,0,0,1,1);c.fillStyle=g;c.fill();c.restore();
}
function stroke(c,x,y,ex,ey,s,color){
 c.strokeStyle=color;c.lineWidth=s;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(ex,ey);c.stroke();
}
function card(c,w,h,u,v,rx,ry,img,x,y,angle,alpha=1){
 if(alpha<=0)return;
 const a=rx*Math.min(w,h),b=ry*Math.min(w,h);
 c.save();c.translate(x*w,y*h);c.rotate(angle);c.globalAlpha*=alpha;
 c.beginPath();c.roundRect(-a,-b,a*2,b*2,Math.min(a,b)*.11);c.clip();
 c.drawImage(img,u*w-a,v*h-b,a*2,b*2,-a,-b,a*2,b*2);c.restore()
}
function tissue(c,img,t,w,h,[u,v,r,dx,dy]){
 const k=t2(t,.48,3.25),s=r*Math.min(w,h),L=7,x=u*w,y=v*h;
 c.save();c.translate(x,y);c.shadowColor='#4b33245c';c.shadowBlur=s*.1;
 for(let i=L-1;i>=0;i--){
  const a=unit(k*L-i);if(a<.03)continue;
  const S=s*(.85+.08*i%3),X=dx*w*(i+.5)/L+Math.sin(i+t*4)*s*.061*a,Y=dy*h*(i+a)/L;
  c.save();c.translate(X,Y);c.rotate(.27*Math.sin(i*.76+t*.83)*a);
  const g=c.createLinearGradient(-S*.45,0,S*.45,S*a);
  g.addColorStop(0,'#e6d3b5');g.addColorStop(.26,'#fff7df');g.addColorStop(.50,'#e2d2bb');g.addColorStop(.79,'#fff9e2');g.addColorStop(1,'#d8c6a8');
  c.fillStyle=g;c.beginPath();c.moveTo(-S*.38,-S*a*.50);c.quadraticCurveTo(-S*.48,-S*a*.16,-S*.36,S*a*.45);
  c.quadraticCurveTo(0,S*a*.54,S*.38,S*a*.45);c.quadraticCurveTo(S*.46,S*a*.07,S*.35,-S*a*.43);c.closePath();c.fill();
  c.restore();
 }
 c.restore();
}
function machine(c,img,t,w,h,[u,v,rx,ry,ox,oy]){
 const s=t2(t,.42,1.46),j=t2(t,1.93,3.07);
 const x=u*w,y=v*h;
 c.save();c.globalAlpha=.32;
 oval(c,x,y,rx*Math.min(w,h)*1.40,ry*Math.min(w,h)*1.16);c.fillStyle='#17141d';c.fill();c.restore();
 for(let i=0;i<2;i++){
  const k=t2(t,1.79+i*.45,3.02+i*.44);
  if(k>0)card(c,w,h,u,v,rx,ry,img,mix(u,ox,k)+i*.061*k,mix(v,oy,k)-Math.sin(Math.PI*k)*.069,(k*3.14+i*.65)*k,k);
 }
 glow(c,x,y,rx*w,ry*h,'#e4b171',s*(1-j)*.61);
}
function bubbles(c,img,t,w,h,[u,v,r,xl,xr]){
 const rise=t2(t,.28,3.43),S=r*Math.min(w,h),x=u*w,y=v*h;
 for(let i=0;i<63;i++){
  const q=rnd(i), k=unit(3.53*rise-q*3.13);if(k<=.01)continue;
  const rx=xl+(xr-xl)*rnd(i*3+7),dx=(rx-u)*w*rise,dy=-S*rnd(i*7+8)*1.05*rise+Math.sin(t*2+i)*S*.038;
  const R=S*(.034+.142*rnd(i*2+8))*Math.sqrt(k);
  const X=x+dx,Y=y+dy+rnd(i*9+3)*S*.51;
  const g=c.createRadialGradient(X-R*.28,Y-R*.40,R*.09,X,Y,R);
  g.addColorStop(0,'#fffeecd9');g.addColorStop(.58,'#dbdfd072');g.addColorStop(.88,'#f0dbcf8a');g.addColorStop(1,'#95bab699');
  c.save();c.globalAlpha=.76;oval(c,X,Y,R,R*.92);c.fillStyle=g;c.fill();
  oval(c,X-R*.33,Y-R*.42,R*.13,R*.075);c.fillStyle='#fffef2d9';c.fill();c.restore();
 }
}
const rnd=r;
function umbrella(c,img,t,w,h,[u,v,rx,ry],plate){
 const k=t2(t,.93,1.88),x=u*w,y=v*h;
 if(plate?.complete&&plate.naturalWidth){
  c.save();c.globalAlpha=k;c.drawImage(plate,0,0,w,h);c.restore()
 }else{
  c.save();c.globalAlpha=Math.sin(Math.PI*k)*.70;oval(c,x,y,rx*w,ry*h);c.clip();
  c.drawImage(img,x-rx*w,y-ry*h,rx*w*2,ry*h*2,x-rx*w,y-ry*h+Math.sin(Math.PI*k)*h*.04,rx*w*2,ry*h*2);
  c.restore();
 }
 for(let i=0;i<35;i++){
  const a=t2(t,.52,1.29)*(1-t2(t,2.02,2.62)); if(a<=0)continue;
  const X=((r(i*5+3)+t*(.37+r(i)*.25))%1)*w,Y=(.10+r(i*7+4)*.64)*h;
  c.save();c.globalAlpha=a*.27;stroke(c,X,Y,X+w*.038,Y-h*.017,1.65,'#cbdcd6');c.restore();
 }
}
function table(c,img,t,w,h,[u,v,rx,ry,px,py]){
 const k=t2(t,.35,.63)*(1-t2(t,1.24,1.71)),b=t2(t,2.55,2.78)*(1-t2(t,3.27,3.74)),sh=sq(t*15)*k+sq(t*13)*b;
 const x=u*w,y=v*h,s=Math.min(w,h);
 card(c,w,h,u,v,rx,ry,img,u,v,sh*.018,Math.min(.48,Math.abs(sh)*.92));
 const A=t2(t,1.41,2.10);
 c.save();c.translate(px*w,py*h);c.rotate(.07);
 c.fillStyle='#d3ba8f';c.shadowColor='#1a110aa8';c.shadowBlur=5;c.globalAlpha=A*.94;
 c.fillRect(-s*(.071+.108*(1-A)),-s*.011,s*.118,s*.019);
 c.restore();
}
const sq=Math.sin;
function drills(c,img,t,w,h,[[u,v,rx,ry],[a,b,r]]){
 const pulse=(t2(t,.56,.72)*(1-t2(t,1.92,2.04))+t2(t,3.07,3.27)*(1-t2(t,4.06,4.21)));
 if(pulse<.001)return;
 card(c,w,h,u,v,rx,ry,img,u,v,sq(t*45)*.028*pulse,.8*pulse);
 const R=r*Math.min(w,h),x=a*w,y=b*h;
 c.save();c.globalAlpha=pulse*.61;
 for(let i=0;i<4;i++){
  const Q=((t*7+i/4)%1)*R;
  oval(c,x,y,Q,Q*.28+.1);c.strokeStyle='#d6fff285';c.lineWidth=1.6;c.stroke();
 }
 c.restore();
}
function tape(c,img,t,w,h,[u,v,rx,ry]){
 const x=u*w,y=v*h,a=rx*Math.min(w,h),b=ry*Math.min(w,h),k=t2(t,.49,2.79),twirl=k*6.83;
 c.save();oval(c,x,y,a,b);c.clip();c.translate(x,y);c.scale(1,b/a);c.rotate(twirl);c.scale(1,a/b);
 c.drawImage(img,u*w-a,v*h-b,a*2,b*2,-a,-b,a*2,b*2);c.restore();
 const A=t2(t,2.27,2.95)*(1-t2(t,3.06,3.62));
 if(A>0){
  const g=c.createLinearGradient(x+a*.16,y-b*.56,x+a*.74,y-b*.82);
  g.addColorStop(0,'#e5c48344');g.addColorStop(.51,'#fef4cf9a');g.addColorStop(1,'#e8bb7666');
  c.save();c.globalAlpha=A;c.beginPath();c.moveTo(x+a*.22,y-b*.73);c.quadraticCurveTo(x+a*.62,y-b*1.13,x+a*.9,y-b*1.16);
  c.lineTo(x+a*.96,y-b*.94);c.quadraticCurveTo(x+a*.40,y-b*.86,x+a*.28,y-b*.51);c.fillStyle=g;c.fill();c.restore();
 }
}
function cable(c,img,t,w,h,[u,v,ax,ay,bx,by]){
 const z=t2(t,.54,1.79),j=t2(t,2.22,2.74),s=Math.min(w,h);
 c.save();
 const X=u*w,Y=v*h;
 const x=((ax+(bx-ax)*j)*w),y=((ay+(by-ay)*j)*h);
 c.beginPath();c.moveTo(X,Y);c.bezierCurveTo(X+s*.14,Y+s*(.20-z*.24),x+s*.11,y+s*.10,x,y);
 c.lineWidth=s*.013;c.strokeStyle='#473647';c.stroke();c.lineWidth=s*.008;c.strokeStyle='#e4d9c8';c.stroke();
 c.translate(x,y);c.rotate(j*.48);c.fillStyle='#2b2740';c.fillRect(-s*.016,-s*.009,s*.032,s*.018);
 c.fillStyle='#9eabbd';c.fillRect(-s*.012,-s*.015,s*.024,s*.015);
 c.restore();
 glow(c,X,Y,s*.27,s*.24,'#b0dfb3',z*(1-j)*.80);
}
function remote(c,img,t,w,h,[u,v,rx,ry,ledX,ledY]){
 const k=t2(t,.52,1.1),j=t2(t,2.14,2.95);
 const x=u*w,y=v*h,s=Math.min(w,h);
 c.save();
 c.font=`600 ${s*.026}px "Noto Sans CJK TC",sans-serif`;c.textAlign='center';c.textBaseline='middle';
 c.globalAlpha=k*.88;c.fillStyle='#151e33cc';c.fillRect(x-rx*w*.49,y-ry*h*.4,rx*w*.98,ry*h*.85);
 c.fillStyle='#d2d9da';c.fillText('音量  07',x,y,rx*w*.82);
 c.restore();
 glow(c,ledX*w,ledY*h,s*.073,s*.054,'#e7685f',(Math.sin(t*17)**4)*j*(1-t2(t,3.12,3.41))*.90);
}
function fan(c,img,t,w,h,[u,v,rx,ry,fanX,fanY,fanR]){
 const k=t2(t,.49,2.73),a=Math.sin(Math.PI*k),s=Math.min(w,h);
 const xx=mix(u,fanX,k)+.10*Math.sin(k*15)*a,yy=mix(v,fanY,k)-.14*a;
 card(c,w,h,u,v,rx,ry,img,xx,yy,k*6.2+(2.6*Math.sin(k*9)*a),t2(t,.43,.70));
 c.save();c.translate(fanX*w,fanY*h);c.rotate(t*3.1);
 for(let i=0;i<3;i++){
  c.rotate(tau/3);glow(c,fanR*s*.4,0,fanR*s*.49,fanR*s*.20,'#afabc8',.19);
 }
 c.restore()
}
const effects=[tissue,machine,bubbles,umbrella,table,drills,tape,cable,remote,fan];
function draw(c,img,t,item,i,p,a,plate){
 const w=p?900:1600,h=p?1600:900,k=t2(t,0,5),z=1.043+.041*k;
 c.save();try{
  c.resetTransform();c.save();
  try{
   const j=i===3?.009*Math.sin(t*11)*Math.sin(Math.PI*t2(t,.41,2.35)):0;
   c.translate(w/2+w*((i%3-1)*.013*k+j),h/2+h*j);c.scale(z,z);c.translate(-w/2,-h/2);
   c.drawImage(img,0,0,w,h);effects[i](c,img,t,w,h,a,plate)
  }finally{c.restore()}
  const A=t2(t,3.36,4.15);
  if(A>0){
   const g=c.createLinearGradient(0,h*.72,0,h);g.addColorStop(0,'transparent');g.addColorStop(1,'#171127ef');
   c.globalAlpha=A*.84;c.fillStyle=g;c.fillRect(0,h*.72,w,h*.28);
   c.globalAlpha=A;c.fillStyle='#fff0d8';c.shadowColor='#170c17';c.shadowBlur=7;c.shadowOffsetY=3;
   c.textAlign='center';c.textBaseline='middle';c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';
   c.fillText(item.caption,w/2,h*.878+7*(1-A),w*.94);
  }
 }finally{c.restore()}
}
export const absurdAccidents=shots.flatMap((r,i)=>{
 if(!r)return [];
 const [id,title,caption,desktop,mobile]=r,item={id,title,caption,seconds:5};
 for(const [l,a] of Object.entries({desktop,mobile})){
  let photo=null;
  const ensure=()=>{
   if(i===3&&typeof Image!=='undefined'&&!photo){
     photo=new Image;photo.src=new URL(`../../../assets/private-time/${l}/12-absurd-accidents/layers/inverted-umbrella.webp`,import.meta.url).href;
   }
   return photo;
  };
  item[l]={
   src:new URL(`../../../assets/private-time/${l}/12-absurd-accidents/${id.toLowerCase()}.webp`,import.meta.url).href,
   prepare:async()=>{await ensure()?.decode()},
   paint(c,img,t){draw(c,img,Math.max(0,Math.min(t,5)),item,i,l==='mobile',a,ensure())}
  };
 }
 return [item];
});
