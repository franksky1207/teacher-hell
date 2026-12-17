import {privateTimeLayer} from "../../../private-time-layer.r-5840387379504759.js";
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
function filterDarkroomPrint(photo){
 const filtered=typeof OffscreenCanvas==='function'?new OffscreenCanvas(photo.width,photo.height):document.createElement('canvas');
 filtered.width=photo.width;filtered.height=photo.height;
 const ink=filtered.getContext('2d');
 ink.filter='sepia(.3) contrast(.90) brightness(.88)';ink.drawImage(photo,0,0);
 return filtered;
}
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
// Native art coordinates: trace the part, its cast shadow on the work surface,
 // and the receiving aperture separately. The donor plate never travels.
const hobbyParts={
 model:[
  [[1042,657],'M1002 646 Q1006 640 1018 647 Q1022 626 1043 627 Q1068 628 1069 663 Q1088 663 1087 676 Q1088 687 1067 680 Q1048 696 1018 681 L1017 667 Q997 664 1002 646Z',[994,622,98,78],[119,13],[263,497],'M249 487 Q259 476 269 486 Q279 500 268 511 Q256 516 249 503Z',[.37,.52],-12],
  [[614,1231],'M574 1247 Q566 1227 585 1210 Q608 1191 628 1198 Q643 1201 650 1201 Q667 1201 657 1217 L648 1227 Q670 1224 667 1240 Q654 1249 645 1244 Q627 1265 594 1259 Q580 1275 571 1268 Q566 1261 574 1247Z',[560,1192,121,89],[108,16],[318,743],'M297 726 Q309 714 327 720 Q344 728 345 745 Q344 763 330 771 Q310 777 294 762 Q286 744 297 726Z',[.68,.88],-31]
 ],
 cottage:[
  [[1020,785],'M973 795 L1001 763 L1025 757 Q1022 748 1036 747 Q1049 747 1051 754 L1051 761 L1065 763 L1067 794 L1010 810 L973 802Z',[968,743,114,77],[128,14],[992,350],'M968 333 L977 326 L1023 351 L1010 371 L982 360 L964 346Z',[.79,.70],25],
  [[423,1306],'M340 1317 L350 1300 L407 1265 Q422 1254 434 1257 Q466 1254 492 1278 Q509 1291 508 1309 L433 1350 L407 1353 L342 1343Z',[330,1250,205,119],[-193,112],[647,817],'M578 800 Q589 799 599 789 Q615 783 632 797 Q645 801 654 795 Q670 783 685 789 Q698 793 702 804 L706 844 L580 850Z',[.82,.68],30]
 ],
 puzzle:[
  [[1121,823],'M1064 797 Q1067 784 1084 793 L1090 800 L1109 786 L1131 798 Q1141 804 1146 800 Q1147 796 1140 793 Q1141 786 1150 790 Q1166 793 1157 802 L1153 806 L1183 822 L1168 836 Q1169 841 1177 840 Q1184 844 1179 850 Q1171 859 1156 848 L1140 862 L1107 849 Q1105 861 1095 859 Q1082 856 1088 846 Q1094 846 1094 841 L1063 828 Q1060 825 1064 822 L1077 809 Q1085 804 1078 804 Q1067 811 1064 797Z',[1056,781,136,94],[10,100],[998,751],'M960 733 L981 735 Q989 735 988 729 Q993 720 1004 723 Q1012 726 1006 732 L1009 735 L1031 733 L1033 747 Q1036 749 1043 746 Q1054 746 1053 755 Q1051 762 1044 756 Q1036 755 1036 763 L1041 774 L1010 776 Q1006 774 1010 769 Q1017 762 1004 760 Q984 759 991 771 Q995 775 988 776 L963 776 L959 756 Q980 765 980 754 Q978 747 968 751 L959 750Z',[.76,.68],-23],
  [[593,1400],'M521 1397 L528 1374 Q531 1368 544 1371 Q559 1378 571 1371 Q574 1368 574 1357 Q573 1346 586 1346 Q607 1345 614 1358 L610 1368 Q609 1378 627 1376 Q638 1372 634 1368 Q632 1362 639 1363 L663 1371 Q673 1372 667 1384 L640 1457 L633 1471 L519 1453 L515 1447 L519 1429 Q522 1420 532 1424 Q545 1426 547 1414 Q549 1402 536 1405 Q523 1406 521 1397Z',[504,1338,178,152],[181,7],[524,1294],'M481 1274 L501 1272 Q511 1273 507 1268 Q496 1261 507 1256 Q524 1249 532 1258 Q535 1263 530 1269 Q529 1275 539 1275 L560 1270 L569 1279 Q586 1269 589 1286 Q592 1295 581 1295 Q573 1293 574 1302 L584 1322 L497 1335 L490 1314 Q487 1304 483 1306 Q473 1313 469 1304 Q465 1295 475 1293 Q484 1297 489 1293Z',[.80,.68],-17]
 ]
};
const hobbyRests=new WeakMap();
function hobbyPatch(c,im,rect,offset,key,edge=6,trace=null){
 let saved=hobbyRests.get(im);
 if(!saved)hobbyRests.set(im,saved=new Map());
 if(!saved.has(key)){
  const [x,y,w,h]=rect,[dx,dy]=offset;
  const layer=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas');
  layer.width=w;layer.height=h;
  const p=layer.getContext('2d');
  p.drawImage(im,x+dx,y+dy,w,h,0,0,w,h);
  // The portrait puzzle lies across the edge of the lamp's reflection.
  // Match the donor's low-frequency illumination to the visible tabletop
  // on each side of the cut; preserve its actual wood grain.
  if(key==='puzzle'&&w>150){
   const patch=p.getImageData(0,0,w,h);
   p.drawImage(im,x,y,w,h,0,0,w,h);
   const original=p.getImageData(0,0,w,h).data;
   const delta=(xx,yy,ch)=>{
    let sum=0,n=0;
    for(let row=Math.max(0,yy-8);row<=Math.min(h-1,yy+8);row++)
     for(let col=xx;col<xx+5;col++){
      const k=(row*w+col)*4+ch;sum+=original[k]-patch.data[k];n++;
     }
    return Math.min(65,Math.max(-65,sum/n));
   };
   const matched=new ImageData(new Uint8ClampedArray(patch.data),w,h);
   for(let yy=0;yy<h;yy++)for(let ch=0;ch<3;ch++){
    const left=delta(2,yy,ch),right=delta(w-7,yy,ch);
    for(let xx=0;xx<w;xx++){
     const k=(yy*w+xx)*4+ch;
     matched.data[k]=patch.data[k]+left+(right-left)*xx/(w-1);
    }
   }
   p.putImageData(matched,0,0);
  }
  p.globalCompositeOperation='destination-in';
  if(trace){
   p.translate(-x,-y);p.filter='blur(1.3px)';p.lineWidth=edge;p.lineJoin='round';
   p.fill(trace);p.stroke(trace);
  }else{
   for(const [a,b,d,e] of [[0,0,edge,0,w],[w,0,w-edge,0,w],[0,0,0,edge,h],[0,h,0,h-edge,h]]){
    const g=p.createLinearGradient(a,b,d,e);g.addColorStop(0,'transparent');g.addColorStop(1,'black');
    p.fillStyle=g;p.fillRect(0,0,w,h);
   }
  }
  saved.set(key,layer);
 }
 c.drawImage(saved.get(key),rect[0],rect[1]);
}
function hobbyInstall(c,im,t,w,h,kind){
 if(t<=.58)return;
 const [[sx,sy],part,rect,offset,[x,y],aperture,[ax,ay],turn]=hobbyParts[kind][w===900?1:0];
 const lift=segment(t,.58,.94),reach=segment(t,.86,2.03),seat=segment(t,2.04,2.41);
 const rise=kind==='model'?(w===900?72:75):kind==='puzzle'?27:42;
 const arc=kind==='model'?Math.sin(Math.PI*reach)*(w===900?-109:-83):0;
 const px=sx+(x-sx)*reach,py=sy+(y-sy)*reach-rise*lift*(1-seat)+arc;
 const angle=turn*Math.PI/180*reach;
 const surface=kind==='puzzle'?5:8;
 c.save();c.globalAlpha=segment(t,.58,.67);
 hobbyPatch(c,im,rect,offset,kind,kind==='puzzle'&&w===900?10:6);
 c.restore();
 if(reach<.96){
  c.save();c.globalAlpha=.24*(1-reach)*lift;
  shape(c,px+4,sy+5,rect[2]*.34,surface,'#26170e');
  c.restore();
 }
 // Drop no farther than the same opening the painted part is about to cover.
 if(seat>.75){c.save();c.clip(new Path2D(aperture));}
 c.save();
 c.translate(px,py);c.rotate(angle);
 c.scale(1+(ax-1)*reach,1+(ay-1)*reach);c.translate(-sx,-sy);
 c.clip(new Path2D(part));c.drawImage(im,0,0,w,h);c.restore();
 if(seat>.75){
  // Fill the exact receiver silhouette with that same piece's face, not the donor board.
  c.globalAlpha=segment(t,2.29,2.41);
  const rcv=kind==='puzzle'?(w===900?[465,1247,130,91]:[954,719,103,61]):kind==='model'?(w===900?[287,714,60,62]:[247,475,28,42]):(w===900?[574,780,136,75]:[962,323,64,50]);
  const crop=kind==='model'?(w===900?[581,1205,59,39]:[1025,636,34,31]):kind==='puzzle'?(w===900?[548,1383,86,52]:[1094,809,51,28]):(w===900?[386,1281,69,40]:[995,765,38,24]);
  c.drawImage(im,...crop,...rcv);c.restore();
 }
}
function fitPart(c,im,t,w,h){hobbyInstall(c,im,t,w,h,'model');}
function watercolor(c,im,t,w,h,[x,y,r]){
 const k=segment(t,.30,3.34);
 if(k<=0)return;
 const portrait=w===900;
 const paper=new Path2D(portrait?'M0 804 L516 640 L915 1241 L207 1489 L0 1220Z':'M292 421 L1074 325 L1295 711 L359 839Z');
 c.save();c.clip(paper);
 c.globalCompositeOperation='multiply';
 for(let bank=0;bank<2;bank++){
  for(let j=0;j<17;j++){
   const seed=j+31*bank,delay=noise(seed+11)*.48;
   const bloom=segment(k,delay,Math.min(1,delay+.56));
   if(!bloom)continue;
   const side=bank?1:-1,center=x+side*r*(.36+.54*noise(seed+2)),cy=y+r*(noise(seed+54)-.52)*1.14;
   const R=r*(.055+noise(seed+6)*.16)*(.24+.76*bloom);
   const color=c.createRadialGradient(center,cy,R*.04,center,cy,R*1.28);
   color.addColorStop(0,bank?'#6b82dc4d':'#de645342');
   color.addColorStop(.54,bank?'#8195de34':'#ed836d32');color.addColorStop(1,'transparent');
   c.globalAlpha=bloom*.64;c.fillStyle=color;c.beginPath();
   for(let n=0;n<=36;n++){
    const theta=n*pi2/36,edge=1+.17*Math.sin(theta*3+seed)+.12*Math.sin(theta*5-seed*.7)+.07*Math.cos(theta*7+seed*.32);
    const px=center+Math.cos(theta)*R*edge,py=cy+Math.sin(theta)*R*edge*.68;
    if(n)c.lineTo(px,py);else c.moveTo(px,py);
   }
   c.closePath();c.fill();
  }
 }
 c.restore();
}
function darkroom(c,im,t,w,h,[x,y,r,d],darkroomPrint){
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
function seedling(c,im,t,w,h){
 // A small continuous warp in the terminal leaf section instead of an
 // alpha-blended duplicate. Seam edges, stem and petiole are pinned.
 const [ax,ay,ww,hh]=w===900?[430,619,451,247]:[879,281,463,224];
 const a=segment(t,.37,3.5);
 if(!a)return;
 const v=(11*a+Math.sin(t*2.8)*a*2.4)*(w===900?.87:1);
 const n=26,dx=ww/n;
 const lens=u=>Math.sin(Math.PI*u)**2;
 for(let i=0;i<n;i++){
  const x=ax+i*dx,dy=-v*lens((i+.5)/n);
  if(Math.abs(dy)<.04)continue;
  c.drawImage(im,x,ay,dx+.22,hh*.61,x,ay,dx+.22,hh*.61+dy);
  c.drawImage(im,x,ay+hh*.61,dx+.22,hh*.39,x,ay+hh*.61+dy,dx+.22,hh*.39-dy);
 }
}
function pottery(c,im,t,w,h){
 const portrait=w===900;
 const [cx,cy,rx,ry]=portrait?[453,979,425,114]:[805,672,383,87];
 const a=segment(t,.31,3.64),spin=.21*a;
 if(!a)return;
 // Rotate the exposed wheel grain in the wheel's own tilted plane. The
 // center and stationary silhouette of the clay remain identical.
 c.save();shape(c,cx,cy,rx*.94,ry*.94);c.clip();
 const ring=new Path2D(portrait
  ?'M32 979 H320 Q331 995 363 1005 H540 Q580 995 586 979 H870 V1100 H32Z'
  :'M449 674 H683 Q688 681 722 682 H886 Q924 682 932 674 H1170 V762 H449Z');
 c.clip(ring);
 c.beginPath();c.ellipse(cx,cy,rx*.91,ry*.91,0,.27,Math.PI-.27);
 c.ellipse(cx,cy,rx*.52,ry*.52,0,Math.PI-.27,.27,true);c.closePath();c.clip();
 c.translate(cx,cy);c.scale(1,ry/rx);c.rotate(spin);c.scale(1,rx/ry);c.translate(-cx,-cy);
 c.globalAlpha=.77*segment(t,.31,.68);c.drawImage(im,0,0,w,h);
 for(let j=0;j<22;j++){
  const angle=j*.29,radius=rx*(.60+noise(j+81)*.28),len=.07+noise(j+30)*.24;
  c.globalAlpha=.12*a;
  c.strokeStyle=j%2?'#ddaf81':'#513b2f';
  c.lineWidth=.8+noise(j)*1.6;c.beginPath();c.ellipse(cx,cy,radius,radius*ry/rx,0,angle,angle+len);c.stroke();
 }
 c.restore();
 // Preserve terra-cotta; shallow exposure variation follows the turning
 // surface, not a sudden blue glaze or a copied clay silhouette.
 const shift=Math.sin(t*2.6)*rx*.048;
 const highlight=c.createRadialGradient(cx-rx*.11+shift,cy-ry*.48,0,cx-rx*.11+shift,cy-ry*.48,rx*.12);
 highlight.addColorStop(0,'#eab18336');highlight.addColorStop(1,'transparent');
 c.save();
 c.clip(new Path2D(portrait?'M312 789 Q452 737 584 789 L579 935 Q558 987 520 989 H388 Q334 977 318 930Z':'M667 415 Q804 377 943 412 Q941 595 890 653 Q808 688 710 654 Q666 613 667 415Z'));
 c.globalAlpha=a*.55;box(c,0,0,w,h,highlight);c.restore();
}
function cottage(c,im,t,w,h,d){
  hobbyInstall(c,im,t,w,h,'cottage');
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
function puzzle(c,im,t,w,h){hobbyInstall(c,im,t,w,h,'puzzle');}
const hobbyTwigs=[
 [[1203,199],[1198,136,92,72],[0,83]],
 [[739,558],[734,514,51,56],[5,-66]]
];
function hobbyTwigLayers(im,rect,clone,pivot){
 let saved=hobbyRests.get(im);
 if(!saved)hobbyRests.set(im,saved=new Map());
 if(saved.has('trim'))return saved.get('trim');
 const [x,y,w,h]=rect,[dx,dy]=clone;const layers=[];
 for(let j=0;j<2;j++){
  const layer=typeof OffscreenCanvas==='function'?new OffscreenCanvas(w,h):document.createElement('canvas');
  layer.width=w;layer.height=h;layers.push(layer);
 }
 const fg=layers[0].getContext('2d',{willReadFrequently:true}),bg=layers[1].getContext('2d',{willReadFrequently:true});
 fg.drawImage(im,x,y,w,h,0,0,w,h);bg.drawImage(im,x+dx,y+dy,w,h,0,0,w,h);
 const fgPixels=fg.getImageData(0,0,w,h),bgPixels=bg.getImageData(0,0,w,h),alphas=new Uint8Array(w*h);
 for(let i=0;i<w*h;i++){
  const j=i*4,[r,g,b]=fgPixels.data.subarray(j,j+3);
  const px=x+i%w,py=y+Math.floor(i/w);
  const cutoff=pivot[0]+(py-pivot[1])*.36;
  const corridor=px>=cutoff&&!(w<60&&py<527&&px>775);
  alphas[i]=corridor?Math.round(255*ease((Math.min(g-b,r-b+14)-4)/44)):0;
  fgPixels.data[j+3]=alphas[i];
 }
 for(let iy=0;iy<h;iy++)for(let ix=0;ix<w;ix++){
  let alpha=0;
  for(let yy=-2;yy<=2;yy++)for(let xx=-2;xx<=2;xx++){
   if(ix+xx<0||ix+xx>=w||iy+yy<0||iy+yy>=h)continue;
   alpha=Math.max(alpha,alphas[(iy+yy)*w+ix+xx]*(1-.08*(Math.abs(xx)+Math.abs(yy))));
  }
  bgPixels.data[(iy*w+ix)*4+3]=Math.min(255,Math.round(alpha*1.33));
 }
 fg.putImageData(fgPixels,0,0);bg.putImageData(bgPixels,0,0);
 saved.set('trim',layers);
 return layers;
}
function bonsai(c,im,t,w,h){
 const elapsed=t-1.54;
 if(elapsed<=0)return;
 const [pivot,rect,clone]=hobbyTwigs[w===900?1:0],[x,y]=pivot;
 const [twig,patched]=hobbyTwigLayers(im,rect,clone,pivot),q=Math.min(1,elapsed/1.1);
 c.drawImage(patched,rect[0],rect[1]);
 if(q>=1)return;
 c.save();
 c.translate(x+28*q,y+q*q*(w===900?530:386));c.rotate(q*(w===900?.82:1.02));
 c.translate(-x,-y);
 c.globalAlpha=1-segment(q,.78,1);c.drawImage(twig,rect[0],rect[1]);c.restore();
 for(let i=0;i<5;i++){
  const a=Math.min(1,Math.max(0,(elapsed-i*.043)/1.05));
  if(a===0)continue;
  c.save();
  c.translate(x+i*3+(i-2)*5*a,y+11*a+352*a*a);
  c.rotate(i+5*a);c.globalAlpha=(1-a)*.85;
  stroke(c,[[0,0],[i*.7+4,-2]],1.35,'#789453');
  c.restore();
 }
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
function frame(c,im,t,item,i,p,anchor,plate){
 const w=p?900:1600,h=p?1600:900,[a,b,q,d]=anchor;
 const [ux,uy,dz]=travel[i],e=segment(t,0,5),z=1.046+dz*e;
 c.save();
 try{
  c.resetTransform();c.save();
  try{
   c.translate(w/2+w*ux*(e-.5),h/2+h*uy*(e-.5));c.scale(z,z);c.translate(-w/2,-h/2);
   c.drawImage(im,0,0,w,h);fx[i](c,im,t,w,h,[a*w,b*h,q*Math.min(w,h),d],plate);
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
  const src=new URL(`../../../assets/private-time/${l}/04-hobbies-creation/${id.toLowerCase()}.webp`,import.meta.url).href;
  const drawShot=(c,im,t,plate)=>frame(c,im,Math.max(0,Math.min(t,5)),item,i,l==='mobile',a,plate);
  item[l]=i===2?privateTimeLayer(src,new URL('../../../assets/private-time/desktop/04-hobbies-creation/layers/darkroom-print.webp',import.meta.url).href,drawShot,filterDarkroomPrint):{src,paint:drawShot};
 }
 return [item];
});
