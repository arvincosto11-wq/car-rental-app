// Promo pricing — the single source of truth for what a booking costs.
//
// Dates are normalised to UTC day boundaries, matching the rest of the
// server (see autoCompleteExpiredBookings in routes/bookings.js). Booking
// dates arrive as YYYY-MM-DD and parse to UTC midnight, so this lines up
// without a second timezone convention to keep straight.

import { bestLongRentalRule, longRentalDiscountOn, longRentalLabel } from './longRental.js';
import { money } from './money.js';
import { roundMoney } from './money.js';
import { phYmd } from './phTime.js';

const MAX_PERCENT = 50;

const startOfDayUTC = (date) => {
  const d = new Date(date);
  d.setUTCHours(0, 0, 0, 0);
  return d;
};

const endOfDayUTC = (date) => {
  const d = new Date(date);
  d.setUTCHours(23, 59, 59, 999);
  return d;
};

// A promo exists only once it has both dates — the schema defaults leave
// them undefined, which is how every vehicle starts out.
export const hasPromo = (promo) => !!(promo && promo.startDate && promo.endDate && promo.value > 0);

// Both sides of the comparison are really calendar DATES, so they're
// compared as calendar dates rather than as instants — ISO day strings sort
// correctly as plain text, so >= and <= do the right thing.
//
// The two are anchored differently and have to be read differently. A
// promo's dates come from a date picker and sit at UTC midnight, meaning a
// plain day. A rental is a real moment in Legazpi — and 7:00 AM there is
// 11:00 PM the day BEFORE in UTC, so comparing the raw instants would have
// thrown a client off the first day of every promo they booked on.
const promoDay = (d) => new Date(d).toISOString().slice(0, 10);
// A calendar day already written as one is taken at its word.
//
// The booking form sends '2026-09-20', meaning that date and nothing about
// a time. Putting it through a zone conversion reads it as midnight UTC and
// hands back the day before anywhere west of Greenwich — which, now that
// the business is in Arizona, is here. The old +8 hid this: shifting a UTC
// midnight forward eight hours left it on the same day.
const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;
const rentalDay = (d) => (
  typeof d === 'string' && DATE_ONLY.test(d.trim()) ? d.trim() : phYmd(d)
);

// Whether a rental qualifies. The WHOLE rental has to sit inside the window:
// starting inside it but returning after it ends does not qualify, which is
// what stops a six-day promo discounting a month-long rental.
export const promoCoversRange = (promo, start, end) => {
  // No dates to judge is "doesn't qualify", not a crash. The client copy
  // has always guarded this because its form asks before dates are picked;
  // this copy would throw an Invalid time value on the same question.
  if (!hasPromo(promo) || !start || !end) return false;
  return rentalDay(start) >= promoDay(promo.startDate) && rentalDay(end) <= promoDay(promo.endDate);
};

// Has the promo's window already passed? Used to stop showing a dead badge.
// Measured in Legazpi days, so a promo through the 25th is over when the
// 25th is over there — not eight hours into the 26th.
export const promoHasEnded = (promo, now = new Date()) =>
  hasPromo(promo) && rentalDay(now) > promoDay(promo.endDate);

// The one price calculation. Returns the pre-discount subtotal, what came
// off, and what's actually owed — all three get stored on the booking so the
// receipt stays readable after a promo or rule is edited or cleared.
//
// A trip can qualify for a date-window promo AND a long-rental discount at
// once. They never stack: the customer gets whichever takes more off.
export const computeBookingPrice = (car, totalDays, start, end, longRentalRules = []) => {
  const subtotal = totalDays * car.pricePerDay;
  const candidates = [];

  const promo = car.promo;
  if (promoCoversRange(promo, start, end)) {
    const raw = promo.type === 'amount'
      ? promo.value
      : roundMoney(subtotal * (promo.value / 100));
    // Never below zero, however the promo was configured. validatePromo keeps
    // a fixed amount under one day's rate so this can't normally bite, but a
    // price cut after the promo was set could still get here.
    candidates.push({ kind: 'promo', amount: Math.min(Math.max(raw, 0), subtotal), label: promo.label || '' });
  }

  const rule = bestLongRentalRule(longRentalRules, car._id, totalDays);
  if (rule) {
    candidates.push({ kind: 'longRental', amount: longRentalDiscountOn(rule, subtotal), label: longRentalLabel(rule) });
  }

  const best = candidates.reduce((a, c) => (!a || c.amount > a.amount ? c : a), null);
  if (!best || best.amount <= 0) {
    return { subtotal, discountAmount: 0, totalPrice: subtotal, promoLabel: '', discountKind: '' };
  }
  return {
    subtotal,
    discountAmount: best.amount,
    totalPrice: subtotal - best.amount,
    promoLabel: best.label,
    // Which of the two won, so the form can name it without working the
    // money out a second time to find out.
    discountKind: best.kind,
  };
};

// Returns an error message, or null when the promo is fine to save.
export const validatePromo = ({ label, type, value, startDate, endDate }, car) => {
  if (!label || !label.trim()) return 'Please give the promo a name customers will see.';
  if (!['percent', 'amount'].includes(type)) return 'Choose a percentage or a fixed amount.';

  const amount = Number(value);
  if (!Number.isFinite(amount) || amount <= 0) return 'Enter a discount greater than zero.';

  if (type === 'percent' && amount > MAX_PERCENT) {
    return `A percentage discount can't be more than ${MAX_PERCENT}%.`;
  }
  // One day is the shortest possible rental, so keeping a fixed amount below
  // the daily rate guarantees no booking can ever reach zero or go negative.
  if (type === 'amount' && amount >= car.pricePerDay) {
    return `A fixed discount has to be less than one day's rate (${money(car.pricePerDay)}).`;
  }

  const start = new Date(startDate);
  const end = new Date(endDate);
  if (!startDate || !endDate || isNaN(start) || isNaN(end)) return 'Please pick both promo dates.';
  if (endOfDayUTC(end) < startOfDayUTC(start)) return 'The promo cannot end before it starts.';

  return null;
};
