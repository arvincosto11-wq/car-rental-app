// Lightweight input masks/guards for admin car forms — normalize as the
// admin types instead of validating only on submit, so mistakes are caught
// immediately.

// "abc1234" / "abc-1234" -> "ABC 1234". Splits into letter/digit runs so it
// also handles digit-first or all-letter plates without forcing one shape.
export function formatPlateNumber(raw) {
  const clean = raw.toUpperCase().replace(/[^A-Z0-9]/g, '');
  const segments = clean.match(/[A-Z]+|[0-9]+/g) || [];
  return segments.join(' ').slice(0, 12);
}

export function sanitizeDigits(raw, maxLen) {
  return raw.replace(/[^0-9]/g, '').slice(0, maxLen);
}

// Digits with at most one decimal point, e.g. for a price that allows cents.
export function sanitizeDecimal(raw, maxLen) {
  const clean = raw.replace(/[^0-9.]/g, '');
  const firstDot = clean.indexOf('.');
  const noExtraDots = firstDot === -1 ? clean : clean.slice(0, firstDot + 1) + clean.slice(firstDot + 1).replace(/\./g, '');
  return noExtraDots.slice(0, maxLen);
}

// A US ZIP code, masked as it is typed: five digits, or nine written
// 12345-6789. The hyphen appears on its own so nobody has to remember it.
export function formatZip(raw) {
  const digits = String(raw || '').replace(/[^0-9]/g, '').slice(0, 9);
  if (digits.length <= 5) return digits;
  return `${digits.slice(0, 5)}-${digits.slice(5)}`;
}

export const isZip = (value) => /^\d{5}(-\d{4})?$/.test(String(value || '').trim());

// A US phone number, masked as it is typed: (602) 555-0142.
//
// The old mask was for 09XX XXX XXXX, eleven digits beginning with a zero.
// A US number is ten, and the shape is load-bearing — people read a phone
// number in three groups and spot a typo by the rhythm.
export function formatUsPhone(raw) {
  const digits = String(raw || '').replace(/[^0-9]/g, '').replace(/^1(?=\d{10})/, '').slice(0, 10);
  if (digits.length <= 3) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
  return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
}

// Ten digits, and an area code cannot start with 0 or 1 — which is the
// difference between a typo and a number that can actually be dialled.
export const isUsPhone = (value) => /^\([2-9]\d{2}\) \d{3}-\d{4}$/.test(String(value || '').trim());

// What gets stored and what a dialler needs: +1 then ten digits.
export const toE164 = (value) => {
  const digits = String(value || '').replace(/[^0-9]/g, '').replace(/^1(?=\d{10})/, '');
  return digits.length === 10 ? `+1${digits}` : '';
};

// A city as people write it, not as they type it in a hurry.
//
// ONLY TOUCHES A NAME THAT HAS NO CASE OF ITS OWN — one typed entirely
// in lower case or entirely in capitals. "phoenix" and "PHOENIX" both
// become "Phoenix"; "McAllen", "Coeur d'Alene" and "LaGrange" are left
// exactly as typed, because somebody who capitalised a name that way
// meant it, and no rule short of a gazetteer gets those right. Guessing
// at them is how a correct entry gets mangled by a helper.
//
// Applied on blur rather than on every keystroke: capitalising while
// somebody is still typing fights them, and a caret that jumps is worse
// than a lowercase c.
//
// Within a name it has no case of its own, hyphens split (Winston-Salem)
// and the small words stay small (Truth or Consequences, a real place in
// New Mexico). A one-letter word before an apostrophe follows the two
// conventions American placenames actually use: French d' and l' stay
// down (Coeur d'Alene, L'Anse keeps its own case anyway), everything
// else goes up (O'Fallon, O'Neill).
const SMALL_WORDS = new Set(['of', 'or', 'the', 'and', 'in', 'on', 'at', 'by', 'de', 'del', 'la', 'las', 'los']);
const LOWER_PREFIX = new Set(['d', 'l']);

const capitalise = (part) => part.charAt(0).toUpperCase() + part.slice(1);

export function titleCaseCity(raw) {
  const trimmed = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!trimmed) return '';

  // Mixed case means a deliberate spelling. Tidy the spacing, nothing else.
  const letters = trimmed.replace(/[^A-Za-z]/g, '');
  const hasOwnCase = /[a-z]/.test(letters) && /[A-Z]/.test(letters);
  if (hasOwnCase) return trimmed;

  return trimmed.toLowerCase().split(' ').map((word, wordIndex) => {
    if (wordIndex > 0 && SMALL_WORDS.has(word)) return word;
    return word
      .split(/([-'])/)
      .map((part, i, parts) => {
        if (part === '-' || part === "'") return part;
        if (i === 0 && parts[1] === "'" && LOWER_PREFIX.has(part)) return part;
        return capitalise(part);
      })
      .join('');
  }).join(' ');
}
