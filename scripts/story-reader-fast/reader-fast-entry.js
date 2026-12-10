try{
 await import('./reader-fast.js');
}catch(error){
 const status=document.getElementById('reader-status');
 if(status)status.textContent='無法啟動故事資料館：'+error.message+'。請重新整理再試。';
}
