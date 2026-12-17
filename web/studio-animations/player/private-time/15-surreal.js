// Standalone P-23 time-based shots; no registration or game side effects.
const shots = [
  ["P23-15-01", "星河裝進玻璃瓶", "如果能把夜晚留下來。", [0.532, 0.565, 0.209, 0.321, 0.538, 0.19], [0.471, 0.531, 0.244, 0.264, 0.492, 0.292]],
  ["P23-15-02", "書頁裡的山海", "翻一頁，就是另一個世界。", [0.534, 0.605, 0.364, 0.285], [0.526, 0.498, 0.428, 0.229]],
  ["P23-15-03", "浮空島", "今晚的天空有點不一樣。", [0.594, 0.327, 0.346, 0.376], [0.593, 0.44, 0.339, 0.332]],
  ["P23-15-04", "月亮化成紙船", "讓月亮也去旅行。", [0.546, 0.194, 0.185, 0.139, 0.492, 0.197], [0.532, 0.179, 0.195, 0.118, 0.585, 0.189]],
  ["P23-15-05", "倒流的瀑布", "偶爾不講道理也好。", [0.552, 0.491, 0.155, 0.343], [0.547, 0.5, 0.218, 0.304]],
  ["P23-15-06", "折疊的城市", "把世界重新摺一次。", [0.509, 0.495, 0.879, 0.703, -0.068], [0.538, 0.508, 0.821, 0.639, -0.015]],
  ["P23-15-07", "光的魚群", "原來光也能游泳。", [[0.348, 0.496, 0.055, 0.045], [0.497, 0.384, 0.068, 0.057], [0.552, 0.512, 0.061, 0.054], [0.564, 0.626, 0.043, 0.043]], [[0.441, 0.396, 0.107, 0.048], [0.622, 0.446, 0.091, 0.064], [0.476, 0.538, 0.092, 0.048], [0.651, 0.579, 0.102, 0.051]]],
  ["P23-15-08", "無重力房間", "今天先不受重力管。", [[0.39, 0.769, 0.11, 0.082], [0.851, 0.675, 0.053, 0.075], [0.546, 0.426, 0.079, 0.104]], [[0.385, 0.54, 0.13, 0.036], [0.866, 0.54, 0.061, 0.038], [0.71, 0.407, 0.142, 0.063]]],
  ["P23-15-09", "四季一扇窗", "一晚，走過四季。", [[0.298, 0.218, 0.162, 0.167], [0.698, 0.211, 0.174, 0.173], [0.297, 0.619, 0.163, 0.167], [0.697, 0.619, 0.17, 0.179]], [[0.305, 0.301, 0.197, 0.123], [0.695, 0.3, 0.197, 0.123], [0.306, 0.557, 0.197, 0.124], [0.699, 0.557, 0.196, 0.124]]],
  ["P23-15-10", "門後的宇宙", "門外不一定是走廊。", [0.504, 0.469, 0.154, 0.393], [0.481, 0.417, 0.19, 0.258]],
];
const cap=x=>Math.max(0,Math.min(1,x)),ease=x=>{x=cap(x);return x*x*(3-2*x)};
const p=(t,a,b)=>ease((t-a)/(b-a)),tau=Math.PI*2;
const colors=['#e3aad5','#a899df','#91cbd8','#c4e0e0','#eac3a2'];
function rand(i){const q=Math.sin(i*17.591+.43)*43183.677;return q-Math.floor(q)}
function ell(c,x,y,a,b){c.beginPath();c.ellipse(x,y,a,b,0,0,tau)}
function light(c,x,y,a,b,col,alpha){
 if(alpha<=0||a<=0||b<=0)return;
 c.save();c.translate(x,y);c.scale(a,b);c.globalAlpha*=alpha;c.globalCompositeOperation='screen';
 const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,col);g.addColorStop(.22,col);g.addColorStop(1,'transparent');c.fillStyle=g;
 ell(c,0,0,1,1);c.fill();c.restore();
}
function fill(c,x,y,w,h,col){c.fillStyle=col;c.fillRect(x,y,w,h)}
function stroke(c,x,y,u,v,width,col){
 c.strokeStyle=col;c.lineWidth=width;c.lineCap='round';c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
}
function ready(alt){return !!(alt?.complete&&alt.naturalWidth)}
function plate(c,img,w,h,alpha){
 if(!ready(img)||alpha<=0)return;
 c.save();c.globalAlpha=alpha;c.drawImage(img,0,0,w,h);c.restore();
}
function star(c,x,y,s,k,col,i){
 if(k<=0)return;light(c,x,y,s*2.5,s*2.1,col,k*.79);
 if(i%8===0){
  c.save();c.globalAlpha=k*.78;stroke(c,x-s*1.7,y,x+s*1.7,y,1.1,col);stroke(c,x,y-s*1.9,x,y+s*1.9,1,col);c.restore();
 }
}
function bottle(c,img,t,w,h,[u,v,rx,ry,nx,ny]){
 const sweep=p(t,.29,2.68),cycle=p(t,2.57,4.26),x=u*w,y=v*h,a=rx*w,b=ry*h;
 c.save();ell(c,x,y,a,b);c.clip();
 for(let i=0;i<66;i++){
  const sh=rand(i*2+9),theta=i*.66+t*(.98-sh*.45),radius=.17+sh*.81;
  const X=x+Math.cos(theta)*a*radius,Y=y+Math.sin(theta)*b*radius;
  star(c,X,Y,2+sh*3,.24+.68*Math.sin(theta*1.17)**4,colors[i%5],i);
 }
 c.restore();
 for(let j=0;j<67;j++){
  const q=rand(j*4+1),z=rand(j+1),ex=q*sweep*(1-cycle);
  const theta=t*(.66+z*.35)+j*.49;
  const x1=(nx+(u-nx)*cycle)*w+ex*Math.sin(theta)*a*2.8;
  const y1=(ny+(v-ny)*cycle)*h+ex*Math.cos(theta)*b*.71+z*ex*b*1.11;
  star(c,x1,y1,(1+q*2.4),Math.max(0,Math.sin(ex*Math.PI))* .85,colors[j%5],j);
 }
}
function book(c,img,t,w,h,[u,v,rx,ry]){
 const k=p(t,.54,3.12),x=u*w,y=v*h,a=rx*w,b=ry*h;
 // Every wisp has its own soft falloff rather than sharing a hard rectangular mask.
 for(let i=0;i<31;i++){
  const q=rand(i*4+2),s=((t*(.26+q*.18)+rand(i+4))%1);
  const X=.76*(rand(i*7+3)-.56)+s*.49,Y=.21-1.22*s+Math.sin(i+t*.61)*.13;
  const edge=p(1-Math.hypot(X,Y),0,.30);
  light(c,x+a*X,y+b*Y,a*(.135+.23*q),b*(.047+.083*q),'#b0c9d5',edge*Math.sin(s*Math.PI)*k*.31);
 }
 star(c,x+a*.59,y-b*.29,7,.72*Math.sin(Math.PI*p(t,1.65,4.2)),'#d6e6db',0);
}
function sky(c,img,t,w,h,[u,v,rx,ry],alt){
 const z=p(t,.67,2.57),x=u*w,y=v*h,a=rx*w,b=ry*h;
 if(ready(alt)){
  c.save();c.globalAlpha=1-z;c.drawImage(alt,0,0,w,h);c.restore();
 }
 if(z>0){
  for(let j=0;j<13;j++){
   const s=((rand(j)+t*(.21+rand(j*2)*.23))%1);
   light(c,x+(rand(j*7)-.53)*a,y+s*b*.74+b*.28,
     a*(.10+.15*rand(j*4+1)),b*.061,'#b1ced9',z*.44*Math.sin(Math.PI*s));
  }
 }
}
// Extract luminous objects from the actual source. The original position is
// filled by interpolation across the surrounding scene; only the extra light travels.
const luminous=new WeakMap();
function luminousLayers(img,w,h,objects,litThreshold=85){
 if(luminous.has(img))return luminous.get(img);
 const clean=document.createElement('canvas');clean.width=w;clean.height=h;
 const ctx=clean.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0,w,h);
 const items=objects.map(([u,v,rx,ry])=>{
  const a=Math.round(rx*w),b=Math.round(ry*h),x=Math.round(u*w)-a,y=Math.round(v*h)-b;
  const ink=ctx.getImageData(x,y,2*a,2*b),{data:src}=ink;
  const paper=ctx.createImageData(2*a,2*b),emission=ctx.createImageData(2*a,2*b),layer=document.createElement('canvas');
  layer.width=2*a;layer.height=2*b;
  for(let j=0;j<2*b;j++)for(let i=0;i<2*a;i++){
   const r=Math.hypot((i-a)/a,(j-b)/b),mask=1-p(r,.63,.99),k=(j*2*a+i)*4;
   const L=2*a-1,T=2*b-1,row=j*2*a,v=j/T,u=i/L;
   const dx=Math.min(u,1-u),dy=Math.min(v,1-v);
   const blend=dy/(dx+dy||1);
   const baseline=n=>{
    const top=src[i*4+n],bottom=src[(T*2*a+i)*4+n];
    const left=src[row*4+n],right=src[(row+L)*4+n];
    return ((top*(1-v)+bottom*v)*(1-blend)+(left*(1-u)+right*u)*blend);
   };
   // Preserve darker sky/room details exactly; replace only the excess luminance.
   const excess=src[k+1]-baseline(1);
   const strength=mask*p(excess,5,29)*p(src[k+1],litThreshold,litThreshold+33);
   for(let n=0;n<3;n++){
    const bare=src[k+n]-Math.max(0,src[k+n]-baseline(n))*strength;
    paper.data[k+n]=bare;
    emission.data[k+n]=Math.max(0,src[k+n]-bare)*255/Math.max(1,255-bare);
   }
   paper.data[k+3]=emission.data[k+3]=255;
  }
  ctx.putImageData(paper,x,y);
  layer.getContext('2d').putImageData(emission,0,0);
  return {layer,x:x+a,y:y+b,a,b};
 });
 const out={clean,items};luminous.set(img,out);return out;
}
function boat(c,img,t,w,h,[u,v,rx,ry,bx,by],alt){
 const A=p(t,.76,2.47),x=u*w,y=v*h,a=rx*w,b=ry*h,k=p(t,2.55,4.49);
 if(ready(alt)&&A>0){
  if(k===0)plate(c,alt,w,h,A);
  else{
   const {clean,items:[boat]}=luminousLayers(alt,w,h,[[w<h?.580:.630,w<h?.186:.197,w<h?.115:.099,w<h?.049:.073]],43);
   const {layer,x:sx,y:sy,a:W,b:H}=boat;
   c.drawImage(clean,0,0,w,h);
   c.save();c.translate(sx+k*w*(w<h?.060:.095),sy-h*.024*k);c.rotate(k*.14);
   c.globalCompositeOperation='screen';c.drawImage(layer,-W,-H);c.restore();
  }
 }
 light(c,x+(k-.37)*a*.66,y-b*.31,a*.91,b*.76,'#cebeeb',Math.sin(Math.PI*A)*.60);
 for(let i=0;i<34;i++){
  const q=rand(i*3+13),X=x+(q-.34)*a*3.86+(k-.5)*a*.55,Y=y+(rand(i*5)-.5)*b*1.71;
  star(c,X,Y,2+q*3,Math.sin(Math.PI*k)*(.24+q*.56),'#d2c7ec',i)
 }
}
function water(c,img,t,w,h,[u,v,rx,ry]){
 const x=u*w,y=v*h,a=rx*w,b=ry*h,k=p(t,.41,2.22),ring=p(t,1.58,3.29);
 // Taper each continuous stream from the splash pool up through the existing falls.
 // Cycles take place off-opacity, so no horizontal image-copy seams are possible.
 for(let j=0;j<54;j++){
  const q=seeded(t,j),f=rand(j*7+13),side=rand(j*17+27)-.5;
  const Y=y+b*(.91-1.88*q),X=x+a*(side*(1.38-.46*q)+.10*Math.sin(q*5+j));
  const len=b*(.041+f*.13)*(.62+q*.38),alpha=Math.sin(Math.PI*q)*k*(.27+f*.44);
  c.save();c.globalCompositeOperation='screen';
  const g=c.createLinearGradient(X,Y+len,X,Y-len);g.addColorStop(0,'transparent');g.addColorStop(.76,'#d4e6ff');g.addColorStop(1,'transparent');
  c.globalAlpha=alpha;c.fillStyle=g;c.beginPath();c.ellipse(X,Y,a*(.007+f*.021),len,side*.12,0,tau);c.fill();c.restore();
  const d=p(q,.64,1)*ring;
  light(c,X+(x+Math.cos(j*.72+t*.63)*a*.89-X)*d,Y+Math.sin(j*.72+t*.63)*b*.11*d,
   a*.033,b*.029,'#cde1e7',Math.sin(Math.PI*q)*k*.67);
 }
}
const seeded=(t,j)=>(t*(.43+rand(j*5+8)*.4)+rand(j*6+34))%1;
function folds(c,img,t,w,h,[u,v,rx,ry,turn],alt){
 if(!ready(alt))return;
 const A=p(t,.82,2.58);
 if(A===0)return;
 if(A===1){c.drawImage(alt,0,0,w,h);return;}
 const peak=Math.sin(A*Math.PI),from=p(A,.41,.59);
 const mobile=w<h,left=(mobile?.085:.111)*w,right=(mobile?.995:.915)*w;
 const seam=(mobile?.43:.515)*w,top=(mobile?.165:.02)*h,bottom=(mobile?.74:.82)*h;
 // Warp the original opaque artwork itself. Anchors at both outer edges
 // leave the desk and window stationary; the two facets meet at the central crease.
 const n=90;
 const warp=f=>{
  const x=left+(right-left)*f,s=x<seam?-1:1;
  const q=x<seam?(x-left)/(seam-left):(right-x)/(right-seam);
  return [x+s*peak*(right-left)*.22*q*(1-q),peak*q*(s>0?.074:-.046)*h];
 };
 c.save();c.beginPath();c.rect(left,top,right-left,bottom-top);c.clip();
 for(let j=0;j<n;j++){
  const f=j/n,g=(j+1)/n,[X,Y]=warp(f),[R,V]=warp(g);
  const S=left+(right-left)*f,W=(right-left)/n;
  c.save();
  const h0=bottom-top,d=(R-X)+.46;
  for(let k=0;k<2;k++){
   const a=top+h0*k/2,b=a+h0/2;
   const window=h0/2,offset=(Y+V)*.5;
   const y0=a+(k===0?0:offset),y1=b+(k===0?offset:0);
   c.drawImage(img,S,a,W,window,X,y0,d,y1-y0+.40);
   c.globalAlpha=from;c.drawImage(alt,S,a,W,window,X,y0,d,y1-y0+.40);
   c.globalAlpha=1;
  }
  c.restore();
 }
 const shadow=c.createLinearGradient(seam-w*.12,0,seam+w*.10,0);
 shadow.addColorStop(0,'transparent');shadow.addColorStop(.49,'#251932c2');shadow.addColorStop(.50,'#f9cb8e80');shadow.addColorStop(1,'transparent');
 c.globalAlpha=peak*.69;fill(c,seam-w*.12,top,w*.22,bottom-top,shadow);c.restore();
 // Match the surrounding composition by the time the fold opens fully.
 c.save();c.globalAlpha=p(A,.72,1);c.drawImage(alt,0,0,w,h);c.restore();
}
// Conservative native-frame envelopes for each painted silhouette, including
// the smaller stragglers. Flecks with no fish shape remain part of the room.
const fishSilhouettes={
 desktop:[[500,308,53,25],[553,343,51,25],[644,349,110,58],[826,250,152,64],
  [782,434,88,52],[907,398,70,34],[996,345,89,29]],
 mobile:[[462,646,28,17],[521,682,50,23],[627,731,67,34],[724,774,65,21],
  [850,770,42,17],[525,858,56,54],[717,860,121,96],[388,971,67,39]],
};
function fish(c,img,t,w,h){
 if(t<.28)return;
 const coords=fishSilhouettes[w<h?'mobile':'desktop'].map(([x,y,a,b])=>[x/w,y/h,a/w,b/h]);
 const {clean,items}=luminousLayers(img,w,h,coords);
 c.save();c.globalAlpha=p(t,.28,.45);c.drawImage(clean,0,0,w,h);c.restore();
 for(let i=0;i<items.length;i++){
  const {layer,x,y,a,b}=items[i];
  const k=p(t,.45+i*.11,3.38+i*.09),s=p(t,3.17+i*.07,4.15),X=x+w*k*(.061+.010*(i%5)),Y=y-h*.10*k+h*.026*Math.sin(i*.8+k*Math.PI)*k;
  c.save();c.translate(X,Y);c.scale(1+k*.16,1+k*.12);c.rotate(.25*Math.sin(k*Math.PI));
  c.globalCompositeOperation='screen';c.globalAlpha=p(t,.28,.45)*(1-s);c.drawImage(layer,-a,-b);c.restore();
  for(let j=0;j<12;j++){
   const r=rand(i*41+j),th=j*.57+i*.19;
   star(c,X+Math.cos(th)*w*.14*s*r,Y+Math.sin(th)*h*.16*s*r,2+r*2,Math.sin(Math.PI*s)*.60,colors[(i+j)%5],i+j);
  }
 }
}

// Native-pixel foreground silhouettes. The mug's handle is a real cutout:
// negative space in the handle reveals the *new* background during travel.
const floatSilhouettes={
 desktop:[
  {center:[616,684],bounds:[405,583,409,213],points:[[444,637],[466,621],[648,604],[783,689],[777,699],[773,735],[785,739],[781,746],[586,768],[555,762],[492,724],[444,691],[436,668]]},
  {center:[1362,606],bounds:[1273,527,210,177],points:[[1303,552],[1321,547],[1394,549],[1420,559],[1418,576],[1431,572],[1448,574],[1458,594],[1454,613],[1443,628],[1414,645],[1403,666],[1369,674],[1334,670],[1315,661],[1306,635]],
   hole:[[1417,584],[1436,583],[1445,590],[1447,605],[1438,621],[1416,636]]},
  {center:[882,384],bounds:[744,275,273,200],points:[[777,299],[800,301],[833,309],[901,309],[966,300],[980,303],[973,340],[971,385],[979,423],[994,461],[978,468],[935,463],[860,468],[788,463],[772,464],[781,424],[786,381],[783,337]]},
 ],
 mobile:[
  {center:[358,864],bounds:[222,803,286,141],points:[[255,868],[323,828],[374,822],[472,834],[479,840],[471,844],[469,863],[474,871],[400,915],[260,900],[251,892]]},
  {center:[775,865],bounds:[690,807,154,126],points:[[738,831],[752,824],[784,824],[796,831],[797,845],[805,840],[821,845],[825,857],[821,870],[797,891],[794,899],[773,903],[751,900],[738,892]],
   hole:[[798,851],[806,847],[816,851],[816,861],[812,870],[797,883]]},
  {center:[647,650],bounds:[524,555,260,209],points:[[586,573],[619,577],[650,590],[706,590],[758,578],[766,580],[755,619],[744,655],[725,692],[721,708],[727,735],[719,742],[671,734],[625,721],[585,723],[548,719],[547,710],[560,676],[573,643]]},
 ],
};
function floatOutline(c,points){
 const last=points.at(-1);c.moveTo((last[0]+points[0][0])/2,(last[1]+points[0][1])/2);
 for(let i=0;i<points.length;i++){
  const [x,y]=points[i],[X,Y]=points[(i+1)%points.length];
  c.quadraticCurveTo(x,y,(x+X)/2,(y+Y)/2);
 }c.closePath();
}
const floatRepairs=new WeakMap();
function floatBackplate(alt,objs){
 let cached=floatRepairs.get(alt);if(cached)return cached;
 const feather=(c,x,y,x2,y2,len,edge)=>{
  const g=c.createLinearGradient(x,y,x2,y2);
  g.addColorStop(0,'transparent');g.addColorStop(edge/len,'#000');
  g.addColorStop(1-edge/len,'#000');g.addColorStop(1,'transparent');return g;
 };
 cached=objs.map(({bounds:[x,y,w,h]})=>{
  const scratch=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas');scratch.width=w;scratch.height=h;
  const c=scratch.getContext('2d');
  c.drawImage(alt,x,y,w,h,0,0,w,h);
  c.globalCompositeOperation='destination-in';
  c.fillStyle=feather(c,0,0,w,0,w,14);c.fillRect(0,0,w,h);
  c.fillStyle=feather(c,0,0,0,h,h,10);c.fillRect(0,0,w,h);
  return [scratch,x,y];
 });
 floatRepairs.set(alt,cached);return cached;
}
function floatRoom(c,img,t,w,h,_objects,alt){
 if(!ready(alt))return;
 const mobile=w<h, objs=floatSilhouettes[mobile?'mobile':'desktop'];
 // Near pickup/landing, fade only the stationary repair window at the exact
 // rest pose; in between, the room and clean patches never move with the props.
 const reveal=p(t,.48,.62)*(1-p(t,4.26,4.44));
 if(reveal<=0)return;
 c.save();c.globalAlpha=reveal;
 for(const [patch,x,y] of floatBackplate(alt,objs))c.drawImage(patch,x,y);
 c.restore();
 for(let i=0;i<objs.length;i++){
  const {center:[x,y],points,hole}=objs[i], delay=i*.105;
  const up=p(t,.62+delay,1.98+delay),down=p(t,2.78+delay,4.08+delay);
  const lift=up*(1-down);
  const X=x+w*[.035,-.055,.086][i]*lift*(.55+.45*Math.sin(Math.PI*(t-.4)*.51+i));
  const Y=y-h*(mobile?[.151,.130,.120][i]:[.235,.198,.161][i])*lift;
  const roll=[-.105,.064,-.096][i]*Math.sin(t*1.84+i*.65)*lift;
  c.save();
  // Contact shadow widens/softens as the object separates from its surface.
  c.translate(x+lift*w*.012,y+[(mobile?42:67),(mobile?39:58),47][i]);
  c.scale((mobile?.55:.68)*(objs[i].bounds[2])*(.78+.33*lift),5+9*lift);
  const g=c.createRadialGradient(0,0,0,0,0,1);
  g.addColorStop(0,'#0d081ba5');g.addColorStop(1,'transparent');
  c.globalAlpha=reveal*(.69-.48*lift);c.fillStyle=g;ell(c,0,0,1,1);c.fill();c.restore();
  c.save();c.globalAlpha=reveal;c.translate(X,Y);c.rotate(roll);c.translate(-x,-y);
  c.beginPath(); floatOutline(c,points);if(hole)floatOutline(c,hole);
  c.clip('evenodd');c.drawImage(img,0,0,w,h);c.restore();
 }
 // The luminous motes belong to the room's spell, not a transported crop.
 const lift=p(t,.71,1.42)*(1-p(t,3.34,4.24));
 for(let j=0;j<12;j++){
  const a=t*.55+j*tau/12;
  star(c,w*.51+Math.cos(a)*w*.19,h*.45+Math.sin(a)*h*.085,2.1+rand(j)*2,lift*(.28+rand(j+75)*.27),'#c3d6f7',j);
 }
}
function seasons(c,img,t,w,h,boxes){
 const phases=[.26,1.15,2.04,2.95];
 for(let i=0;i<4;i++){
  const [u,v,rx,ry]=boxes[i],x=u*w,y=v*h,a=rx*w,b=ry*h;
  const wake=p(t,phases[i],phases[i]+.48),k=p(t,phases[i],phases[i]+1.04);
  c.save();c.beginPath();c.rect(x-a,y-b,a*2,b*2);c.clip();
  if(wake<1){c.globalAlpha=(1-wake)*.65;fill(c,x-a,y-b,a*2,b*2,'#13142a');c.globalAlpha=1}
  light(c,x,y,a*1.39,b*1.36,colors[[0,2,4,3][i]],Math.sin(Math.PI*k)*.58);
  for(let j=0;j<16;j++){
   const sh=rand(i*9+j),e=(sh+t*(.24+.04*i))%1;
   star(c,x+(rand(j*7+i)-.5)*a*1.81,y+(e-.5)*b*1.95,2+sh*2.4,wake*.58*Math.sin(Math.PI*e),colors[[0,2,4,3][i]],j);
  }
  c.restore();
 }
}
function door(c,img,t,w,h,[u,v,rx,ry],alt){
 const k=p(t,.48,2.52),x=u*w,y=v*h,a=rx*w,b=ry*h;
 if(ready(alt)&&k<1){
  const mobile=w<h;
  const L=(mobile?.300:.353)*w,R=(mobile?.706:.649)*w,top=(mobile?.180:.113)*h,bottom=(mobile?.629:.809)*h;
  if(k===0)c.drawImage(alt,0,0,w,h);
  else{
   // Reveal the portal inside the doorframe. The wood door remains opaque and
   // rotates around the fixed right-hand edge; no untransformed slab is wiped away.
   const reveal=p(k,.02,.76);
   c.drawImage(alt,0,0,w,h);
   c.save();c.beginPath();c.rect(L,top,R-L,bottom-top);c.clip();c.globalAlpha=reveal;c.drawImage(img,0,0,w,h);c.restore();
   const angle=k*Math.PI*.71,project=(f)=>{
    const perspective=1/(1-.29*Math.sin(angle)*f);
    return [R-(R-L)*Math.cos(angle)*f*perspective,(bottom-top)*perspective];
   };
   const n=72;
   for(let j=0;j<n;j++){
    const f=j/n,g=(j+1)/n,[X,H]=project(f),[Q,J]=project(g),W=Math.abs(X-Q);
    if(W<.06)continue;
    const V=(H+J)*.5,mid=(top+bottom)*.5,xx=Math.min(X,Q),S=R-(R-L)*g;
    c.save();c.beginPath();
    c.moveTo(X,mid-H*.5);c.lineTo(Q,mid-J*.5);c.lineTo(Q,mid+J*.5);c.lineTo(X,mid+H*.5);c.closePath();c.clip();
    c.drawImage(alt,S,top,(R-L)/n,bottom-top,xx,mid-V*.5-2,W+.75,V+4);
    c.globalAlpha=Math.sin(angle)*.23;fill(c,xx,mid-V*.5-2,W+.75,V+4,'#160716');c.restore();
   }
   plate(c,img,w,h,p(k,.80,1));
  }
 }
 light(c,x,y,a*2.4,b*.76,'#b4a0e8',k*.40);
 light(c,x+.07*w,y+b*.96,a*2.2,b*.43,'#d0b7ec',k*.48);
 for(let i=0;i<37;i++){
  const q=rand(i*4+7),z=seeded(t,i);
  star(c,x+(rand(i*3)-.52)*a*(1+z),y+(q-.50)*b*1.54+z*b*.55,2+q*3,k*Math.sin(z*Math.PI)*.54,colors[i%5],i);
 }
}
const effects=[bottle,book,sky,boat,water,folds,fish,floatRoom,seasons,door];
function frame(c,img,t,item,i,p0,a,alt){
 const w=p0?900:1600,h=p0?1600:900,k=p(t,0,5),z=1.037+k*(i===7?.038:.055);
 c.save();try{
  c.resetTransform();c.save();try{
   c.translate(w/2+w*(k-.5)*((i%3)-1)*.018,h/2+h*(k-.5)*.012);c.scale(z,z);c.translate(-w/2,-h/2);c.drawImage(img,0,0,w,h);effects[i](c,img,t,w,h,a,alt)
  }finally{c.restore()}
  const alpha=p(t,3.64,4.29);
  if(alpha>0){
   const g=c.createLinearGradient(0,h*.725,0,h);g.addColorStop(0,'transparent');g.addColorStop(1,'#100b20e9');
   c.globalAlpha=alpha*.85;fill(c,0,h*.725,w,h*.275,g);c.globalAlpha=alpha;c.fillStyle='#fff0e0';
   c.shadowColor='#140c1c';c.shadowBlur=7;c.shadowOffsetY=3;c.font=(p0?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';
   c.textAlign='center';c.textBaseline='middle';c.fillText(item.caption,w/2,h*.879+7*(1-alpha),w*.94);
  }
 }finally{c.restore()}
}
export const surreal=shots.flatMap((r,i)=>{
 if(!r)return[];
 const [id,title,caption,desktop,mobile]=r,item={id,title,caption,seconds:5};
 for(const [l,a] of Object.entries({desktop,mobile})){
  let photo=null;const file=({2:'ordinary-view',3:'silver-boat',5:'folded-skyline',7:'clear-room',9:'closed-door'})[i];
  const ensure=()=>{
   if(file&&typeof Image!=='undefined'&&!photo){photo=new Image;photo.src=new URL(`../../../assets/private-time/${l}/15-surreal/layers/${file}.webp`,import.meta.url).href}
   return photo;
  };
  item[l]={src:new URL(`../../../assets/private-time/${l}/15-surreal/${id.toLowerCase()}.webp`,import.meta.url).href,
   prepare:async()=>{await ensure()?.decode()},
   paint(c,img,t){frame(c,img,Math.max(0,Math.min(t,5)),item,i,l==='mobile',a,ensure())}
  };
 }
 return [item];
});
