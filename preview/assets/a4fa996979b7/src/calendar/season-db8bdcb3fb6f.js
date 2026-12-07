/** Game wardrobe/art season, independent of school terms and vacations. */
const WINTER_MONTHS = new Set([12, 1, 2, 3]);

export function seasonForDate(date) {
  const month = Number(String(date ?? '').slice(5, 7));
  return WINTER_MONTHS.has(month) ? 'winter' : 'summer';
}
