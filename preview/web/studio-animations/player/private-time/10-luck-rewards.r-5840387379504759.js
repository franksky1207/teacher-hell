// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-10-01", "洗衣口袋的小錢", "意外多了一點零用錢。", [0.411, 0.454, 0.088, 0.192], [0.402, 0.52, 0.088, -0.168]],
  ["P23-10-02", "發票對中", "咦，居然中了。", [[0.437, 0.327], [0.506, 0.308], [0.679, 0.567], [0.579, 0.615]], [[0.296, 0.342], [0.482, 0.317], [0.784, 0.54], [0.573, 0.59]]],
  ["P23-10-03", "取消的預約", "突然多了一個晚上。", [[0.406, 0.242], [0.568, 0.241], [0.586, 0.685], [0.397, 0.687]], [[0.337, 0.316], [0.621, 0.311], [0.696, 0.611], [0.364, 0.621]]],
  ["P23-10-04", "雨停的空檔", "剛好可以出門了。", [0.622, 0.579, 0.307, 0.32], [0.573, 0.457, 0.339, 0.315]],
  ["P23-10-05", "失物回來了", "還好找回來了。", [0.532, 0.529, 0.247, 0.125, 0.62, 0.585], [0.55, 0.489, 0.293, 0.125, 0.557, 0.592]],
  ["P23-10-06", "免費升級", "今天居然有這種好事。", [[0.309, 0.376], [0.694, 0.367], [0.713, 0.581], [0.299, 0.591]], [[0.19, 0.455], [0.81, 0.421], [0.844, 0.557], [0.204, 0.589]]],
  ["P23-10-07", "等待名額釋出", "終於輪到了。", [[0.447, 0.156], [0.57, 0.165], [0.579, 0.674], [0.443, 0.677]], [[0.352, 0.265], [0.667, 0.269], [0.67, 0.598], [0.36, 0.601]]],
  ["P23-10-08", "抽屜裡的未用禮券", "差點就忘了它。", [0.511, 0.647, 0.312, 0.223, 0.12], [0.538, 0.552, 0.573, 0.214, -0.37]],
  ["P23-10-09", "好消息的來信", "等了這麼久，總算有消息。", [[0.475, 0.327], [0.789, 0.321], [0.792, 0.584], [0.464, 0.601]], [[0.233, 0.335], [0.778, 0.331], [0.797, 0.558], [0.2, 0.56]]],
  ["P23-10-10", "買一送一的意外", "剛好省下一筆。", [[0.578, 0.479], [0.683, 0.474], [0.689, 0.549], [0.574, 0.55]], [[0.716, 0.443], [0.888, 0.437], [0.893, 0.492], [0.713, 0.497]]],
];
const clamp=(x)=>Math.max(0,Math.min(1,x));
const ease=(x)=>{x=clamp(x);return x*x*(3-2*x)};
const s=(t,a,b)=>ease((t-a)/(b-a));
const tau=Math.PI*2;
const hash=(i)=>{const x=Math.sin(i*10.38+.51)*43578.529;return x-Math.floor(x)};
function ell(c,x,y,rx,ry){c.beginPath();c.ellipse(x,y,rx,ry,0,0,tau)}
function light(c,x,y,rx,ry,color,a){
 if(a<=0)return;c.save();c.translate(x,y);c.scale(rx,ry);c.globalCompositeOperation='screen';c.globalAlpha*=a;
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(.2,color);g.addColorStop(1,'transparent');
 ell(c,0,0,1,1);c.fillStyle=g;c.fill();c.restore()
}
function line(c,x,y,X,Y,color,width){c.strokeStyle=color;c.lineWidth=width;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke()}
function match(c,x,y,r,alpha,ink='#fee09d'){
 c.save();c.globalAlpha*=alpha;
 line(c,x-r*.54,y,x-r*.16,y+r*.39,ink,r*.17);line(c,x-r*.16,y+r*.39,x+r*.58,y-r*.44,ink,r*.17);c.restore();
}
function gleam(c,x,y,r,k,ink='#ffe0a7'){
 if(k<=0)return;const alpha=Math.min(.92,k);light(c,x,y,r*.90,r*.47,ink,alpha);
 c.save();c.globalAlpha*=alpha;
 line(c,x-r*.21,y,x+r*.21,y,'#fff1ce',r*.023);
 line(c,x,y-r*.31,x,y+r*.31,'#fff1ce',r*.018);c.restore();
}
function label(c,str,x,y,size,color,max){
 c.font=`600 ${size}px "Noto Sans CJK TC",sans-serif`;c.fillStyle=color;c.textBaseline='middle';c.textAlign='center';
 c.fillText(str,x,y,max);
}
function panel(c,w,h,box,draw){
 c.save();
 if(Array.isArray(box[0])){
   const [A,B,C,D]=box.map(([u,v])=>[u*w,v*h]);
   c.beginPath();c.moveTo(...A);c.lineTo(...B);c.lineTo(...C);c.lineTo(...D);c.closePath();c.clip();
   const x1=((B[0]-A[0])+(C[0]-D[0]))/2,y1=((B[1]-A[1])+(C[1]-D[1]))/2;
   const x2=((D[0]-A[0])+(C[0]-B[0]))/2,y2=((D[1]-A[1])+(C[1]-B[1]))/2;
   const a=Math.hypot(x1,y1),b=Math.hypot(x2,y2),x=(A[0]+B[0]+C[0]+D[0])/4,y=(A[1]+B[1]+C[1]+D[1])/4;
   c.fillStyle='#14242e';c.fillRect(0,0,w,h);
   c.transform(x1/a,y1/a,x2/b,y2/b,x,y);
   try{draw(a,b)}finally{c.restore()}
   return;
 }
 const [u,v,rx,ry,rot]=box,a=rx*w,b=ry*h;c.translate(u*w,v*h);c.rotate(rot);
 c.beginPath();c.roundRect(-a/2,-b/2,a,b,Math.min(a,b)*.065);c.clip();
 try{draw(a,b)}finally{c.restore()}
}
function strip(c,x,y,w,h,color){
 c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,Math.min(w,h)*.18);c.fill()
}
function coin(c,img,t,w,h,[u,v,r,turn]){
 const z=s(t,.53,2.79),disp=s(t,1.07,2.60),a=r*Math.min(w,h),x=u*w,y=v*h;
 c.save();c.translate(x,y);c.rotate(turn);
 const k=Math.sin(Math.PI*z),g=c.createLinearGradient(-a*.39,0,a*.67,0);
 g.addColorStop(0,'transparent');g.addColorStop(.48,'#ffe9bbab');g.addColorStop(1,'transparent');
 ell(c,0,0,a,a*.56);c.clip();c.globalCompositeOperation='screen';c.fillStyle=g;c.globalAlpha=k;
 c.fillRect(a*(disp-1.2),-a,a*.83,a*2);c.restore();
 gleam(c,x+a*.38,y-a*.25,a*.83,Math.sin(Math.PI*s(t,2.12,3.18))*.76);
}
function receipt(c,img,t,w,h,a){
 panel(c,w,h,a,(x,y)=>{
  const k=s(t,.59,1.65),win=s(t,2.25,2.79);
  c.fillStyle='#101e26';c.fillRect(-x/2,-y/2,x,y);
  for(let i=0;i<2;i++){
   const Y=(i-.5)*y*.48;
   strip(c,-x*.37,Y-y*.12,x*.74,y*.31,i===0?'#253746':'#31454d');
   c.save();c.globalAlpha=i===0?1:k;label(c,'407',0,Y+y*.033,Math.min(x,y)*.25,i?'#f5e39b':'#ecddd0',x*.65);c.restore();
  }
  if(win>0){c.globalAlpha=win;match(c,x*.33,y*.35,Math.min(x,y)*.12,win);c.globalAlpha=1}
 });light(c,a[0]*w,a[1]*h,w*.16,h*.15,'#efc47f',Math.sin(Math.PI*s(t,2.21,3.02))*.40);
}
function vacancy(c,img,t,w,h,a){
 panel(c,w,h,a,(x,y)=>{
  c.fillStyle='#19242f';c.fillRect(-x/2,-y/2,x,y);
  const k=s(t,.67,2.07);
  for(let i=0;i<4;i++){
   const u=(-.30+i*.195)*x;
   line(c,u,-y*.32,u,y*.32,'#8b9f9b40',Math.max(1,x*.016));
  }
  for(let j=0;j<3;j++){const yy=(j-1)*y*.22;line(c,-x*.37,yy,x*.37,yy,'#879ea548',Math.max(1,x*.012))}
  c.globalAlpha=1-k;strip(c,-x*.31,-y*.08,x*.63,y*.16,'#b86e61');
  c.globalAlpha=k;strip(c,-x*.31,-y*.08,x*.63,y*.16,'#759f85');
  c.globalAlpha=k;label(c,'空檔',0,0,Math.min(x,y)*.12,'#fff4de',x*.61);c.globalAlpha=1;
 });
}
function weather(c,img,t,w,h,[u,v,rx,ry]){
 const dry=s(t,1.22,3.57),x=u*w,y=v*h;
 c.save();c.globalAlpha=.58*(1-dry);c.beginPath();c.rect(x-rx*w,y-ry*h,rx*w*2,ry*h*2);c.clip();
 for(let i=0;i<68;i++){
  const X=x+(hash(i)-.5)*rx*w*2,Y=y+((hash(i*9+7)+t*(.58+hash(i*7+2)*.8))%1-.5)*ry*h*2;
  line(c,X,Y,X-w*.009,Y+h*.029,'#c6dce0a8',.8+hash(i*4+2)*1.3)
 }
 c.restore();
 light(c,x+rx*w*.35,y-ry*h*.13,w*.34,h*.29,'#f4bb8b',.32*dry);
 const p=s(t,2.43,3.87);
 light(c,x,y+h*.15,rx*w*.71,ry*h*.29,'#e1b687',.54*p)
}
function found(c,img,t,w,h,[u,v,rx,ry,ux,uy]){
 const k=s(t,.46,2.39),x=u*w,y=v*h,z=Math.min(w,h);
 c.save();ell(c,x,y,rx*w,ry*h);c.clip();
 light(c,x+rx*w*(k-.55),y,rx*w*.92,ry*h*.83,'#facb8e',Math.sin(Math.PI*k)*.64);c.restore();
 const a=s(t,2.26,3.04);
 if(a>0){c.save();c.globalAlpha=a*.76;match(c,ux*w,uy*h,z*.031,a,'#7d8b62');c.restore()}
}
function upgrade(c,img,t,w,h,a){
 panel(c,w,h,a,(x,y)=>{
  const k=s(t,1.21,2.4),g=c.createLinearGradient(-x/2,-y/2,x/2,y/2);
  g.addColorStop(0,'#1e322a');g.addColorStop(1,'#122e2b');c.fillStyle=g;c.fillRect(-x/2,-y/2,x,y);
  c.lineWidth=Math.min(x,y)*.023;c.strokeStyle='#bf9651';
  c.strokeRect(-x*.34*k,-y*.30,x*.68*k,y*.60);
  c.globalAlpha=k;label(c,'已升級',0,0,Math.min(x,y)*.25,'#ffdda2',x*.62);c.globalAlpha=1;
 });gleam(c,(Array.isArray(a[0])?a[1][0]:a[0]+a[2]*.29)*w,(Array.isArray(a[0])?a[1][1]:a[1]-a[3]*.24)*h,Math.min(w,h)*.085,Math.sin(Math.PI*s(t,2.32,3.21))*.84)
}
function booking(c,img,t,w,h,a){
 panel(c,w,h,a,(x,y)=>{
  c.fillStyle='#263148';c.fillRect(-x/2,-y/2,x,y);
  for(let i=0;i<4;i++){
   const yy=(i/4-.395)*y,p=s(t,1.40+i*.19,2.42+i*.19);
   strip(c,-x*.35,yy,x*.70,y*.18,'#354159');
   if(i<3){strip(c,-x*.29,yy+y*.046,x*.43,y*.071,'#6f7b81');continue}
   c.globalAlpha=p;strip(c,-x*.35,yy,x*.70,y*.18,'#558575');label(c,'可預約',0,yy+y*.093,Math.min(x,y)*.13,'#fff0d4',x*.59);c.globalAlpha=1;
  }
 });
}
function voucher(c,img,t,w,h,[u,v,rx,ry,rot]){
 const p=s(t,.49,1.62),k=s(t,1.72,2.80),portrait=w<h;
 const points=portrait?[[.307,.542],[.747,.434],[.802,.502],[.354,.592]]:[[.424,.504],[.649,.352],[.675,.497],[.449,.566]];
 const [a,b,f,e]=points.map(([u,v])=>[w*u,h*v]);
 const mix=(a,b,q)=>[a[0]+(b[0]-a[0])*q,a[1]+(b[1]-a[1])*q];
 if(p<1){
  // The envelope seam, the hinge axis, stays on the card; the lip cannot cross the drawer front.
  const d=Math.cos(Math.PI*.5*p),far=mix(b,f,d),near=mix(a,e,d);
  c.save();c.beginPath();c.moveTo(...a);c.lineTo(...b);c.lineTo(...far);c.lineTo(...near);c.closePath();
  const g=c.createLinearGradient(...mix(a,b,.55),...mix(near,far,.55));
  g.addColorStop(0,'#bc9974');g.addColorStop(.43,'#dfbc8c');g.addColorStop(.91,'#c6a077');g.addColorStop(1,'#9c7553');
  c.fillStyle=g;c.fill(); c.restore();
 }
 light(c,w*(portrait?.553:.568),h*(portrait?.509:.484),rx*w*.62,ry*h*.56,'#efbe76',Math.sin(Math.PI*k)*.40);
}
function letter(c,img,t,w,h,a){
 panel(c,w,h,a,(x,y)=>{
  const d=s(t,.77,1.94),r=Math.min(x,y);
  c.fillStyle='#243043';c.fillRect(-x/2,-y/2,x,y);
  const g=c.createLinearGradient(0,-y*.38,0,y*.26);g.addColorStop(0,'#dfc29a');g.addColorStop(1,'#a98671');
  c.fillStyle=g;c.beginPath();c.roundRect(-x*.27,-y*.12,x*.54,y*.33,r*.03);c.fill();
  c.beginPath();c.moveTo(-x*.27,-y*.12);c.lineTo(0,-y*.12+y*.18*(1-d*2));c.lineTo(x*.27,-y*.12);c.closePath();
  c.fillStyle='#f4d8ab';c.fill();
  const paper=s(t,1.86,2.55);c.globalAlpha=paper;strip(c,-x*.23,-y*.115-y*.18*paper,x*.46,y*.28,'#e3dbbb');
  label(c,'已通過',0,-y*.17*paper,Math.min(x,y)*.145,'#3b5949',x*.40);c.globalAlpha=1;
 });
}
function savings(c,img,t,w,h,a){
 panel(c,w,h,a,(x,y)=>{
  const k=s(t,1.14,2.44);
  c.fillStyle='#e4d7b1';c.fillRect(-x/2,-y/2,x,y);
  strip(c,-x*.35,-y*.28,x*.65,y*.107,'#7d8173');
  c.globalAlpha=k;strip(c,-x*.39,-y*.02,x*.77,y*.26,'#77987b');
  label(c,'第二件折抵',0,y*.11,Math.min(x,y)*.15,'#102c2a',x*.69);c.globalAlpha=1;
 }); 
}
const effects=[coin,receipt,vacancy,weather,found,upgrade,booking,voucher,letter,savings];
function frame(c,img,t,r,i,p,a){
 const w=p?900:1600,h=p?1600:900,k=s(t,0,5),wide=1.045+k*(i===0?.072:.045);
 const z=wide+(i===9?.62*s(t,1.16,2.62):0);
 const panelX=i===9?(Array.isArray(a[0])?(a[0][0]+a[2][0])*.5:a[0]):.5;
 const panelY=i===9?(Array.isArray(a[0])?(a[0][1]+a[2][1])*.5:a[1]):.5;
 c.save();try{
  c.resetTransform();c.save();
  try{c.translate(w/2+w*(k-.5)*((i%3)-1)*.016,h/2+k*h*.009);c.scale(z,z);const travel=i===9?s(t,1.16,2.62)*.75:0;c.translate(-w*(.5+(panelX-.5)*travel),-h*(.5+(panelY-.5)*travel));c.drawImage(img,0,0,w,h);effects[i](c,img,t,w,h,a)}
  finally{c.restore()}
  const A=s(t,3.35,4.12);
  if(A>0){
   const g=c.createLinearGradient(0,h*.70,0,h);g.addColorStop(0,'transparent');g.addColorStop(1,'#120e17e7');
   c.globalAlpha=.86*A;c.fillStyle=g;c.fillRect(0,h*.70,w,h*.30);
   c.globalAlpha=A;c.fillStyle='#fff3de';c.shadowColor='#160c1a';c.shadowBlur=7;c.shadowOffsetY=3;
   c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';c.textAlign='center';c.textBaseline='middle';
   c.fillText(r.caption,w*.5,h*.879+6*(1-A),w*.94);
  }
 }finally{c.restore()}
}
export const luckRewards=shots.flatMap((r,i)=>{
 if(!r)return [];
 const [id,title,caption,desktop,mobile]=r,item={id,title,caption,seconds:5};
 for(const [l,a] of Object.entries({desktop,mobile})){
  item[l]={src:new URL(`../../../assets/private-time/${l}/10-luck-rewards/${id.toLowerCase()}.webp`,import.meta.url).href,
    paint(c,img,t){frame(c,img,Math.max(0,Math.min(t,5)),item,i,l==='mobile',a)}};
 }
 return [item];
});
