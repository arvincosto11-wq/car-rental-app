import crypto from 'crypto';

// Taking card payments, and giving them back.
//
// This replaces utils/stripe.js. PayMongo is licensed by the Bangko
// Sentral ng Pilipinas and settles to Philippine bank accounts; it will not
// serve a business in Arizona, and GCash is not a thing an American
// customer has. See docs/US-MIGRATION.md, phase 5.
//
// WHY NO SDK. The `stripe` package is excellent and most people should use
// it. This file is fetch-and-crypto for two reasons: the half it replaces
// was written the same way, so the shape of the code is familiar to anybody
// reading the history, and the two things an SDK really earns its keep for
// — signature verification and request signing — are forty lines here and
// tested. The cost is ours to carry: API versioning and idempotency keys
// are not handled for us, and are noted where they matter below.
//
// Stripe takes form-encoded bodies, not JSON, with nested keys written
// a[b][c]. That is the only awkward part and it lives in one function.

const STRIPE_API = 'https://api.stripe.com/v1';

// Amounts cross the wire in the currency's smallest unit — cents for
// dollars, and whole yen for yen. Rounded here rather than anywhere else,
// because a fraction of a cent sent to Stripe is a rejected request.
const toMinorUnits = (amount) => Math.round(Number(amount) * 100);

// Flattens an object into the form Stripe expects: { a: { b: 1 } } becomes
// a[b]=1, and arrays become a[0]=x. Values that are null or undefined are
// dropped rather than sent as the string "undefined".
const formEncode = (data, prefix = '') => {
  const parts = [];
  for (const [key, value] of Object.entries(data)) {
    if (value === undefined || value === null) continue;
    const name = prefix ? `${prefix}[${key}]` : key;
    if (typeof value === 'object') {
      parts.push(formEncode(value, name));
    } else {
      parts.push(`${encodeURIComponent(name)}=${encodeURIComponent(value)}`);
    }
  }
  return parts.filter(Boolean).join('&');
};

export async function stripeFetch(path, { method = 'POST', body } = {}) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error('Stripe is not configured on this server.');

  const res = await fetch(`${STRIPE_API}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${key}`,
      'Content-Type': 'application/x-www-form-urlencoded',
    },
    body: body ? formEncode(body) : undefined,
  });
  const json = await res.json();
  if (!res.ok) {
    // Stripe's own message is written for a developer, not a customer, so
    // the caller decides what to show. It is thrown rather than returned so
    // a failed charge can never be mistaken for a successful one.
    throw new Error(json?.error?.message || 'Stripe request failed');
  }
  return json;
}

// A Stripe-hosted card checkout. Nothing about the payer's card ever
// touches our own server — we hand Stripe an amount and a pair of return
// URLs and send the client to them. That is also what keeps this system out
// of PCI scope, which is not a small thing for a business this size.
export async function createCardCheckout({
  amount, name, description, reference, metadata, successUrl, cancelUrl,
}) {
  const session = await stripeFetch('/checkout_sessions', {
    body: {
      mode: 'payment',
      line_items: [{
        quantity: 1,
        price_data: {
          currency: 'usd',
          unit_amount: toMinorUnits(amount),
          product_data: { name: name || 'Vehicle rental', description },
        },
      }],
      client_reference_id: reference,
      metadata,
      // A customer, and their card kept for later. Without both, the hold
      // at pickup has nothing to authorise against — the counter is not a
      // browser and the customer is not there to re-enter a card.
      customer_creation: 'always',
      saved_payment_method_options: { payment_method_save: 'enabled' },
      // Repeated on the payment itself. Metadata set on the session alone
      // does not travel to the PaymentIntent, and the refund path reads it
      // from there.
      payment_intent_data: { metadata, description, setup_future_usage: 'off_session' },
      success_url: successUrl,
      cancel_url: cancelUrl,
    },
  });
  return { id: session.id, checkoutUrl: session.url };
}

// What a session actually turned into. A Checkout Session is not a payment:
// it is an intention to collect one, and `payment_status` is the only
// honest answer to "did the money arrive".
export async function retrieveCheckoutSession(sessionId) {
  const session = await stripeFetch(`/checkout_sessions/${sessionId}`, { method: 'GET' });
  return {
    id: session.id,
    paid: session.payment_status === 'paid',
    paymentIntentId: typeof session.payment_intent === 'string'
      ? session.payment_intent
      : session.payment_intent?.id || '',
    customerId: typeof session.customer === 'string' ? session.customer : session.customer?.id || '',
    amount: (session.amount_total || 0) / 100,
  };
}

// Placing a hold, taking part of it, and letting the rest go.
//
// A hold is a PaymentIntent with manual capture: the bank reserves the
// money and tells the customer it is pending, and nothing actually moves
// until it is captured. Capturing less than was authorised releases the
// difference automatically, which is why `releasing` is shown rather than
// sent — see utils/securityHold.js.
//
// It is taken off-session, because the customer is at a counter and not at
// a browser. That only works because the card was saved when they paid for
// the rental, which is what setup_future_usage on the checkout does.
export async function placeHold({ amount, customerId, paymentMethodId, description, metadata }) {
  const intent = await stripeFetch('/payment_intents', {
    body: {
      amount: toMinorUnits(amount),
      currency: 'usd',
      customer: customerId,
      payment_method: paymentMethodId,
      // Reserve, do not take.
      capture_method: 'manual',
      confirm: true,
      off_session: true,
      description,
      metadata,
    },
  });
  return { id: intent.id, status: intent.status, amount: (intent.amount || 0) / 100 };
}

// Take some or all of it. Stripe releases whatever is left of the
// authorisation on its own, so there is nothing to send back separately.
export async function captureHold(intentId, amount) {
  const intent = await stripeFetch(`/payment_intents/${intentId}/capture`, {
    body: { amount_to_capture: toMinorUnits(amount) },
  });
  return { id: intent.id, status: intent.status, captured: (intent.amount_received || 0) / 100 };
}

// Let the whole thing go. Cancelling an uncaptured authorisation is what
// takes the pending line off the customer's statement — waiting for it to
// expire would leave their money reserved for up to a week after the
// vehicle is back, which is the thing people complain about.
export async function releaseHold(intentId) {
  const intent = await stripeFetch(`/payment_intents/${intentId}/cancel`, {
    body: { cancellation_reason: 'abandoned' },
  });
  return { id: intent.id, status: intent.status };
}

// Every card payment this booking has taken, largest source first. A refund
// is always taken from a specific payment and cannot exceed it, so a
// booking that was topped up has to be unwound across both.
//
// The first payment's size is not stored anywhere, but it does not need to
// be: it is whatever the total collected is, less the top-ups we do know.
export const paymentSources = (booking) => {
  const extras = (booking.extraPayments || []).filter((p) => p.stripePaymentIntentId && p.amount > 0);
  const extraTotal = extras.reduce((sum, p) => sum + p.amount, 0);
  return [
    { stripePaymentIntentId: booking.stripePaymentIntentId, amount: Math.max(booking.amountPaid - extraTotal, 0) },
    ...extras,
  ].filter((p) => p.stripePaymentIntentId && p.amount > 0);
};

// One payment straight back, without going through a booking's refund
// fields. Used where money arrives for something that can no longer happen
// — an extension paid for after the booking was already closed — and the
// honest answer is to return it rather than record it against a trip that
// is over.
export async function refundOnePayment({ paymentId, amount, notes = '' }) {
  return stripeFetch('/refunds', {
    body: {
      payment_intent: paymentId,
      amount: toMinorUnits(amount),
      reason: 'requested_by_customer',
      metadata: { notes: String(notes).slice(0, 500) },
    },
  });
}

// Actually reverses a booking's card charge — used whenever a refund is
// approved, by an admin or automatically when a double-booking conflict
// cancels a pending request. Mutates the booking in place with the
// resulting refund id and status; the caller saves it. Returns null when
// there is no real payment behind the booking to refund.
export async function refundBookingPayment(booking) {
  if (!booking.refundAmount) return null;
  const sources = paymentSources(booking);
  if (!sources.length) return null;

  let outstanding = booking.refundAmount;
  let first = null;

  for (const source of sources) {
    if (outstanding <= 0) break;
    const take = Math.min(outstanding, source.amount);
    const refund = await stripeFetch('/refunds', {
      body: {
        payment_intent: source.stripePaymentIntentId,
        amount: toMinorUnits(take),
        reason: 'requested_by_customer',
        metadata: { notes: String(booking.refundReason || '').slice(0, 500) },
      },
    });
    outstanding -= take;
    // The client sees one reference, so it is the first one — the others
    // are only ever needed when reading the Stripe dashboard, where they
    // sit against the same booking.
    if (!first) first = refund;
  }

  if (!first) return null;
  booking.stripeRefundId = first.id;
  booking.stripeRefundStatus = first.status || '';
  return first;
}

// Verifies a Stripe webhook signature.
//
// Stripe-Signature: "t=<unix seconds>,v1=<hex hmac>", where the HMAC is
// SHA-256 of "{timestamp}.{raw body}" keyed by the endpoint secret. Several
// v1 values can be present while a secret is being rotated, and any one
// matching is enough.
//
// The timestamp is checked as well as the signature. Without that, a
// request captured once could be replayed for ever — and a replayed
// "payment succeeded" marks a booking paid that was never paid for.
export const WEBHOOK_TOLERANCE_SECONDS = 300;

export function constructStripeEvent(rawBody, signatureHeader, secret, now = Date.now()) {
  if (!secret) throw new Error('Stripe webhook secret is not configured.');
  const bodyStr = Buffer.isBuffer(rawBody) ? rawBody.toString('utf8') : String(rawBody);

  const parts = String(signatureHeader || '').split(',').reduce((acc, part) => {
    const index = part.indexOf('=');
    if (index === -1) return acc;
    const k = part.slice(0, index).trim();
    const v = part.slice(index + 1).trim();
    if (k === 'v1') (acc.v1 = acc.v1 || []).push(v);
    else acc[k] = v;
    return acc;
  }, {});

  const timestamp = parts.t;
  const signatures = parts.v1 || [];
  if (!timestamp || !signatures.length) {
    throw new Error('Malformed Stripe signature header');
  }

  const age = Math.abs(Math.floor(now / 1000) - Number(timestamp));
  if (!Number.isFinite(age) || age > WEBHOOK_TOLERANCE_SECONDS) {
    throw new Error('Stripe webhook timestamp is outside the tolerance window');
  }

  const expected = crypto.createHmac('sha256', secret).update(`${timestamp}.${bodyStr}`).digest('hex');
  const expectedBuf = Buffer.from(expected);
  const matched = signatures.some((candidate) => {
    const actualBuf = Buffer.from(candidate);
    return expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);
  });
  if (!matched) throw new Error('Invalid Stripe webhook signature');

  return JSON.parse(bodyStr);
}
