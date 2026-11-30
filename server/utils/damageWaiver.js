// The damage waiver: the one thing an American counter always asks.
//
// This file is copied verbatim between the server and the client (see
// client/src/utils/damageWaiver.js). The server recomputes it at booking
// time and its answer is the one that counts.
//
// WHAT IT IS, said carefully. A waiver is not insurance and must never be
// described as insurance. It is us agreeing not to come after the renter
// for damage to our own vehicle. That is why it is sold by a rental
// company rather than by an insurer, and why the wording everywhere in
// this system is "we won't bill you for the damage" and never "you are
// covered".
//
// WHY IT IS A CHOICE AND NOT A PRICE. Declining has to be possible and
// has to be recorded. A renter whose own auto policy or credit card
// already covers a rental is paying twice if we fold it into the rate, and
// somebody who declined and then crashed will say they were never asked.
// The answer is stored on the booking, with the price and the date it was
// given, so what they agreed to is still readable years later.
//
// ONE WAIVER, NOT TIERS. The big brands sell basic and full at different
// prices, which means publishing what each one covers — and a sentence
// about what is covered is a claim about an insurance product. One waiver,
// one number, one yes-or-no.
//
// SELF-DRIVE ONLY. With one of our drivers at the wheel, damage is our
// driver's doing and billing the passenger for it would be indefensible.
// There is nothing to waive, so nothing is asked.

import { roundMoney } from './money.js';

// A plausible mid-market daily rate. Real counters run $15 to $30 a day.
// It is a setting, not a constant, because it is a commercial decision —
// see server/models/Settings.js.
export const DEFAULT_WAIVER_PER_DAY = 15;

export const waiverSettings = (settings) => {
  const raw = settings?.damageWaiver || {};
  const perDay = Number(raw.perDay);
  return {
    // Off is a real answer. An operator who would rather not sell a waiver
    // at all stops being asked about it, and no booking carries a choice.
    enabled: raw.enabled !== false,
    perDay: Number.isFinite(perDay) && perDay >= 0 ? roundMoney(perDay) : DEFAULT_WAIVER_PER_DAY,
  };
};

// Is this booking even asked the question?
//
// Not a price and not a refusal: just whether the choice exists. The
// booking form uses it to decide whether to show the section at all, and
// the route uses it to decide whether a missing answer is a problem.
export function waiverOffered({ bookingType, settings } = {}) {
  const { enabled, perDay } = waiverSettings(settings);
  return bookingType === 'self-drive' && enabled && perDay > 0;
}

// What the waiver comes to over a whole rental.
//
// `accepted` is deliberately three-valued. true and false are answers;
// null or undefined means nobody has been asked yet, which is not the same
// as declining and must not be stored as one.
export function waiverFee({ bookingType, accepted, totalDays, settings } = {}) {
  const { perDay } = waiverSettings(settings);
  const offered = waiverOffered({ bookingType, settings });
  const days = Math.max(0, Number(totalDays) || 0);
  if (!offered || accepted !== true) {
    return {
      offered, accepted: offered ? accepted === true : false,
      perDay: offered ? perDay : 0, days: 0, amount: 0, applies: false,
    };
  }
  return { offered, accepted: true, perDay, days, amount: roundMoney(perDay * days), applies: days > 0 };
}

// Why a booking cannot be made yet, as far as the waiver is concerned.
//
// The only answer that stops anything is no answer at all, and only where
// the question was put. Declining is a valid, recorded choice and never
// blocks a booking — the whole point of asking is that no is allowed.
export function waiverProblem({ bookingType, accepted, settings } = {}) {
  if (!waiverOffered({ bookingType, settings })) return '';
  if (accepted === true || accepted === false) return '';
  return 'Please choose whether you want the damage waiver on this trip.';
}

// What the counter and the receipt say about the decision.
//
// Kept here rather than written out at each screen, because the wording is
// the part that matters: "we will not bill you" is a promise we can make,
// and "you are covered" is one we cannot.
export const WAIVER_TAKEN_NOTE = 'Damage to the vehicle will not be billed to you, up to the value of the vehicle.';
export const WAIVER_DECLINED_NOTE = 'You are responsible for damage to the vehicle. Your own policy or card may cover it — check with them.';

export const waiverNote = (accepted) => (accepted === true
  ? WAIVER_TAKEN_NOTE
  : accepted === false ? WAIVER_DECLINED_NOTE : '');
