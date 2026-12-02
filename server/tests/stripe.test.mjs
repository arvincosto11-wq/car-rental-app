import crypto from 'crypto';
import { suite, group, check, checkRefused } from './harness.mjs';
import {
  constructStripeEvent, paymentSources, WEBHOOK_TOLERANCE_SECONDS,
  createCardCheckout, retrieveCheckoutSession,
  placeHold, captureHold, releaseHold, refundOnePayment,
} from '../utils/stripe.js';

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

// ── Where each request is actually sent ────────────────────────────────
//
// Added because card payment had never worked and nothing here noticed.
// The checkout address was written `/v1/checkout_sessions`, with an
// underscore; Stripe's is `/v1/checkout/sessions`, with a slash. Stripe
// answered "Unrecognized request URL" to every attempt, in all four
// places that address was used, from the day the code was written.
//
// The suite could not have caught it. Everything above tests what these
// functions DO with an answer, against a fake Stripe that replies to
// whatever it is asked — so the one thing never checked was whether a
// real Stripe would recognise the question.
//
// These checks stub fetch and look only at the URL and the verb. They
// cannot tell us a path is right; Stripe decides that. They can tell us a
// path has CHANGED, which is what a typo looks like from in here.
export function paths() {
  suite('Stripe · the addresses requests are sent to');

  const realFetch = globalThis.fetch;
  const realKey = process.env.STRIPE_SECRET_KEY;
  process.env.STRIPE_SECRET_KEY = 'sk_test_not_a_real_key';

  // Enough of a reply for each caller to get through its own parsing.
  const reply = {
    id: 'cs_test_1', url: 'https://checkout.stripe.com/c/pay/cs_test_1',
    payment_status: 'paid', payment_intent: 'pi_1', customer: 'cus_1',
    amount_total: 8338, status: 'succeeded',
  };

  const sent = [];
  globalThis.fetch = async (url, options = {}) => {
    sent.push({ url, method: options.method || 'GET' });
    return { ok: true, json: async () => reply };
  };

  const lastUrl = () => sent[sent.length - 1]?.url || '';
  const lastMethod = () => sent[sent.length - 1]?.method || '';

  const ran = [];
  const call = async (label, fn, expectedPath, expectedMethod = 'POST') => {
    try {
      await fn();
      ran.push({ label, url: lastUrl(), method: lastMethod(), expectedPath, expectedMethod });
    } catch (err) {
      ran.push({ label, url: `threw: ${err.message}`, method: '', expectedPath, expectedMethod });
    }
  };

  return (async () => {
    await call('creating a checkout',
      () => createCardCheckout({
        amount: 83.38, name: 'Toyota Corolla rental', description: 'Booking b1',
        reference: 'b1', metadata: { bookingId: 'b1' },
        successUrl: 'https://example.test/ok', cancelUrl: 'https://example.test/no',
      }),
      'https://api.stripe.com/v1/checkout/sessions');

    await call('reading one back',
      () => retrieveCheckoutSession('cs_test_1'),
      'https://api.stripe.com/v1/checkout/sessions/cs_test_1', 'GET');

    await call('placing the deposit hold',
      () => placeHold({ amount: 200, customerId: 'cus_1', paymentMethodId: 'pm_1', description: 'Hold', metadata: {} }),
      'https://api.stripe.com/v1/payment_intents');

    await call('taking the hold',
      () => captureHold('pi_1', 50),
      'https://api.stripe.com/v1/payment_intents/pi_1/capture');

    await call('letting the hold go',
      () => releaseHold('pi_1'),
      'https://api.stripe.com/v1/payment_intents/pi_1/cancel');

    await call('refunding a payment',
      () => refundOnePayment({ paymentId: 'pi_1', amount: 83.38, notes: 'test' }),
      'https://api.stripe.com/v1/refunds');

    globalThis.fetch = realFetch;
    if (realKey === undefined) delete process.env.STRIPE_SECRET_KEY;
    else process.env.STRIPE_SECRET_KEY = realKey;

    group('every call goes where Stripe expects');
    for (const r of ran) {
      check(`${r.label} → ${r.expectedPath.replace('https://api.stripe.com', '')}`, r.url, r.expectedPath);
      check(`${r.label} uses ${r.expectedMethod}`, r.method, r.expectedMethod);
    }

    group('and the one that was wrong stays spelled right');

    // The actual typo, named so that reintroducing it reads as a failure
    // rather than a mystery.
    const underscored = ran.filter((r) => String(r.url).includes('checkout_sessions'));
    check('no request says checkout_sessions', underscored.length, 0);
    check('the checkout path has a slash in it',
      ran[0].url.includes('/checkout/sessions'), true);
  })();
}
