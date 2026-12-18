// The small rules behind the homepage's pictures and its rental gauge.
//
// In a plain module, apart from the components that use them, for one
// practical reason: a file that exports both a component and ordinary
// values cannot be hot-reloaded by Vite as a component, and the linter
// warns about every one. Keeping them here keeps the components pure.

// The design's three drawings: a sedan, an SUV and a 4x4. The names are
// the design's own and name the drawing, not a vehicle we sell.
export const VEHICLE_KINDS = ['civic', 'crv', 'wr'];

// Which drawing stands for a category. From the brief: the small and the
// low go on the sedan, anything tall or boxy on the SUV, the truck on the
// 4x4, and "any vehicle" on the SUV because it is the middle of the range.
//
// A motorcycle is drawn as the sedan. That is a stand-in, not a likeness —
// there is no bike in the design, and inventing one would be drawing in a
// direction somebody else set.
const KIND_FOR_CATEGORY = {
  Sedan: 'civic',
  Hatchback: 'civic',
  Coupe: 'civic',
  Motorcycle: 'civic',
  SUV: 'crv',
  Van: 'crv',
  Truck: 'wr',
};

export const vehicleKindFor = (category) => KIND_FOR_CATEGORY[category] || 'crv';

// Whole days between two yyyy-mm-dd dates, at least one; 0 when either is
// missing or the return is before the pick-up. Read at noon so a
// daylight-saving change cannot make a day 23 hours and round it away.
export function daysBetween(pick, ret) {
  if (!pick || !ret || ret < pick) return 0;
  const ms = new Date(`${ret}T12:00`) - new Date(`${pick}T12:00`);
  return Math.max(1, Math.round(ms / 864e5));
}

// The cheapest daily rate among the vehicles of a type, or null when there
// is nothing to quote from. An empty category means any vehicle.
export function lowestRate(vehicles, category) {
  const rates = (vehicles || [])
    .filter((v) => !category || v.category === category)
    .map((v) => Number(v.pricePerDay))
    .filter((n) => Number.isFinite(n) && n > 0);
  return rates.length ? Math.min(...rates) : null;
}

// Hours of notice, said the way a person says them: 72 is "three days",
// 24 is "a day", 1 is "an hour", 2 is "two hours". Used to write the
// cancellation answer from utils/refundPolicy.js rather than typing its
// numbers out, so the sentence moves when the rule does.
const WORD = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];

export function spanWords(hours, { article = false } = {}) {
  const days = hours % 24 === 0 ? hours / 24 : null;
  const [n, unit] = days ? [days, 'day'] : [hours, 'hour'];
  if (n === 1) return article ? (unit === 'hour' ? 'an hour' : 'a day') : `one ${unit}`;
  return `${WORD[n] || n} ${unit}s`;
}

// The unit, plural, for "three or more days": whole days when it divides
// into days, hours otherwise.
export const unitWord = (hours) => (hours % 24 === 0 ? 'days' : 'hours');

// The bare number word, for "one to three days before".
export function countWord(hours) {
  const n = hours % 24 === 0 ? hours / 24 : hours;
  return WORD[n] || String(n);
}
