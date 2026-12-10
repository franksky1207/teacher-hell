try{
 await import('./reader-details-5cd4f099bd943f72-ui.js');
}catch(error){
 const status=document.getElementById('reader-status');
 if(status)status.textContent='無法啟動故事資料館：'+error.message+'。請重新整理再試。';
}
