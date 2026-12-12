/** The damaged-slot path may not open a stored session: a session must decode
 * the old payload. Recovery instead reviews the backup, then fences a known
 * occupied slot with its existing metadata. Never delete before replacement. */
import {reviewRecoveryImport,importRecoveryBackup} from "../src/storage/session.r-6808d906964b912f.js";
import {sameToken} from "../src/storage/format.r-7d1563d9b090e183.js";
import {ensure,WorldError} from "../src/runtime/model.r-5dc4b494a07ab653.js";

const readFailureCodes=new Set(['CORRUPT','VERSION','SCHEMA','SNAPSHOT','POST_GRADUATION']);
function occupiedToken(token){
 return token&&Object.keys(token).sort().join(',')==='attemptId,careerId,generation,revision'&&
  Number.isSafeInteger(token.generation)&&token.generation>0&&Number.isSafeInteger(token.revision)&&token.revision>=0&&
  typeof token.careerId==='string'&&token.careerId.trim()&&typeof token.attemptId==='string'&&token.attemptId.trim();
}
async function inspectDamagedSlot(storage,slot){
 const {token}=await storage.inspect(slot);
 ensure(occupiedToken(token),'CORRUPT','沒有可核對的存檔資訊，無法使用復原覆蓋');
 try{await storage.read(slot);}
 catch(error){
  if(error instanceof SyntaxError||readFailureCodes.has(error.code))return token;
  throw error;
 }
 throw new WorldError('RECOVERY_NOT_REQUIRED','這個存檔可正常讀取，請使用一般匯入');
}
export async function reviewDamagedSlotBackup(storage,slot,input){
 const inspected=await inspectDamagedSlot(storage,slot);
 const review=await reviewRecoveryImport(storage,slot,input);
 ensure(sameToken(inspected,review.token),'STALE','存檔已變更，請重新檢查備份');
 return review;
}
export async function restoreDamagedSlotBackup(storage,slot,input,{expectedToken,confirmed}){
 ensure(confirmed===true,'CONFIRM','請先檢查備份並確認覆蓋');
 ensure(occupiedToken(expectedToken),'STALE','請先檢查原槽存檔資訊');
 const inspected=await inspectDamagedSlot(storage,slot);
 ensure(sameToken(inspected,expectedToken),'STALE','存檔已變更，請重新檢查備份');
 const saved=await importRecoveryBackup(storage,slot,input,{expectedToken,confirmed});
 let verified;
 try{verified=await storage.read(slot);}
 catch{throw new WorldError('RECOVERY_RECHECK','復原寫入已提交，但目前無法重新驗證；請先重新讀取此槽，不要再次覆蓋');}
 ensure(verified.payload&&sameToken(verified.token,saved.token),'RECOVERY_RECHECK','復原寫入已提交，但同槽已變更；請重新讀取確認目前狀態');
 return {token:verified.token};
}
