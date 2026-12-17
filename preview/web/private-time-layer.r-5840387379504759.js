// Optional scene layers. The sealed player always uses prepareScoped; the
// standalone artwork tool can still paint or prepare the same native shot.
export function privateTimeLayer(src,layer,draw,transform=image=>image){
 let standalone=null,legacy=null;
 const prepare=()=>{
  if(!legacy&&typeof Image==='function'){
   const image=new Image();
   image.src=layer;
   legacy=image.decode().then(()=>{standalone=transform(image);}).catch(error=>{legacy=null;throw error;});
  }
  return legacy;
 };
 return {src,layer,prepare,
  paint(c,image,t){
   // No import-time decode, and no unhandled rejection for a standalone
   // paint without an awaited prepare. Production never uses this fallback.
   if(!standalone&&!legacy)void prepare()?.catch(()=>{});
   draw(c,image,t,standalone);
  },
  async prepareScoped(loadImage){
   let loaded=transform(await loadImage(layer));
   return {src,paint:(c,image,t)=>draw(c,image,t,loaded),dispose(){loaded=null;}};
  }
 };
}
