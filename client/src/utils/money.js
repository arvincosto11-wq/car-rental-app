// Printing an amount of money, and rounding one.
//
// There were twenty-one of these, spelt seven different ways. Some rounded
// to a whole unit and some did not, some forced en-US and some en-PH and
// some took whatever the reader's machine happened to be set to, and three
// quietly took the absolute value so a negative came out looking positive.
// The same figure could therefore be printed two ways on two screens, which
// is the kind of thing a client notices and nobody can explain.
//
// WHY THIS IS NOT A SYMBOL. The currency is a property of the deployment,
// not of the code — see docs/US-MIGRATION.md. Intl does the work: it knows
// that the United States writes $1,234.50 and that most of Europe writes
// 1.234,50 €, which no amount of string concatenation gets right.
//
// This file is copied verbatim between client and server. It imports
// nothing itself, and it is the one file the other shared rules are allowed
// to import — `./money.js` resolves to the right copy on both sides,
// because both live beside it. That is better than each of them carrying
// its own rounding rule, which is how two descriptions of one number start
// to disagree.

// Set once at start-up, from client/src/brand.js or server/config/brand.js.
// The defaults are a last resort, not a choice: a deployment that never
// calls setCurrency still prints something readable rather than NaN.
let code = 'USD';
let locale = 'en-US';
let whole = null;
let withCents = null;

export const setCurrency = (next) => {
  if (next?.code) code = String(next.code);
  if (next?.locale) locale = String(next.locale);
  whole = null;
  withCents = null;
};

export const currencyCode = () => code;

// Just the sign, for the places that need one without an amount beside it:
// the prefix inside a price input, a "Min $" placeholder, an axis label
// that writes $38.2k because the full figure would not fit.
//
// Taken from Intl rather than kept in a table, so a deployment in a country
// nobody thought about still gets its own sign.
export const currencySymbol = () => {
  try {
    const part = new Intl.NumberFormat(locale, { style: 'currency', currency: code })
      .formatToParts(0)
      .find((p) => p.type === 'currency');
    return part ? part.value : code;
  } catch {
    return code;
  }
};

// How many decimal places this currency actually has. Dollars have cents;
// yen and the Chilean peso have none. Intl knows, so we ask rather than
// assume two.
const fractionDigits = () => {
  try {
    return new Intl.NumberFormat(locale, { style: 'currency', currency: code })
      .resolvedOptions().maximumFractionDigits;
  } catch {
    return 2;
  }
};

// The smallest unit of the currency — a cent in dollars, a peso in pesos.
//
// Every division of money rounds to this, never to a whole unit. Rounding
// a split to whole dollars loses up to 99 cents a time, and these figures
// are paid to real people out of sums that really came in.
// Scaled to the smallest unit, with the float noise taken off.
//
// 2001 * 0.2 is 400.20000000000005 in binary floating point, and 1.005 is
// 1.00499999…. Both are wrong in the last place, and both decide which way
// a rounding goes. Rounding the scaled figure to six decimals first throws
// the noise away while leaving any real fraction of a cent intact.
const scaled = (n) => {
  const factor = 10 ** fractionDigits();
  return { value: Math.round(n * factor * 1e6) / 1e6, factor };
};

export const roundMoney = (amount) => {
  const n = Number(amount);
  if (!Number.isFinite(n)) return 0;
  const { value, factor } = scaled(n);
  return Math.round(value) / factor;
};

// Rounded UP to the smallest unit. Used where the business must not end up
// a fraction short — a deposit, where rounding down would leave a balance
// a cent larger than the figure the client was shown.
export const ceilMoney = (amount) => {
  const n = Number(amount);
  if (!Number.isFinite(n)) return 0;
  const { value, factor } = scaled(n);
  return Math.ceil(value) / factor;
};

// An amount, written the way the deployment's country writes it.
//
// Cents appear only when there are cents. "$45" for a daily rate and
// "$45.50" when the figure really is fifty cents — rather than "$45.00"
// everywhere, which reads like an invoice on a vehicle card.
const build = (places) => {
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: places,
      maximumFractionDigits: places,
    });
  } catch {
    return { format: (v) => `${code} ${v.toFixed(places)}` };
  }
};

export const money = (amount) => {
  const n = Number(amount);
  const rounded = roundMoney(Number.isFinite(n) ? n : 0);
  // Both digits or neither. Minimum 0 with a maximum of 2 would print
  // "$45.5" for fifty cents, which is not how anybody writes money.
  if (Number.isInteger(rounded)) {
    if (!whole) whole = build(0);
    return whole.format(rounded);
  }
  if (!withCents) withCents = build(fractionDigits());
  return withCents.format(rounded);
};

// The same amount with the currency's full precision always shown, for the
// places that are a statement of account rather than a price: a receipt, a
// payout record, a tax line.
export const moneyExact = (amount) => {
  const n = Number(amount);
  const safe = Number.isFinite(n) ? n : 0;
  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: code,
      minimumFractionDigits: fractionDigits(),
      maximumFractionDigits: fractionDigits(),
    }).format(roundMoney(safe));
  } catch {
    return `${code} ${safe.toFixed(2)}`;
  }
};
