// The details a business changes its mind about.
//
// This file is copied verbatim between the server and the client (see
// client/src/utils/brandOverrides.js) and imports nothing. Both halves have
// to agree on which fields are editable and what a blank one means, or the
// admin form offers a field the server ignores.
//
// WHY THERE ARE TWO SOURCES AT ALL. The name and the contact details are
// compiled into both halves — see config/brand.js and client/src/brand.js —
// and the database can override them. That looks like two sources of truth
// and is deliberately not: the code holds the DEFAULTS, the database holds
// the CHANGES, and a blank field in the database means "no change", not
// "empty".
//
// The reason the defaults stay in code is the first second of a visit. The
// browser needs a name before it can draw a page, and asking the server for
// one first means a blank screen for as long as the server takes to wake
// up — up to thirty seconds on a cold free instance. So the page renders
// with the compiled-in name immediately and swaps when the answer lands.

// Every field an operator may change, and nothing else.
//
// THE TEST FOR BEING ON THIS LIST: would a business ring up and ask for it
// to be changed? A new number, a new office, different opening hours, a new
// name over the door — all yes. The list is short on purpose and these were
// taken off it:
//
//   tagline, strapline, short name, admin title — marketing copy and
//   typography, written once with the rest of the site's words. A business
//   that wants new ones wants a new paragraph, not a form field.
//
//   logo — changing it means putting a file somewhere, so the path is the
//   easy half of a job that is not on this screen anyway.
//
//   founding year — a claim a customer can check, set once and never
//   corrected.
//
//   currency, timezone, language, distance unit — not things anybody
//   changes their mind about. They are what a deployment IS, fixed when it
//   is set up, and a typo in the timezone moves every booking in the
//   system between days. They stay in brand.js, where changing one is a
//   deliberate edit by somebody who knows what it touches.
//
//   the accent colour — a hundred files read it once when they load, so a
//   colour arriving later would reach the CSS variables and not the inline
//   styles. Half a repaint looks worse than none.
//
//   the cities — those seeded the Location collection and are records now,
//   edited on their own screen.
export const BRAND_FIELDS = [
  'name',
  'phone',
  'email',
  'address',
  'city',
  'state',
  'stateCode',
  'hours',
];

// Blank means "not set". Trimmed first, so a field somebody typed a space
// into is still not set.
const isSet = (value) => value !== null && value !== undefined && String(value).trim() !== '';

// What the compiled-in brand becomes once the database has had its say.
//
// Returns a new object rather than editing either input, so the defaults
// stay readable — the admin screen shows them behind each empty box.
export function mergeBrand(defaults, saved) {
  const merged = { ...defaults };
  for (const key of BRAND_FIELDS) {
    if (isSet(saved?.[key])) merged[key] = String(saved[key]).trim();
  }
  return merged;
}
