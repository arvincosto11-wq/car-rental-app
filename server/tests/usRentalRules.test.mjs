import { suite, group, check, checkRefused } from './harness.mjs';
import {
  ageOn, MIN_ACCOUNT_AGE, MIN_SELF_DRIVE_AGE, YOUNG_DRIVER_UNTIL,
  selfDriveAgeProblem, isYoungDriver, youngDriverFee, youngDriverNote,
} from '../utils/renterAge.js';
import { taxOn, taxSettings, combinedPercent, DEFAULT_TAX } from '../utils/tax.js';
import { quoteBooking } from '../utils/bookingQuote.js';
import { instantFrom } from '../utils/phTime.js';
import { roundMoney } from '../utils/money.js';
import { registrationProblem, registrationMessage, registrationLapsed } from '../utils/registration.js';
import { US_STATES, isStateCode, stateName } from '../utils/usStates.js';
import {
  DEFAULT_WAIVER_PER_DAY, waiverSettings, waiverOffered, waiverFee, waiverProblem, waiverNote,
} from '../utils/damageWaiver.js';

export default function run() {
  suite('US rental rules');

  const TRIP = instantFrom('2026-12-10', 9);

  group('whole years old, on the day it matters');

  check('a birthday already had', ageOn('2005-09-20', '2026-12-01'), 21);
  // The bug a calendar-year subtraction has: born in September, asked in
  // August, and the answer is a year too high — which is how a system
  // hands a car to a twenty-year-old.
  check('a birthday still to come', ageOn('2005-09-20', '2026-08-01'), 20);
  check('on the birthday itself', ageOn('2005-09-20', '2026-09-20'), 21);
  check('the day before it', ageOn('2005-09-20', '2026-09-19'), 20);
  check('nothing on record is not an age', ageOn(null), null);
  check('and nor is nonsense', ageOn('whenever'), null);

  group('two ages, not one');

  // Opening an account is about being able to sign for something.
  check('eighteen to hold an account', MIN_ACCOUNT_AGE, 18);
  // Driving one yourself is a different question with a different answer.
  check('twenty-one to drive one yourself', MIN_SELF_DRIVE_AGE, 21);

  const self = (birthDate, startDate = TRIP) => selfDriveAgeProblem({ birthDate, bookingType: 'self-drive', startDate });

  checkRefused('a nineteen-year-old cannot self-drive', self('2007-06-01'), 'must be 21');
  // And is told what they CAN do, which is a real offer rather than a
  // consolation: the trip is still available with one of our drivers.
  check('but is pointed at the alternative', self('2007-06-01').includes('with one of our drivers'), true);
  check('a twenty-one-year-old can', self('2005-06-01'), '');

  // Measured at pickup, not today. Somebody who turns twenty-one before
  // the trip starts is entitled to take it.
  check('turning 21 before the trip is allowed', self('2005-12-05', instantFrom('2026-12-10', 9)), '');
  checkRefused('but not before the birthday', self('2005-12-15', instantFrom('2026-12-10', 9)), 'must be 21');

  // With one of our drivers the renter's age is not a driving question,
  // and asking it would turn away business for no reason.
  check('age is not asked of a with-driver trip',
    selfDriveAgeProblem({ birthDate: '2010-01-01', bookingType: 'with-driver', startDate: TRIP }), '');
  // Nothing on record is not a refusal: the licence is read at the counter,
  // which is where an age is really established.
  check('and a missing birthdate refuses nobody', self(null), '');

  group('the young driver surcharge');

  check('until twenty-five', YOUNG_DRIVER_UNTIL, 24);
  const young = (birthDate) => isYoungDriver({ birthDate, bookingType: 'self-drive', startDate: TRIP });
  check('twenty-one is young', young('2005-06-01'), true);
  check('twenty-four is still young', young('2002-06-01'), true);
  check('twenty-five is not', young('2001-06-01'), false);
  check('twenty is not young, it is refused', young('2006-06-01'), false);
  check('and a chauffeured trip never is',
    isYoungDriver({ birthDate: '2005-06-01', bookingType: 'self-drive' }) !== isYoungDriver({ birthDate: '2005-06-01', bookingType: 'with-driver' }), true);

  const fee = (over = {}) => youngDriverFee({
    birthDate: '2003-01-01', bookingType: 'self-drive', startDate: TRIP, totalDays: 3, settings: {}, ...over,
  });
  check('twenty-five a day, three days', fee().amount, 75);
  check('and it says so', fee().applies, true);
  check('an older driver pays nothing', fee({ birthDate: '1990-01-01' }).amount, 0);
  check('nor does a chauffeured trip', fee({ bookingType: 'with-driver' }).amount, 0);
  check('switched off, nothing', fee({ settings: { youngDriver: { enabled: false } } }).amount, 0);
  check('the office sets the rate', fee({ settings: { youngDriver: { perDay: 40 } } }).amount, 120);
  check('a rate of nothing charges nothing', fee({ settings: { youngDriver: { perDay: 0 } } }).applies, false);
  check('no days, no charge', fee({ totalDays: 0 }).amount, 0);
  // Said before they are charged for it. A surcharge discovered on the
  // receipt is a complaint.
  check('and it is explained', youngDriverNote(fee()).includes('$25 a day'), true);
  check('with nothing said when it does not apply', youngDriverNote(fee({ birthDate: '1990-01-01' })), '');

  group('what the government takes');

  check('the rates are the placeholders', taxSettings({}).salesPercent, DEFAULT_TAX.salesPercent);
  check('and they add up', combinedPercent({}), 8.85);
  check('switched off, nothing', taxOn(100, { tax: { enabled: false } }).total, 0);
  check('nothing taxed on nothing', taxOn(0, {}).total, 0);
  check('nor on a negative', taxOn(-50, {}).total, 0);

  const t = taxOn(1000, {});
  check('two lines by default', t.lines.length, 2);
  check('sales tax', t.lines[0].amount, 56);
  check('the rental surcharge', t.lines[1].amount, 32.5);
  check('and they are what is charged', t.total, 88.5);
  // The lines have to reach the total. Rounding the total instead would
  // produce a receipt whose own lines do not add up to it.
  check('the lines add up to the total', t.lines.reduce((s, l) => s + l.amount, 0), t.total);
  check('each one names its rate', t.lines[0].label, 'Sales tax (5.6%)');

  // A counter at an airport charges more, and it is a separate line
  // because it goes somewhere else.
  const air = taxOn(1000, { tax: { airportPercent: 11.1 } });
  check('an airport adds a third line', air.lines.length, 3);
  check('named for what it is', air.lines[2].label, 'Airport concession fee (11.1%)');
  check('a rate of zero is not a line', taxOn(1000, { tax: { surchargePercent: 0 } }).lines.length, 1);

  group('a whole American receipt');

  // Three days at $55, self-driven by a twenty-three-year-old, delivered
  // to Scottsdale. Every line a US renter would expect, in order.
  const quote = quoteBooking({
    car: { _id: 'c1', pricePerDay: 55 },
    days: 3,
    start: TRIP,
    pickupPoint: { lat: 33.4942, lng: -111.9261 },
    settings: null,
    bookingType: 'self-drive',
    driverBirthDate: '2003-01-01',
  });
  check('the rental', quote.subtotal, 165);
  check('the drive out', quote.deliveryFee, 29.4);
  check('the surcharge', quote.youngDriverFee, 75);
  check('is taxed along with the rest', quote.taxableAmount, 269.4);
  check('tax on all of it', quote.taxTotal, 23.85);
  check('and the total is their sum', quote.totalPrice, 293.25);
  check('which is what the card is charged', quote.amountToPay, quote.totalPrice);
  // Nothing is left to find at the counter, and the lines a customer reads
  // add up to the figure they pay.
  check('nothing owed later', quote.balanceDue, 0);
  // Rounded, and that is not a fudge. Adding decimal cents in binary
  // floating point drifts — these five lines come to 293.24999999999994 —
  // so anything that sums a receipt has to round the sum. The lines
  // themselves are each exact to the cent.
  check('the receipt adds up',
    roundMoney(quote.lines.reduce((sum, l) => sum + l.amount, 0)), quote.totalPrice);

  // A promo discounts the vehicle, not the government's share — but the
  // tax follows the discounted figure, because that is what was sold.
  const discounted = quoteBooking({
    car: { _id: 'c1', pricePerDay: 55, promo: { label: 'Sale', type: 'percent', value: 10, startDate: instantFrom('2026-12-01', 0), endDate: instantFrom('2026-12-31', 0) } },
    days: 3,
    start: TRIP,
    end: instantFrom('2026-12-13', 9),
    settings: null,
    bookingType: 'with-driver',
  });
  check('the discount comes off the rental', discounted.discountAmount, 16.5);
  check('and tax is worked out on what is left', discounted.taxableAmount, 148.5);

  group('two papers, not one');

  // The Philippine OR/CR was a single document doing both jobs. An
  // American vehicle carries a state registration AND proof of insurance,
  // with separate dates and very different consequences.
  const NOW = instantFrom('2026-12-01', 9);
  const TRIP_END = instantFrom('2026-12-20', 9);
  const papers = (over) => registrationProblem(over, { endDate: TRIP_END }, NOW);

  check('both in date', papers({ registrationExpiry: '2027-06-01', insuranceExpiry: '2027-03-01' }), null);
  check('a lapsed registration stops it',
    papers({ registrationExpiry: '2026-11-01' }).doc, 'registration');
  check('and so does lapsed insurance',
    papers({ insuranceExpiry: '2026-11-01' }).doc, 'insurance');
  // When both have gone, insurance is the one worth saying out loud:
  // driving unregistered is a ticket, driving uninsured is a criminal
  // matter in most states.
  check('insurance is named first when both have gone',
    papers({ registrationExpiry: '2026-11-01', insuranceExpiry: '2026-10-01' }).doc, 'insurance');
  // A policy that runs out mid-trip is the case that mattered: fine today,
  // useless on the day it matters, and it is the renter who gets stopped.
  check('insurance that ends mid-trip stops it',
    papers({ insuranceExpiry: '2026-12-10' }).kind, 'expires_during');
  check('and the message names which paper',
    registrationMessage(papers({ insuranceExpiry: '2026-12-10' })).includes('insurance'), true);
  // Nothing on file is not a problem. Taking a vehicle off the road over
  // missing paperwork rather than expired paperwork is a worse mistake.
  check('nothing on file refuses nobody', papers({}), null);
  check('and a lapsed one is off the road today',
    registrationLapsed({ insuranceExpiry: '2026-11-01' }, NOW), true);

  group('which state issued the licence');

  // Fifty states and the District, and no territories: the list is what
  // somebody picks from at the counter, and a name in it is a name that
  // can be picked by accident.
  check('fifty states plus DC', US_STATES.length, 51);
  check('no duplicate codes', new Set(US_STATES.map(([c]) => c)).size, 51);
  check('every code is two letters',
    US_STATES.every(([c]) => /^[A-Z]{2}$/.test(c)), true);
  check('the state we operate in is on it', isStateCode('AZ'), true);
  // Typed in lower case at the counter, or pasted with the whitespace a
  // copy brings with it, is still Arizona.
  check('case does not matter', isStateCode('az'), true);
  check('Arizona by name', stateName('az'), 'Arizona');

  // The two refusals worth having. A country code is the mistake somebody
  // makes with an international licence, and it must not be stored as if
  // it were a state.
  check('a country code is not a state', isStateCode('PH'), false);
  check('and neither is a territory', isStateCode('GU'), false);
  check('nor a plausible-looking pair', isStateCode('XX'), false);
  // Blank is the honest record for a licence issued outside the US, so it
  // must not read as a valid state either — the route lets blank through
  // on purpose, after this check has said no.
  check('blank is not a state', isStateCode(''), false);
  check('and neither is nothing at all', isStateCode(undefined), false);
  check('an unrecorded state has no name', stateName(''), '');

  group('the damage waiver');

  const SELF = { bookingType: 'self-drive' };
  const DRIVEN = { bookingType: 'with-driver' };

  check('fifteen a day by default', waiverSettings(null).perDay, DEFAULT_WAIVER_PER_DAY);
  check('and sold unless switched off', waiverSettings(null).enabled, true);
  // Self-drive only. With one of our drivers at the wheel, damage is our
  // driver's doing and there is nothing to waive.
  check('asked of a self-drive booking', waiverOffered(SELF), true);
  check('never asked with a driver', waiverOffered(DRIVEN), false);
  check('nor when it is switched off',
    waiverOffered({ ...SELF, settings: { damageWaiver: { enabled: false } } }), false);
  // A free waiver is not a waiver, it is a term of the rental, and asking
  // somebody to choose between nothing and nothing is a wasted screen.
  check('nor when it is priced at nothing',
    waiverOffered({ ...SELF, settings: { damageWaiver: { perDay: 0 } } }), false);

  const took = waiverFee({ ...SELF, accepted: true, totalDays: 4 });
  check('four days of waiver', took.amount, 60);
  check('and it is a charge', took.applies, true);
  check('declining costs nothing', waiverFee({ ...SELF, accepted: false, totalDays: 4 }).amount, 0);
  // THE DISTINCTION THE WHOLE FILE EXISTS FOR. Not asked is not the same
  // as asked and refused: one is a gap in our records, the other is a
  // decision somebody made and will be held to.
  check('not being asked is not declining',
    waiverFee({ ...DRIVEN, accepted: null, totalDays: 4 }).accepted, false);
  check('and the question was never put', waiverFee({ ...DRIVEN, accepted: null }).offered, false);
  check('where it was put, and refused, that is recorded',
    waiverFee({ ...SELF, accepted: false }).offered, true);
  // Anything that is not exactly true is not an acceptance. A string, a
  // 1, a truthy object: none of them is somebody agreeing to pay.
  check('only a real yes is a yes', waiverFee({ ...SELF, accepted: 'yes', totalDays: 4 }).amount, 0);

  // No answer is the only thing that stops a booking. Saying no is the
  // whole point of asking.
  check('no answer stops a self-drive booking',
    waiverProblem({ ...SELF, accepted: null }) !== '', true);
  check('declining stops nothing', waiverProblem({ ...SELF, accepted: false }), '');
  check('taking it stops nothing', waiverProblem({ ...SELF, accepted: true }), '');
  check('and a with-driver booking is never asked',
    waiverProblem({ ...DRIVEN, accepted: null }), '');

  // The wording is the part that can get us in trouble. We may promise not
  // to bill them; we may not tell them they are insured.
  check('we promise not to bill, not to cover',
    waiverNote(true).includes('not be billed') && !waiverNote(true).toLowerCase().includes('insur'), true);
  check('a decline says whose problem damage is',
    waiverNote(false).includes('responsible'), true);
  check('and no answer says nothing at all', waiverNote(null), '');

  group('the waiver on a real quote');

  const WCAR = { pricePerDay: 50 };
  const wq = (accepted) => quoteBooking({
    car: WCAR, days: 4, bookingType: 'self-drive',
    // Over 24, so no young-driver surcharge muddles the arithmetic.
    driverBirthDate: '1990-01-01', start: TRIP,
    damageWaiver: accepted,
  });

  // $200 rental + $60 waiver = $260 taxable, taxed at 5.6% + 3.25%.
  check('the waiver is on the receipt', wq(true).damageWaiverFee, 60);
  check('and the rental is unchanged', wq(true).vehiclePrice, 200);
  // THE WAIVER IS TAXED. It is a thing we sold, not a refundable hold, so
  // the state takes its share of it like everything else on the bill.
  check('tax is worked out including it', wq(true).taxableAmount, 260);
  check('declining leaves the rental alone', wq(false).taxableAmount, 200);
  check('the total carries it',
    wq(true).totalPrice, roundMoney(260 + roundMoney(260 * 0.056) + roundMoney(260 * 0.0325)));
  // A line, not a silent increase. The whole reason tax is itemised.
  check('it has its own line',
    wq(true).lines.some((l) => l.key === 'damageWaiver' && l.amount === 60), true);
  check('and a declined one has no line',
    wq(false).lines.some((l) => l.key === 'damageWaiver'), false);
  check('the line says the daily rate',
    wq(true).lines.find((l) => l.key === 'damageWaiver').label.includes('4 days'), true);
  // A with-driver booking carrying a yes is a confused request, and it
  // must not be charged for.
  check('a with-driver booking is never charged for one',
    quoteBooking({ car: WCAR, days: 4, bookingType: 'with-driver', damageWaiver: true }).damageWaiverFee, 0);
}
