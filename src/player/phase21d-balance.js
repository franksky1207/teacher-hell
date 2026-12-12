// 79-15-52: actual runtime policy for new integrated careers.
import {STATE_NAMES} from './panel.js';
export const BALANCE_21D='79-15-52';
export const BALANCE_21D_KEY='teacher-hell/phase21d-balance';
export const hasBalance21D=world=>world.extensions[BALANCE_21D_KEY]===BALANCE_21D;
export const OPENING_21D=Object.freeze({easy:98,normal:93,hard:91});
export const FLOOR_21D=Object.freeze({easy:44,normal:50,hard:57});
export const openingStates21D=difficulty=>Object.fromEntries(STATE_NAMES.map(key=>[key,OPENING_21D[difficulty]]));
