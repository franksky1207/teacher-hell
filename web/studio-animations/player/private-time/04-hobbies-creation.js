// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-04-01", "模型最後一塊", "總算拼完了。", [0.151, 0.671, 0.038, [0.65, 0.735, 0.87, null, null, 0.728, 0.714, 0.58]], [0.351, 0.461, 0.055, [0.688, 0.77, 1.0, null, null, 0.729, 0.8, 0.55]]],
  ["P23-04-02", "水彩開花", "這個顏色真好看。", [0.485, 0.656, 0.28, 0], [0.453, 0.583, 0.244, 0]],
  ["P23-04-03", "底片顯影", "原來拍得不錯。", [0.452, 0.66, 0.27, [0.258, 0.7, 0.455, 0.612, 0.683, 0.646, 0.5, 0.871]], [0.478, 0.678, 0.238, [0.035, 0.689, 0.288, 0.567, 0.884, 0.632, 0.676, 0.792]]],
  ["P23-04-04", "陽台小苗", "長得比想像中好。", [0.57, 0.375, 0.152, [0.324, 0.386, 0.564, 0.414]], [0.559, 0.386, 0.13, [0.39, 0.442, 0.639, 0.389]]],
  ["P23-04-05", "陶土轉盤", "有一點自己的樣子。", [0.5, 0.583, 0.248, 0], [0.503, 0.527, 0.269, 0]],
  ["P23-04-06", "積木小屋", "小小一間，也算完成。", [0.592, 0.336, 0.031, [0.64, 0.858, 0.67, 0.596, 0.579, 0.728, 0.846, 0.75]], [0.702, 0.501, 0.047, [0.476, 0.811, 0.63, 0.718, 0.619, 0.378, 0.807, 0.81]]],
  ["P23-04-07", "鋼筆試色", "這瓶墨水很耐看。", [0.464, 0.618, 0.23, -0.025], [0.53, 0.677, 0.265, -0.11]],
  ["P23-04-08", "拼圖最後一角", "差一塊，差了整晚。", [0.626, 0.826, 0.061, [0.704, 0.92, 0.56, null, null, 0.771, 0.925, 0.93]], [0.588, 0.809, 0.078, [0.652, 0.884, 0.62, null, null, 0.75, 0.913, 0.83]]],
  ["P23-04-09", "小盆景修整", "少一點，反而更好。", [0.726, 0.206, 0.182, [0.485, 0.782, 0.752, 0.139, 0.56]], [0.685, 0.47, 0.218, [0.524, 0.672, 0.749, 0.403, 0.46]]],
  ["P23-04-10", "聲音採樣", "原來這也能成為音樂。", [0.487, 0.562, 0.164, [0.445, 0.549, 0.088, 0.122]], [0.466, 0.52, 0.217, [0.357, 0.521, 0.246, 0.144]]],
];
const ease=(v)=>{v=Math.max(0,Math.min(1,v));return v*v*(3-2*v)};
const segment=(t,a,b)=>ease((t-a)/(b-a));
const noise=i=>{const p=Math.sin(i*71.99+7.9)*34167.947;return p-Math.floor(p)};
const pi2=Math.PI*2;
let darkroomPrint;
export const darkroomPrintReady=typeof Image==='function' ? (() => {
 const photo=new Image();
 photo.src=new URL('../../../assets/private-time/desktop/04-hobbies-creation/layers/darkroom-print.webp',import.meta.url).href;
 return photo.decode().then(()=>{
   const filtered=typeof OffscreenCanvas==='function'?new OffscreenCanvas(photo.width,photo.height):document.createElement('canvas');
   filtered.width=photo.width;filtered.height=photo.height;
   const ink=filtered.getContext('2d');
   ink.filter='sepia(.3) contrast(.90) brightness(.88)';ink.drawImage(photo,0,0);
   darkroomPrint=filtered;return true;
 },()=>false);
})() : Promise.resolve(false);
function resolved(c,t){c.fillStyle=t}
function shape(c,x,y,w,h,k){if(w<=0||h<=0)return;c.beginPath();c.ellipse(x,y,w,h,0,0,pi2);if(k){resolved(c,k);c.fill()}}
function light(c,x,y,r,col,a=1){if(r<=0||a<=0)return;c.save();c.globalAlpha*=a;c.globalCompositeOperation='screen';const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,col);g.addColorStop(1,'transparent');shape(c,x,y,r,r,g);c.restore();}
function stroke(c,pts,w,color){if(pts.length<2)return;c.strokeStyle=color;c.lineCap='round';c.lineJoin='round';c.lineWidth=w;c.beginPath();c.moveTo(...pts[0]);for(const xy of pts.slice(1))c.lineTo(...xy);c.stroke()}
function box(c,x,y,w,h,color){resolved(c,color);c.fillRect(x,y,w,h)}
function sample(c,im,x,y,w,h,X,Y,W,H,alpha=1){
  if(Math.min(w,h,W,H)<=0)return;
  c.save();c.globalAlpha*=alpha;c.drawImage(im,x,y,w,h,X,Y,W,H);c.restore();
}
function cropPatch(c,im,q,r,[x,y],[X,Y],amount,rot=0){
  if(amount<=0)return;
  c.save();c.translate(X,Y);c.rotate(rot);
  shape(c,0,0,r,q);c.clip();
  sample(c,im,x-r,y-q,r*2,q*2,-r,-q,r*2,q*2,amount);
  c.restore();
}
function fitPart(c,im,t,w,h,[x,y,r,d]){
  const [sx,sy,ratio]=d;const X=sx*w,Y=sy*h;
  const a=segment(t,.66,2.26),ring=segment(t,2.17,2.37)*(1-segment(t,2.40,3.19));
  const xx=X+(x-X)*a,yy=Y+(y-Y)*a-20*Math.sin(Math.PI*a);
  if(a>0){
    const [,,,,,cleanX,cleanY,targetScale]=d;
    cropPatch(c,im,r*ratio,r,[cleanX?w*cleanX:X+r*2.5,cleanY?h*cleanY:Y+r*.13],[X,Y],segment(t,.68,.87));
    const scale=1-(1-(targetScale??1))*a;
    if(scale===1)cropPatch(c,im,r*ratio,r,[X,Y],[xx,yy],.98,Math.sin(Math.PI*a)*.14);
    else{c.save();c.translate(xx,yy);c.scale(scale,scale);cropPatch(c,im,r*ratio,r,[X,Y],[0,0],.98,Math.sin(Math.PI*a)*.14);c.restore();}
    light(c,xx,yy,r*2,'#d7853d',a*(1-a)*.40);
  }
  light(c,x,y,r*5,'#ffd39f',ring*.68);
}
function watercolor(c,im,t,w,h,[x,y,r,d]){
  const k=segment(t,.30,3.34);
  if(k<.005)return;
  c.save();
  try{
   c.globalCompositeOperation='multiply';
   for(let pass=0;pass<2;pass++){
    const direction=pass?-1:1, originX=x-direction*r*.49*(1-.61*k),originY=y+direction*r*.09;
    for(let j=0;j<24;j++){
     const theta=pi2*noise(j+pass*95),sz=r*(.045+.175*noise(j+36)),spread=r*(.18+.60*noise(j+63))*k;
     const xx=originX+Math.cos(theta)*spread,yy=originY+Math.sin(theta)*spread*.46 + .10*r*Math.sin(j*.69+pass);
     const crest=segment(k,noise(j+122)*.40,.63+noise(j+122)*.37);
     if(crest===0)continue;
     const g=c.createRadialGradient(xx,yy,0,xx,yy,sz);
     g.addColorStop(0,pass?'#456be333':'#de51492b');g.addColorStop(.48,pass?'#6475c920':'#ef6d5c20');g.addColorStop(1,'transparent');
     c.globalAlpha=crest*.61;
     shape(c,xx,yy,sz,sz*.74,g);
    }
   }
  }finally{c.restore();}
}
function darkroom(c,im,t,w,h,[x,y,r,d]){
  const a=segment(t,.72,3.34);
  const [x0,y0,x1,y1,x2,y2,x3,y3]=d.map((n,i)=>n*(i%2?h:w));
  c.save();
  c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.lineTo(x2,y2);c.lineTo(x3,y3);c.closePath();c.clip();
  const tone=c.createLinearGradient(x0,y0,x2,y2);
  tone.addColorStop(0,'#bd7675');tone.addColorStop(1,'#dd9a8e');
  box(c,0,0,w,h,tone);
  if(darkroomPrint&&a>0){
   const im=darkroomPrint,R=32;
   c.globalAlpha=a;
   for(let i=0;i<R;i++){
    const f=i/R,g=(i+.5)/R;
    const lx=x0+(x3-x0)*g,ly=y0+(y3-y0)*g,rx=x1+(x2-x1)*g,ry=y1+(y2-y1)*g;
    c.save();
    c.transform((rx-lx)/im.width,(ry-ly)/im.width,(x3-x0)/im.height,(y3-y0)/im.height,x0+(x3-x0)*f,y0+(y3-y0)*f);
    c.drawImage(im,0,im.height*f,im.width,im.height/R+1,0,0,im.width,im.height/R+1);c.restore();
   }
  }
  c.restore();
  light(c,x,y,r*1.6,'#a72a30',.15+.13*Math.sin(t*1.5)**2);
  c.save();c.globalAlpha=.40*(1-a);
  for(let j=0;j<5;j++){
    const z=(t*.59+j*.22)%1;c.strokeStyle=`rgba(255,204,231,${.31*Math.sin(Math.PI*z)})`;
    c.lineWidth=1.4;c.beginPath();c.ellipse(x,y,r*(.13+.57*z),r*(.034+.21*z),0,0,pi2);c.stroke();
  }
  c.restore();
}
function seedling(c,im,t,w,h,[x,y,r,d]){
  const a=segment(t,.37,3.5),t0=Math.sin(t*3.1);
  const [lx,ly,rx,ry]=d;
  cropPatch(c,im,r*.43,r,[lx*w,ly*h],[lx*w-r*.073*a,ly*h-r*.069*a],a*.66,+.105*a);
  cropPatch(c,im,r*.36,r*.74,[rx*w,ry*h],[rx*w+r*.075*a,ry*h-r*.093*a],a*.58,-.084*a);
  const tw=segment(t,1.5,3.24);
  shape(c,x+r*.24*a,y-r*.17*a,r*.035,r*.053,'#cadae2a3');
  light(c,x+r*.24*a,y-r*.17*a,r*.30,'#d4eced',tw*.44+.05*t0);
}
function pottery(c,im,t,w,h,[x,y,r,d]){
  const a=segment(t,.45,3.1),wheelY=y+r*.81,spin=.022*Math.sin(t*5)+.14*segment(t,.30,4);
  c.save();
  c.beginPath();c.ellipse(x,wheelY,r*.94,r*.245,0,0,pi2);
  c.ellipse(x,wheelY-r*.12,r*.59,r*.236,0,0,pi2);
  c.clip('evenodd');
  c.translate(x,wheelY);c.scale(1,.34);c.rotate(spin);c.scale(1,1/.34);c.translate(-x,-wheelY);
  c.globalAlpha=.58*segment(t,.30,.76);
  c.drawImage(im,0,0,w,h);c.restore();
  c.save();c.beginPath();c.ellipse(x,y,r*.56,r*.68,0,0,pi2);c.clip();
  c.globalCompositeOperation='color';
  const g=c.createLinearGradient(x-r,y-r,x+r,y+r);g.addColorStop(0,'#213f4d');g.addColorStop(.57,'#366d72');g.addColorStop(1,'#b08c61');
  c.globalAlpha=.67*a;box(c,x-r,y-r,r*2,r*2,g);c.restore();
  for(let j=0;j<6;j++){
    const phase=(t*.48+j*.164)%1,x1=x+Math.cos(phase*pi2)*r*.56;
    if(phase<.5)light(c,x1,y+r*.64,r*.22,'#f9d2a0',.21*Math.sin(phase*pi2));
  }
}
function cottage(c,im,t,w,h,d){
  fitPart(c,im,t,w,h,d);
  const [x,y,r,aux]=d,[,,,vx,vy]=aux;
  const a=segment(t,2.12,2.83);
  light(c,(vx??x/w)*w,(vy??(y+r)/h)*h,r*5,'#ffae56',a*.8);
}
function ink(c,im,t,w,h,[x,y,r,d]){
  const a=segment(t,.63,2.34);
  c.save();c.translate(x,y);c.rotate(d??-.14);
  for(let i=0;i<3;i++){
    const k=segment(t,.48+i*.44,1.43+i*.50),pts=[];
    for(let j=0;j<=42*k;j++)pts.push([-r+j*r/23,(i-1)*r*.32+Math.sin(j*.68+i*.54)*r*.092]);
    stroke(c,pts,3+4*k,['#304d73','#446481','#27797c'][i]);
  }
  c.globalAlpha=.42*a;
  for(let i=0;i<3;i++)shape(c,-r*.83,r*.80+i*.19*r,.31*r,.065*r,['#143b59','#374d7e','#258089'][i]);
  c.restore();
}
function puzzle(c,im,t,w,h,d){
  fitPart(c,im,t,w,h,d);
  const [x,y,r]=d;
  const a=segment(t,2.11,2.78);
  const xx=x+(a-.35)*r*4;
  light(c,xx,y,r*4,'#eed9ba',.27*Math.sin(Math.PI*a));
}
function bonsai(c,im,t,w,h,[x,y,r,d]){
  const a=segment(t,1.34,2.68),[u,v,bx,by,radius]=d;
  if(bx&&radius){cropPatch(c,im,r*radius*.62,r*radius,[bx*w,by*h],[x,y],a*.92);}
  c.save();c.globalAlpha=a;
  for(let i=0;i<15;i++){
    const p=segment(t,.95+noise(i)*.65,2.72+noise(i)*.43);
    const xx=x+(noise(63+i)-.45)*r+p*r*.29,yy=y+p*p*r*.86;
    c.save();c.translate(xx,yy);c.rotate(p*7+i);shape(c,0,0,r*.016,r*.044,'#47693cbd');c.restore();
  }
  c.restore();
  light(c,u*w,v*h,r*1.20,'#dcca80',a*.32);
}
function sampleAudio(c,im,t,w,h,[x,y,r,d]){
  const [xm,ym,ww,hh]=d;const a=segment(t,.23,3.32),chunk=segment(t,2.07,2.48);
  for(let j=0;j<22;j++){
    const x=xm*w+j*ww*w/22;const f=t*(2.2+noise(j))+j*.77;
    const k=(.06+.44*Math.sin(f)**6)*(1-chunk)+chunk*(.13+noise(j)*.38);
    stroke(c,[[x,ym*h-hh*h*k*a],[x,ym*h+hh*h*k*a]],Math.max(1,w*.0015),'#a1cfbb');
  }
  light(c,x,y,r,'#acaddc',.25*Math.sin(t*6)**2);
  c.save();
  for(let j=0;j<24;j++){
    const u=w*(.785+noise(154+j)*.205),q=(noise(j)+t*(.27+.10*noise(j+400)))%1;
    const v=(.08+.26*q)*h;
    stroke(c,[[u,v],[u-w*.006,v+h*.039]],Math.max(1,w*.00085),'#d2e8fa37');
  }
  c.restore();
}
const fx=[fitPart,watercolor,darkroom,seedling,pottery,cottage,ink,puzzle,bonsai,sampleAudio];
const travel=[[-.019,0,.052],[.011,-.013,.047],[-.014,.014,.054],[.026,-.012,.039],[.012,.003,.060],[.025,-.006,.046],[-.014,-.012,.052],[.021,-.014,.075],[-.02,0,.047],[.017,.007,.054]];
function frame(c,im,t,item,i,p,anchor){
 const w=p?900:1600,h=p?1600:900,[a,b,q,d]=anchor;
 const [ux,uy,dz]=travel[i],e=segment(t,0,5),z=1.046+dz*e;
 c.save();
 try{
  c.resetTransform();c.save();
  try{
   c.translate(w/2+w*ux*(e-.5),h/2+h*uy*(e-.5));c.scale(z,z);c.translate(-w/2,-h/2);
   c.drawImage(im,0,0,w,h);fx[i](c,im,t,w,h,[a*w,b*h,q*Math.min(w,h),d]);
  }finally{c.restore();}
  const alpha=segment(t,[2.7,2.64,2.86,2.74,2.69,2.72,2.7,2.59,2.76,2.89][i],3.72);
  if(alpha>0){
   const g=c.createLinearGradient(0,h*.71,0,h);g.addColorStop(0,'transparent');g.addColorStop(1,'#080613d9');
   c.globalAlpha=alpha*.81;box(c,0,h*.71,w,h*.29,g);
   c.globalAlpha=alpha;c.fillStyle='#fff3e0';c.shadowColor='#101019';c.shadowBlur=7;c.shadowOffsetY=2;c.textAlign='center';c.textBaseline='middle';
   c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';
   c.fillText(item.caption,w/2,h*.876+(1-alpha)*7,w*.93);
  }
 }finally{c.restore();}
}
export const hobbiesCreation=shots.flatMap((r,i)=>{
 if(!r)return [];
 const [id,title,caption,desktop,mobile]=r,item={id,title,caption,seconds:5};
 for(const [l,a] of Object.entries({desktop,mobile})){
  item[l]={src:new URL(`../../../assets/private-time/${l}/04-hobbies-creation/${id.toLowerCase()}.webp`,import.meta.url).href,paint(c,im,t){frame(c,im,Math.max(0,Math.min(t,5)),item,i,l==='mobile',a)}}
 }
 return [item];
});
