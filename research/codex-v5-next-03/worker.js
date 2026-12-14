{
 const send=self.postMessage.bind(self),time=()=>performance.timeOrigin+performance.now();
 let incoming;
 self.addEventListener('message',e=>{incoming=time()});
 self.postMessage=(v,...args)=>{
  if(v.projection?.people||v.viewTokenCurrent)v.trace={incoming,posting:time(),projectMs:self.projectMs,mode:v.reading?.mode,count:v.projection?.people?.length};
  return send(v,...args);
 };
}
