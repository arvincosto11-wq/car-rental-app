// What order a list of bookings should be read in.
//
// Both lists were sorted by when the booking was made, which answers a
// question nobody asks. What somebody opening Manage Bookings wants to know
// is what needs doing next, and a booking taken this morning for a trip in
// March is not that.
//
// One idea, not five: every booking has a moment when somebody next has to
// act on it, and the list runs from the most overdue to the furthest away.
// A tier comes first because kind outranks clock — a vehicle nobody has
// seen since Tuesday matters more than a pickup at nine, however close nine
// is — and within a tier the clock decides.

export const TIER = {
  MISSING: 0,   // the vehicle is out past its return: an asset unaccounted for
  DECIDE: 1,    // somebody is waiting on an answer
  SCHEDULED: 2, // it has a moment coming, near or far
  DONE: 3,      // nothing left to do
};

const time = (d) => (d ? new Date(d).getTime() : 0);

const isOut = (b) => !!b.collectedAt && !b.returnedAt;

// Admin's view of what a booking is asking of them.
function adminPriority(booking, now) {
  const { status } = booking;
  if (status === 'completed' || status === 'cancelled') {
    // Finished, so it sinks — newest first among themselves, since the only
    // reason to look at one is that it happened recently.
    return { tier: TIER.DONE, at: -time(booking.returnedAt || booking.updatedAt || booking.createdAt) };
  }
  if (status === 'confirmed' && isOut(booking) && time(booking.endDate) < +now) {
    // Longest missing first.
    return { tier: TIER.MISSING, at: time(booking.endDate) };
  }
  // An open offer is in this tier for sorting — it is live and the office
  // should keep an eye on it — but it is NOT in needsDecision, because the
  // answer is the client's to give, not the office's.
  if (needsDecision(booking) || booking.adjustOffer?.status === 'open') {
    // Whoever has waited longest has waited longest.
    return { tier: TIER.DECIDE, at: time(booking.createdAt) };
  }
  // Out already: the next moment is the return. Otherwise it is the pickup.
  return { tier: TIER.SCHEDULED, at: time(isOut(booking) ? booking.endDate : booking.startDate) };
}

// The client's view, which is a different question: not "what must I
// action" but "what is happening to me, and what do I owe".
function clientPriority(booking, now) {
  const { status } = booking;
  if (status === 'completed' || status === 'cancelled') {
    return { tier: TIER.DONE, at: -time(booking.returnedAt || booking.updatedAt || booking.createdAt) };
  }
  if (status === 'confirmed' && isOut(booking) && time(booking.endDate) < +now) {
    // They are being charged for every day this stays true.
    return { tier: TIER.MISSING, at: time(booking.endDate) };
  }
  if (booking.adjustOffer?.status === 'open') {
    // Theirs to answer, and it expires. Soonest deadline first.
    return { tier: TIER.DECIDE, at: time(booking.adjustOffer.deadline) };
  }
  if (booking.payment !== 'paid') {
    // A checkout they walked away from: nothing is held until they finish.
    return { tier: TIER.DECIDE, at: time(booking.createdAt) };
  }
  return { tier: TIER.SCHEDULED, at: time(isOut(booking) ? booking.endDate : booking.startDate) };
}

// What the office owes somebody an answer on.
//
// Three different questions wearing one label: a booking nobody has
// confirmed, a client asking to move their dates, and a client asking for
// their money back. All three sit with the office until a person decides.
//
// Manage Bookings counts its Pending tab with this, and that tab is the
// one that OVERLAPS the others on purpose: a booking due out this evening
// can also be waiting on an answer, and it has to stay in For Pickup or
// the desk loses a handover. The tab counts therefore do not sum to All.
export const needsDecision = (booking) => booking?.status === 'pending'
  || booking?.refundStatus === 'requested'
  || booking?.rescheduleRequest?.status === 'pending'
  || refundOwed(booking);

// Whether any real money ever reached us for this booking. Mirrors
// paymentSources in utils/stripe.js, which is the authority — that file
// holds PayMongo credentials so it cannot be shared with the client, and
// a test asserts the two agree on every shape below.
const moneyWasTaken = (booking) => (
  (!!booking?.stripePaymentIntentId && (booking?.amountPaid || 0) > 0)
  || (booking?.extraPayments || []).some((p) => p.stripePaymentIntentId && p.amount > 0)
);

// A refund the office said yes to and the client never received.
//
// Approving a refund tries to send it back through GCash straight away,
// and a success writes stripeRefundId onto the booking. A failure wrote
// nothing at all: one notification went out and the booking carried on
// saying "approved", indistinguishable from the ones that worked. Miss
// the notification and the money was owed by a system that had no idea.
//
// Both halves of the test matter. Without `moneyWasTaken` this catches
// every abandoned checkout — a refund approved against a payment that was
// never captured, where there is genuinely nothing to send.
export const refundOwed = (booking) => booking?.refundStatus === 'approved'
  && (booking?.refundAmount || 0) > 0
  && moneyWasTaken(booking)
  && !booking?.stripeRefundId
  && !booking?.refundSettledByHand?.at;

export function bookingPriority(booking, { role = 'admin', now = new Date() } = {}) {
  return role === 'client' ? clientPriority(booking, now) : adminPriority(booking, now);
}

// Sorts in place and returns the array, so a route can hand it straight on.
export function byUrgency(bookings, { role = 'admin', now = new Date() } = {}) {
  return bookings.sort((a, b) => {
    const pa = bookingPriority(a, { role, now });
    const pb = bookingPriority(b, { role, now });
    return pa.tier - pb.tier || pa.at - pb.at;
  });
}

// Records that somebody changed something, in words a person would use.
// Called only where a person acted — never from a sweep, a backfill or a
// nightly job, because those are not news to anybody.
export function recordActivity(booking, by, what) {
  booking.lastActivity = { at: new Date(), by, what };
  return booking;
}
