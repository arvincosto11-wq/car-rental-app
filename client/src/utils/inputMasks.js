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
