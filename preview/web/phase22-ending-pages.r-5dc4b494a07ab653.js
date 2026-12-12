/** Shared fixed 22-E pages. No world, RNG, storage, or transaction dependencies. */
import {ENDING_PREVIEW_COPY as copy} from "./ending-preview-copy.r-5dc4b494a07ab653.js";
const fail=msg=>{throw new RangeError('ENDING: '+msg);};

function pagesOf(section,act){
 const pages=[];
 for(let i=0;i<section.paragraphs.length;i+=4)
  pages.push({...section,act,paragraphs:section.paragraphs.slice(i,i+4)});
 return pages;
}

/** The studio supplies demonstrators; the formal entry supplies enrolled IDs. */
export function endingSequenceForStudents(students,{recap=true}={}){
 if(!Array.isArray(students)||students.length<40||students.length>44||
    new Set(students.map(p=>p.id)).size!==students.length||new Set(students.map(p=>p.artId)).size!==students.length)
  fail('expected forty to forty-four distinct students and portraits');
 const farewell=copy.groups.slice(0,Math.ceil(students.length/2)).map((group,i)=>{
  const pair=students.slice(i*2,i*2+2);
  return {...group,act:'farewell',cast:pair.map(({id,name,artId},j)=>({
   id,name,artId,kind:'student',position:pair.length===1?'center':j===0?'left':'right',expression:'happy',wear:'uniform-summer',speaking:false
  }))};
 });
 return structuredClone([...(recap?copy.semesters.map(page=>({...page,act:'memory'})):[]),
  ...farewell,...pagesOf(copy.ceremony,'ceremony'),...pagesOf(copy.classroom,'classroom')]);
}

// This text is the approved three-page afterword, not the earlier eight-page draft.
const AFTERWORD=[
 {act:'july',title:'2029 年 7 月',paragraphs:[
  '三年的導師生涯已經結束。',
  '但對於那些剛剛離開教室的學生而言，還有一些事情，尚未畫下句點。',
  '有些人已經確定了自己的下一站，有些人則仍在為接下來的考試做準備。',
  '日子，就這樣繼續往前走。',
 ]},
 {act:'august',title:'2029 年 8 月',paragraphs:[
  '隨著最後一場升學考試與分發告一段落，學生們的去向也陸續確定了。',
  '有人即將走進另一所學校，有人準備踏入職場。',
  '從今以後，他們不再是你名冊上的學生，而是各自走向不同人生的大人。',
  '你打開了這個班級最後一份學生去向紀錄。',
 ]},
 {act:'last-narration',title:'最後的旁白',paragraphs:[
  '三年裡，你做過許多決定。',
  '有些事情處理得很好，有些事情或許還能做得更好。',
  '但無論如何，這段屬於你與這個班級的故事，已經走到了最後。',
  '那麼，這三年的你，究竟是一位怎樣的導師呢？',
 ]},
];
export const endingAfterwordNarration=()=>structuredClone(AFTERWORD);
export function withEndingAfterword(sequence,summer){
 if(!summer)return sequence;
 const ready=summer.stage==='sealed'||summer.next?.id==='seal';
 return {...sequence,pages:[...sequence.pages,...structuredClone(ready?
  [AFTERWORD[0],AFTERWORD[1],{act:'destinations',title:'學生最終去向'},AFTERWORD[2],{act:'rating',title:'三年總評'}]:[AFTERWORD[0]])]};
}
