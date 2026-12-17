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
  ["P23-09-10", "投環剛好套中", "這也能中？",
    [.485,.462,.602,.068,.86,1.16,[[.468,.462],[.498,.461],[.506,.475],[.502,.493],[.505,.543],[.513,.573],[.521,.595],[.523,.781],[.517,.790],[.460,.794],[.450,.777],[.450,.621],[.455,.593],[.467,.567],[.470,.499],[.467,.481]]],
    [.532,.442,.538,.074,.115,1.16,[[.506,.442],[.558,.440],[.567,.454],[.564,.475],[.573,.508],[.591,.529],[.607,.551],[.603,.686],[.591,.699],[.481,.705],[.465,.691],[.464,.551],[.480,.532],[.499,.514],[.510,.477],[.503,.461]]]],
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
// Each prism has its own measured pickup, guide rail and real prize opening.
// Coordinates are native image pixels, before the shot's shared camera transform.
const clawGeometry=Object.freeze({
 desktop:{home:812,rail:39,pick:[806,542],restY:590,hang:88,high:250,land:[1168,666],fit:1,prizeSize:.56,
  star:[805,420,830,431,866,473,943,495,959,515,953,536,906,587,921,619,923,641,908,656,882,652,806,620,728,652,700,655,687,640,688,617,702,582,660,539,651,521,655,506,677,491,746,474,782,429],
  mouth:[[1043,545],[1260,545],[1279,735],[1072,735]],floor:731,windowBottom:545,
  head:[789,121,48,88]},
 mobile:{home:464,rail:147,pick:[459,811],hang:142,high:293,land:[261,1324],fit:.88,
  star:[460,663,482,673,514,745,604,761,639,778,644,803,622,827,574,863,591,914,597,941,587,952,556,951,460,912,355,951,331,953,324,939,330,912,345,860,291,822,275,802,277,779,304,762,400,744,437,677],
  mouth:[[108,1205],[412,1205],[417,1465],[106,1465]],floor:1453,windowBottom:970,
  head:[426,191,74,119]},
});
function clawOutline(c,points){
 c.beginPath();
 const end=points.length;
 const midpoint=(i,j)=>[(points[i]+points[j])*.5,(points[i+1]+points[j+1])*.5];
 c.moveTo(...midpoint(end-2,0));
 for(let i=0;i<end;i+=2)c.quadraticCurveTo(points[i],points[i+1],...midpoint(i,(i+2)%end));
 c.closePath();
}
function clawPillow(c,img,g,x,y,scale,angle=0,compression=1){
 c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,compression);
 c.translate(-g.pick[0],-g.pick[1]);clawOutline(c,g.star);c.clip();
 // Clip only the prize silhouette: do not transport glass, bed or other cushions.
 c.drawImage(img,0,0);c.restore();
}
function clawSteel(c,x,y,unit,grip,front){
 const spoke=(a,b,edge,finger)=>{
  c.beginPath();c.moveTo(a,y+unit*.22);
  c.bezierCurveTo(a+b*.53,y+unit*.24,x+b,y+unit*.53,x+finger,y+unit*.82);
  c.lineCap='round';c.lineJoin='round';
  c.lineWidth=unit*.077;c.strokeStyle='#33263b';c.stroke();
  c.lineWidth=unit*.056;c.strokeStyle='#6b687a';c.stroke();
  c.lineWidth=unit*.021;c.strokeStyle=edge;c.stroke();
 };
 if(!front){
  // The far finger sits behind the prize when the claw is carrying it.
  spoke(x,unit*.13,'#afa5a4',unit*mix(.10,.032,grip));return;
 }
 const width=unit*mix(.50,.35,grip);
 for(const side of [-1,1])spoke(x+side*unit*.16,side*width,
  side<0?'#fcdeab':'#ffeccf',side*unit*mix(.46,.307,grip));
}
function claw(c,img,t,w,h,_unused,plate){
 if(!plate?.complete||!plate.naturalWidth)return; // Intact original, not a duplicate-prize fallback.
 const g=clawGeometry[w<h?'mobile':'desktop'], mobile=w<h, unit=mobile?212:185;
 const [u,sourceY]=g.pick,v=g.restY??sourceY,[chute,ground]=g.land;
 const pickup=step(t,.15,.75),lower=step(t,.74,1.63),grip=step(t,1.65,2.01);
 const hoist=step(t,2.08,2.62),reach=step(t,2.61,3.34);
 const released=t>=3.49, drop=clamp((t-3.49)/(mobile?.72:.42));
 const recover=step(t,3.61,4.4);
 const wx=mix(mix(g.home,u,pickup),chute,reach);
 const wy=mix(mix(g.high,v-g.hang,lower),g.high,hoist)-11*reach-18*recover;
 const releaseY=g.high+g.hang-11;
 const bx=released?chute:mix(u,wx,hoist),by=released?mix(releaseY,ground,drop*drop):(hoist>0?wy+g.hang:v);
 const squish=drop===1?Math.sin(Math.PI*step(t,mobile?4.21:3.91,mobile?4.39:4.11))*.085:0;
 const rock=reach>0&&!released?Math.sin((t-2.61)*Math.PI*3.1)*Math.sin(reach*Math.PI)*.089:0;
 // Desktop has a smaller prize from its first frame, so it clears both
 // sides of the opening at the exact same scale throughout the shot.
 // The existing portrait carry retains its perspective turn.
 const scale=mix(1,g.fit,step(t,2.85,3.30));
 const size=g.prizeSize??1;
 const gripAt=grip*(1-step(t,3.39,3.58));
 c.drawImage(plate,0,0,w,h);

 c.save();stroke(c,wx,g.rail,wx,wy-unit*.31,unit*.047,'#282132');
 stroke(c,wx-1.7,g.rail,wx-1.7,wy-unit*.31,1.25,'#eee1ca');
 // Keep the mounting hardware on the guide rail, not attached to the moving load.
 const wheel=c.createLinearGradient(wx-unit*.13,g.rail-12,wx+unit*.1,g.rail+12);
 wheel.addColorStop(0,'#5b4a44');wheel.addColorStop(.56,'#dcc59d');wheel.addColorStop(1,'#6d4d42');
 c.fillStyle=wheel;c.beginPath();c.roundRect(wx-unit*.16,g.rail-8,unit*.32,16,5);c.fill();
 const [hx,hy,hw,hh]=g.head;
 c.save();c.translate(wx,wy-unit*.05);c.beginPath();
 c.roundRect(-hw*.5,-hh*.81,hw,hh,hw*.23);c.clip();
 // Harvest the original metal motor, cropped inside its casing rather than the open glass.
 c.drawImage(img,hx,hy,hw,hh,-hw*.5,-hh*.81,hw,hh);c.restore();
 stroke(c,wx,wy+unit*.055,wx,wy+unit*.235,unit*.083,'#544957');
 stroke(c,wx-unit*.014,wy+unit*.07,wx-unit*.014,wy+unit*.255,unit*.020,'#e2cbb9');
 clawSteel(c,wx,wy,unit,gripAt,false);

 // The retrieval shelf is in front of the upper glass. A falling prize can be
 // visible in the upper cabinet or inside the real opening, not through metal.
 c.save();
 if(released){
  c.beginPath();
  c.rect(0,0,w,g.windowBottom);
  for(const [i,[x,y]] of g.mouth.entries()) i?c.lineTo(x,y):c.moveTo(x,y);
  c.closePath();c.clip();
 }
 if(drop>.85){
  c.save();c.fillStyle='#35203277';ellipse(c,chute,g.floor-4,unit*.45,unit*.056);c.fill();c.restore();
 }
 clawPillow(c,img,g,bx,by+unit*squish*.46,size*scale,rock,size*(1-squish));
 c.restore();
 clawSteel(c,wx,wy,unit,gripAt,true);
 c.restore();
}

// Timed cubic track; controls are measured in each source plate, not copied across layouts.
function challengeTrack(t,segments){
 const [a,b,P,Q,R,S]=segments.find(seg=>t<=seg[1])??segments.at(-1);
 const u=clamp((t-a)/(b-a)),v=1-u;
 return P.map((p,k)=>v*v*v*p+3*v*v*u*Q[k]+3*v*u*u*R[k]+u*u*u*S[k]);
}
const capsuleRoutes={
 desktop:[
  [.19,.61,[704,181],[728,193],[673,211],[606,230]],
  [.61,.99,[606,230],[535,251],[522,277],[589,285]],
  [.99,1.38,[589,285],[653,300],[781,312],[790,330]],
  [1.38,1.82,[790,330],[806,364],[627,376],[564,394]],
  [1.82,2.14,[564,394],[522,420],[624,431],[688,445]],
  [2.14,2.48,[688,445],[724,452],[784,466],[775,501]],
 ],
 mobile:[
  [.19,.58,[627,369],[657,386],[633,409],[587,421]],
  [.58,.94,[587,421],[522,439],[429,451],[438,478]],
  [.94,1.37,[438,478],[450,509],[660,522],[696,544]],
  [1.37,1.77,[696,544],[734,574],[636,594],[557,616]],
  [1.77,2.14,[557,616],[496,635],[401,660],[422,683]],
  [2.14,2.48,[422,683],[446,716],[721,719],[700,792]],
 ],
};
function capsule(c,img,t,w,h,_unused,plate){
 if(!plate?.naturalWidth)return;
 const p=w<h, route=capsuleRoutes[p?'mobile':'desktop'];
 if(t>=2.53){
  // Intentional match cut from the delivery slot to the opened capsule.
  c.drawImage(plate,0,0,w,h);
  return;
 }
 if(t<route[0][0])return;
 const [X,Y]=challengeTrack(t,route),r=(p?28:33)*(1+.085*Math.sin(t*2.95));
 c.save();
 // At entry and exit the cabinet masks the sphere instead of dissolving it.
 c.beginPath();c.rect(p?388:500,p?374:183,p?337:319,p?420:313);c.clip();
 c.translate(X,Y);
 ball(c,0,0,r,['#fff1e5','#fb97d2','#b240a8','#52266e']);
 c.rotate(t*5.6-.7);
 c.beginPath();c.ellipse(0,0,r*.96,r*.27,0,0,tau);
 c.lineWidth=r*.073;c.strokeStyle='#52244da6';c.stroke();
 c.beginPath();c.ellipse(0,-r*.046,r*.94,r*.22,0,0,Math.PI);
 c.lineWidth=r*.021;c.strokeStyle='#ffdca0b4';c.stroke();c.restore();
 // Glints on the near track edge help separate the clear material and sphere.
 // Keep the far side of the loop untouched and out of the sphere mask.
 c.save();
 const lower=2*Math.sin(t*5.1);ellipse(c,X,Y+r*.76,r*.84,r*.14);c.clip();
 c.globalAlpha=.22;c.drawImage(img,-lower,0,w,h);c.restore();
}


const bowlingGeometry={
 desktop:{center:[590,581,93],pin:[789,429,20],patch:[468,464,710,873]},
 mobile:{center:[281,884,93],pin:[485,650,22],patch:[147,762,398,1126]},
};
const bowlingPatches=new WeakMap;
function bowlingLanePatch(plate,rect){
 let a=bowlingPatches.get(plate);if(a)return a;
 const [x,y,x1,y1]=rect,w=x1-x,h=y1-y;
 a=poolCanvas(w,h);const c=a.getContext('2d');
 c.drawImage(plate,x,y,w,h,0,0,w,h);
 c.globalCompositeOperation='destination-in';c.translate(w/2,h/2);c.scale(w/2,h/2);
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,'#fff');g.addColorStop(.82,'#fff');g.addColorStop(1,'#fff0');
 c.fillStyle=g;ellipse(c,0,0,1,1);c.fill();
 bowlingPatches.set(plate,a);return a;
}
function bowling(c,img,t,w,h,_unused,plate){
 if(!plate?.naturalWidth)return;
 const p=w<h,{center,pin,patch}=bowlingGeometry[p?'mobile':'desktop'];
 const hit=2.34;
 if(t>=hit+.065){
  // Cut on impact, not a sheet of standing pins dissolving through falling ones.
  c.drawImage(plate,0,0,w,h);
  light(c,pin[0],pin[1],p?97:103,p?45:39,'#ffe4be',
    .42*(1-step(t,hit+.08,hit+.32)));
  return;
 }
 const q=clamp((t-.32)/(hit-.32)),k=q*(1.37-.37*q);
 const x=mix(center[0],pin[0],k)-(p?10:16)*Math.sin(k*Math.PI);
 const y=mix(center[1],pin[1],k);
 const r=mix(center[2],pin[2],k);
 c.drawImage(bowlingLanePatch(plate,patch),patch[0],patch[1]);
 // The reflections travel with the ball and don't leave a static dark hole.
 c.save();c.globalAlpha=.23;c.translate(x,y+r*.93);c.scale(1,-.59);
 poolSprite(c,img,center,0,r*.99,r);c.restore();
 c.save();c.translate(x,y);c.rotate(-q*3.9);
 poolSprite(c,img,center,0,0,r);c.restore();
 if(t>=hit){
  const r=pin[2];
  // Cue the leading strike at exact contact before the existing impact plate.
  const f=step(t,hit,hit+.055);
  c.save();c.globalAlpha=f*.58;
  light(c,pin[0]+r*.32,pin[1]-r*.08,r*2.1,r*1.38,'#ffdfa4');
  c.restore();
 }
}

function dart(c,img,t,w,h,[u,v,r,fromX,fromY]){
 const X=u*w,Y=v*h,s=r*Math.min(w,h),j=step(t,1.21,1.74),flash=step(t,1.74,2.10);
 const x=mix(fromX*w,X,1.39*j-.39),y=mix(fromY*h,Y,1.39*j-.39);
 const dt=t-1.74,flex=dt>0?Math.sin(dt*42)*.15*Math.exp(-dt*11):0;
 const dx=(fromX-u)*w,dy=(fromY-v)*h,a=Math.atan2(dy,dx);
 if(t>=1.21){
  c.save();c.translate(x,y);c.rotate(a+flex);
  stroke(c,0,0,s*.93,0,s*.036,'#f4ddb2');
  stroke(c,s*.17,s*.013,s*.50,s*.013,s*.069,'#44374f');
  c.beginPath();c.moveTo(s*.64,0);c.lineTo(s*.86,-s*.109);c.lineTo(s*1.05,0);c.lineTo(s*.78,s*.11);c.closePath();c.fillStyle='#bb4d63';c.fill();c.restore();
 }
 const ring=step(t,1.77,2.87);
 arcadeRing(c,X,Y,s*.91,Math.min(.61,ring)*(.68+.22*Math.sin(t*5)**2),'#eda07d');
 light(c,X,Y,s*.24,s*.24,'#ffd29d',Math.sin(Math.PI*flash)*.78);
}
// Original plate positions, measured independently for each composition.
// The correction plates are generated once from surrounding felt (no extra assets).
const poolGeometry={
  desktop:{cue:[673,694,38],red:[1007.5,535,31.5],pocket:[1150,443],openingY:454,
    cloth:[[0,591],[1094,442],[1149,455],[1196,453],[1508,900],[0,900]],
    repairs:[[620,649,735,755],[956,495,1066,584]],donors:[[-154,19],[-125,24]]},
  mobile:{cue:[214,986,43],red:[569.5,684,35],pocket:[763,610],openingY:625,
    cloth:[[0,531],[711,608],[753,625],[772,622],[375,1559],[0,1482]],
    repairs:[[159,935,273,1059],[520,639,623,735]],donors:[[145,40],[-150,27]]},
};
const poolSurfaces=new WeakMap;
function poolCanvas(w,h){
 const c=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas');
 c.width=w;c.height=h;return c;
}
function poolFelt(img,w,h,geometry){
 let clean=poolSurfaces.get(img);
 if(clean?.width===w&&clean.height===h)return clean;
 clean=poolCanvas(w,h);
 const c=clean.getContext('2d',{willReadFrequently:true});
 c.drawImage(img,0,0,w,h);
 for(let n=0;n<2;n++){
  const [x,y,rx,ry]=geometry.repairs[n],pw=rx-x,ph=ry-y;
  const [dx,dy]=geometry.donors[n];
  const patch=c.getImageData(x,y,pw,ph),p=patch.data,old=p.slice();
  const tex=c.getImageData(x+dx-3,y+dy-3,pw+6,ph+6).data;
  const ii=(j,k,ch)=>(k*pw+j)*4+ch;
  const tx=(j,k,ch)=>((k+3)*(pw+6)+j+3)*4+ch;
  for(let row=1;row<ph-1;row++)for(let col=1;col<pw-1;col++){
   const u=col/(pw-1),v=row/(ph-1);
   const alpha=smooth(Math.min(col,row,pw-1-col,ph-1-row)/7);
   for(let ch=0;ch<3;ch++){
    // Coons interpolation follows both light gradients, then restores the
    // fine felt detail taken from a nearby unoccupied part of this same table.
    const horizontal=mix(old[ii(0,row,ch)],old[ii(pw-1,row,ch)],u);
    const vertical=mix(old[ii(col,0,ch)],old[ii(col,ph-1,ch)],v);
    const corners=mix(mix(old[ii(0,0,ch)],old[ii(pw-1,0,ch)],u),
      mix(old[ii(0,ph-1,ch)],old[ii(pw-1,ph-1,ch)],u),v),i=tx(col,row,ch);
    const lo=(tex[tx(col-2,row,ch)]+tex[tx(col+2,row,ch)]+
      tex[tx(col,row-2,ch)]+tex[tx(col,row+2,ch)])/4;
    p[ii(col,row,ch)]=mix(old[ii(col,row,ch)],horizontal+vertical-corners+(tex[i]-lo)*.86,alpha);
   }
  }
  c.putImageData(patch,x,y);
 }
 poolSurfaces.set(img,clean);
 return clean;
}
function poolClothPath(c,points){
 c.beginPath();
 points.forEach(([x,y],i)=>{if(i)c.lineTo(x,y);else c.moveTo(x,y)});
 c.closePath();
}
function poolShadow(c,x,y,r,cloth){
 const X=x+2,Y=y+r*.96;
 c.save();poolClothPath(c,cloth);c.clip();
 c.translate(X,Y);c.scale(r*1.22,r*.37);
 const g=c.createRadialGradient(0,0,0,0,0,1);
 g.addColorStop(0,'#071421cc');g.addColorStop(.57,'#0714219c');g.addColorStop(1,'transparent');
 ellipse(c,0,0,1,1);c.fillStyle=g;c.fill();c.restore();
}
function poolSprite(c,img,[ox,oy,sr],x,y,r,band=1){
 c.save();ellipse(c,x,y,r,r);c.clip();
 if(band<1){
  c.beginPath();c.rect(x-r-1,y-r-1,r*2+2,(r*2+1)*band);c.clip();
 }
 // Light stays in room coordinates; do not rotate the photographed highlight.
 c.drawImage(img,ox-sr,oy-sr,sr*2,sr*2,x-r,y-r,r*2,r*2);
 c.restore();
}
function pool(c,img,t,w,h){
 const G=poolGeometry[w<h?'mobile':'desktop'],{cue,red,pocket,openingY,cloth}=G;
 const [rx,ry,r0]=red,[px,py]=pocket;
 const mag=Math.hypot(px-rx,py-ry),nx=(px-rx)/mag,ny=(py-ry)/mag;
 // One common center-to-center normal controls contact, impulse, and target path.
 // At the contact instant the rim-to-rim distance is the sum of the radii.
 const hitR=mix(cue[2],r0,.75),distance=hitR+r0;
 const ix=rx-nx*distance,iy=ry-ny*distance;
 const dx=ix-cue[0],dy=iy-cue[1],vel=Math.hypot(dx,dy);
 const along=(dx*nx+dy*ny)/vel;
 const tangX=dx/vel-along*nx,tangY=dy/vel-along*ny;
 const start=.52,hit=1.60,lip=2.62,fallEnd=2.92;
 c.drawImage(poolFelt(img,w,h,G),0,0,w,h);
 const cueT=clamp((t-start)/(hit-start));
 const approach=1-(1-cueT)*(1-cueT*.43);
 const drift=1-Math.pow(1-clamp((t-hit)/.79),2);
 const cueX=mix(cue[0],ix,approach)+tangX*122*drift,cueY=mix(cue[1],iy,approach)+tangY*122*drift;
 const cueR=mix(cue[2],hitR,approach);
 const travel=clamp((t-hit)/(lip-hit));
 const redT=travel*(1.44-.44*travel);
 const depth=Math.pow(clamp((t-lip)/(fallEnd-lip)),2);
 const redX=mix(rx,px,redT)+nx*depth*8;
 const redR=mix(r0,r0*.89,redT);
 const redY=mix(ry,py,redT)+depth*(redR*2.04+Math.max(0,openingY-py));
 poolShadow(c,cueX,cueY,cueR,cloth);
 if(t<lip)poolShadow(c,redX,redY,redR,cloth);
 poolSprite(c,img,cue,cueX,cueY,cueR);
 if(t<fallEnd){
  // Upon crossing the mouth the ball drops at constant apparent size.
  // The near lip, not an opacity or scale transition, hides it.
  const exposed=1-clamp((redY+redR-openingY)/(2*redR))*step(t,lip,lip+.070);
  if(exposed>0)poolSprite(c,img,red,redX,redY,redR,exposed);
 }
}

const pinRoutes={
 desktop:{
  source:[858,700,34],repair:[817,657,905,760],donor:[-85,-82],gate:[580,125],lip:155,
  route:[
   [.33,.87,[858,700],[840,615],[719,517],[689,434]],
   [.87,1.20,[689,434],[641,471],[532,446],[482,370]],
   [1.20,1.64,[482,370],[468,333],[456,294],[475,254]],
   [1.64,2.06,[475,254],[496,220],[544,201],[559,175]],
   [2.06,2.76,[559,175],[571,156],[579,143],[581,126]],
  ],
  beats:[[.87,686,422],[1.20,468,376],[1.64,477,250],[2.72,580,125]],
 },
 mobile:{
  source:[418,1091,32],repair:[375,1046,462,1144],donor:[-34,-77],gate:[480,322],lip:366,
  route:[
   [.33,.94,[418,1091],[401,948],[373,799],[379,698]],
   [.94,1.25,[379,698],[294,690],[253,628],[276,570]],
   [1.25,1.78,[276,570],[285,538],[276,483],[319,418]],
   [1.78,2.14,[319,418],[354,378],[441,402],[466,367]],
   [2.14,2.76,[466,367],[481,346],[480,337],[480,319]],
  ],
  beats:[[.94,396,687],[1.25,263,565],[1.78,329,414],[2.72,480,322]],
 },
};
function pinball(c,img,t,w,h){
 const G=pinRoutes[w<h?'mobile':'desktop'];
 // Reuse the local felt-patch engine, this time for one stationary artwork ball.
 // The machine's inactive spring/launcher hardware is kept.
 c.drawImage(pinClean(img,w,h,G),0,0,w,h);
 const [X,Y]=challengeTrack(t,G.route),k=clamp((t-.33)/2.43);
 const r=G.source[2]*(1-.52*k);
 if(t<=2.82){
  c.save();
  if(t>2.21){
   // The metal gate holds the ball until it is behind the upper sill.
   const back=mix(G.lip-r*2,G.lip+r,step(t,2.22,2.79));
   c.beginPath();c.rect(0,back,w,h-back);c.clip();
  }
  c.fillStyle='#1a101a6a';ellipse(c,X+2,Y+r*.78,r*.89,r*.23);c.fill();
  poolSprite(c,img,G.source,X,Y,r);c.restore();
 }
 for(const [at,x,y] of G.beats){
  const a=t<at?0:Math.exp(-(t-at)*11)*step(t,at,at+.029);
  light(c,x,y,36,27,'#ffdf98',a*.69);
 }
}
const pinSurfaces=new WeakMap;
function pinClean(img,w,h,G){
 let out=pinSurfaces.get(img);if(out)return out;
 out=poolCanvas(w,h);const c=out.getContext('2d');
 c.drawImage(img,0,0,w,h);
 const [x,y,ex,ey]=G.repair,W=ex-x,H=ey-y,[dx,dy]=G.donor;
 const [sx,sy,r]=G.source,patch=c.getImageData(x,y,W,H);
 const p=patch.data,under=p.slice(),texture=c.getImageData(x+dx-3,y+dy-3,W+6,H+6).data;
 const j=(x,y,k)=>(y*W+x)*4+k, q=(x,y,k)=>((y+3)*(W+6)+x+3)*4+k;
 for(let row=1;row<H-1;row++)for(let col=1;col<W-1;col++){
  const ax=col+x-sx,ay=row+y-sy;
  const b=Math.hypot(ax,ay),sh=Math.hypot(ax*.90,(ay-r*.97)*1.64);
  const pick=1-smooth(Math.min(b,sh)/(r*.14)-8.1);
  if(pick<=0)continue;
  const u=col/(W-1),v=row/(H-1);
  const edge=smooth(Math.min(col,row,W-1-col,H-1-row)/6);
  for(let k=0;k<3;k++){
   const hor=mix(under[j(0,row,k)],under[j(W-1,row,k)],u);
   const ver=mix(under[j(col,0,k)],under[j(col,H-1,k)],v);
   const corners=mix(mix(under[j(0,0,k)],under[j(W-1,0,k)],u),
    mix(under[j(0,H-1,k)],under[j(W-1,H-1,k)],u),v);
   const micro=texture[q(col,row,k)]-(texture[q(col-2,row,k)]+texture[q(col+2,row,k)]
    +texture[q(col,row-2,k)]+texture[q(col,row+2,k)])*.25;
   p[j(col,row,k)]=mix(under[j(col,row,k)],clamp(hor+ver-corners+micro*.66,0,255),edge*pick);
  }
 }
 c.putImageData(patch,x,y);
 pinSurfaces.set(img,out);return out;
}


const basketRim={
 desktop:{score:[798,96,145,56],rim:800,approach:[
  [.48,1.17,[925,998],[918,584],[859,224],[840,206]],
  [1.17,1.98,[840,206],[809,198],[793,252],[800,308]],
  [1.98,2.28,[800,308],[799,344],[800,400],[801,459]],
  [2.28,2.66,[801,459],[800,492],[793,536],[807,581]],
  [2.66,2.99,[807,581],[810,548],[833,534],[845,618]],
  [2.99,3.53,[845,618],[852,649],[863,769],[885,981]],
 ],front:[[716,302,746,321,856,327,883,301],[734,316,745,350,765,392,786,421],[761,322,774,361,810,408,826,424],[840,321,836,359,801,407,781,424],[869,313,860,354,835,408,816,425]],gate:847,land:581},
 mobile:{score:[452,288,143,42],rim:453,approach:[
  [.48,1.16,[399,1720],[482,1080],[519,433],[493,377]],
  [1.16,1.98,[493,377],[461,365],[445,451],[453,523]],
  [1.98,2.31,[453,523],[453,565],[450,635],[453,714]],
  [2.31,2.76,[453,714],[453,775],[454,854],[455,899]],
  [2.76,3.05,[455,899],[460,848],[477,829],[489,958]],
  [3.05,3.74,[489,958],[502,1052],[517,1228],[544,1694]],
 ],front:[[340,514,372,542,530,548,565,512],[352,525,365,576,393,644,433,687],[395,535,409,583,471,668,492,686],[511,531,502,580,432,664,410,685],[551,518,536,580,504,658,467,686]],gate:1334,land:899},
};
const basketForeground=new WeakMap;
function basket(c,img,t,w,h){
 const p=w<h,G=basketRim[p?'mobile':'desktop'],[sx,sy,sw,sh]=G.score;
 c.save();c.font=(p?'700 54px':'700 47px')+' monospace';
 c.textAlign='center';c.textBaseline='middle';
 c.fillStyle=t>=2.29?'#c8f4a7':'#ffb879';c.shadowColor=c.fillStyle;c.shadowBlur=4;
 c.fillText(t>=2.29?'00  +2':'01',sx,sy,sw*2);c.restore();
 if(t<.48||t>G.approach.at(-1)[1])return;
 const [x,y]=challengeTrack(t,G.approach);
 const hit=p?2.76:2.66;
 const R=mix(p?83:61,p?52:39,step(t,.48,1.98))+mix(0,p?32:30,step(t,2.31,3.74));
 c.save();
 if(t>2.57){
  c.beginPath();c.rect(0,0,w,G.gate);c.clip();
  const close=step(t,2.54,hit),d=step(t,hit,hit+.17);
  c.fillStyle='rgba(34,13,20,'+(.3*close-.1*d)+')';
  ellipse(c,x+1,Math.max(y+R,G.land+R),R*.92,R*.24);c.fill();
 }
 c.translate(x,y);c.rotate(t*4.5);
 ball(c,0,0,R,['#ffe0ac','#df9146','#ae612e','#573126']);
 c.beginPath();c.ellipse(0,0,R*.46,R*.99,0,0,tau);c.strokeStyle='#482a25';c.lineWidth=R*.069;c.stroke();
 stroke(c,-R*.966,R*.11,R*.99,R*.11,R*.062,'#482a25');
 c.restore();
 if(t>=1.81&&t<=2.46){
  // Repaint only the foreground strands and front rim from the plate.
  // Back rim remains behind the ball; it can continue through the net.
  let fg=basketForeground.get(img);
  if(!fg){
   fg=poolCanvas(w,h);const fc=fg.getContext('2d');
   fc.drawImage(img,0,0,w,h);fc.globalCompositeOperation='destination-in';
   fc.beginPath();
   for(const [ax,ay,bx,by,cx,cy,dx,dy] of G.front){
    fc.moveTo(ax,ay);fc.bezierCurveTo(bx,by,cx,cy,dx,dy);
   }
   fc.lineWidth=p?7:5;fc.strokeStyle='#fff';fc.stroke();basketForeground.set(img,fg);
  }
  c.drawImage(fg,0,0);
 }
 if(p&&t>3.16){
  // The two nearest tubular rails are in front of the returning ball.
  c.drawImage(img,75,1190,741,27,75,1190,741,27);
  c.drawImage(img,72,1261,755,25,72,1261,755,25);
 }
}

function downhill(c,img,t,w,h,[u,v]){
 const p=w<h,k=step(t,1.16,3.13);
 const burst=Math.sin(Math.PI*k)**1.7;
 if(burst<=0)return;
 const chute=p?[[.492,.45],[.54,.60],[.82,.814],[.14,.814],[.46,.60]]
              :[[.477,.46],[.54,.61],[.83,.99],[.16,.99],[.43,.62]];
 c.save();c.beginPath();
 chute.forEach(([x,y],i)=>i?c.lineTo(x*w,y*h):c.moveTo(x*w,y*h));c.closePath();c.clip();
 // Near ties and specular highlights move toward the viewer along the rails.
 for(let i=0;i<15;i++){
  const k0=(k*2+(i%5)/5)%1, depth=k0**2.12,side=((i%3)-1)*.99;
  const xx=w*(u+side*(.015+.31*depth)),yy=h*(v-.105+.54*depth);
  const len=(3+36*depth)*burst, a=.26*burst*Math.sin(k0*Math.PI);
  if(len>0) stroke(c,xx,yy,xx+(xx-u*w)*.14*burst,yy+len,1.15+1.22*depth,`rgba(255,222,170,${a})`);
 }
 c.restore();
}
function lock(c,img,t,w,h,[u,v,r,ix,iy],plate){
 const R=r*Math.min(w,h),mobile=w<h;
 // Three engraved drums: active texture is confined to the metal cylinders.
 const rings=mobile
  ?[[[558,556,631],[631,524,605],[706,509,592],[779,516,597],[833,538,618]],
    [[559,665,746],[631,628,719],[707,612,702],[780,621,712],[844,640,734]],
    [[558,779,859],[631,750,841],[707,732,828],[779,737,824],[847,758,831]]]
  :[[[255,820,927],[322,796,914],[396,791,902],[461,798,909],[534,821,933]],
    [[256,946,1057],[321,925,1044],[395,920,1033],[462,928,1041],[536,949,1060]],
    [[255,1074,1186],[324,1055,1176],[395,1048,1169],[465,1057,1166],[538,1080,1182]]];
 const edges=(rows,y)=>{
  const i=rows.findIndex(r=>r[0]>=y),j=Math.max(1,i<0?rows.length-1:i);
  const [y0,a,b]=rows[j-1],[y1,c,d]=rows[j],p=clamp((y-y0)/(y1-y0),0,1);
  return [mix(a,c,p),mix(b,d,p)];
 };
 rings.forEach((rows,i)=>{
  const k=step(t,.44+i*.37,1.57+i*.43),first=rows[0][0],drum=rows.at(-1)[0]-first,d=(1-k)*(i===1?-.19:.20);
  if(Math.abs(d)<.0006)return;
  c.save();c.beginPath();
  rows.forEach(([y,x],j)=>j?c.lineTo(x,y):c.moveTo(x,y));
  for(const [y,,x] of [...rows].reverse())c.lineTo(x,y);
  c.closePath();c.clip();
  // Project engraved strips onto each measured curved drum without shifting the housing.
  const strips=48,slice=drum/strips;
  for(let j=0;j<strips;j++){
   const f=(j+.50)/strips,weight=Math.sin(f*Math.PI)**.8;
   const srcY=first+clamp(f-d*weight,0,1)*drum-slice*.5,destY=first+j*slice;
   const [s0,s1]=edges(rows,srcY+slice*.5),[d0,d1]=edges(rows,destY+slice*.5);
   c.drawImage(img,s0,srcY,s1-s0,slice,d0,destY,d1-d0,slice+.4);
  }
  c.restore();
 });
 // Last resin mark seats at 2.43 before the separate dark-compartment reveal.
 if(plate?.complete&&plate.naturalWidth){
  const p=step(t,2.62,3.10);c.save();c.globalAlpha=p;c.drawImage(plate,0,0,w,h);c.restore();
 }
 light(c,ix*w,iy*h,R*.84,R*.63,'#a7e5ad',step(t,2.84,3.34)*(.55+.13*Math.sin(t*4)));
}
function toss(c,img,t,w,h,[cx,rim,shoulder,r,fx,fy,outline]){
 // One thrown ring. The back half sits behind the traced glass, never
 // painted across it; the front half remains visible on the shoulder.
 if(t<.38)return;
 const impact=2.12, flight=clamp((t-.38)/(impact-.38)), dt=Math.max(0,t-impact);
 let x=mix(fx,cx,1-(1-flight)**2.6)*w;
 const loft=(fy+shoulder)/2-rim+.115;
 let y=(mix(fy,shoulder,flight)-loft*4*flight*(1-flight))*h;
 let skew=(1-flight)*-.44+.10*Math.sin(flight*2*tau)*(1-flight);
 let tilt=.28+.28*Math.sin(Math.PI*flight)**2;
 const radius=r*Math.min(w,h)*(1+.38*(1-flight));
 if(dt>0){
  // Successive contact arcs start and end at zero height, with an abrupt
  // change in vertical velocity only at an actual bounce.
  const bounce=(a,b,height)=>dt>a&&dt<b?height*4*((dt-a)/(b-a))*(1-(dt-a)/(b-a)):0;
  y=shoulder*h-bounce(0,.25,radius*.28)-bounce(.25,.405,radius*.09);
  skew=.105*Math.sin(Math.PI*dt/.20)*(1-step(dt,0,.53));
  tilt=.28+.095*Math.sin(Math.PI*dt/.20)*(1-step(dt,0,.53));
  x+=(radius*.048)*Math.sin(dt*17)*(1-step(dt,0,.53));
 }
 const bottle=new Path2D();
 outline.forEach(([X,Y],i)=>i?bottle.lineTo(X*w,Y*h):bottle.moveTo(X*w,Y*h));bottle.closePath();
 const outside=new Path2D();
 outside.rect(-w,-h,w*3,h*3);outside.addPath(bottle);
 if(dt>0){
  c.save();c.clip(bottle);
  const shade=(1-step(Math.abs(y-shoulder*h),0,radius*.55))*.36;
  c.fillStyle='#190e21';c.globalAlpha=shade;
  ellipse(c,x+radius*.10,y+radius*.14,radius*.70,radius*.13);c.fill();
  c.restore();
 }
 function arc(from,to){
  c.save();c.translate(x,y);c.rotate(skew);
  const draw=(width,ink,shift=0)=>{
   c.beginPath();c.ellipse(0,shift,radius,radius*tilt,0,from,to);
   c.lineCap='butt';c.lineWidth=radius*width;c.strokeStyle=ink;c.stroke();
  };
  const lacquer=c.createLinearGradient(-radius,-radius*tilt,radius,radius*tilt);
  lacquer.addColorStop(0,'#fda957');lacquer.addColorStop(.28,'#df741e');
  lacquer.addColorStop(.77,'#a34519');lacquer.addColorStop(1,'#e98a35');
  draw(.193,'#743515',radius*.028);draw(.170,lacquer);
  const shine=c.createLinearGradient(-radius,0,radius,0);
  shine.addColorStop(0,'#fff1b1');shine.addColorStop(.52,'#ffba57');shine.addColorStop(1,'#d56b25');
  draw(.041,shine,-radius*.041);c.restore();
 }
 c.save();c.clip(outside,'evenodd');
 arc(Math.PI-.022,tau+.022);c.restore();
 arc(-.015,Math.PI+.015);
}
const effects=[claw,capsule,bowling,dart,pool,pinball,basket,downhill,lock,toss];
const startCaption=[3.71,3.69,3.53,3.53,3.51,3.59,3.49,3.71,3.58,3.66];
function frame(c,img,t,item,i,p,a,plate){
 const w=p?900:1600,h=p?1600:900,k=step(t,0,5);
 const dive=i===7?step(t,1.16,3.06):0, z=1.045+.055*k+.135*dive;
 const dx=((i%3)-1)*w*.019*(k-.5),dy=h*(.008*k-(dive*.039));
 c.save();
 try{
  c.resetTransform();c.save();
  try{c.translate(w/2+dx,h/2+dy);c.scale(z,z);c.translate(-w/2,-h/2);c.drawImage(img,0,0,w,h);effects[i](c,img,t,w,h,a,plate);}
  finally{c.restore()}
  const b=step(t,startCaption[i],4.18);
  if(b>0){
   const band=p&&i===0?.852:.70;
   const grad=c.createLinearGradient(0,h*band,0,h);grad.addColorStop(0,'transparent');grad.addColorStop(1,'#0d071be5');
   c.fillStyle=grad;c.globalAlpha=b*.85;c.fillRect(0,h*band,w,h*(p&&i===0?.148:.30));
   c.globalAlpha=b;c.fillStyle='#fff0da';c.shadowColor='#160822';c.shadowBlur=8;c.shadowOffsetY=3;
   c.textAlign='center';c.textBaseline='middle';c.font=(p?41:38)+'px "Songti TC","Noto Serif CJK TC",serif';
   c.fillText(item.caption,w/2,h*(p&&i===0?.947:.880)+7*(1-b),w*.93);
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
