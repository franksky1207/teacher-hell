/** Isolated legal transaction fixtures, not whole-career playback. */
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createSave,encodeSave} from '../src/storage/format.js';
import {ready} from '../test/support/rescue-cards.js';
import {fiveEventDay} from '../test/support/rescue-supply.js';

const path=process.argv[2];
if(!path)throw new Error('usage: node scripts/verify-21b-fixtures.mjs OUTPUT_DIRECTORY');
await mkdir(path,{recursive:true});
for(const [name,state] of [
 ['card',ready()],
 ['supply',await fiveEventDay()],
 ['no-supply-award',await fiveEventDay({careerKey:'21-b-supply-59'})],
]){
 await writeFile(join(path,name+'.json'),encodeSave(createSave(state.closed,state.opening)));
}
