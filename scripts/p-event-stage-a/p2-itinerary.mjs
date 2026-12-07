/** P2 QA: verify every planned day and required setting against the authoritative itinerary table.
 * Story action and natural-language order still require independent reading. */
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {p2CalendarWindows,validateP2StoryWindow} from './p2-calendar.mjs';
const src=new URL('../../docs/story-production-v1/P2事件.md',import.meta.url);
const root=new URL('../../content/events-v1/P/P2/',import.meta.url);
export const P2_PLACE_IDS=Object.freeze({
 客廳:'home-living-room',咖啡廳:'outside-cafe',車站:'travel-railway-station',國內觀光街區:'travel-tourist-district',
 旅館房間:'travel-hotel-room',一般餐廳:'outside-restaurant',書店:'leisure-bookstore','超市／賣場':'outside-supermarket',廚房:'home-kitchen',
 溫泉浴場:'leisure-hot-spring',公園步道:'leisure-park-path',傳統市場:'outside-traditional-market',海岸:'leisure-coast',
 親水公園戲水區:'leisure-water-park',便利商店:'outside-convenience-store',電影院:'leisure-cinema',百貨商場:'outside-shopping-mall',
 山林步道:'leisure-forest-trail','港口／渡輪碼頭':'travel-ferry-terminal',小吃店:'outside-local-eatery',藝文展覽空間:'leisure-art-gallery',
 機場:'travel-airport',日本城市街道:'overseas-japan-city',日本傳統街道:'overseas-japan-traditional','海外露天／景觀餐廳':'overseas-outdoor-restaurant',
 '海外觀光商圈／購物街':'overseas-shopping-arcade',海外特色室內餐廳:'overseas-indoor-restaurant',
 旅館景觀露台:'travel-hotel-terrace',大眾運輸車廂:'travel-train-interior',韓國城市街道:'overseas-korea-city',
 歐洲城市街道:'overseas-europe-city',海外景點廣場:'overseas-tourist-square',東南亞城市街道:'overseas-southeast-asia-city',
 海外自然景觀:'overseas-natural-landscape','熱帶沙灘／海島海灘':'leisure-tropical-beach',早餐店:'outside-breakfast-shop',夜市:'outside-night-market',
 都市街道:'outside-street',健身房:'leisure-gym',親友住家客廳:'home-guest-living-room'
});
export function parseP2Itineraries(text=readFileSync(src,'utf8')){
 const out=[];let at=null,section=null;
 for(const line of text.split(/\r?\n/u)){
  const pool=/^### (寒|暑)假・(\d) 天（\d+ 篇）$/u.exec(line);
  if(pool){section={season:pool[1]==='寒'?'winter':'summer',length:Number(pool[2])};continue;}
  const title=/^#### (\d{2})｜(.+)$/u.exec(line);
  if(title){
   if(!section||Number(title[1])!==out.length+1)throw Error('P2 itinerary plan index drift: '+line);
   at={id:'P2-'+title[1].padStart(3,'0'),title:title[2],...section,days:[]};out.push(at);
   continue;
  }
  const day=/^\| 第 (\d) 天／(\d) \| ([^|]+?) \| ([^|]+?) \|$/u.exec(line);
  if(!day)continue;
  if(!at||Number(day[1])!==at.days.length+1||Number(day[2])!==at.days.length)throw Error('P2 itinerary days out of sequence: '+line);
  const required=day[4].split('、').map(source=>{
   const label=source.split('〔')[0].trim();
   const id=P2_PLACE_IDS[label];if(!id)throw Error('Unknown P2 plan background: '+label);
   return id;
  });
  at.days.push({action:day[3],required});
 }
 if(out.length!==63||out.some(plan=>plan.days.length!==plan.length)||
   out.filter(p=>p.season==='winter').length!==30||out.filter(p=>p.season==='summer').length!==33)
  throw Error('P2 itinerary ledger drift (63 stories, 30 winter / 33 summer)');
 return out;
}
export function checkP2Itinerary(story, plan){
 if(!plan||plan.id!==story.id||plan.season!==story.trigger?.season||plan.length!==story.trigger?.segmentDays?.[0])
  throw Error('P2 itinerary: ID, season or length mismatch '+story.id);
 validateP2StoryWindow(story);
 const scenes=Array.from({length:plan.length},()=>[]),windows=p2CalendarWindows();
 const dateFor={4:'2027-01-23',7:'2028-02-12',10:'2027-07-17',13:'2028-07-22'};
 const n=Number(story.id.split('-')[1]);
 const anchor=Object.keys(dateFor).map(Number).find(k=>n>=k&&n<k+3);
 if(anchor!==undefined&&story.trigger.poolRef!==windows.find(w=>w.first===dateFor[anchor])?.id)
  throw Error('P2 itinerary: wrong 2-day sub-pool '+story.id);
 let current;
 for(const page of story.pages){
  current=page.background??current;
  if(current&&!scenes[page.dayOffset].includes(current))scenes[page.dayOffset].push(current);
  if(current==='travel-hotel-terrace'&&page.light!=='day')
   throw Error('P2 itinerary: hotel terrace requires daylight '+story.id);
  if(current==='outside-night-market'&&page.light!=='night')
   throw Error('P2 itinerary: night market requires night '+story.id);
 }
 const missing=plan.days.flatMap(({required},i)=>required.filter(x=>!scenes[i].includes(x)).map(scene=>({day:i+1,scene})));
 if(missing.length)throw Error('P2 itinerary: required background missing '+story.id+' '+JSON.stringify(missing));
 return scenes;
}
if(process.argv[1]===fileURLToPath(import.meta.url)){
 const plans=parseP2Itineraries();
 const ids=process.argv.slice(2);
 const files=readdirSync(root).filter(x=>/^P2-\d{3}\.json$/u.test(x));
 const indexed=ids.length?ids:files.map(p=>p.slice(0,-5)).sort();
 for(const id of indexed){
  const story=JSON.parse(readFileSync(new URL(id+'.json',root),'utf8'));
  const plan=plans.find(p=>p.id===id); const scenes=checkP2Itinerary(story,plan);
  console.log(id,plan.season,plan.length,scenes.map(x=>x.join(',')).join(' | '));
 }
 console.log('P2 itinerary required-day/background coverage: '+indexed.length+'/63');
}
