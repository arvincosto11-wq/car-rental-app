import crypto from 'crypto';
import { suite, group, check, checkRefused } from './harness.mjs';
import { constructStripeEvent, paymentSources, WEBHOOK_TOLERANCE_SECONDS } from '../utils/stripe.js';

export default function run() {
  suite('Stripe · webhooks and refund sources');

  const SECRET = 'whsec_test_do_not_use';
  const body = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed' });

  const sign = (payload, secret, timestamp) => {
    const mac = crypto.createHmac('sha256', secret).update(`${timestamp}.${payload}`).digest('hex');
    return `t=${timestamp},v1=${mac}`;
  };

  const now = Date.UTC(2026, 10, 30, 12, 0, 0);
  const seconds = Math.floor(now / 1000);
  const tryEvent = (header, payload = body, at = now, secret = SECRET) => {
    try {
      return { ok: true, event: constructStripeEvent(payload, header, secret, at) };
    } catch (err) {
      return { ok: false, message: err.message };
    }
  };

  group('a genuine webhook is let through');

  const good = tryEvent(sign(body, SECRET, seconds));
  check('it parses', good.ok, true);
  check('and is the event that was sent', good.event?.id, 'evt_1');

  group('a forged one is not');

  checkRefused('a wrong signature', tryEvent(sign(body, 'whsec_someone_else', seconds)).message, 'invalid');
  checkRefused('no header at all', tryEvent('').message, 'malformed');
  checkRefused('a header with no signature', tryEvent(`t=${seconds}`).message, 'malformed');
  checkRefused('a header with no timestamp', tryEvent('v1=abc').message, 'malformed');
  checkRefused('no secret configured', tryEvent(sign(body, SECRET, seconds), body, now, '').message, 'not configured');

  // The body is what is signed, so changing a single character of it —
  // the amount, say — has to invalidate the whole thing.
  const tampered = JSON.stringify({ id: 'evt_1', type: 'checkout.session.completed', amount: 999999 });
  checkRefused('a body changed after signing', tryEvent(sign(body, SECRET, seconds), tampered).message, 'invalid');

  group('and neither is yesterday’s');

  // Without this, a request captured once could be replayed for ever, and
  // a replayed "payment succeeded" marks a booking paid that nobody paid
  // for. PayMongo's handler had no such check.
  check('the window is five minutes', WEBHOOK_TOLERANCE_SECONDS, 300);
  check('just inside it is fine', tryEvent(sign(body, SECRET, seconds - 299)).ok, true);
  checkRefused('just outside it is not', tryEvent(sign(body, SECRET, seconds - 301)).message, 'tolerance');
  // A clock running fast is as suspicious as one running slow.
  checkRefused('and nor is one from the future', tryEvent(sign(body, SECRET, seconds + 600)).message, 'tolerance');

  group('several signatures, because secrets get rotated');

  // Stripe sends every valid signature while an endpoint secret is being
  // replaced. One of them matching is enough.
  const rotating = `${sign(body, 'whsec_old_one', seconds)},v1=${crypto.createHmac('sha256', SECRET).update(`${seconds}.${body}`).digest('hex')}`;
  check('the second one matches', tryEvent(rotating).ok, true);

  group('which payment a refund comes out of');

  // The first payment's size is not stored: it is whatever was collected,
  // less the top-ups that are.
  const booking = {
    amountPaid: 500,
    stripePaymentIntentId: 'pi_first',
    extraPayments: [{ stripePaymentIntentId: 'pi_second', amount: 120 }],
  };
  const sources = paymentSources(booking);
  check('two payments to draw on', sources.length, 2);
  check('the original is what is left over', sources[0].amount, 380);
  check('and the top-up is itself', sources[1].amount, 120);
  check('they add back up to what was paid', sources[0].amount + sources[1].amount, 500);

  check('a booking never paid online has no source',
    paymentSources({ amountPaid: 500, stripePaymentIntentId: '', extraPayments: [] }).length, 0);
  // A top-up that never completed carries no payment id, so it cannot be
  // refunded and must not be counted against the original either.
  const halfDone = paymentSources({
    amountPaid: 500,
    stripePaymentIntentId: 'pi_first',
    extraPayments: [{ stripePaymentIntentId: '', amount: 120 }],
  });
  check('an abandoned top-up is ignored', halfDone.length, 1);
  check('and does not shrink the original', halfDone[0].amount, 500);
}
