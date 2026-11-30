import { suite, group, check } from './harness.mjs';
import { quoteBooking, daysFor, PAY_IN_FULL } from '../utils/bookingQuote.js';
import { DEFAULTS } from '../utils/delivery.js';
import { instantFrom } from '../utils/phTime.js';

// The office, Scottsdale ($29.40 a leg) and Mesa ($49.20 a leg) — the same
// places the delivery tests price, so a change there shows up here as a
// changed total rather than a silently different quote.
const OFFICE = null;
const SCOTTSDALE = { lat: 33.4942, lng: -111.9261 };   // 11.8 mi, $29
const MESA = { lat: 33.4152, lng: -111.8315 };         // 18.4 mi, $49
const MANILA = { lat: 14.5995, lng: 120.9842 };

// Nothing saved except the tax switch: the defaults, which is what the
// system quotes on the day it launches.
//
// Tax is turned OFF for the checks below, deliberately. They are about
// what the RENTAL costs — which discount wins, how delivery is added, how
// a day is counted — and adding a percentage to every expected figure
// would hide those answers behind arithmetic that has nothing to do with
// them. Tax has its own group at the end, and its own suite.
const unset = { tax: { enabled: false } };

const promo = {
  label: 'September Sale',
  type: 'percent',
  value: 15,
  startDate: new Date('2026-09-20T00:00:00Z'),
  endDate: new Date('2026-09-30T00:00:00Z'),
};

const plainCar = { _id: 'c1', pricePerDay: 2000 };
const promoCar = { _id: 'c1', pricePerDay: 2000, promo };

// A whole-day span, built from one pickup hour at both ends — which is what
// the booking form sends.
const span = (fromDay, toDay, hour = 7) => ({
  start: instantFrom(`2026-09-${fromDay}`, hour),
  end: instantFrom(`2026-09-${toDay}`, hour),
});

const sevenDays = { minDays: 7, percent: 10, appliesTo: 'all', active: true };

export default function run() {
  suite('What a booking costs, end to end');

  group('the plain booking');
  const plain = quoteBooking({ car: plainCar, ...span(20, 23), settings: unset });
  check('three days', plain.totalDays, 3);
  check('at the daily rate', plain.subtotal, 6000);
  check('nothing off', plain.discountAmount, 0);
  check('collected at the office, so no fee', plain.deliveryFee, 0);
  check('total', plain.totalPrice, 6000);
  check('the whole rental is due now', plain.amountToPay, 6000);
  check('and nothing at the counter', plain.balanceDue, 0);
  check('one line on the receipt', plain.lines.length, 1);
  check('and it shows the working', plain.lines[0].label, '3 days × $2,000');

  group('a single day reads as one day, not 1 days');
  check('label', quoteBooking({ car: plainCar, ...span(20, 21), settings: unset }).lines[0].label, '1 day × $2,000');

  group('a promo comes off the rental');
  const promoed = quoteBooking({ car: promoCar, ...span(20, 23), settings: unset });
  check('15% of 6,000', promoed.discountAmount, 900);
  check('total', promoed.totalPrice, 5100);
  check('named on the receipt', promoed.discountLabel, 'September Sale');
  check('as a negative line', promoed.lines[1].amount, -900);
  check('what is due follows the discounted total', promoed.amountToPay, 5100);

  group('a trip outside the window pays full price');
  const outside = quoteBooking({ car: promoCar, ...span(10, 13), settings: unset });
  check('no discount', outside.discountAmount, 0);
  check('total', outside.totalPrice, 6000);
  check('and no discount line', outside.lines.length, 1);
  check('and no kind to name', outside.discountKind, '');

  group('promo and long-rental never stack — the bigger one wins');
  // Seven days: the promo takes 15% of 14,000 (2,100), the long-rental rule
  // takes 10% (1,400). The customer gets the promo.
  const both = quoteBooking({ car: promoCar, ...span(20, 27), settings: unset, longRentalRules: [sevenDays] });
  check('seven days', both.totalDays, 7);
  check('the promo wins', both.discountAmount, 2100);
  check('and it is the promo that is named', both.discountLabel, 'September Sale');
  check('and the form is told which one won', both.discountKind, 'promo');
  check('total', both.totalPrice, 11900);

  group('and the other way round when the rule is worth more');
  const smallPromo = { ...promoCar, promo: { ...promo, type: 'amount', value: 500 } };
  const ruleWins = quoteBooking({ car: smallPromo, ...span(20, 27), settings: unset, longRentalRules: [sevenDays] });
  check('the long-rental rule wins', ruleWins.discountAmount, 1400);
  check('and names itself', ruleWins.discountLabel.includes('7'), true);
  check('and says so', ruleWins.discountKind, 'longRental');

  group('a trip too short for the rule does not get it');
  check('three days', quoteBooking({ car: plainCar, ...span(20, 23), settings: unset, longRentalRules: [sevenDays] }).discountAmount, 0);

  group('delivery is added after the discount, never inside it');
  const delivered = quoteBooking({
    car: promoCar, ...span(20, 23), pickupPoint: SCOTTSDALE, returnPoint: OFFICE, settings: unset,
  });
  // 15% of the RENTAL is 900. Were the fee inside the discount it would be
  // 15% of 6,029 — and a promo would quietly be paying for the drive out.
  check('the discount is still 15% of the rental alone', delivered.discountAmount, 900);
  check('the fee is the full fee', delivered.deliveryFee, 29.4);
  check('total', delivered.totalPrice, 5129.4);
  check('a delivery line appears', delivered.lines[2].key, 'delivery');
  check('with the distance on it', delivered.lines[2].label, 'Delivery · 11.8 mi');
  check('and no collection line, since it comes back to the office', delivered.lines.length, 3);

  group('two drives are two lines');
  const bothLegs = quoteBooking({
    car: plainCar, ...span(20, 23), pickupPoint: SCOTTSDALE, returnPoint: MESA, settings: unset,
  });
  check('delivery out and collection back', bothLegs.deliveryFee, 78.6);
  check('delivery line', bothLegs.lines[1].amount, 29.4);
  check('collection line', bothLegs.lines[2].amount, 49.2);
  check('total', bothLegs.totalPrice, 6078.6);

  group('somewhere we do not serve is refused, not quoted');
  const far = quoteBooking({ car: plainCar, ...span(20, 23), pickupPoint: MANILA, settings: unset });
  check('the quote says no', far.delivery.ok, false);
  check('and says why', far.delivery.reason, 'too_far');
  check('nothing is charged for a drive we will not make', far.deliveryFee, 0);
  check('and no delivery line is offered', far.lines.length, 1);

  group('paying in full leaves nothing at the counter');
  const full = quoteBooking({ car: plainCar, ...span(20, 23), settings: unset });
  check('pay the whole total now', full.amountToPay, 6000);
  check('nothing owed at pickup', full.balanceDue, 0);

  // There is no longer a choice to make. A booking that asked to pay a
  // fifth is a booking made under the old rule, and the quote has no way
  // to produce one.
  const asked = quoteBooking({ car: plainCar, ...span(20, 23), settings: unset, paymentType: 'downpayment' });
  check('asking for a part payment changes nothing', asked.amountToPay, 6000);
  check('nor does it leave a balance', asked.balanceDue, 0);
  check('the rule says so out loud', PAY_IN_FULL, true);

  group('the whole amount is what is charged, to the cent');
  // $2,001.01 a day for one day. The card is charged the total, so there
  // is no split to round and nothing to go missing between two figures.
  const odd = quoteBooking({ car: { _id: 'c2', pricePerDay: 2001.01 }, ...span(20, 21), settings: unset });
  check('charged in full', odd.amountToPay, odd.totalPrice);
  check('to the cent', odd.amountToPay, 2001.01);
  check('with nothing left at the counter', odd.balanceDue, 0);

  group('no dates chosen yet');
  const empty = quoteBooking({ car: plainCar, settings: unset });
  check('no days', empty.totalDays, 0);
  check('no subtotal', empty.subtotal, 0);
  check('no total', empty.totalPrice, 0);
  check('nothing to pay', empty.amountToPay, 0);
  check('and an empty receipt', empty.lines.length, 0);

  group('the form can ask before the vehicle has loaded');
  // Someone arriving on a link that already carries the dates gets the
  // form rendered while the vehicle is still on its way. It must quote
  // zero, not throw.
  const noCar = quoteBooking({ car: null, ...span(20, 23), settings: unset });
  check('no rate yet', noCar.ratePerDay, 0);
  check('no total', noCar.totalPrice, 0);
  check('but the days are already known', noCar.totalDays, 3);
  check('and nothing on the receipt', noCar.lines.length, 0);
  check('nothing at all asked for', quoteBooking().totalPrice, 0);

  group('days are counted from the moments, both ends at the same hour');
  check('three nights', daysFor(instantFrom('2026-09-20', 7), instantFrom('2026-09-23', 7)), 3);
  check('late pickup, same hour back', daysFor(instantFrom('2026-09-20', 17), instantFrom('2026-09-23', 17)), 3);
  check('nothing from nothing', daysFor(null, null), 0);
  check('backwards is zero, not negative', daysFor(instantFrom('2026-09-23', 7), instantFrom('2026-09-20', 7)), 0);

  group('the quote works off the admin settings, not hard-coded rates');
  // Doubling the rate per mile must double the fee. The figures are
  // admin's; only the arithmetic is ours.
  const dearer = quoteBooking({
    car: plainCar, ...span(20, 23), pickupPoint: SCOTTSDALE,
    settings: { tax: { enabled: false }, delivery: { ...DEFAULTS, ratePerUnit: DEFAULTS.ratePerUnit * 2 } },
  });
  check('twice the rate, twice the fee', dearer.deliveryFee, 58.8);
  check('and the total follows', dearer.totalPrice, 6058.8);
}
