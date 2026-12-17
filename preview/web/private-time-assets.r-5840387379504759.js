// One literal, lazy import per published P-23 module; no other animation
// renderer is loaded by the catalog, downloader or a scene selection.
const modules=[
 ()=>import("./studio-animations/player/private-time/00-dice-roll.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/01-food-drink.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/02-home-rest.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/03-digital-entertainment.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/04-hobbies-creation.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/05-city-night.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/06-natural-wonders.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/07-nostalgia.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/08-shopping-unboxing.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/09-play-challenge.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/10-luck-rewards.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/11-work-intrusion.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/12-absurd-accidents.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/13-night-revelry.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/14-night-horror.r-5840387379504759.js"),
 ()=>import("./studio-animations/player/private-time/15-surreal.r-5840387379504759.js"),
];
const folders=Object.freeze([
 "00-dice-roll",
 "01-food-drink",
 "02-home-rest",
 "03-digital-entertainment",
 "04-hobbies-creation",
 "05-city-night",
 "06-natural-wonders",
 "07-nostalgia",
 "08-shopping-unboxing",
 "09-play-challenge",
 "10-luck-rewards",
 "11-work-intrusion",
 "12-absurd-accidents",
 "13-night-revelry",
 "14-night-horror",
 "15-surreal"
]);
const titles = [
 ["夜間擲骰"],
 ["雨夜宵夜","煎餃出鍋","冰啤酒的第一泡","炙燒鮭魚","手沖咖啡","夜市地瓜球","深夜關東煮","剛烤好的吐司","夏夜剉冰","火鍋最後一片肉"],
 ["冷氣終於吹來","剛換好的床單","浴室的暖霧","冬夜電暖器","週末前的鬧鐘","窗邊的躺椅","足浴的水溫","換掉刺眼的白燈","陽台上的晚風","手機安靜的一晚"],
 ["最後一關過了","片頭音樂響起","耳機裡的低音","連線終於穩了","電子書的下一頁","一局方塊消除","私人歌單洗牌","舊存檔重新載入","線上直播的煙火","桌面終於整理好"],
 ["模型最後一塊","水彩開花","底片顯影","陽台小苗","陶土轉盤","積木小屋","鋼筆試色","拼圖最後一角","小盆景修整","聲音採樣"],
 ["夜市招牌全亮","河岸橋燈","老街收攤後","高樓觀景台","廟埕夜燈","街角投影展","書店打烊前","巷口自助洗衣店","廣場噴泉秀","地下街的最後一盞燈"],
 ["海面月光","流星劃過山稜","遠方閃電","螢火蟲的河谷","山間雲瀑","潮間帶藍光","月食片刻","雨後葉尖","森林夜霧","海上晨光前奏"],
 ["卡帶的倒帶聲","老電視的雪花","童年玻璃彈珠","磁片與舊電腦","舊公車票","相簿裡的空教室","街機投幣孔","老式鐵皮玩具","褪色的日曆","舊書夾著乾花"],
 ["期待已久的包裹","新鍵盤試光","超市買回的水果","新杯子的釉色","鞋盒裡的新鞋","文具店的戰利品","耳機開箱","買到合適的收納盒","新鮮花束","二手書的好品相"],
 ["夾娃娃的最後一秒","扭蛋的未知色","保齡球全倒","飛鏢正中紅心","撞球擦袋而入","彈珠檯最後一球","籃球機壓秒","遊樂園的急墜","密室的最後機關","投環剛好套中"],
 ["洗衣口袋的小錢","發票對中","取消的預約","雨停的空檔","失物回來了","免費升級","等待名額釋出","抽屜裡的未用禮券","好消息的來信","買一送一的意外"],
 ["家長訊息又亮了","明早交的表單","改不完的考卷","印表機偏偏缺紙","備課檔案的第七版","凌晨前的校務信","臨時調課","書包比下班前還重","職業病的算式","會議通知改時間"],
 ["紙巾抽出整串","自動販賣機卡住","泡沫失控","雨傘翻面","桌腳一高一低","隔壁的鑽牆聲","膠帶找不到頭","充電線太短","遙控器電池沒電","風扇吹飛收據"],
 ["酒吧的午夜節奏","夜店燈球","KTV 最後一句","戶外音樂祭","派對倒數狂歡","派對彩紙雨","電音現場的低頻","露天煙火晚會","霓虹主題派對","慶祝的香檳塔"],
 ["多出一層","鏡中的燈沒熄","門外第三聲","倒走的時鐘","收音機的陌生頻道","走廊盡頭的感應燈","影子慢了半拍","封住的抽屜","窗外多一盞燈","無人琴鍵"],
 ["星河裝進玻璃瓶","書頁裡的山海","浮空島","月亮化成紙船","倒流的瀑布","折疊的城市","光的魚群","無重力房間","四季一扇窗","門後的宇宙"],
];
const sceneId=(series,index)=>'P23-'+String(series).padStart(2,'0')+'-'+String(index+1).padStart(2,'0');
export const PRIVATE_TIME_GALLERY=Object.freeze(titles.flatMap((names,series)=>
 names.map((title,index)=>Object.freeze({id:sceneId(series,index),title}))));
const catalog=new Map(PRIVATE_TIME_GALLERY.map(row=>[row.id,row]));

// Secondary art is a closed inventory: per scene, one direction at a time.
// The darkroom print is the original, intentionally shared desktop layer.
const layers=Object.freeze({
 '04-03':'darkroom-print',
 '07-03':'marbles-clean','07-08':'train-clean',
 '08-08':'storage-clean',
 '09-01':'claw-clean','09-02':'capsule-reward','09-03':'strike-end','09-09':'lock-open',
 '11-03':'exam-stack','12-04':'inverted-umbrella',
 '14-03':'empty-hall','14-07':'shadow-wall-clean','14-08':'drawer-open','14-09':'window-wall-clean',
 '15-03':'ordinary-view','15-04':'silver-boat','15-06':'folded-skyline','15-08':'clear-room','15-10':'closed-door',
});
const root='web/assets/private-time/';
const directions=Object.freeze(['desktop','mobile']);
const folder=(id,orientation)=>root+orientation+'/'+folders[Number(id.slice(4,6))]+'/';
function scenePaths(id,orientation){
 const art=folder(id,orientation)+id.toLowerCase()+'.webp';
 const layer=layers[id.slice(4)];
 return layer?[art,folder(id,layer==='darkroom-print'?'desktop':orientation)+'layers/'+layer+'.webp']:[art];
}
export const PRIVATE_TIME_ASSET_FILES=Object.freeze([...new Set(PRIVATE_TIME_GALLERY.flatMap(({id})=>
 directions.flatMap(orientation=>scenePaths(id,orientation))))].sort());
export const PRIVATE_TIME_MODULE_FILES=Object.freeze(folders.map(name=>'web/studio-animations/player/private-time/'+name+'.js'));

function samePath(url,path){
 if(typeof url!=='string'||/[?#\\]/u.test(url))return false;
 // The imported module supplies a resolved URL in the currently pinned site.
 // No loose fallback is constructed from the input id or from downloaded DOM.
 return url.endsWith('/'+path);
}
function requireImage(blob){
 if(!(blob instanceof Blob)||blob.size<1)throw new Error('找不到已驗證的私人時間動畫素材。');
 return blob;
}

/** Resolve exactly one pinned scene and one orientation. Every decoded item
 * belongs to this lease. No scene module may retain production image bytes. */
export async function loadPrivateTimeScene({id,dice,orientation,signal,readAsset}){
 if(!catalog.has(id)||!directions.includes(orientation)||typeof readAsset!=='function')
  throw new TypeError('私人時間動畫索引或驗證讀取器不正確。');
 signal?.throwIfAborted();
 const series=Number(id.slice(4,6));
 const imported=await modules[series]();
 signal?.throwIfAborted();
 const scene=series===0?imported.createDiceRoll(dice):Object.values(imported).find(Array.isArray)?.find(row=>row.id===id);
 const config=scene?.[orientation];
 const [primary,secondary]=scenePaths(id,orientation);
 if(scene?.title!==catalog.get(id).title||!samePath(config?.src,primary)||typeof config?.paint!=='function'||
    (secondary?!(samePath(config.layer,secondary)&&typeof config.prepareScoped==='function'):!!config.layer))
  throw new Error('私人時間動畫分鏡與正式清冊不一致。');
 const cleanups=[];
 let variant=config,closed=false;
 const release=()=>{
  if(closed)return;
  closed=true;
  signal?.removeEventListener('abort',release);
  variant.dispose?.();
  for(const remove of cleanups.splice(0))remove();
 };
 signal?.addEventListener('abort',release,{once:true});
 const loadImage=async url=>{
  const blob=requireImage(await readAsset(url,{signal}));
  signal?.throwIfAborted();
  const image=new Image(),objectUrl=URL.createObjectURL(blob);
  cleanups.push(()=>{image.removeAttribute('src');URL.revokeObjectURL(objectUrl);});
  image.src=objectUrl;
  await image.decode();
  signal?.throwIfAborted();
  if(!image.naturalWidth||!image.naturalHeight)throw new Error('私人時間動畫影像無法解碼。');
  return image;
 };
 try{
  const image=await loadImage(config.src);
  if(image.naturalWidth!==(orientation==='desktop'?1600:900)||image.naturalHeight!==(orientation==='desktop'?900:1600))
   throw new Error('私人時間動畫影像尺寸不符。');
  if(secondary)variant=await config.prepareScoped(loadImage);
  if(signal?.aborted){variant.dispose?.();signal.throwIfAborted();}
  return {scene,variant,image,release};
 }catch(error){release();throw error;}
}
