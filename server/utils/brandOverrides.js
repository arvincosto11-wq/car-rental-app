// The identity an operator can change without a developer.
//
// This file is copied verbatim between the server and the client (see
// client/src/utils/brandOverrides.js) and imports nothing. Both halves have
// to agree on which fields are editable and what a blank one means, or the
// admin form offers a field the server ignores.
//
// WHY THERE ARE TWO SOURCES AT ALL. The name, phone and locale are compiled
// into both halves — see config/brand.js and client/src/brand.js — and the
// database can override them. That looks like two sources of truth and is
// deliberately not: the code holds the DEFAULTS, the database holds the
// CHANGES, and a blank field in the database means "no change", not "empty".
//
// The reason the defaults stay in code is the first second of a visit. The
// browser needs a name before it can draw a page, and asking the server for
// one first means a blank screen for as long as the server takes to wake
// up — up to thirty seconds on a cold free instance. So the page renders
// with the compiled-in name immediately and swaps when the answer lands.
// A buyer sees their own name within a second instead of nothing at all.

// Every field an operator may change, and nothing else.
//
// Not the accent colour. theme.js reads it once at import and re-exports a
// hundred named constants from it, so a colour arriving later would reach
// the CSS variables and not the inline styles — half a repaint, which looks
// worse than none. Changing it is a one-line edit in brand.js.
//
// Not the cities either: those seeded the Location collection and are
// records now, edited on their own screen.
export const BRAND_FIELDS = [
  'name',
  'short',
  'adminTitle',
  'tagline',
  'strapline',
  'phone',
  'email',
  'address',
  'city',
  'state',
  'stateCode',
  'hours',
  'logo',
];

export const LOCALE_FIELDS = [
  'currency',
  'currencySymbol',
  'locale',
  'timezone',
  'distanceUnit',
];

// Blank means "not set". Trimmed first, so a field somebody typed a space
// into is still not set.
//
// A number field is different: `since` is a year, and 0 is not a year, so
// the same rule works. Null and undefined are obviously not set.
const isSet = (value) => {
  if (value === null || value === undefined) return false;
  if (typeof value === 'number') return Number.isFinite(value) && value !== 0;
  return String(value).trim() !== '';
};

const pick = (fields, saved) => {
  const out = {};
  for (const key of fields) {
    if (isSet(saved?.[key])) out[key] = typeof saved[key] === 'number' ? saved[key] : String(saved[key]).trim();
  }
  return out;
};

// What the compiled-in brand becomes once the database has had its say.
//
// Returns a new object rather than editing either input, so the defaults
// stay readable and a caller can compare the two.
export function mergeBrand(defaults, saved) {
  const merged = { ...defaults, ...pick(BRAND_FIELDS, saved) };
  // The year in business, which is a number and may legitimately be unset —
  // a business that does not want to claim a founding year leaves it empty
  // and no screen says "since null".
  const since = Number(saved?.since);
  if (Number.isFinite(since) && since > 1900 && since <= new Date().getFullYear()) {
    merged.since = since;
  }
  return merged;
}

export function mergeLocale(defaults, saved) {
  return { ...defaults, ...pick(LOCALE_FIELDS, saved) };
}

// Why these locale settings cannot be saved as asked.
//
// Checked here so the admin screen and the route refuse for the same
// reasons. A wrong timezone or currency is not a cosmetic mistake: every
// date in the system is read in that zone and every price formatted in that
// currency, so a typo moves bookings between days.
export function localeProblem(saved = {}) {
  const code = String(saved.currency ?? '').trim();
  if (code && !/^[A-Z]{3}$/.test(code.toUpperCase())) {
    return 'A currency is a three-letter code, like USD or GBP.';
  }
  const unit = String(saved.distanceUnit ?? '').trim();
  if (unit && !['mi', 'km'].includes(unit)) {
    return 'Distances are measured in mi or km.';
  }
  const zone = String(saved.timezone ?? '').trim();
  if (zone) {
    // Asked of the platform rather than checked against a list: the list of
    // IANA zones changes, and whatever this runtime accepts is what every
    // date in the system will actually be read in.
    try {
      new Intl.DateTimeFormat('en-US', { timeZone: zone }).format(new Date());
    } catch {
      return `${zone} is not a timezone this system recognises. Use an IANA name like America/Phoenix.`;
    }
  }
  const tag = String(saved.locale ?? '').trim();
  if (tag) {
    try {
      new Intl.NumberFormat(tag).format(1);
    } catch {
      return `${tag} is not a language tag this system recognises. Use something like en-US.`;
    }
  }
  return '';
}
