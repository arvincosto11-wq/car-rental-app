import { suite, group, check, checkRefused } from './harness.mjs';
import {
  HOLD_VALID_DAYS, DEFAULT_HOLD_AMOUNT, holdAmountFor, holdEnabled, holdState,
  holdProblem, holdOutlivesTrip, holdNeedsRenewing, chargesAgainstHold,
  captureFor, releaseProblem, holdSentence,
} from '../utils/securityHold.js';
import { instantFrom } from '../utils/phTime.js';

export default function run() {
  suite('The hold at pickup');

  const on = { hold: { enabled: true, amount: 200 } };
  const out = (over = {}) => ({
    status: 'confirmed',
    stripePaymentMethodId: 'pm_123',
    endDate: instantFrom('2026-12-05', 10),
    ...over,
  });

  group('when one can be placed');

  check('a confirmed booking with a card on file', holdProblem(out(), on), '');
  checkRefused('a booking still pending', holdProblem(out({ status: 'pending' }), on), 'confirmed');
  checkRefused('a trip already over', holdProblem(out({ returnedAt: new Date() }), on), 'trip is over');
  checkRefused('no card saved', holdProblem(out({ stripePaymentMethodId: '' }), on), 'no card');
  checkRefused('holds switched off', holdProblem(out(), { hold: { enabled: false } }), 'switched off');
  checkRefused('no booking at all', holdProblem(null, on), 'not on record');

  // Twice would leave the first sitting on the customer's card until it
  // expires, which is their money reserved for nothing.
  checkRefused('a second hold', holdProblem(out({ hold: { status: 'authorized' } }), on), 'already a hold');
  checkRefused('one already taken', holdProblem(out({ hold: { status: 'captured' } }), on), 'already been taken');

  group('how much is held');

  check('what the office set', holdAmountFor({ hold: { amount: 350 } }), 350);
  check('the default when nothing is set', holdAmountFor({}), DEFAULT_HOLD_AMOUNT);
  check('and the default is two hundred', DEFAULT_HOLD_AMOUNT, 200);
  check('nonsense falls back', holdAmountFor({ hold: { amount: 'lots' } }), 200);
  check('zero is a real answer, not a missing one', holdAmountFor({ hold: { amount: 0 } }), 0);
  check('on unless switched off', holdEnabled({}), true);
  check('off when it is', holdEnabled({ hold: { enabled: false } }), false);

  group('an authorisation does not last for ever');

  // This is the constraint that shapes the whole feature. Most card
  // networks drop an authorisation after a week, so a hold placed at
  // pickup on a ten-day rental is gone before the vehicle is back.
  check('a week', HOLD_VALID_DAYS, 7);
  const pickupDay = instantFrom('2026-12-01', 9);
  check('a three-day trip is covered',
    holdOutlivesTrip({ endDate: instantFrom('2026-12-04', 9) }, pickupDay), false);
  check('a seven-day trip just is',
    holdOutlivesTrip({ endDate: instantFrom('2026-12-08', 8) }, pickupDay), false);
  check('a ten-day trip is not',
    holdOutlivesTrip({ endDate: instantFrom('2026-12-11', 9) }, pickupDay), true);
  check('a booking with no end date is not guessed at',
    holdOutlivesTrip({}, pickupDay), false);

  const placed = { hold: { status: 'authorized', authorizedAt: instantFrom('2026-12-01', 9) } };
  check('fresh this morning', holdNeedsRenewing(placed, instantFrom('2026-12-01', 17)), false);
  check('six days on, still good', holdNeedsRenewing(placed, instantFrom('2026-12-07', 9)), false);
  check('eight days on, gone', holdNeedsRenewing(placed, instantFrom('2026-12-09', 9)), true);
  check('nothing held, nothing to renew', holdNeedsRenewing({}, instantFrom('2026-12-09', 9)), false);

  group('what may come out of it');

  // Only what the booking can already prove. Nothing typed at the counter
  // on the day.
  const clean = { hold: { amount: 200 } };
  check('an uneventful trip owes nothing', captureFor(clean).capture, 0);
  check('and the whole hold comes off', captureFor(clean).releasing, 200);

  const late = { hold: { amount: 200 }, lateFee: { amount: 55 } };
  check('a late return', captureFor(late).capture, 55);
  check('the rest is released', captureFor(late).releasing, 145);
  check('and it is named', captureFor(late).lines[0].label, 'Late return');

  const several = {
    hold: { amount: 200 },
    lateFee: { amount: 55 },
    fuel: { charge: 32.5 },
    condition: { damageCharge: 40 },
  };
  check('three charges add up', captureFor(several).owed, 127.5);
  check('all of it is within the hold', captureFor(several).capture, 127.5);
  check('to the cent', captureFor(several).releasing, 72.5);
  check('each one is listed', captureFor(several).lines.length, 3);

  group('a charge already settled is not taken twice');

  const settled = {
    hold: { amount: 200 },
    lateFee: { amount: 55, collectedAt: new Date() },
    fuel: { charge: 32.5 },
  };
  check('only what is outstanding', captureFor(settled).capture, 32.5);
  check('and only that is listed', settled && chargesAgainstHold(settled).lines.length, 1);

  group('the hold is a ceiling, not a target');

  // Owing more than was held does not mean more can be taken. The rest is
  // a bill, and the office has to ask for it like anybody else.
  const bigDamage = { hold: { amount: 200 }, condition: { damageCharge: 900 } };
  check('what was held is what is taken', captureFor(bigDamage).capture, 200);
  check('nothing is released', captureFor(bigDamage).releasing, 0);
  check('and the rest is named as a shortfall', captureFor(bigDamage).shortfall, 700);
  check('an uneventful trip has no shortfall', captureFor(clean).shortfall, 0);

  group('releasing');

  check('an authorised hold can be released', releaseProblem({ hold: { status: 'authorized' } }), '');
  checkRefused('nothing held', releaseProblem({}), 'no hold');
  checkRefused('already released', releaseProblem({ hold: { status: 'released' } }), 'already been released');
  checkRefused('already taken', releaseProblem({ hold: { status: 'captured' } }), 'nothing left to release');

  group('what the customer is told');

  check('before the trip', holdSentence({}, on).includes('not a charge'), true);
  check('while it is on', holdSentence({ hold: { status: 'authorized' } }, on).includes('comes off'), true);
  check('after it comes off', holdSentence({ hold: { status: 'released' } }, on).includes('released'), true);
  check('nothing said when holds are off', holdSentence({}, { hold: { enabled: false } }), '');

  group('a state nobody wrote');

  check('an unknown status reads as none', holdState({ hold: { status: 'wobbly' } }), 'none');
  check('and so does a missing one', holdState({}), 'none');
}
