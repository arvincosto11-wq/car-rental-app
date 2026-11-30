// How old somebody has to be, and what it costs if they are only just old
// enough.
//
// There are TWO ages here and conflating them is the mistake this file
// exists to prevent. Opening an account is about being able to enter into
// a contract, and eighteen is the bar for that — a nineteen-year-old can
// have an account, book a trip with one of our drivers, and list a vehicle
// they own. Driving a rental yourself is a different question, and in the
// United States the answer is twenty-one almost everywhere, with a
// surcharge until twenty-five because the insurance costs more.
//
// So a nineteen-year-old is not turned away. They are told they can book
// with a driver, which is a real offer and not a consolation.
//
// AGE IS MEASURED AT PICKUP, not today. Somebody who turns twenty-one next
// Tuesday may drive on Wednesday, and refusing that booking today would be
// refusing a trip they are perfectly entitled to take.
//
// This file is copied verbatim between client and server and imports only
// its sibling money.js. The form that refuses a booking and the server
// that refuses it have to refuse the same ones.

import { money, roundMoney } from './money.js';

// Old enough to hold an account and sign for things.
export const MIN_ACCOUNT_AGE = 18;

// Old enough to drive one of our vehicles yourself.
export const MIN_SELF_DRIVE_AGE = 21;

// Old enough to drive without the surcharge. Twenty-five is where the
// insurance industry stops treating a driver as young, which is where the
// cost that the surcharge covers actually falls away.
export const YOUNG_DRIVER_UNTIL = 24;

export const DEFAULT_YOUNG_DRIVER_PER_DAY = 25;

// Whole years old on a given day.
//
// Not a calendar-year subtraction: somebody born on 20 September is not
// twenty-one on 1 September of the year they turn twenty-one, and a system
// that thinks they are has handed a car to a twenty-year-old.
export function ageOn(birthDate, on = new Date()) {
  if (!birthDate) return null;
  const dob = new Date(birthDate);
  const day = new Date(on);
  if (Number.isNaN(dob.getTime()) || Number.isNaN(day.getTime())) return null;

  let age = day.getFullYear() - dob.getFullYear();
  const hadBirthday = day.getMonth() > dob.getMonth()
    || (day.getMonth() === dob.getMonth() && day.getDate() >= dob.getDate());
  if (!hadBirthday) age -= 1;
  return age;
}

export const youngDriverSettings = (settings) => {
  const perDay = Number(settings?.youngDriver?.perDay);
  return {
    enabled: settings?.youngDriver?.enabled !== false,
    perDay: Number.isFinite(perDay) && perDay >= 0 ? roundMoney(perDay) : DEFAULT_YOUNG_DRIVER_PER_DAY,
  };
};

// Can this person drive this booking themselves?
//
// Only asked of self-drive. With one of our drivers the renter's age is
// not a driving question at all, and asking it would turn away business
// for no reason.
export function selfDriveAgeProblem({ birthDate, bookingType, startDate } = {}) {
  if (bookingType !== 'self-drive') return '';
  const age = ageOn(birthDate, startDate || new Date());
  // Nothing on record is not a refusal. The licence is checked at the
  // counter against the card itself, which is where an age is really
  // established — see utils/documents.js.
  if (age === null) return '';
  if (age < MIN_SELF_DRIVE_AGE) {
    return `Drivers must be ${MIN_SELF_DRIVE_AGE} to take a vehicle out themselves. You can book this trip with one of our drivers instead.`;
  }
  return '';
}

// Old enough to drive, young enough to cost more.
export function isYoungDriver({ birthDate, bookingType, startDate } = {}) {
  if (bookingType !== 'self-drive') return false;
  const age = ageOn(birthDate, startDate || new Date());
  if (age === null) return false;
  return age >= MIN_SELF_DRIVE_AGE && age <= YOUNG_DRIVER_UNTIL;
}

// What the surcharge comes to over a whole rental.
//
// Per day, because that is how every rental company in the country quotes
// it and because the cost it covers is per day of exposure.
export function youngDriverFee({ birthDate, bookingType, startDate, totalDays, settings } = {}) {
  const { enabled, perDay } = youngDriverSettings(settings);
  if (!enabled) return { applies: false, perDay: 0, days: 0, amount: 0 };
  if (!isYoungDriver({ birthDate, bookingType, startDate })) {
    return { applies: false, perDay, days: 0, amount: 0 };
  }
  const days = Math.max(0, Number(totalDays) || 0);
  return { applies: days > 0 && perDay > 0, perDay, days, amount: roundMoney(perDay * days) };
}

// What a young driver is told before they are charged for it, rather than
// after. A surcharge discovered on the receipt is a complaint.
export function youngDriverNote(fee) {
  if (!fee?.applies) return '';
  return `Drivers under ${YOUNG_DRIVER_UNTIL + 1} pay a young driver surcharge of ${money(fee.perDay)} a day.`;
}
