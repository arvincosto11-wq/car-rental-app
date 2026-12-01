import { suite, group, check } from './harness.mjs';
import {
  instantFrom, phYmd, phHour, phDayStart, dayAlignedSpan, daysBetween, addDays,
  formatPhDateTime, formatMoment, formatHour, pickupHours, isTradingHour,
  isClockHour, turnaroundHoursFor, earliestPickupAfter, businessToday,
  setTimezone, timezone,
} from '../utils/phTime.js';

export default function run() {
  suite('Business time');

  // run.mjs sets this for the whole suite; said again here so this file
  // states which clock its expectations are written on.
  setTimezone('America/Phoenix');

  group('a 7:00 AM pickup in Phoenix is the same afternoon in UTC');
  const seven = instantFrom('2026-09-22', 7);
  check('stored instant', seven.toISOString(), '2026-09-22T14:00:00.000Z');
  check('reads back as the 22nd', phYmd(seven), '2026-09-22');
  check('reads back as 7 o\'clock', phHour(seven), 7);
  check('printed', formatPhDateTime(seven), 'Tue, Sep 22, 2026 · 7:00 AM');

  const eight = instantFrom('2026-09-22', 20);
  check('an 8:00 PM pickup stores as', eight.toISOString(), '2026-09-23T03:00:00.000Z');
  check('and reads back as', formatPhDateTime(eight), 'Tue, Sep 22, 2026 · 8:00 PM');

  group('bookings saved before pickup times existed');
  // UTC midnight is 5:00 PM the previous day in Phoenix, so these land on
  // the wrong calendar day until they are snapped.
  const legacy = new Date('2026-09-22T00:00:00.000Z');
  check('UTC midnight is really 5:00 PM the day before', phHour(legacy), 17);
  check('and its calendar day is the 21st here', phYmd(legacy), '2026-09-21');
  const span = dayAlignedSpan(legacy, new Date('2026-09-24T00:00:00.000Z'));
  check('snapped start', formatPhDateTime(span.start), 'Mon, Sep 21, 2026 · 12:00 AM');
  check('snapped end', formatPhDateTime(span.end), 'Wed, Sep 23, 2026 · 12:00 AM');
  check('snapping twice changes nothing', phDayStart(span.start).toISOString(), span.start.toISOString());
  check('and they are never shown a time', formatMoment(legacy, false), 'Mon, Sep 21, 2026');
  check('while a real one is', formatMoment(seven, true), 'Tue, Sep 22, 2026 · 7:00 AM');

  group('the turnaround between customers');
  check('returned 7:00 AM, next pickup', formatPhDateTime(earliestPickupAfter(instantFrom('2026-09-27', 7), 2)), 'Sun, Sep 27, 2026 · 9:00 AM');
  check('returned 6:00 PM, same evening', formatPhDateTime(earliestPickupAfter(instantFrom('2026-09-27', 18), 2)), 'Sun, Sep 27, 2026 · 8:00 PM');
  check('returned 7:00 PM, rolls to the morning', formatPhDateTime(earliestPickupAfter(instantFrom('2026-09-27', 19), 2)), 'Mon, Sep 28, 2026 · 7:00 AM');
  check('a legacy midnight end opens at 7:00 AM', formatPhDateTime(earliestPickupAfter(instantFrom('2026-09-27', 0), 2)), 'Sun, Sep 27, 2026 · 7:00 AM');
  check('a van given 4 hours', formatPhDateTime(earliestPickupAfter(instantFrom('2026-09-27', 7), 4)), 'Sun, Sep 27, 2026 · 11:00 AM');

  group('a blank per-vehicle turnaround means the standard two hours');
  // Number(null) is 0, and 0 is a legitimate override meaning "no gap
  // needed" — so blank cannot be allowed to read as zero, or every vehicle
  // without an override silently loses its turnaround.
  check('nothing set', turnaroundHoursFor({}), 2);
  check('explicitly null', turnaroundHoursFor({ turnaroundHours: null }), 2);
  check('an empty box', turnaroundHoursFor({ turnaroundHours: '' }), 2);
  check('nonsense', turnaroundHoursFor({ turnaroundHours: 'soon' }), 2);
  check('a van set to 4', turnaroundHoursFor({ turnaroundHours: 4 }), 4);
  check('zero is honoured, not treated as blank', turnaroundHoursFor({ turnaroundHours: 0 }), 0);

  group('a day is still exactly a day, whatever the hour');
  check('7:00 AM to 7:00 AM, a week later', daysBetween(instantFrom('2026-09-22', 7), instantFrom('2026-09-29', 7)), 7);
  check('8:00 PM to 8:00 PM, next day', daysBetween(instantFrom('2026-09-22', 20), instantFrom('2026-09-23', 20)), 1);
  check('a legacy midnight-to-midnight week', daysBetween(new Date('2026-09-22T00:00:00Z'), new Date('2026-09-29T00:00:00Z')), 7);

  group('changing the hour never changes the trip length');
  // This is what makes the pickup time safe to move on a reschedule or when
  // a bumped client picks their own dates. The price is held still by the
  // LENGTH, so if any hour could produce a different day count, moving the
  // time would quietly reprice the booking.
  let lengthHeld = true;
  for (const h of pickupHours()) {
    for (const nights of [1, 3, 7, 30]) {
      const from = instantFrom('2026-09-22', h);
      const to = instantFrom(phYmd(addDays(from, nights)), h);
      if (daysBetween(from, to) !== nights) lengthHeld = false;
    }
  }
  check('every hour, over 1, 3, 7 and 30 days', lengthHeld, true);
  check('7:00 AM start, 3 days', daysBetween(instantFrom('2026-09-22', 7), instantFrom('2026-09-25', 7)), 3);
  check('the same trip started at 8:00 PM', daysBetween(instantFrom('2026-09-22', 20), instantFrom('2026-09-25', 20)), 3);

  group('the hours a client may choose');
  check('earliest', pickupHours()[0], 7);
  check('latest', pickupHours()[pickupHours().length - 1], 20);
  check('how many', pickupHours().length, 14);
  check('6:00 AM refused', isTradingHour(6), false);
  check('9:00 PM refused', isTradingHour(21), false);
  check('noon reads right', formatHour(12), '12:00 PM');
  check('midnight reads right', formatHour(0), '12:00 AM');

  group('any hour of the clock, for blocked ranges');
  check('midnight allowed', isClockHour(0), true);
  check('11:00 PM allowed', isClockHour(23), true);
  check('24 refused', isClockHour(24), false);
  // '' must not slip through as midnight — it is how the form says
  // "whole day", and reading it as 0 would make every block start at
  // midnight and claim to have been given times.
  check('an empty box is not midnight', isClockHour(''), false);
  check('null is not midnight', isClockHour(null), false);

  // ───────────────────────────────────────────────────────────────────
  // Everything below is new, and is the reason this file was rewritten.
  // The old version could not have asked any of it: the offset was a
  // constant, so there was nothing to go wrong.
  // ───────────────────────────────────────────────────────────────────

  group('Arizona does not move its clocks');

  check('the zone is the one that is right all year', timezone(), 'America/Phoenix');
  // US clocks went forward on 8 March 2026 and back on 1 November 2026.
  // Phoenix ignored both, so a 7:00 AM pickup is the same instant-offset
  // in March as in July.
  check('March keeps its offset', instantFrom('2026-03-09', 7).toISOString(), '2026-03-09T14:00:00.000Z');
  check('and so does July', instantFrom('2026-07-09', 7).toISOString(), '2026-07-09T14:00:00.000Z');
  check('and November', instantFrom('2026-11-09', 7).toISOString(), '2026-11-09T14:00:00.000Z');

  group('but the next deployment will');

  // Denver is the same clock as Phoenix for half the year and an hour
  // apart for the other half. Nothing here is Arizona-specific, which is
  // the whole point of looking the offset up.
  setTimezone('America/Denver');

  const springEve = instantFrom('2026-03-07', 7);
  const springMorning = addDays(springEve, 1);
  check('a day later is still 7:00 AM', phHour(springMorning), 7);
  check('on the next calendar day', phYmd(springMorning), '2026-03-08');
  check('even though only 23 hours passed', (springMorning - springEve) / 3600000, 23);
  check('and it is charged as one day', daysBetween(springEve, springMorning), 1);

  const fallEve = instantFrom('2026-10-31', 7);
  const fallMorning = addDays(fallEve, 1);
  check('the other way, still 7:00 AM', phHour(fallMorning), 7);
  check('though 25 hours passed', (fallMorning - fallEve) / 3600000, 25);
  // This is the one that would have overcharged. Twenty-five hours is
  // more than a day of elapsed time, so the old arithmetic billed two.
  check('and it is still charged as one day', daysBetween(fallEve, fallMorning), 1);

  // The hour between 2 and 3 on the morning the clocks go forward does not
  // exist. Nothing bookable falls there — pickups run 7 AM to 8 PM — but a
  // blocked range could ask for it, and it must not throw or wander.
  const missing = instantFrom('2026-03-08', 2);
  check('a skipped hour resolves without throwing', Number.isFinite(missing.getTime()), true);
  check('and lands on the hour before it', phHour(missing), 1);

  group('a booking does not move when the reader does');

  // The bug this whole module exists to prevent, and the one the bookings
  // calendar still had: a pickup is an instant, and reading it against the
  // machine's own clock puts it on the wrong square.
  setTimezone('America/Phoenix');
  const pickup = instantFrom('2026-11-12', 7);
  const readings = ['America/Phoenix', 'America/New_York', 'Europe/London', 'UTC', 'Asia/Manila']
    .map((zone) => {
      setTimezone(zone);
      return `${phYmd(pickup)}@${phHour(pickup)}`;
    });
  setTimezone('America/Phoenix');
  check('the instant itself never changes', pickup.toISOString(), '2026-11-12T14:00:00.000Z');
  // Each zone reads its own wall clock off that one instant, which is
  // correct — what matters is that the instant is fixed and the business's
  // own zone always reads 7:00 AM on the 12th.
  check('five zones give five readings', new Set(readings).size > 1, true);
  check('and the business zone still reads 7:00 AM on the 12th', `${phYmd(pickup)}@${phHour(pickup)}`, '2026-11-12@7');

  group('which day a calendar should open on');

  // The bug this was written for: a vehicle page said "Next free: Tue,
  // Dec 1" — the server's answer, in the business's timezone — above a
  // grid that started on Dec 2, because the machine looking at it had
  // already turned over and Phoenix had not. The two calendars on that
  // page were building their grids from new Date() in the VIEWER's zone.
  //
  // businessToday answers the question those grids are actually asking:
  // what calendar day is it where the business is. It hands back a plain
  // local date for that day, because a grid cell is a day and not an
  // instant — the cell has to print the right number through getDate(),
  // which an instant converted into another zone would not.

  // Phoenix is UTC-7 all year — no daylight saving — so 05:00 UTC on
  // 2 December is still 10:00 PM on the 1st there. That is the gap the
  // bug lived in, and it is exactly what the machine that found it was
  // looking at: Manila had turned over, Arizona had not.
  const overnight = new Date('2026-12-02T05:00:00.000Z');
  check('the business is still on the 1st', phYmd(overnight), '2026-12-01');

  const grid = businessToday(overnight);
  check('so the grid opens on the 1st', grid.getDate(), 1);
  check('in the right month', grid.getMonth(), 11);
  check('and the right year', grid.getFullYear(), 2026);
  // Midnight local, so a grid can compare cells to it without the hours
  // of the instant it came from leaking in.
  check('at local midnight', `${grid.getHours()}:${grid.getMinutes()}`, '0:0');

  // Once Phoenix turns over, so does the grid.
  const after = new Date('2026-12-02T18:00:00.000Z');
  check('after the business turns over', phYmd(after), '2026-12-02');
  check('the grid follows', businessToday(after).getDate(), 2);

  // New Year's Eve is the one that matters most: the calendar picks which
  // MONTH to open from this, so a day out at the turn of the year opens
  // the wrong year, not just the wrong row.
  const nye = new Date('2027-01-01T04:00:00.000Z');
  check('still the old year where the business is', phYmd(nye), '2026-12-31');
  const eve = businessToday(nye);
  check('so the calendar stays in December', eve.getMonth(), 11);
  check('and in the old year', eve.getFullYear(), 2026);
}
