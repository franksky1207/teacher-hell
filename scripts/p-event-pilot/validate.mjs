import { readFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { catalogFromGroups, validatePilotBundle } from './contract.mjs';

// Used only for the synthetic sandbox; official participants are never hard-coded here.
export const syntheticPeople = () => new Set(['synthetic:first', 'synthetic:second', 'synthetic:third']);
export const syntheticSlots = () => new Set([
  'morning','afternoon','evening','vacation-day','festival-day','travel-day',
  'early','p1','p2','p3','p4','lunch','noon','p5','p6','p7','p8','dinner','study1','study2','study3','private'
]);

export async function registriesFor(catalogURL) {
  const { BACKGROUND_GROUPS } = await import(catalogURL);
  return { backgrounds: catalogFromGroups(BACKGROUND_GROUPS), people: syntheticPeople(), slots: syntheticSlots() };
}

async function main() {
  const [fixture, catalog, ...extra] = process.argv.slice(2);
  if (extra.length) throw new RangeError('Usage: node scripts/p-event-pilot/validate.mjs [fixture.json] [background-scenes.js]');
  const input = fixture ? pathToFileURL(resolve(fixture)) : new URL('./synthetic.json', import.meta.url);
  const catalogURL = catalog ? pathToFileURL(resolve(catalog)) : new URL('../../web/background-scenes.js', import.meta.url);
  const bundle = JSON.parse(await readFile(input, 'utf8'));
  const registries = await registriesFor(catalogURL);
  validatePilotBundle(bundle, registries);
  console.log('P isolated contract: ' + bundle.stories.length + ' synthetic events validated; catalog ' + registries.backgrounds.size + ' locations.');
}

if (process.argv[1] && pathToFileURL(resolve(process.argv[1])).href === import.meta.url) {
  main().catch(error => { console.error(error.message); process.exitCode = 1; });
}
