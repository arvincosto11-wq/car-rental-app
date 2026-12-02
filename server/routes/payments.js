import express from 'express';
import Booking from '../models/Booking.js';
import { protect } from '../middleware/auth.js';
import { notifyUser, notifyAdmins } from '../utils/notify.js';
import { stripeFetch, createCardCheckout, retrieveCheckoutSession, constructStripeEvent } from '../utils/stripe.js';
import { fail } from '../utils/respond.js';
import { CLIENT_URL } from '../config/brand.js';

const router = express.Router();

// Client starts an online card payment for a booking they already created
// (status 'pending', payment 'awaiting_payment'). Returns a Stripe-hosted
// checkout URL — no card details ever touch our own server, which is what
// keeps this system out of PCI scope.
router.post('/card/checkout-session', protect, async (req, res) => {
  try {
    const { bookingId } = req.body;
    const booking = await Booking.findById(bookingId).populate('car', 'brand model');
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (booking.payment === 'paid') {
      return res.status(400).json({ message: 'This booking is already paid.' });
    }

    const { id, checkoutUrl } = await createCardCheckout({
      amount: booking.amountPaid,
      name: `${booking.car?.brand || ''} ${booking.car?.model || ''} rental`.trim() || 'Vehicle rental',
      description: `Booking ${booking._id}`,
      reference: booking._id.toString(),
      metadata: { bookingId: booking._id.toString() },
      successUrl: `${CLIENT_URL}/my-bookings?payment=success&bookingId=${booking._id}`,
      cancelUrl: `${CLIENT_URL}/my-bookings?payment=cancelled&bookingId=${booking._id}`,
    });

    booking.stripeSessionId = id;
    booking.payment = 'awaiting_payment';
    await booking.save();

    res.json({ checkoutUrl });
  } catch (err) {
    fail(res, err);
  }
});

// Re-checks the real payment status directly against Stripe, rather than
// trusting any single webhook payload's shape — this is the authoritative
// path. The webhook (below) is just a best-effort trigger for the same
// check, for the case where a client pays and closes the tab without
// coming back to the site.
async function reconcileBookingPayment(bookingId) {
  const booking = await Booking.findById(bookingId).populate('user', 'name').populate('car', 'brand model');
  if (!booking || !booking.stripeSessionId) return null;

  // A Checkout Session is an intention to collect, not a payment.
  // payment_status is the only honest answer to "did the money arrive".
  const session = await retrieveCheckoutSession(booking.stripeSessionId);

  if (session.paid && booking.payment !== 'paid') {
    booking.payment = 'paid';
    // Stripe's PaymentIntent id — the reference to quote for this
    // transaction, and the thing a refund is taken against.
    booking.stripePaymentIntentId = session.paymentIntentId;
    booking.stripeCustomerId = session.customerId;
    // The card itself, kept so a hold can be placed at the counter. Read
    // off the PaymentIntent rather than the session, which does not carry
    // it.
    if (session.paymentIntentId) {
      try {
        const intent = await stripeFetch(`/payment_intents/${session.paymentIntentId}`, { method: 'GET' });
        booking.stripePaymentMethodId = typeof intent.payment_method === 'string'
          ? intent.payment_method
          : intent.payment_method?.id || '';
      } catch (err) {
        // Not fatal: the rental is paid for either way. It only means the
        // hold has to be taken at the counter instead, which the Pickup
        // Desk says in so many words.
        console.error('Could not read the payment method for a booking:', err.message);
      }
    }
    await booking.save();
    // A receipt for money that has left their account.
    await notifyUser(booking.user._id, 'Payment received', 'Your card payment was received. Your booking is still awaiting admin confirmation.', '/my-bookings', { email: true });
    // Only notify admin once there's actually a paid booking to act on —
    // Manage Bookings doesn't show unpaid ones, so pinging admin any
    // earlier would point them at something they can't find.
    await notifyAdmins('New booking request', `${booking.user?.name || 'A client'} paid for a booking on ${booking.car?.brand || ''} ${booking.car?.model || ''}.`.replace(/\s+/g, ' '), '/admin/manage-bookings');
  } else if (!session.paid && booking.payment === 'awaiting_payment') {
    // They backed out of the payment page or it expired.
    booking.payment = 'offline';
    await booking.save();
  }
  return booking;
}

// A refund we created starts out 'pending' (Stripe's synchronous creation
// response) and can later resolve to 'succeeded' or 'failed' asynchronously —
// this re-checks the real status directly, the same authoritative pattern as
// reconcileBookingPayment above. Looked up by stripeRefundId since refunds
// don't carry booking metadata the way checkout sessions do.
async function reconcileBookingRefund(refundId) {
  const booking = await Booking.findOne({ stripeRefundId: refundId }).populate('user', 'name');
  if (!booking) return null;

  const refund = await stripeFetch(`/refunds/${refundId}`, { method: 'GET' });
  const status = refund.status;
  if (status !== booking.stripeRefundStatus) {
    booking.stripeRefundStatus = status;
    await booking.save();
    if (status === 'failed') {
      await notifyAdmins('Manual refund needed', `A card refund for ${booking.user?.name || 'a client'}'s booking failed after being created and needs manual follow-up (refund ${refundId}).`, '/admin/manage-bookings');
    }
  }
  return booking;
}

// Client lands back on My Bookings after the Stripe redirect (success or
// cancel) — check the real status immediately instead of waiting on the
// webhook, which can lag by a few seconds.
router.get('/card/status/:bookingId', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.bookingId);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    const updated = await reconcileBookingPayment(req.params.bookingId);
    res.json({ payment: updated ? updated.payment : booking.payment });
  } catch (err) {
    fail(res, err);
  }
});

// Mounted separately in index.js with express.raw() so we get the exact
// raw bytes Stripe signed — express.json() would re-serialize the body and
// break signature verification.
//
// The handler does almost nothing itself. A webhook is a nudge saying
// "something happened"; what actually happened is then asked of Stripe
// directly, so a forged or replayed payload cannot decide that a booking
// is paid.
export async function handleStripeWebhook(req, res) {
  try {
    const signatureHeader = req.headers['stripe-signature'];
    if (!signatureHeader) return res.status(400).json({ message: 'Missing signature' });

    const event = constructStripeEvent(req.body, signatureHeader, process.env.STRIPE_WEBHOOK_SECRET);
    const type = event?.type || '';
    const object = event?.data?.object || {};

    if (type.startsWith('charge.refund') || type.startsWith('refund.')) {
      const refundId = object.id;
      if (refundId) {
        await reconcileBookingRefund(refundId).catch((err) => console.error('Stripe webhook refund reconcile failed:', err.message));
      } else {
        console.error('Stripe webhook: no refund id on event', type);
      }
    } else if (type === 'checkout.session.completed' || type === 'checkout.session.async_payment_succeeded') {
      const bookingId = object.metadata?.bookingId || object.client_reference_id;
      if (bookingId) {
        await reconcileBookingPayment(bookingId).catch((err) => console.error('Stripe webhook reconcile failed:', err.message));
      } else {
        console.error('Stripe webhook: no bookingId on event', type);
      }
    }

    // Answered 200 whatever we made of it. A non-2xx tells Stripe to retry,
    // and retrying will not help when the problem is that we did not
    // recognise the event.
    res.status(200).json({ received: true });
  } catch (err) {
    // A signature that does not verify is the one case worth a 400: it is
    // either misconfiguration or somebody trying it on, and both want to
    // be visible rather than silently accepted.
    console.error('Stripe webhook error:', err.message);
    res.status(400).json({ message: err.message });
  }
}

export default router;
