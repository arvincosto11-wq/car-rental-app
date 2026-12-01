// Business time — the one place that decides what "7:00 AM" means.
//
// This file has no imports so the client keeps an identical copy
// (client/src/utils/phTime.js): the hour a client picks, the hour the server
// stores and the hour printed in an email all come from the same functions.
//
// Why this has to be explicit: a Date is an instant, not a wall clock. The
// server runs in UTC, the client's machine runs in whatever its owner set,
// and the business runs where it runs. Left to the default every one of
// those would read the same booking as a different hour — and 7:00 AM in
// Phoenix is 2:00 PM the same day in UTC, while 7:00 AM in Legazpi was
// 11:00 PM the day BEFORE, so it can shift the DATE and not just the time.
// Everything here converts deliberately instead.
//
// THIS USED TO BE A CONSTANT. The Philippines has had no daylight saving
// since 1978, so an offset of +8 could be added and subtracted and a day
// really was 24 hours long. Neither is true in general: most of the United
// States puts its clocks forward in March and back in November, which makes
// one day 23 hours and another 25. The offset is now looked up at the
// instant in question, through the IANA zone the deployment is configured
// with.
//
// Arizona, where this one runs, does not observe daylight saving — but the
// code must not assume that, because the next deployment will. Note also
// that "Mountain Time" is the wrong way to say it: Arizona keeps Mountain
// Standard Time all year, so it matches Pacific time in summer. Only the
// zone id `America/Phoenix` is right in both halves of the year.

const HOUR = 1000 * 60 * 60;
const DAY = 24 * HOUR;

// Set once at start-up from the deployment's configuration — see
// setTimezone below. The defaults are a last resort, not a choice.
let ZONE = 'America/Phoenix';
let LOCALE_TAG = 'en-US';
let partsOf = null;

export const setTimezone = (zone) => {
  if (!zone) return;
  ZONE = String(zone);
  partsOf = null;
};

export const setTimeLocale = (tag) => {
  if (tag) LOCALE_TAG = String(tag);
};

export const timezone = () => ZONE;
export const localeTag = () => LOCALE_TAG;

// Earliest and latest hour a vehicle is handed over. The return is always
// the same hour as the pickup, so this bounds both ends of every rental.
export const OPEN_HOUR = 7;
export const CLOSE_HOUR = 20;

// Hours between one client's return and the next client's pickup. Covers
// cleaning and checking, and absorbs a late return so the next booking
// doesn't have to be moved. A vehicle can ask for more — see turnaroundHoursFor.
export const DEFAULT_TURNAROUND_HOURS = 2;

// A pickup less than this far away gets a warning (never a refusal — a
// booking still needs admin confirmation either way).
export const SHORT_NOTICE_HOURS = 2;

// How far ahead of UTC the business's zone is, at a given instant.
//
// Asked of Intl rather than kept in a table, because the answer changes
// twice a year in most of the world and the rules change by act of
// legislature. `en-CA` with h23 gives a sortable, unambiguous rendering
// with no 12/24-hour trap and no "24:00".
const formatter = () => {
  if (!partsOf) {
    partsOf = new Intl.DateTimeFormat('en-CA', {
      timeZone: ZONE,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
  }
  return partsOf;
};

const offsetAt = (instant) => {
  const p = Object.fromEntries(
    formatter().formatToParts(instant).filter((x) => x.type !== 'literal').map((x) => [x.type, Number(x.value)]),
  );
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - instant.getTime();
};

// The same wall clock, expressed as if it were UTC.
//
// The old version added a constant. This adds whatever the zone is really
// offset by at that moment, so the plain UTC getters still read the
// business's wall-clock parts — including across a daylight saving change.
// Deliberately not toLocaleString into a string to be parsed back: parsing
// formatted dates is how timezone bugs get in.
const shifted = (d) => {
  const at = new Date(d);
  return new Date(at.getTime() + offsetAt(at));
};

// The inverse: given a wall clock expressed as UTC, the real instant.
//
// Two passes, because the offset depends on the instant we are trying to
// find. The first guess uses the offset at the wall-clock moment; if the
// instant that produces sits on the other side of a clock change, the
// second pass corrects it.
//
// A wall-clock time that a spring-forward skips entirely — 2:30 AM on the
// morning the clocks jump from 2 to 3 — has no exact answer, and this
// lands on the hour before it rather than the hour after. Nothing a client
// can book falls there: pickups are 7 AM to 8 PM. A blocked range that
// started in the missing hour comes out an hour wide rather than an hour
// short, which is the safe direction for a vehicle being held back.
const fromShifted = (wall) => {
  const target = wall.getTime();
  const first = new Date(target - offsetAt(new Date(target)));
  const refined = target - offsetAt(first);
  return new Date(refined);
};

// The calendar day an instant falls on where the business is, as YYYY-MM-DD.
export const phYmd = (d) => shifted(d).toISOString().slice(0, 10);

// The wall-clock hour where the business is, 0–23.
export const phHour = (d) => shifted(d).getUTCHours();

// The instant at which it is `hour` o'clock on `ymd` where the business is.
export const instantFrom = (ymd, hour = 0) => {
  const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
  return fromShifted(new Date(Date.UTC(y, m - 1, d, hour, 0, 0, 0)));
};

// Midnight, on the day this instant falls on.
export const phDayStart = (d) => instantFrom(phYmd(d), 0);

// Today, where the business is — as a plain local date for that calendar
// day, not as an instant.
//
// For a grid of days this is the thing you want, and the distinction
// matters. phDayStart gives the INSTANT the business's day began, which
// in another timezone lands on a different local date and prints the
// wrong number. This gives a Date whose getDate(), getMonth() and
// getDay() are the business's, so a calendar built from it is labelled
// and compared in one consistent world.
//
// Only for drawing calendars. Anything that stores, prices or compares a
// booking wants a real instant, which is what everything else here
// returns.
export const businessToday = (now = new Date()) => {
  const [y, m, d] = phYmd(now).split('-').map(Number);
  return new Date(y, m - 1, d);
};

// The same wall-clock time, n calendar days later.
//
// NOT n × 24 hours. On the day a clock goes forward, 24 hours after 7:00 AM
// is 8:00 AM, which would quietly move every booking that crossed it.
export const addDays = (d, n) => {
  const wall = shifted(d);
  wall.setUTCDate(wall.getUTCDate() + n);
  return fromShifted(wall);
};

// Real elapsed hours, which is what a turnaround buffer means.
export const addHours = (d, n) => new Date(new Date(d).getTime() + n * HOUR);

// Whole days between two instants, which is what a rental is charged in.
//
// Measured on the wall clock, not on elapsed time. A rental over a
// spring-forward lasts 23 hours and is still one day; over a fall-back it
// lasts 25 and is still one day. Charging the elapsed hours would bill a
// client an extra day once a year for a clock they did not change.
export const daysBetween = (start, end) =>
  Math.ceil((shifted(end).getTime() - shifted(start).getTime()) / DAY);

// Every hour a client may choose, earliest first.
export const pickupHours = () => {
  const hours = [];
  for (let h = OPEN_HOUR; h <= CLOSE_HOUR; h++) hours.push(h);
  return hours;
};

export const isTradingHour = (hour) => Number.isInteger(hour) && hour >= OPEN_HOUR && hour <= CLOSE_HOUR;

// Any hour of the clock, for things that aren't customer pickups — a
// blocked range can start at 8:00 AM and end at noon. Checked before
// Number(), which would turn '' into a perfectly valid-looking midnight.
export const isClockHour = (hour) => hour !== '' && hour !== null && hour !== undefined
  && Number.isInteger(Number(hour)) && Number(hour) >= 0 && Number(hour) <= 23;

export const formatHour = (hour) => {
  const suffix = hour < 12 ? 'AM' : 'PM';
  const h = hour % 12 === 0 ? 12 : hour % 12;
  return `${h}:00 ${suffix}`;
};

const DATE_STYLE = { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' };

// Anything that needs a date or a time written out goes through these, so
// that no screen anywhere names a timezone of its own. A component that
// builds its own options and forgets the zone prints the reader's clock,
// which is the one bug this whole file exists to prevent.
export const formatInZone = (d, opts) =>
  new Date(d).toLocaleString(LOCALE_TAG, { ...opts, timeZone: ZONE });

export const formatDateInZone = (d, opts) =>
  new Date(d).toLocaleDateString(LOCALE_TAG, { ...opts, timeZone: ZONE });

export const formatTimeInZone = (d, opts) =>
  new Date(d).toLocaleTimeString(LOCALE_TAG, { ...opts, timeZone: ZONE });

export const formatPhDate = (d, opts = DATE_STYLE) => formatDateInZone(d, opts);

export const formatPhDateTime = (d) => `${formatPhDate(d)} · ${formatHour(phHour(d))}`;

// How a booking's pickup or return is written wherever anyone sees it.
// Bookings made before pickup times existed carry no hour, and must never
// be dressed up as a "12:00 AM" pickup they never had.
export const formatMoment = (d, hasTime, opts = DATE_STYLE) => (hasTime
  ? `${formatPhDate(d, opts)} · ${formatHour(phHour(d))}`
  : formatPhDate(d, opts));

// Bookings and blocked ranges saved before times existed sit at UTC
// midnight, which is not midnight anywhere the business has ever been.
// Snapping both ends back to the local day they fall on restores the intent
// without migrating any data, and is harmless on ranges already aligned.
export const dayAlignedSpan = (start, end) => ({
  start: phDayStart(start),
  end: phDayStart(end),
});

// What a vehicle actually needs between customers. Blank on a vehicle means
// the standard two hours; a van can be given longer in Edit Car.
export const turnaroundHoursFor = (car) => {
  const raw = car?.turnaroundHours;
  // Checked before Number(), which turns null and '' into 0 — and 0 is a
  // legitimate override meaning "no gap needed", so it can't double as
  // "nothing set here". Getting this wrong would quietly remove the
  // turnaround from every vehicle that hadn't been given one.
  if (raw === null || raw === undefined || raw === '') return DEFAULT_TURNAROUND_HOURS;
  const own = Number(raw);
  return Number.isFinite(own) && own >= 0 ? own : DEFAULT_TURNAROUND_HOURS;
};

// The first moment the next client could collect this vehicle. Past closing
// it rolls to the following morning rather than offering a 10:00 PM pickup,
// which is why the buffer only really bites during the day.
export const earliestPickupAfter = (returnAt, hours = DEFAULT_TURNAROUND_HOURS) => {
  const at = addHours(returnAt, hours);
  const hour = phHour(at);
  if (hour < OPEN_HOUR) return instantFrom(phYmd(at), OPEN_HOUR);
  if (hour > CLOSE_HOUR) return instantFrom(phYmd(addDays(at, 1)), OPEN_HOUR);
  // Anything that lands mid-hour is pushed up to the next whole hour, since
  // those are the only times a client can pick.
  const exact = instantFrom(phYmd(at), hour);
  return exact.getTime() === at.getTime() ? at : instantFrom(phYmd(at), hour + 1);
};
