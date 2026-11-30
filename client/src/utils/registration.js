import { phYmd } from './phTime.js';

// Whether a vehicle's papers last as long as the booking does.
//
// The same question documents.js asks about a client's licence, asked about
// the vehicle instead. Papers that expire on Thursday are fine today and
// useless on a trip that runs to Saturday — and it is the renter who gets
// stopped, holding documents that ran out while they had the car.
//
// TWO DOCUMENTS, NOT ONE. It used to be the Philippine OR/CR, which is a
// single piece of paper doing both jobs. An American vehicle carries a
// state registration AND proof of insurance, with separate expiry dates
// and separate consequences — driving on a lapsed registration is a
// ticket, driving uninsured is a criminal matter in most states and leaves
// the business carrying a loss it cannot cover. Both are checked, and
// insurance is named separately because "papers" would hide which one
// actually lapsed.
//
// Compared as calendar days in the business's own timezone, not as
// instants: a registration expiring on the 25th is good for the whole of
// the 25th, and a UTC comparison would retire it early.

const ymdOf = (date) => (date ? phYmd(date) : '');

const outlasts = (expiry, until) => ymdOf(expiry) >= ymdOf(until);

// Why this vehicle can't take this booking, or null.
//
// A blank expiry is NOT a problem. Vehicles added before a field existed
// have none on file, and taking them off the road over missing paperwork
// rather than expired paperwork would be a worse mistake than the one this
// fixes. Those are chased on the Expiring Documents page instead.
//
// Insurance is checked first. When both have lapsed it is the one worth
// saying out loud.
export function registrationProblem(car, { endDate } = {}, now = new Date()) {
  for (const [doc, expiryValue] of [['insurance', car?.insuranceExpiry], ['registration', car?.registrationExpiry]]) {
    if (!expiryValue) continue;
    const expiry = new Date(expiryValue);
    if (!outlasts(expiry, now)) return { kind: 'expired', doc, expiry };
    if (endDate && !outlasts(expiry, endDate)) return { kind: 'expires_during', doc, expiry };
  }
  return null;
}

// True when the vehicle cannot be rented out at all today. Used for the
// badge and the vehicle page, where there is no trip to measure against.
export const registrationLapsed = (car, now = new Date()) =>
  registrationProblem(car, {}, now)?.kind === 'expired';

const DOC_WORD = { insurance: 'insurance', registration: 'registration' };

// What the client reads. Never says "expired registration" as a bare fact —
// it says what it means for them, which is that this vehicle cannot go out.
export function registrationMessage(problem) {
  if (!problem) return '';
  const word = DOC_WORD[problem.doc] || 'registration';
  if (problem.kind === 'expired') {
    return `This vehicle is off the road while its ${word} is renewed. Please choose another vehicle.`;
  }
  return `This vehicle's ${word} runs out on ${new Date(problem.expiry).toLocaleDateString()}, `
    + 'before your trip would end, so it cannot be rented for these dates. '
    + 'Please choose earlier dates or another vehicle.';
}
