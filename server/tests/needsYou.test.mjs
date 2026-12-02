import { suite, group, check } from './harness.mjs';
import { needsYouCards, badgeFor, nameSome, RED, AMBER } from '../utils/needsYou.js';

export default function run() {
  suite('What needs the office today');

  group('nothing waiting');

  // The case the old badge could not express. Every unread notification
  // counted towards it and it capped at "9+", so an admin with a hundred
  // read-and-done notices still saw 9+ and learned to ignore it.
  const clear = needsYouCards({ counts: {}, overdue: [] });
  check('no cards', clear.length, 0);
  check('no badge', badgeFor(clear).count, 0);
  check('and no colour to pick', badgeFor(clear).severity, null);

  group('a vehicle that is not back');

  const late = needsYouCards({
    counts: {},
    overdue: [
      { label: 'Toyota Corolla', days: 3 },
      { label: 'Jeep Wrangler', days: 1 },
    ],
  });
  check('one card, not two', late.length, 1);
  check('counting both', late[0].count, 2);
  check('red', late[0].severity, RED);
  check('the title says how many', late[0].title, '2 vehicles not returned');
  check('the detail names them', late[0].detail, 'Toyota Corolla and Jeep Wrangler');
  // The promise the design makes about these cards, said on the card.
  check('and says what clears it', late[0].status.includes('marked returned'), true);

  // One is named outright: "1 vehicle not returned" tells an admin
  // nothing they cannot see, and the card has room for the name.
  const one = needsYouCards({ counts: {}, overdue: [{ label: 'Honda Civic', days: 0 }] });
  check('a single one is named in the title', one[0].title, 'Honda Civic is not back');
  // And not named twice: the card would read "Honda Civic is not back /
  // Honda Civic" in three lines of each other.
  check('and not repeated underneath', one[0].detail, '');
  check('and claims no days when it is late by none', one[0].status.includes('late'), false);

  group('requests fold into one card');

  // Separately these are five small badges nobody acts on. Together they
  // are "people are waiting", which is one decision to make time for.
  const waiting = needsYouCards({
    counts: {
      pendingBookings: 1,
      refundRequests: 1,
      rescheduleRequests: 1,
      pendingConsignments: 1,
      pendingAvailability: 2,
      pendingBlockedDates: 1,
    },
    overdue: [],
  });
  check('still one card', waiting.length, 1);
  check('adding up to seven', waiting[0].count, 7);
  check('amber, not red', waiting[0].severity, AMBER);
  check('titled by the total', waiting[0].title, '7 requests waiting for you');
  // Three kinds at most in the sentence, then "and N others" — a card has
  // one line, and a list of five is not a sentence anybody reads.
  check('the detail summarises the kinds', waiting[0].detail.startsWith('1 booking, 1 refund request, 1 date change'), true);
  check('and counts the rest', waiting[0].detail.endsWith('and 2 others'), true);

  group('worst first, and the badge follows the worst');

  const mixed = needsYouCards({
    counts: { pendingBookings: 2, needsDriver: 1, unsentRefunds: 1, expiringRegistrations: 3 },
    overdue: [{ label: 'Ford F-150', days: 5 }],
  });
  check('red cards lead', mixed[0].severity, RED);
  check('and the second is red too', mixed[1].severity, RED);
  check('amber after them', mixed[2].severity, AMBER);
  check('the badge counts cards, not events', badgeFor(mixed).count, mixed.length);
  check('and is red because one card is', badgeFor(mixed).severity, RED);

  // Amber only, with a lot of it, is still amber: five decisions is not
  // an emergency, and a red badge for one would stop meaning emergency.
  const amberOnly = needsYouCards({ counts: { pendingBookings: 9, needsDriver: 4 }, overdue: [] });
  check('amber when nothing is red', badgeFor(amberOnly).severity, AMBER);
  check('however many there are', badgeFor(amberOnly).count, 2);

  group('a count of zero is not a card');

  // The reason the old sidebar badge for Manage Clients had to be taken
  // out: a badge that is always there is a badge nobody reads. Same rule
  // here, enforced per card.
  const zeros = needsYouCards({
    counts: {
      pendingBookings: 0, refundRequests: 0, rescheduleRequests: 0, needsDriver: 0,
      unsentRefunds: 0, pendingConsignments: 0, openAppointments: 0,
      pendingAvailability: 0, pendingBlockedDates: 0, expiringRegistrations: 0,
    },
    overdue: [],
  });
  check('nothing at all', zeros.length, 0);

  group('naming some of them');

  check('one', nameSome(['A']), 'A');
  check('two', nameSome(['A', 'B']), 'A and B');
  check('three', nameSome(['A', 'B', 'C']), 'A, B and 1 other');
  check('four', nameSome(['A', 'B', 'C', 'D']), 'A, B and 2 others');
  check('none', nameSome([]), '');

  group('every card can be acted on');

  // A card that tells somebody about a problem and gives them nowhere to
  // go is a worse version of the notification it replaced.
  const all = needsYouCards({
    counts: {
      pendingBookings: 1, needsDriver: 1, unsentRefunds: 1,
      openAppointments: 1, expiringRegistrations: 1,
    },
    overdue: [{ label: 'Kia Sonet', days: 2 }],
  });
  check('six kinds of card', all.length, 6);
  check('each has somewhere to go', all.every((c) => c.actions?.[0]?.to), true);
  // A title always; a detail only when it adds something the title did
  // not. The single-vehicle card leaves it out on purpose.
  check('each says what it is', all.every((c) => c.title), true);
  check('and all but the named one elaborate', all.filter((c) => c.detail).length, all.length - 1);
  check('each says how it ends', all.every((c) => c.status), true);
  check('each carries a count', all.every((c) => c.count > 0), true);
  check('and a severity we know', all.every((c) => c.severity === RED || c.severity === AMBER), true);
}
