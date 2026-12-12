/** Shared fixed 22-E pages. No world, RNG, storage, or transaction dependencies. */
import {ENDING_PREVIEW_COPY as copy} from './ending-preview-copy.js';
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
