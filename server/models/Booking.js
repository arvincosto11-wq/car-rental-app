import mongoose from 'mongoose';
import { statusTimes } from '../utils/statusTimes.js';

const bookingSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  car: { type: mongoose.Schema.Types.ObjectId, ref: 'Car', required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  totalDays: { type: Number, required: true },
  // Whether startDate/endDate carry a real pickup time, or are the old
  // date-only form. Every booking made before pickup times existed sits at
  // UTC midnight and means a whole calendar day, so it must not be shown as
  // a "12:00 AM pickup" — see utils/phTime.js. The return is always the
  // same hour as the pickup, so one flag covers both ends.
  hasPickupTime: { type: Boolean, default: false },
  // What's actually owed, after any promo discount. Everything else that
  // talks about money (amountPaid, refunds, the paid-in-full check) reads
  // this, so it keeps meaning exactly what it always meant.
  totalPrice: { type: Number, required: true },
  // The promo that was live when this booking was made, copied here rather
  // than read back off the car. The car's promo can be edited or cleared at
  // any time; this receipt can't change. All three stay at their defaults
  // for bookings made without a promo.
  subtotal: { type: Number, default: 0 },
  discountAmount: { type: Number, default: 0 },
  promoLabel: { type: String, default: '' },
  // What the vehicle's owner was promised out of this rental, as agreed
  // when the booking was made. Copied here rather than read from settings
  // later for the same reason the promo above is: settings are meant to be
  // changed, and a report that applied today's rate to last year's rentals
  // would restate payouts that have already happened.
  //
  // Absent on every booking made before any split existed. Those are left
  // on the terms they were made under — the whole rental to the owner —
  // rather than being put retrospectively onto a deal nobody had struck.
  // See utils/revenueShare.js.
  ownerShare: {
    percent: { type: Number, default: null },
    agreedAt: { type: Date, default: null },
  },
  amountPaid: { type: Number, required: true },
  paymentType: { type: String, enum: ['downpayment', 'full'], default: 'downpayment' },
  bookingType: { type: String, enum: ['self-drive', 'with-driver'], default: 'with-driver' },

  // Who is driving, on a with-driver booking.
  //
  // Null is a real answer, not a missing one: the customer may have left it
  // to the office, or nobody may have been free when they booked. Every
  // with-driver booking made before drivers existed is null too, and those
  // are finished trips that can never be filled in. So nothing may assume
  // this is set — see utils/drivers.js.
  driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver', default: null },
  // Where the vehicle is handed over, and where it is taken back. A place
  // with no coordinates means our own base — the ordinary booking, which
  // costs nothing and must never read as missing data.
  //
  // The distance and the fee are copied here rather than recomputed later,
  // for the same reason the promo is: admin can move the base pin or change
  // the rate tomorrow, and this receipt must not change with it. See
  // utils/delivery.js.
  pickupPlace: {
    label: { type: String, default: '' },
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
    distance: { type: Number, default: 0 },
    fee: { type: Number, default: 0 },
  },
  returnPlace: {
    label: { type: String, default: '' },
    lat: { type: Number, default: null },
    lng: { type: Number, default: null },
    distance: { type: Number, default: 0 },
    fee: { type: Number, default: 0 },
  },
  // Both legs together. Part of totalPrice, but kept separately so the
  // receipt can show it and so repricing the VEHICLE (a swap, an adjusted
  // offer) can put it back afterwards instead of silently dropping it.
  deliveryFee: { type: Number, default: 0 },
  // What a driver between 21 and 24 paid on top, over the whole rental.
  // Part of totalPrice, kept separately so the receipt can name it.
  youngDriverFee: { type: Number, default: 0 },
  // What the government took, and the rates it was taken at.
  //
  // Copied here for the same reason the promo above is: the rates are a
  // setting, settings are meant to be changed, and a receipt reprinted
  // next year at next year's rates would be a different receipt. Absent on
  // every booking made before there was any tax, which is correct — those
  // really had none.
  tax: {
    salesPercent: { type: Number, default: 0 },
    surchargePercent: { type: Number, default: 0 },
    airportPercent: { type: Number, default: 0 },
    // What the percentages were applied to: the rental, the drive out, the
    // surcharge and the waiver, before tax.
    taxableAmount: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
  },
  // Which location this rental went out from.
  //
  // The id so a report can group by city, and the name beside it so a
  // receipt still reads correctly after the city has been renamed or
  // retired. The same reasoning as the promo label and the tax rates
  // above: this receipt cannot change.
  //
  // Absent on every booking made before locations existed, which is
  // correct — those really went out from the one base.
  location: { type: mongoose.Schema.Types.ObjectId, ref: 'Location', default: null },
  locationName: { type: String, default: '' },

  // Whether they took the damage waiver, and what they were told it cost.
  //
  // THE DECISION IS THE POINT, not the money. A waiver is us agreeing not
  // to bill the renter for damage to our own vehicle, so somebody who
  // declined and then crashed will say they were never asked. accepted is
  // three-valued: null means the question was never put — a with-driver
  // booking, or one made before any waiver existed — and false means they
  // were asked and said no. Those must never be stored as the same thing.
  //
  // See utils/damageWaiver.js, which also holds the wording. It is not
  // insurance and nothing in this system may describe it as insurance.
  damageWaiver: {
    accepted: { type: Boolean, default: null },
    perDay: { type: Number, default: 0 },
    days: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
    decidedAt: { type: Date, default: null },
  },
  status: { type: String, enum: ['pending', 'confirmed', 'cancelled', 'completed'], default: 'pending' },
  // When the office accepted this booking, and when it died. Neither was
  // recorded, so "half our bookings are cancelled" could never say whether
  // they fell through before anybody confirmed them — costing nothing — or
  // after a vehicle had been held for them.
  //
  // Stamped by the rule at the foot of this file rather than by each route:
  // a booking is saved from about thirty places, and a field only some of
  // them fill is worse than no field, because it still looks like evidence.
  confirmedAt: { type: Date, default: null },
  cancelledAt: { type: Date, default: null },
  // When the keys actually changed hands, recorded by admin at the counter.
  // Before this existed the system inferred it from the clock — "the pickup
  // hour has passed, so they must have it" — which is wrong for anybody
  // running late and wrong for anybody who never turned up at all. Null
  // means not collected yet, not "unknown": utils/backfillCollected.js
  // filled it in for everything that predates the field.
  collectedAt: { type: Date, default: null },
  // And when it came back. Collected with no return is the whole definition
  // of a vehicle that is still out @ past its return date, that is a car
  // nobody can book and nobody knew was missing.
  returnedAt: { type: Date, default: null },
  // The Philippine calendar day the client was last told they are overdue.
  // The sweep runs on every admin page load, so without this they would be
  // emailed on every refresh.
  overdueNotifiedOn: { type: String, default: '' },
  // And the day they were reminded it is due back soon. Cheaper than any
  // fine: most late returns are somebody who lost track of the day, not
  // somebody chancing it.
  dueSoonNotifiedOn: { type: String, default: '' },
  // And the day this booking was warned that the vehicle it is waiting for
  // has not come back yet. Kept on the booking that is about to be let down,
  // not on the one that is late.
  delayWarnedOn: { type: String, default: '' },
  // The last thing a person did to this booking, and who. Position in the
  // lists is decided by urgency, not by recency — a booking moved for March
  // should not outrank today's pickup just because somebody touched it — so
  // a change needs to announce itself where it sits instead.
  //
  // Deliberately not Mongoose's own updatedAt: sweeps write to bookings all
  // the time, and "the server restarted" is not news.
  lastActivity: {
    at: { type: Date, default: null },
    by: { type: String, enum: ['client', 'admin', ''], default: '' },
    what: { type: String, default: '' },
  },
  // What being late cost them, worked out when the vehicle came back. Kept
  // apart from totalPrice on purpose: that figure is what the rental was
  // sold for, and rewriting it afterwards would make every past booking's
  // price a thing that could still change. This is a separate debt — see
  // utils/overdueReturns.js for the sum, which is the terms' own.
  lateFee: {
    days: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
    collectedAt: { type: Date, default: null },
    // Lateness already paid for by extending. Without this, extending would
    // move the return date into the future and the days somebody was
    // already late would simply vanish @ making an extension the cheapest
    // way to dodge the fine rather than the honest way to put it right.
    carriedDays: { type: Number, default: 0 },
    carriedAmount: { type: Number, default: 0 },
  },
  // The gauge when the keys went over and when they came back, in eighths
  // of a tank — see utils/fuel.js. Null means nobody read it, which is not
  // the same as empty and must never be charged for. The charge is typed
  // rather than worked out, because section 5 of the terms names no rate:
  // fuel costs what fuel costs, and only whoever buys it knows.
  fuel: {
    atPickup: { type: Number, default: null },
    atReturn: { type: Number, default: null },
    charge: { type: Number, default: 0 },
    collectedAt: { type: Date, default: null },
  },
  // What the vehicle looked like at each end. Section 4 makes the renter
  // liable for damage during the rental, which was unarguable in principle
  // and unprovable in practice — nothing recorded the state it left in, so
  // "it was already like that" was a claim nobody could answer. The charge
  // is typed for the same reason the fuel one is: a repair costs what the
  // shop charges, and no clause names a rate.
  condition: {
    atPickup: { photos: [{ type: String }], note: { type: String, default: '' } },
    atReturn: { photos: [{ type: String }], note: { type: String, default: '' } },
    damageCharge: { type: Number, default: 0 },
    damageCollectedAt: { type: Date, default: null },
  },
  // Highest escalation already sent to admin about this booking sitting
  // unconfirmed — see utils/pendingReminders.js. Stored so each tier fires
  // once rather than on every request that triggers the sweep.
  // Why admin cancelled this, which is also what decided the refund — see
  // refundAmountFor in utils/cancelBooking.js. Empty on client-cancelled
  // and on everything cancelled before this existed.
  // 'other' is no longer a choice anyone can make — it let an admin type
  // any amount, which made the cancel dialog's promise that the reason
  // decides the refund untrue. Kept in the enum so bookings already
  // cancelled that way still load.
  cancelReason: { type: String, enum: ['vehicle_unavailable', 'client_requested', 'terms_not_met', 'breakdown', 'breakdown_client', 'not_returned', 'other', ''], default: '' },
  cancelNote: { type: String, default: '' },
  confirmReminderTier: { type: Number, default: 0 },
  refundStatus: { type: String, enum: ['none', 'requested', 'approved', 'declined'], default: 'none' },
  refundReason: { type: String, default: '' },
  // Locked in at request time based on how far out the pickup date was —
  // see getRefundPercentage in routes/bookings.js. Not recomputed later,
  // so a slow admin approval can't shrink what the client was promised.
  refundAmount: { type: Number, default: 0 },
  rescheduleRequest: {
    status: { type: String, enum: ['none', 'pending', 'approved', 'declined'], default: 'none' },
    newStartDate: { type: Date },
    newEndDate: { type: Date },
    reason: { type: String, default: '' },
    adminNotes: { type: String, default: '' },
    requestedAt: { type: Date },
  },
  // A booking that can't go ahead on its original dates — because another
  // reservation was confirmed over it, or because the vehicle was pulled —
  // is NOT cancelled outright any more. The client is offered the nearest
  // dates we can actually honour, against a full refund, and gets until
  // `deadline` to pick one. Silence refunds them (see utils/adjustOffer.js).
  //
  // Each option carries its own price because a date-window promo may not
  // reach the new dates. The trip length never changes, so the long-rental
  // discount can't move and there's never a balance to settle beyond the
  // one the client already brings at pickup.
  adjustOffer: {
    status: { type: String, enum: ['none', 'open', 'accepted', 'declined', 'expired'], default: 'none' },
    reason: { type: String, enum: ['booking_conflict', 'vehicle_unavailable', ''], default: '' },
    // The client-safe phrase that follows "unavailable due to" — never the
    // admin's private note. Empty for a booking_conflict offer.
    cause: { type: String, default: '' },
    options: [{
      startDate: { type: Date },
      endDate: { type: Date },
      subtotal: { type: Number, default: 0 },
      discountAmount: { type: Number, default: 0 },
      totalPrice: { type: Number, default: 0 },
      promoLabel: { type: String, default: '' },
    }],
    // Other vehicles, on the dates they already have. Offered because the
    // dates option is worthless in the case it matters most: when a car is
    // off the road there are no free dates on it, so "same car, other days"
    // always comes back empty and everybody gets cancelled.
    //
    // Only ever vehicles at the same price or cheaper, with the difference
    // refunded. Our vehicle failed, so nobody is asked to pay more because
    // of it, and no price negotiation happens over a notification.
    //
    // Brand, model and image are copied rather than looked up, so the offer
    // shows what it showed when it was made even if the car is edited after.
    vehicleOptions: [{
      car: { type: mongoose.Schema.Types.ObjectId, ref: 'Car' },
      brand: { type: String, default: '' },
      model: { type: String, default: '' },
      image: { type: String, default: '' },
      pricePerDay: { type: Number, default: 0 },
      subtotal: { type: Number, default: 0 },
      discountAmount: { type: Number, default: 0 },
      totalPrice: { type: Number, default: 0 },
      promoLabel: { type: String, default: '' },
      lowerBy: { type: Number, default: 0 },
      refundDifference: { type: Number, default: 0 },
      // A dearer replacement is allowed, but only once the difference is
      // paid: what they must pay before the swap goes through.
      // Zero on anything the same price or cheaper, which is most of them.
      extraDue: { type: Number, default: 0 },
    }],
    deadline: { type: Date },
    offeredAt: { type: Date },
    resolvedAt: { type: Date },
    // A card payment in flight for the difference, when the client had
    // already settled this booking in full and the dates they chose cost
    // more. The dates don't move until it lands — see startTopUp and
    // confirmTopUp in utils/adjustOffer.js.
    topUp: {
      checkoutSessionId: { type: String, default: '' },
      amount: { type: Number, default: 0 },
      startedAt: { type: Date },
      option: {
        // Set when the payment in flight is for a dearer VEHICLE rather
        // than dates that cost more. The two are told apart by this alone.
        car: { type: mongoose.Schema.Types.ObjectId, ref: 'Car' },
        startDate: { type: Date },
        endDate: { type: Date },
        subtotal: { type: Number, default: 0 },
        discountAmount: { type: Number, default: 0 },
        totalPrice: { type: Number, default: 0 },
        promoLabel: { type: String, default: '' },
      },
    },
  },
  // 'offline' = pay in person (cash or card at the counter, unverified), 'paid' = settled
  // (either the existing "paid in full" assumption, or a verified online
  // card payment), 'awaiting_payment' = checkout session created, awaiting
  // the client to actually complete it on Stripe's page.
  payment: { type: String, default: 'offline' },
  stripeSessionId: { type: String, default: '' },
  // Stripe's own PaymentIntent id (e.g. pi_xxx) once the card payment succeeds
  // — this is the reference to quote when looking a transaction up in the
  // Stripe dashboard or contacting their support, since the card network's own
  // internal reference isn't exposed to merchants.
  stripePaymentIntentId: { type: String, default: '' },
  // Each time this booking was made longer. Kept so the breakdown still
  // reads afterwards — a 7-day booking that began as 5 is not the same
  // thing as one booked as 7, and the difference shows in what was paid
  // when. previousEndDate is what it ran to before that extension.
  extensions: [{
    days: { type: Number, default: 0 },
    amount: { type: Number, default: 0 },
    previousEndDate: { type: Date },
    addedAt: { type: Date },
  }],
  // A card payment in flight for an extension. The dates do not move
  // until it lands, so backing out of the payment changes nothing — see
  // utils/extendBooking.js.
  pendingExtension: {
    checkoutSessionId: { type: String, default: '' },
    amount: { type: Number, default: 0 },
    startedAt: { type: Date },
    days: { type: Number, default: 0 },
    endDate: { type: Date },
    totalDays: { type: Number, default: 0 },
    subtotal: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    totalPrice: { type: Number, default: 0 },
    promoLabel: { type: String, default: '' },
    // The lateness this extension settles, held here until the money lands
    // so that abandoning the payment leaves the fine exactly where it was.
    lateDays: { type: Number, default: 0 },
    lateAmount: { type: Number, default: 0 },
  },
  // Further card payments taken on this booking after the first — at the
  // moment only the difference when a client moves to dates a promo
  // doesn't reach. A refund can't be taken from a payment that never held
  // the money, so refundBookingPayment works through these in turn.
  extraPayments: [{
    stripePaymentIntentId: { type: String, default: '' },
    amount: { type: Number, default: 0 },
    paidAt: { type: Date },
  }],
  // Set once a refund is actually issued through Stripe (not just marked
  // approved in our own status) — see refundBookingPayment in
  // utils/stripe.js. Status is whatever Stripe returns immediately
  // (e.g. 'pending' or 'succeeded'); not tracked further via webhook yet.
  // The customer and the card Stripe kept when they paid for the rental.
  // Without both there is nothing to place a hold against at pickup: the
  // counter is not a browser and the customer is not there to type a card
  // in again.
  stripeCustomerId: { type: String, default: '' },
  stripePaymentMethodId: { type: String, default: '' },

  // The hold placed at pickup for fuel and damage — see
  // utils/securityHold.js for what may come out of it.
  //
  // Not a payment and not a deposit: the bank reserves the money, the
  // customer sees it as pending, and nothing moves unless the trip runs up
  // a charge the booking can prove. Capturing less than was authorised
  // releases the difference on its own, which is why there is one amount
  // here and not two.
  hold: {
    intentId: { type: String, default: '' },
    amount: { type: Number, default: 0 },
    status: { type: String, enum: ['none', 'authorized', 'captured', 'released', 'failed'], default: 'none' },
    authorizedAt: { type: Date, default: null },
    capturedAt: { type: Date, default: null },
    capturedAmount: { type: Number, default: 0 },
    releasedAt: { type: Date, default: null },
    // Why it failed, in Stripe's words, for the one case where a card is
    // declined at the counter and somebody has to say what happened.
    failureReason: { type: String, default: '' },
  },

  stripeRefundId: { type: String, default: '' },
  stripeRefundStatus: { type: String, default: '' },
  // When the automatic refund could not be sent and somebody paid the
  // client back by hand instead. Without this there would be no way to
  // answer "has this one been dealt with?" — the booking would sit in the
  // admin's Pending tab for ever, because the thing that clears it
  // (stripeRefundId) is written only by a PayMongo payout that already
  // failed. See refundOwed in utils/priority.js.
  refundSettledByHand: {
    at: { type: Date },
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    note: { type: String, default: '' },
  },
  carRating: {
    vehicleCondition: { type: Number, min: 1, max: 5 },
    serviceQuality: { type: Number, min: 1, max: 5 },
    cleanliness: { type: Number, min: 1, max: 5 },
    overall: { type: Number, min: 1, max: 5 },
    comment: { type: String, default: '' },
    photos: [{ url: String, fileId: String }],
    hidden: { type: Boolean, default: false },
    ratedAt: { type: Date },
    updatedAt: { type: Date },
  },
  // How the trip's driver was, said by the person they drove.
  //
  // Separate from carRating because it is about a person, not a vehicle:
  // the same driver turns up in a different car next week, and the same car
  // goes out with a different driver. Folding the two together would let a
  // dirty vehicle drag down somebody's name, and a good driver flatter a
  // car nobody enjoyed.
  //
  // Optional even on a with-driver booking. Somebody who rates the vehicle
  // and says nothing about the driver has rated the vehicle, and making the
  // driver compulsory would buy ratings nobody meant to give.
  driverRating: {
    driver: { type: mongoose.Schema.Types.ObjectId, ref: 'Driver' },
    rating: { type: Number, min: 1, max: 5 },
    comment: { type: String, default: '' },
    // Moderated the same way a car review is.
    hidden: { type: Boolean, default: false },
    ratedAt: { type: Date },
    updatedAt: { type: Date },
  },
  clientRating: {
    rating: { type: Number, min: 1, max: 5 },
    comment: { type: String, default: '' },
    ratedAt: { type: Date },
    updatedAt: { type: Date },
  },

  // Created by scripts/seedDemo.mjs, which fills an empty database so a
  // buyer sees a working business rather than empty screens. Marked so the
  // whole demo can be found and removed in one query before trading for
  // real. Nothing in the system reads it.
  demoSeed: { type: Boolean, default: false },
}, { timestamps: true });

// Every path that changes a booking's status goes through save(), so this
// is the one place that has to be right.
//
// confirmedAt is the FIRST acceptance and stays put — a booking confirmed
// in September and reinstated in October was still won in September.
// cancelledAt is the latest death, and is cleared if a booking comes back,
// so nothing live carries a date saying it was cancelled.
bookingSchema.pre('save', function stampStatusTimes(next) {
  if (this.isModified('status')) {
    const times = statusTimes(this.status, this);
    this.confirmedAt = times.confirmedAt;
    this.cancelledAt = times.cancelledAt;
  }
  next();
});

// Without these, every question about a booking reads the whole collection.
// Fine at a few hundred; it degrades in a straight line forever, and the
// queries below are the ones asked most often.

// "Is this vehicle free on these dates?" — asked on every booking attempt,
// every vehicle page, and inside the availability and clash checks.
bookingSchema.index({ car: 1, status: 1 });

// A client opening My Bookings: their own, newest first. The sort is part
// of the index so the database does not have to order them afterwards.
bookingSchema.index({ user: 1, createdAt: -1 });

// The sweep that completes trips whose return date has passed.
bookingSchema.index({ status: 1, endDate: 1 });

export default mongoose.model('Booking', bookingSchema);