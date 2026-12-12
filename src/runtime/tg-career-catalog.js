import {freezeData} from '../calendar/civil.js';
import {rows as tRows,version} from './tg-career-catalog-0.generated.js';
import {rows as gRows1} from './tg-career-catalog-1.generated.js';
import {rows as gRows2} from './tg-career-catalog-2.generated.js';
import {rows as gRows3} from './tg-career-catalog-3.generated.js';

/**
 * Approved source metadata only. In particular tags, a T window, and the presence
 * of this row do not certify character eligibility or permit formal settlement.
 */
export const TG_CAREER_CATALOG_VERSION=version;
export const TG_CAREER_CATALOG=freezeData([...tRows,...gRows1,...gRows2,...gRows3]);
const byId=new Map(TG_CAREER_CATALOG.map(row=>[row.id,row]));
export const tgCareerStory=id=>byId.get(id)??null;

/** IO via platform adapters. Reject drift before returning the exact manuscript. */
export async function loadTGCareerManuscript(id,{readBytes,sha256}){
 const row=tgCareerStory(id);
 if(!row) throw new RangeError('Unknown official T/G career story: '+id);
 const bytes=await readBytes(row.sourcePath);
 if(!(bytes instanceof Uint8Array)||await sha256(bytes)!==row.sha256) throw new Error('T/G career manuscript digest mismatch: '+id);
 return new TextDecoder('utf-8',{fatal:true,ignoreBOM:true}).decode(bytes);
}
