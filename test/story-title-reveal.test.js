import assert from 'node:assert/strict';
import test from 'node:test';
import {createStoryTitleReveal,storyTitleText,storyTitleTime,storyTitleTransition} from '../web/story-title-reveal.js';

const p=(key,opening=true)=>({key,kind:'P',opening});
const tg=(kind,key,opening)=>({key,kind,opening});
test('only a committed same-identity T/G start or fresh eligible P entrance can reveal',()=>{
 for(const type of ['T','G']){
  const before=tg(type,'seeded',false),after=tg(type,'seeded',true);
  assert.equal(storyTitleTransition(before,after,'tg-career-start'),true);
  assert.equal(storyTitleTransition(before,after,'tg-career-draw'),false);
  assert.equal(storyTitleTransition(null,after,'tg-career-start'),false);
  assert.equal(storyTitleTransition(after,tg(type,'seeded',false),'tg-career-confirm'),false);
 }
 for(let i=1;i<=6;i++){
  const key='P'+i+'-001';
  assert.equal(storyTitleTransition(null,p(key),'advance-time'),true);
  assert.equal(storyTitleTransition(p(key,false),p(key),'p-page'),false);
  assert.equal(storyTitleTransition(p(key),p(key),'p-page'),false);
  assert.equal(storyTitleTransition(null,p(key,false),'advance-time'),false);
 }
});
test('formal T technical prefix normalization is display-only and exact',()=>{
 for(const kind of ['T','G','P']){
  const value={kind,id:'T3-031',title:'T3-031｜學生因英文歌敢開口'};
  assert.equal(storyTitleText(value),kind==='T'?'學生因英文歌敢開口':value.title);
 }
 assert.equal(storyTitleText({kind:'T',id:'T3-031',title:'T3-030｜重要內容'}),'T3-030｜重要內容');
 assert.equal(storyTitleTime('一二三四五六七八九十一二'),1900);
 assert.equal(storyTitleTime('x'.repeat(41),3),3610);
 assert.equal(storyTitleTime('x'.repeat(85)),4300);
 assert.equal(storyTitleTime('x'.repeat(4),1,true),1400);
});
function fakeDoc(){
 let doc,serial=0,clock=0;
 const raf=new Map();
 class Node {
  constructor(tag){this.tag=tag;this.dataset={};this.attrs=new Map();this.events={};this.children=[];this.style={};this.inert=false;this.isConnected=true;this.scrollHeight=0;this.clientHeight=100;this.textContent='';}
  append(...children){this.children.push(...children);for(const child of children)child.parentElement=this;}
  after(node){this.parentElement.append(node);}
  getAttribute(k){return this.attrs.get(k)??null;}
  setAttribute(k,v){this.attrs.set(k,v);}
  removeAttribute(k){this.attrs.delete(k);if(k==='data-story-title-covered')delete this.dataset.storyTitleCovered;}
  getBoundingClientRect(){return {height:24};}
  contains(v){return v===this||this.children.some(child=>child.contains(v));}
  focus(){doc.activeElement=this;}
  addEventListener(name,run){this.events[name]=run;}
  click(){this.events.click?.({preventDefault(){},stopPropagation(){}});}
  remove(){this.isConnected=false;this.parentElement.children=this.parentElement.children.filter(child=>child!==this);}
 }
 doc={createElement:tag=>new Node(tag),activeElement:null,defaultView:{
  requestAnimationFrame:f=>{raf.set(++serial,f);return serial;},cancelAnimationFrame:id=>raf.delete(id),
  matchMedia:()=>({matches:false}),getComputedStyle:()=>({lineHeight:'24px'}),
 }};
 const app=doc.createElement('div'),main=doc.createElement('main');
 app.dataset.sceneAsset='ready';app.append(main);
 return {doc,main,app,advance(ms){for(let i=0;i<ms;i+=20){
  clock+=20;const frames=[...raf.values()];raf.clear();for(const f of frames)f(clock);
 }}};
}
test('pending opens only when observed; isolated overlay pauses when backgrounded and reveals once',async()=>{
 const f=fakeDoc(),controller=createStoryTitleReveal(f.doc),meta={key:'p1',kind:'P',id:'P1-001',title:'一個正式故事'};
 let live=true,foreground=false,presented=0;
 const spec={meta,main:f.main,scene:Promise.resolve(),current:()=>live,playable:()=>foreground,presented:()=>presented++};
 assert.equal(controller.mount(spec),false);
 controller.observe(null,p('p1'),'advance-time');
 assert.equal(controller.mount(spec),true);
 await spec.scene;
 assert.equal(f.main.inert,true);assert.equal(f.main.getAttribute('aria-hidden'),'true');
 f.advance(5000);assert.equal(presented,0);
 foreground=true;f.advance(2100);
 assert.equal(presented,1);assert.equal(f.main.inert,false);assert.equal(f.main.getAttribute('aria-hidden'),null);
 assert.equal(controller.mount(spec),false);
});
test('skip reveals first page once; stale owner cannot deliver completion',async()=>{
 const f=fakeDoc(),controller=createStoryTitleReveal(f.doc),meta={key:'p1',kind:'P',id:'P1-001',title:'一個正式故事'};
 let live=true,presented=0;
 const spec={meta,main:f.main,scene:Promise.resolve(),current:()=>live,playable:()=>true,presented:()=>presented++};
 controller.observe(null,p('p1'),'advance-time');controller.mount(spec);
 const skip=f.app.children.at(-1).children.at(-1);
 skip.click();skip.click();assert.equal(presented,1);assert.equal(f.doc.activeElement,f.main);
 controller.observe(null,p('p1'),'advance-time');controller.mount(spec);
 live=false;f.advance(100);assert.equal(presented,1);assert.equal(f.main.inert,false);
});

