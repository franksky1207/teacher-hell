async sources=>{
 const rows=[];
 for(const url of sources){
  const image=new Image(),start=performance.now();
  await new Promise((ok,no)=>{image.onload=ok;image.onerror=no;image.src=url});
  const loaded=performance.now();
  for(const pass of ['first','sameImage']){
   const t=performance.now();
   await image.decode();
   const decoded=performance.now(),canvas=document.createElement('canvas');
   canvas.width=512;canvas.height=1152;
   const ctx=canvas.getContext('2d');
   const before=performance.now();
   ctx.drawImage(image,0,0,512,1152,0,0,512,1152);
   const drawn=performance.now();
   ctx.getImageData(0,0,512,1152);
   const read=performance.now();
   rows.push({url,pass,load:pass==='first'?loaded-start:null,decode:decoded-t,draw:drawn-before,readback:read-drawn});
   canvas.width=0;
  }
 }
 return rows;
}
