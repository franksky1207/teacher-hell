import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

export const model = JSON.parse(readFileSync(new URL('./model.json', import.meta.url)));
export const ids = Object.keys(model.results);
const allowed = new Set([0, 1, 2, 4]);
function rowTotal(row) {
  if (!Array.isArray(row) || row.length !== 4 || row.some(w => !allowed.has(w)) ||
      row.filter(w => w > 0).length < 2) throw new RangeError('invalid weighted row');
  return row.reduce((a,b) => a+b, 0);
}
export function pickIndex(row, ticket) {
  const total = rowTotal(row);
  if (!Number.isInteger(ticket) || ticket < 0 || ticket >= total) throw new RangeError('invalid ticket');
  for (let i = 0; i < row.length; i++) {
    if (ticket < row[i]) return i;
    ticket -= row[i];
  }
  throw new Error('unreachable');
}
export function draw(choice, seed, weights = model.weights) {
  if (!model.choices.includes(choice) || !Number.isInteger(seed) || seed < 0 || seed > 0xffffffff)
    throw new RangeError('choice A–D and uint32 seed required');
  const row = weights[choice], total = rowTotal(row);
  const ceiling = 2**32 - (2**32 % total);
  // Domain-separated seeded stream. Rejection avoids integer modulo bias.
  for (let counter = 0; ; counter++) {
    const word = createHash('sha256').update(`g0001-4x4-v1:${seed}:${counter}`).digest().readUInt32BE(0);
    if (word >= ceiling) continue;
    const ticket = word % total;
    const outcome = ids[pickIndex(row, ticket)];
    return {algorithm:'sha256-u32-reject-v1', seed, choice, counter, ticket, total, outcome,
      states:model.results[outcome].states, effects:model.results[outcome].effects};
  }
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [choice, raw] = process.argv.slice(2);
  if (!raw || !/^\d+$/.test(raw)) throw new Error('usage: node draw.mjs A UINT32_SEED');
  console.log(JSON.stringify(draw(choice, Number(raw)), null, 2));
}
