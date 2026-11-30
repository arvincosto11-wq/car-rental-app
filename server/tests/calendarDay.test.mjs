import { suite, group, check } from './harness.mjs';
import { squareYmd, fallsOn, sameSquare, todaySquare, monthSquare } from '../utils/calendarDay.js';
import { setTimezone, instantFrom } from '../utils/phTime.js';

export default function run() {
  suite('The month grid');

  setTimezone('America/Phoenix');

  group('a square is a date, a booking is an instant');

  const square = new Date(2026, 10, 12);
  check('the square is the 12th', squareYmd(square), '2026-11-12');
  // 7:00 AM in Phoenix on the 12th. In UTC that is the same afternoon, and
  // for a reader in Tokyo it is already the 13th — none of which should
  // move the square it is drawn on.
  const pickup = instantFrom('2026-11-12', 7);
  check('the pickup is on it', fallsOn(pickup, square), true);
  check('and not on the day before', fallsOn(pickup, new Date(2026, 10, 11)), false);
  check('nor the day after', fallsOn(pickup, new Date(2026, 10, 13)), false);

  // The shape the old bug took: a pickup early enough that the business's
  // day and UTC's day disagree.
  const earlyBird = instantFrom('2026-11-12', 7);
  check('the instant really is the next UTC day', earlyBird.toISOString().slice(0, 10), '2026-11-12');
  const lateNight = instantFrom('2026-11-12', 20);
  check('an 8:00 PM pickup is the NEXT day in UTC', lateNight.toISOString().slice(0, 10), '2026-11-13');
  check('but it still belongs on the 12th', fallsOn(lateNight, square), true);
  check('and not on the 13th', fallsOn(lateNight, new Date(2026, 10, 13)), false);

  group('two squares need no zone at all');

  check('the same day matches', sameSquare(new Date(2026, 10, 12), new Date(2026, 10, 12)), true);
  check('a different day does not', sameSquare(new Date(2026, 10, 12), new Date(2026, 10, 13)), false);
  // Midnight and midday on one calendar date are one square.
  check('the time of day is irrelevant',
    sameSquare(new Date(2026, 10, 12, 0, 0), new Date(2026, 10, 12, 23, 59)), true);

  group('today is the business’s today');

  // Fixed instants, so this does not drift with the clock it runs under.
  check('mid-morning', squareYmd(todaySquare(instantFrom('2026-11-12', 10))), '2026-11-12');
  // 8:00 PM in Phoenix is 3:00 AM the next day in UTC. Reading "today" off
  // the stored instant would turn the page over at eight in the evening.
  check('the evening is still the same day', squareYmd(todaySquare(instantFrom('2026-11-12', 20))), '2026-11-12');
  check('and so is one minute past midnight', squareYmd(todaySquare(instantFrom('2026-11-12', 0))), '2026-11-12');

  group('the month a date sits in');

  check('mid-month', squareYmd(monthSquare(instantFrom('2026-11-12', 10))), '2026-11-01');
  check('the last evening of a month rolls nowhere',
    squareYmd(monthSquare(instantFrom('2026-11-30', 20))), '2026-11-01');
  check('and the first morning of the next is the next',
    squareYmd(monthSquare(instantFrom('2026-12-01', 7))), '2026-12-01');

  group('the same booking, read from a different zone');

  // What the audit proved by hand: the business zone decides the square,
  // and nothing about the reader does. Only the module's configured zone
  // moves the answer.
  const stored = instantFrom('2026-11-12', 7);
  setTimezone('Asia/Manila');
  check('in Manila that instant is already the 12th at 10pm', fallsOn(stored, square), true);
  setTimezone('Pacific/Auckland');
  check('in Auckland it is the 13th', fallsOn(stored, square), false);
  check('which is the point: the zone decides, not the machine',
    fallsOn(stored, new Date(2026, 10, 13)), true);

  setTimezone('America/Phoenix');
  check('back where the business is, the 12th again', fallsOn(stored, square), true);
}
