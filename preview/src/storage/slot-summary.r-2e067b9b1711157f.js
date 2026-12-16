/** Versioned, bounded menu projection. Never authorize reads or writes from it. */
import {summerNextId} from "./summer.r-2e067b9b1711157f.js";
import {slotMenuWorld} from "../runtime/slot-menu-projection.r-2e067b9b1711157f.js";

const VERSION=1;
const fields='completed,date,grade,graduationStage,maxYears,prepared,serviceYear,slotId,statisticsPeriodId,subject,summerNextId,teacherName,tenure';
const string=(s,max=128)=>typeof s==='string'&&s.length>0&&s.length<=max;
const optionalString=s=>s===null||string(s);
const integer=(n,min,max)=>Number.isSafeInteger(n)&&n>=min&&n<=max;

export function slotSummary(payload){
  if(!payload)return null;
  const summary=slotMenuWorld(payload.world);
  if(!summary)return undefined;
  const graduationStage=payload.postGraduation?.stage??null;
  return { ...summary,graduationStage,
    summerNextId:graduationStage==='admissions-pending'?summerNextId(payload):null };
}

export async function slotSummaryDigest(summary,physical){
  if(!summary||!globalThis.crypto?.subtle)return;
  const bytes=new TextEncoder().encode(JSON.stringify([physical??null,summary]));
  return [...new Uint8Array(await globalThis.crypto.subtle.digest('SHA-256',bytes))].map(b=>b.toString(16).padStart(2,'0')).join('');
}

export function linkedSlotSummary(token,summary,digest){
  return {version:VERSION,token,summary,digest};
}

export function readLinkedSlotSummary(token,meta){
  if(!meta||meta.version!==VERSION||typeof meta.digest!=='string'||!/^\p{ASCII_Hex_Digit}{64}$/u.test(meta.digest)||!meta.token||!token||
    Object.keys(meta.token).length!==4||!['generation','careerId','attemptId','revision'].every(k=>meta.token[k]===token[k]))return;
  const s=meta.summary;
  if(!s||Object.keys(s).sort().join(',')!==fields||typeof s.prepared!=='boolean'||typeof s.completed!=='boolean'||
    ![null,'admissions-pending','sealed'].includes(s.graduationStage)||
    !optionalString(s.summerNextId)||s.graduationStage!=='admissions-pending'&&s.summerNextId!==null||
    s.graduationStage!==null&&!s.completed||
    s.maxYears!==3||!optionalString(s.subject)||!string(s.date,10)||!/^\d{4}-\d\d-\d\d$/.test(s.date)||
    !string(s.slotId)||!string(s.statisticsPeriodId)||!integer(s.grade,1,3)||!integer(s.serviceYear,1,3)||
    !integer(s.tenure,1,100)||!string(s.teacherName,16))return;
  return s;
}
