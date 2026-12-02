// Every rule this system charges people money by, checked without a
// database, a browser or a payment.
//
//     npm test          (from the server folder)
//
// Add a check whenever a money or availability rule changes, and whenever a
// bug gets out — the reproduction that found it is the test that stops it
// coming back.

import { report } from './harness.mjs';
import { setCurrency } from '../utils/money.js';
import { setTimezone, setTimeLocale } from '../utils/phTime.js';
import { setDistanceUnit } from '../utils/distance.js';
import phTime from './phTime.test.mjs';
import availability from './availability.test.mjs';
import pricing from './pricing.test.mjs';
import longRental from './longRental.test.mjs';
import refunds from './refunds.test.mjs';
import adjustOffer from './adjustOffer.test.mjs';
import handover from './handover.test.mjs';
import dwell from './dwell.test.mjs';
import delivery from './delivery.test.mjs';
import appointments from './appointments.test.mjs';
import email from './email.test.mjs';
import drivers from './drivers.test.mjs';
import noShow from './noShow.test.mjs';
import adminToday from './adminToday.test.mjs';
import analytics from './analytics.test.mjs';
import expiryRisk from './expiryRisk.test.mjs';
import plates from './plates.test.mjs';
import lateness from './lateness.test.mjs';
import myBookings from './myBookings.test.mjs';
import priority from './priority.test.mjs';
import bookingQuote from './bookingQuote.test.mjs';
import bookingWindow from './bookingWindow.test.mjs';
import revenueShare from './revenueShare.test.mjs';
import payouts from './payouts.test.mjs';
import moneySuite from './money.test.mjs';
import calendarDay from './calendarDay.test.mjs';
import stripeSuite, { paths as stripePaths } from './stripe.test.mjs';
import securityHold from './securityHold.test.mjs';
import usRentalRules from './usRentalRules.test.mjs';
import locations from './locations.test.mjs';
import brand from './brand.test.mjs';
import palette from './palette.test.mjs';
import needsYou from './needsYou.test.mjs';

// These checks are written in US dollars. Said out loud rather than left
// to the default in utils/money.js, because an expectation of "$2,000"
// that silently depended on a module default would start failing the day
// somebody changed it, with nothing to point at.
setCurrency({ code: 'USD', locale: 'en-US' });
setTimezone('America/Phoenix');
setTimeLocale('en-US');
setDistanceUnit('mi');

const suites = [phTime, availability, pricing, longRental, refunds, adjustOffer, handover, dwell, delivery, appointments, email, drivers, noShow, adminToday, analytics, expiryRisk, plates, lateness, myBookings, priority, bookingQuote, bookingWindow, revenueShare, payouts, moneySuite, calendarDay, stripeSuite, stripePaths, securityHold, usRentalRules, locations, brand, palette, needsYou];

// Awaited: most suites are plain functions, but one stubs fetch and has
// to finish before the next suite runs or the tally is taken.
for (const run of suites) await run();

process.exit(report());
