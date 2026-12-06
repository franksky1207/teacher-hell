import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,readdirSync} from 'node:fs';
import {parseP2Itineraries,checkP2Itinerary} from '../scripts/p-event-stage-a/p2-itinerary.mjs';
const directory=new URL('../content/events-v1/P/P2/',import.meta.url);
test('P2 official itinerary parses all 63 and accounts for required variants, not just story counts',()=>{
 const x=parseP2Itineraries();
 assert.equal(x.length,63);
 assert.deepEqual(Object.fromEntries([1,2,3,4,6,7].map(n=>[n,x.filter(p=>p.length===n).length])),{1:3,2:12,3:3,4:3,6:6,7:36});
 assert.equal(x[22].days[3].required.includes('travel-hotel-terrace'),true);
 assert.equal(x[18].days[2].required.includes('travel-ferry-terminal'),true);
});
test('Every tracked P2 story covers its planned scenes, while another legal 2-day segment or missing scene is rejected',()=>{
 const x=parseP2Itineraries();const files=readdirSync(directory).filter(p=>/^P2-\d{3}\.json$/.test(p));
 for(const file of files){
  const story=JSON.parse(readFileSync(new URL(file,directory),'utf8'));
  const plan=x.find(p=>p.id===story.id);
  checkP2Itinerary(story,plan);
  if(story.id==='P2-004'){
   const wrong=structuredClone(story);
   wrong.trigger.poolRef='vacation:2028-02-12:2028-02-13:0';
   assert.throws(()=>checkP2Itinerary(wrong,plan),/wrong 2-day sub-pool/);
  }
  if(story.id==='P2-002'){
   const wrong=structuredClone(story);
   for(const page of wrong.pages)if(page.background==='outside-cafe')page.background='home-living-room';
   assert.throws(()=>checkP2Itinerary(wrong,plan),/required background missing/);
  }
 }
});
