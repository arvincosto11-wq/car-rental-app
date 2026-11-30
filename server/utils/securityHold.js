// The hold placed on a card at pickup, and what may come out of it.
//
// An American rental counter does not take a deposit; it authorises an
// amount on the card and releases it when the vehicle comes back. The money
// never moves unless something goes wrong, and the customer sees it on
// their statement as pending rather than spent. That is the difference
// between a hold and a charge, and it is the whole reason this exists:
// before it, the system could work out that a client owed a late fee and
// had no way at all to collect one.
//
// WHAT IT IS NOT. It is not the rental — that is paid in full when the
// booking is made. It is not a fine, and it is not a cleaning charge the
// office can decide on afterwards. It covers three things the booking can
// already prove: a late return, fuel that was not replaced, and damage the
// handover photographs show. Anything else is a conversation, not a
// capture.
//
// This file is copied verbatim between client and server and imports only
// its sibling money.js. The desk that places the hold and the server that
// authorises it have to agree on every figure.

import { roundMoney } from './money.js';

// How long a card authorisation lasts before the bank drops it.
//
// Seven days is what most card networks allow, and it is the constraint
// that shapes the whole feature: a hold placed at pickup on a ten-day
// rental is gone before the vehicle comes back. Rather than discover that
// at the counter, the desk is told to place a fresh one — see
// holdNeedsRenewing below.
export const HOLD_VALID_DAYS = 7;

// What the business reserves, before anything is known about the trip.
// A setting, because it is a commercial decision and not ours.
export const DEFAULT_HOLD_AMOUNT = 200;

export const HOLD_STATES = ['none', 'authorized', 'captured', 'released', 'failed'];

export const holdState = (booking) => {
  const state = booking?.hold?.status;
  return HOLD_STATES.includes(state) ? state : 'none';
};

export const holdAmountFor = (settings) => {
  const amount = Number(settings?.hold?.amount);
  return Number.isFinite(amount) && amount >= 0 ? roundMoney(amount) : DEFAULT_HOLD_AMOUNT;
};

export const holdEnabled = (settings) => settings?.hold?.enabled !== false;

// Can a hold be placed on this booking at all?
//
// Only at the moment the vehicle is handed over, and only once. Placing one
// earlier reserves a customer's money for a trip that has not started;
// placing a second leaves the first sitting on their card until it expires.
export function holdProblem(booking, settings) {
  if (!holdEnabled(settings)) return 'Holds are switched off in Settings.';
  if (!booking) return 'That booking is not on record.';
  if (booking.status !== 'confirmed') return 'A hold is placed when the vehicle goes out, so the booking has to be confirmed first.';
  if (booking.returnedAt) return 'That trip is over. A hold cannot be placed after the vehicle is back.';
  if (holdState(booking) === 'authorized') return 'There is already a hold on this booking.';
  if (holdState(booking) === 'captured') return 'That hold has already been taken.';
  if (!booking.stripePaymentMethodId) {
    return 'No card is saved for this booking, so nothing can be held. Take the hold at the counter instead.';
  }
  return '';
}

// A hold that will not survive the trip.
//
// Checked when the hold is placed, not when it is needed: a desk told at
// pickup that the trip outlasts the authorisation can say so to the
// customer, and the office can plan to re-place it. Discovering it on the
// day the vehicle comes back is discovering it too late.
export function holdOutlivesTrip(booking, now = new Date()) {
  const end = booking?.endDate ? new Date(booking.endDate) : null;
  if (!end || Number.isNaN(end.getTime())) return false;
  const expires = new Date(new Date(now).getTime() + HOLD_VALID_DAYS * 86400000);
  return end.getTime() > expires.getTime();
}

// Is the hold on this booking already past its authorisation window?
export function holdNeedsRenewing(booking, now = new Date()) {
  if (holdState(booking) !== 'authorized') return false;
  const at = booking?.hold?.authorizedAt ? new Date(booking.hold.authorizedAt) : null;
  if (!at || Number.isNaN(at.getTime())) return false;
  return new Date(now).getTime() - at.getTime() > HOLD_VALID_DAYS * 86400000;
}

// What this trip has actually run up, out of the figures the booking
// already carries. Nothing here is typed by anybody at the counter.
export function chargesAgainstHold(booking) {
  // The field names are the ones already on the booking: the late fee is
  // worked out from the terms, the fuel and damage charges are typed by
  // whoever read the gauge and saw the dent. Nothing new is invented here.
  const late = Math.max(0, Number(booking?.lateFee?.amount) || 0);
  const lateSettled = !!booking?.lateFee?.collectedAt;
  const fuel = Math.max(0, Number(booking?.fuel?.charge) || 0);
  const fuelSettled = !!booking?.fuel?.collectedAt;
  const damage = Math.max(0, Number(booking?.condition?.damageCharge) || 0);
  const damageSettled = !!booking?.condition?.damageCollectedAt;

  const lines = [];
  if (late > 0 && !lateSettled) lines.push({ key: 'late', label: 'Late return', amount: late });
  if (fuel > 0 && !fuelSettled) lines.push({ key: 'fuel', label: 'Fuel not replaced', amount: fuel });
  if (damage > 0 && !damageSettled) lines.push({ key: 'damage', label: 'Damage', amount: damage });

  return { lines, total: roundMoney(lines.reduce((sum, l) => sum + l.amount, 0)) };
}

// What can actually be taken, and what is left over.
//
// A hold is a ceiling, not a target. Owing more than was held does not
// mean more can be taken — the rest is a bill, and the office has to ask
// for it like anybody else.
export function captureFor(booking) {
  const held = Math.max(0, Number(booking?.hold?.amount) || 0);
  const { lines, total } = chargesAgainstHold(booking);
  const capture = roundMoney(Math.min(total, held));
  return {
    lines,
    owed: total,
    held,
    capture,
    // Released back to the customer either way: Stripe returns the
    // uncaptured part of an authorisation automatically, but the figure is
    // worth showing so nobody at the desk thinks it has been kept.
    releasing: roundMoney(held - capture),
    // What the hold could not cover. The honest number to put in front of
    // somebody before they are asked for it.
    shortfall: roundMoney(Math.max(0, total - held)),
  };
}

// Releasing is the ordinary ending. It is refused only where there is
// nothing to release.
export function releaseProblem(booking) {
  const state = holdState(booking);
  if (state === 'none') return 'There is no hold on this booking.';
  if (state === 'released') return 'That hold has already been released.';
  if (state === 'captured') return 'That hold was taken, so there is nothing left to release.';
  return '';
}

// What the customer is told, in the words a statement uses.
export function holdSentence(booking, settings) {
  const state = holdState(booking);
  if (state === 'authorized') {
    return 'A hold is on your card for fuel and damage. It is not a charge, and it comes off when the vehicle is back.';
  }
  if (state === 'captured') return 'Part of the hold on your card was taken for charges on this trip.';
  if (state === 'released') return 'The hold on your card has been released.';
  if (!holdEnabled(settings)) return '';
  return 'At pickup we place a hold on your card for fuel and damage. It is not a charge.';
}
