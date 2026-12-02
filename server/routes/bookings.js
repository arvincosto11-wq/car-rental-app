import express from 'express';
import mongoose from 'mongoose';
import Booking from '../models/Booking.js';
import Car from '../models/Car.js';
import LongRentalDiscount from '../models/LongRentalDiscount.js';
import User from '../models/User.js';
import Driver from '../models/Driver.js';
import { driverChoiceProblem, driverFreeFor, isWorking } from '../utils/drivers.js';
import { driverBusy } from './drivers.js';
import { protect, adminOnly, consignorOnly } from '../middleware/auth.js';
import { notifyUser, notifyAdmins } from '../utils/notify.js';
import { refundBookingPayment, placeHold, captureHold, releaseHold } from '../utils/stripe.js';
import Settings from '../models/Settings.js';
import { deliveryRefusal, isPoint } from '../utils/delivery.js';
import { quoteBooking } from '../utils/bookingQuote.js';
import { revenueShareSettings } from '../utils/revenueShare.js';
import { remindStalePendingBookings } from '../utils/pendingReminders.js';
import { openAdjustOffer, acceptAdjustOffer, startTopUp, confirmTopUp, declineAdjustOffer, expireAdjustOffers } from '../utils/adjustOffer.js';
import { cancelBookingWithRefund, refundPercentage, collectedFrom, CANCEL_REASONS, reasonUnavailable } from '../utils/cancelBooking.js';
import { busySpans, firstConflict, bookingSpan } from '../utils/availability.js';
import { registrationProblem, registrationMessage } from '../utils/registration.js';
import { latestPossibleEnd, quoteExtension, startExtension, confirmExtension, hasCollectedVehicle, extendBlocker } from '../utils/extendBooking.js';
import { instantFrom, isTradingHour, daysBetween, dayAlignedSpan, phDayStart, phHour, formatMoment } from '../utils/phTime.js';
import { notifyOverdueReturns, notifyUpcomingReturns, warnOfCollidingBookings, isOverdue, daysOverdue, lateFeeRecord } from '../utils/overdueReturns.js';
import { isFuelLevel } from '../utils/fuel.js';
import { licenceProblem, licenceMessage } from '../utils/documents.js';
import { byUrgency, refundOwed } from '../utils/priority.js';
import { recordActivity } from '../utils/priority.js';
import { vehiclesForSwap, remainingSpan, repriceForSwap } from '../utils/moveVehicle.js';
import { fail } from '../utils/respond.js';
import { hideClientRatings } from '../utils/privacy.js';
import { isAbandoned, NO_SHOW_REASON } from '../utils/noShow.js';
import { handoverBlock, handoverBlockMessage } from '../utils/handoverGuard.js';
import { money } from '../utils/money.js';
import { selfDriveAgeProblem } from '../utils/renterAge.js';
import { waiverProblem } from '../utils/damageWaiver.js';
import { locationPoint } from '../utils/locations.js';

const router = express.Router();

// How long after the pickup time a no-show can still be recorded. Mirrored
// in ManageBookings on the client, which hides the button on the same rule;
// this is the one that actually decides.
const NO_SHOW_WINDOW_HOURS = 24;

// Whatever the walkaround produced, kept to something storable. Deliberately
// not pinned to a particular image host: the upload endpoint is admin-only,
// so the risk here is malformed input rather than someone else's pictures,
// and a hostname guessed wrong would silently drop every photo somebody took
// of a scratched bumper.
const photoUrls = (value) => (Array.isArray(value) ? value : [])
  .filter((u) => typeof u === 'string' && u.startsWith('https://') && u.length <= 500)
  .slice(0, 12);


// How far ahead of the pickup time a handover can be recorded. Clients turn
// up early and the counter shouldn't have to wait for the clock to catch up
// before it can hand over the keys.
const EARLY_COLLECT_HOURS = 2;

async function recomputeCarRating(carId) {
  const [result] = await Booking.aggregate([
    { $match: { car: new mongoose.Types.ObjectId(carId), 'carRating.overall': { $exists: true }, 'carRating.hidden': { $ne: true } } },
    { $group: { _id: null, avg: { $avg: '$carRating.overall' }, count: { $sum: 1 } } }
  ]);
  await Car.findByIdAndUpdate(carId, {
    avgRating: result ? Math.round(result.avg * 10) / 10 : 0,
    ratingCount: result ? result.count : 0,
  });
}

// The same, for a driver. Hidden reviews drop out of the average exactly
// as they do for a vehicle, and a driver nobody has rated reads as 0 rather
// than as a missing field the pages then have to guard against.
//
// Read off the booking's own driverRating.driver rather than its current
// driver, so moving a booking to somebody else later cannot silently move
// a rating with it: the rating belongs to whoever actually drove.
async function recomputeDriverRating(driverId) {
  if (!driverId) return;
  const [result] = await Booking.aggregate([
    {
      $match: {
        'driverRating.driver': new mongoose.Types.ObjectId(driverId),
        'driverRating.rating': { $exists: true },
        'driverRating.hidden': { $ne: true },
      },
    },
    { $group: { _id: null, avg: { $avg: '$driverRating.rating' }, count: { $sum: 1 } } },
  ]);
  await Driver.findByIdAndUpdate(driverId, {
    avgRating: result ? Math.round(result.avg * 10) / 10 : 0,
    ratingCount: result ? result.count : 0,
  });
}

// Bookings whose dates have gone by with nobody ever collecting the
// vehicle.
//
// Runs BEFORE the completion sweep below, and that order is the whole
// point: left to itself, that sweep sees a booking past its dates with no
// return recorded, decides the trip ran its course, invents a collection
// time and marks it completed. A customer who never came was then asked to
// rate the journey, the owner was credited for it, and it counted as
// money earned.
//
// See utils/noShow.js for why this waits for the dates to run out rather
// than firing when the counter's own window shuts.
async function autoNoShowAbandonedBookings() {
  const startOfToday = phDayStart(new Date());

  // The same shape the counter writes: cancelled, refund refused, nothing
  // returned. It is the booking terms' answer, not a new one.
  const abandoned = await Booking.find({ status: 'confirmed', endDate: { $lt: startOfToday } })
    .populate('car', 'brand model');

  for (const booking of abandoned) {
    if (!isAbandoned(booking, startOfToday)) continue;

    booking.status = 'cancelled';
    booking.refundStatus = 'declined';
    booking.refundReason = NO_SHOW_REASON;
    booking.refundAmount = 0;
    await booking.save();

    await notifyUser(
      booking.user,
      'Booking marked as a no-show',
      'Your booking was cancelled because the vehicle was never picked up. The amount you paid has been '
      + 'forfeited as a no-show fee, per our booking terms.',
      '/my-bookings',
      // Their money is gone. A line in a notification bell they may never
      // open is not enough notice of that.
      { email: true },
    );

    // And somebody here is told, because this one was decided by a clock
    // rather than by a person. If it was wrong — the keys were handed over
    // and nobody wrote it down — this is the only chance anyone gets to
    // notice.
    await notifyAdmins(
      'Booking closed as a no-show',
      `${booking.car ? `${booking.car.brand} ${booking.car.model}` : 'A vehicle'} was never collected and its `
      + 'dates have passed, so the booking was closed as a no-show and the payment forfeited. '
      + 'If the vehicle did go out, this needs putting right by hand.',
      '/admin/manage-bookings',
    );
  }
}

// A confirmed booking is auto-completed the day after its return date, so
// clients can rate their trip and consignors get credited without an admin
// having to remember to click "Mark as Returned". Early returns still go
// through the manual admin action.
async function autoCompleteExpiredBookings() {
  // Measured against the start of today in Legazpi, not in UTC — with real
  // return times a UTC boundary would complete a morning return eight hours
  // after the client handed the keys back, on the same day.
  const startOfToday = phDayStart(new Date());

  const expired = await Booking.find({ status: 'confirmed', endDate: { $lt: startOfToday } });
  for (const booking of expired) {
    // The vehicle went out and nobody has recorded it coming back, so the
    // trip is not over — it is late. Completing it here would ask the
    // client to rate a journey they are still on, credit the consignor for
    // a rental that hasn't ended, and put the dates back on sale while the
    // car is in somebody's garage. It stays confirmed and overdue until
    // somebody marks it returned. See utils/overdueReturns.js.
    if (isOverdue(booking)) continue;

    booking.status = 'completed';
    // A trip that ran to its return date was collected, whether or not the
    // counter pressed the button. Stamped with the pickup time, since that
    // is when it happened.
    if (!booking.collectedAt) booking.collectedAt = booking.startDate;
    // And it came back when it was due, which is the only thing anybody can
    // conclude from nothing having been said about it.
    if (!booking.returnedAt) booking.returnedAt = booking.endDate;
    await booking.save();
    await notifyUser(booking.user, 'Vehicle returned', 'Your vehicle return has been recorded. You can now rate your experience.', '/my-bookings/rate');
  }
}

async function recomputeClientRating(userId) {
  const [result] = await Booking.aggregate([
    { $match: { user: new mongoose.Types.ObjectId(userId), 'clientRating.rating': { $exists: true } } },
    { $group: { _id: null, avg: { $avg: '$clientRating.rating' }, count: { $sum: 1 } } }
  ]);
  await User.findByIdAndUpdate(userId, {
    avgRating: result ? Math.round(result.avg * 10) / 10 : 0,
    ratingCount: result ? result.count : 0,
  });
}

// Date-range overlap check: does `car` already have a booking in one of
// Is this vehicle free for [start, end)? Returns whatever is in the way, or
// null, with `kind` saying whether it's another booking or a blocked range —
// the two mean different things to a client.
//
// Only CONFIRMED bookings are treated as a hard block for other clients: a
// pending request never blocks anyone else's, it just risks losing the race
// when one of them gets confirmed (see the offer-or-refund logic below,
// which is the actual arbiter). Blocked ranges count only once approved — a
// consignor's request has no effect until an admin signs off.
//
// The real work lives in utils/availability.js, which also adds each
// booking's turnaround and repairs the eight-hour drift on anything saved
// before pickup times existed.
async function findConflict(carId, start, end, statuses = ['confirmed'], excludeBookingId) {
  const { spans } = await busySpans(carId, { statuses, excludeBookingId });
  return firstConflict({ start: new Date(start), end: new Date(end) }, spans);
}

// Create booking
router.post('/', protect, async (req, res) => {
    try {
    const { carId, startDate, endDate, bookingType, pickupPlace, returnPlace } = req.body;

    const currentUser = await User.findById(req.user.id);
    if (currentUser?.isBlocked) {
      return res.status(403).json({ message: 'Your account has been blocked from making bookings. Please contact support.' });
    }

    // Somebody still holding a vehicle past its return time does not get
    // handed a second one. Being late is not the point — the point is that
    // the first car is not back, so returning it clears this immediately
    // and nothing has to be lifted by hand.
    //
    // Narrowed by query and then decided by isOverdue, rather than spelling
    // the rule out twice: the panel, the chase and this must agree on who
    // is overdue, and two descriptions of one rule have drifted here before.
    const outstanding = await Booking.find({
      user: req.user.id, status: 'confirmed', collectedAt: { $ne: null }, returnedAt: null,
    }).populate('car', 'brand model');
    const stillOut = outstanding.find((b) => isOverdue(b));
    if (stillOut) {
      const late = daysOverdue(stillOut);
      const which = stillOut.car ? `${stillOut.car.brand} ${stillOut.car.model}` : 'A vehicle';
      return res.status(400).json({
        message: `${which} from your earlier booking is ${late} day${late === 1 ? '' : 's'} overdue and has not been returned yet. `
          + 'Please return it first, and you can book again straight away. '
          + 'If you need the vehicle for longer, use Keep It Longer on that booking instead.',
      });
    }

    // The city comes with it. Delivery is measured from this vehicle's own
    // pin and the tax is this city's, so the quote cannot be worked out
    // without it — see utils/locations.js.
    const car = await Car.findById(carId).populate('location');
    if (!car) return res.status(404).json({ message: 'Car not found' });

    if (!car.isAvailable) {
      return res.status(400).json({ message: 'This vehicle is not currently listed for booking.' });
    }

    const requestedType = bookingType || 'with-driver';
    const supportedTypes = car.availableBookingTypes?.length ? car.availableBookingTypes : ['self-drive', 'with-driver'];
    if (!supportedTypes.includes(requestedType)) {
      return res.status(400).json({ message: `This vehicle does not offer ${requestedType === 'self-drive' ? 'self-drive' : 'with-driver'} bookings.` });
    }

    // A pickup hour makes these real moments in Legazpi rather than the old
    // date-only form. It's optional so a browser still running the previous
    // build keeps working exactly as it did — those bookings simply carry no
    // time, and hasPickupTime records which kind this is.
    const pickupHour = Number(req.body.pickupHour);
    const hasPickupTime = isTradingHour(pickupHour);
    if (req.body.pickupHour !== undefined && req.body.pickupHour !== null && !hasPickupTime) {
      return res.status(400).json({ message: 'Please choose a pickup time between 7:00 AM and 8:00 PM.' });
    }

    const requestedStart = hasPickupTime ? instantFrom(startDate, pickupHour) : new Date(startDate);
    const requestedEnd = hasPickupTime ? instantFrom(endDate, pickupHour) : new Date(endDate);
    // What the vehicle is actually occupied for. A date-only booking means
    // whole calendar days in Legazpi, not UTC midnights.
    const requestedSpan = hasPickupTime
      ? { start: requestedStart, end: requestedEnd }
      : dayAlignedSpan(requestedStart, requestedEnd);

    // Only enforced on bookings that carry a time — a date-only one has no
    // hour to compare, and "today" has always been bookable.
    if (hasPickupTime && requestedStart <= new Date()) {
      return res.status(400).json({ message: 'That pickup time has already passed. Please choose another.' });
    }

    // Don't let the same client double-submit for dates they've already
    // requested/booked on this car.
    const ownExisting = await Booking.findOne({
      user: req.user.id, car: carId, status: { $in: ['pending', 'confirmed'] },
      startDate: { $lt: requestedEnd }, endDate: { $gt: requestedStart },
    });
    if (ownExisting) {
      return res.status(400).json({ message: 'You already have an active booking request for this car during these dates.' });
    }

    // Only a CONFIRMED booking actually blocks the dates for everyone else —
    // pending requests from other clients don't, so multiple people can
    // request the same dates and the first one an admin confirms wins (the
    // others get auto-refunded, see PUT /:id below).
    // The vehicle's own papers have to outlast the trip, the same way the
    // driver's licence does. It is the renter who gets stopped holding a CR
    // that ran out while they had the car.
    const registration = registrationProblem(car, { endDate: requestedEnd });
    if (registration) {
      return res.status(400).json({ message: registrationMessage(registration) });
    }

    const conflict = await findConflict(carId, requestedSpan.start, requestedSpan.end);
    if (conflict) {
      return res.status(400).json({
        reason: 'taken',
        message: conflict.kind === 'block'
          ? 'This vehicle is not available during the selected dates. Please choose different dates.'
          : conflict.kind === 'overdue'
            ? 'This vehicle has not been returned by its current renter yet, so we cannot promise it for that time. Please choose a later slot or another vehicle.'
            : 'This vehicle is already booked around the selected dates and times. Please choose another slot.',
      });
    }


    // Self-drive additionally requires a driver's licence that lasts as long
    // as the booking does — with-driver bookings don't ask, since the renter
    // isn't the one driving.
    //
    // It used to ask only whether the licence was valid today, which let
    // somebody book a trip their licence expires halfway through and only
    // discover it at the counter, where nothing can be done about it.
    const licence = licenceProblem(currentUser, { bookingType, endDate: requestedEnd });
    if (licence) {
      return res.status(400).json({ reason: 'licence', message: licenceMessage(licence) });
    }

    // Twenty-one to drive one yourself, measured on the day of pickup
    // rather than today — somebody who turns twenty-one before the trip
    // starts is entitled to take it. With one of our drivers, the renter's
    // age is not a driving question and is not asked.
    const tooYoung = selfDriveAgeProblem({
      birthDate: currentUser?.birthDate,
      bookingType,
      startDate: requestedStart,
    });
    if (tooYoung) {
      return res.status(400).json({ reason: 'age', message: tooYoung });
    }

    const start = requestedStart;
    const end = requestedEnd;
    // Unchanged by the hour: the return is always the same time as the
    // pickup, so a day is always exactly a day.
    const totalDays = daysBetween(start, end);

    // Price and amount due are computed server-side from the car's real
    // price, never trusted from the client — otherwise a tampered request
    // could set amountPaid to whatever it wants and still get a "paid"
    // booking by card for a fraction of the real cost.
    // Any discount is applied here too, so a tampered request can't claim
    // one it doesn't qualify for. What comes back is copied onto the
    // booking rather than read back off the car later — the car's promo
    // and the discount rules can be edited or cleared at any time, this
    // receipt can't change.
    // Long-rental rules are read fresh at booking time, so an "all vehicles"
    // rule also covers cars added after it was created.
    //
    // Delivery is quoted from the coordinates alone. Anything else the
    // browser sent about a place — a distance, a fee — is ignored: those are
    // the two numbers worth tampering with, and a quote the client supplies
    // is not a quote, it is a request to be charged less.
    const longRentalRules = await LongRentalDiscount.find({ active: true }).lean();
    const settings = await Settings.current();
    const pickupPoint = isPoint(pickupPlace) ? { lat: pickupPlace.lat, lng: pickupPlace.lng } : null;
    const returnPoint = isPoint(returnPlace) ? { lat: returnPlace.lat, lng: returnPlace.lng } : null;
    // Always in full. The choice is gone from the form and is not taken
    // on trust from a request either: a booking that asked to pay a fifth
    // would otherwise be confirmed having paid a fifth.
    const validPaymentType = 'full';

    // One ladder, shared verbatim with the booking form, so the figure the
    // customer agreed to is the figure they are charged: the discount comes
    // off the rental, the drives out are added after, and the deposit is a
    // fifth of the result. See utils/bookingQuote.js.
    // Whether they took the damage waiver. Read as a strict boolean, so
    // anything the browser sends that is not exactly true or false counts
    // as no answer rather than quietly as a decline — somebody who was
    // never properly asked must not end up recorded as having refused.
    const waiverAnswer = req.body.damageWaiver === true ? true
      : req.body.damageWaiver === false ? false : null;
    // The only waiver refusal there is: no answer, where the question was
    // put. Saying no is a valid choice and never blocks a booking.
    const waiverMissing = waiverProblem({
      bookingType: bookingType || 'with-driver',
      accepted: waiverAnswer,
      settings,
    });
    if (waiverMissing) {
      return res.status(400).json({ reason: 'damageWaiver', message: waiverMissing });
    }

    const {
      subtotal, discountAmount, promoLabel, delivery: quote,
      totalPrice: computedTotalPrice, amountToPay: computedAmountPaid,
      waiver, tax, taxableAmount, youngDriverFee: computedYoungDriverFee,
    } = quoteBooking({
      car, start, end, days: totalDays, pickupPoint, returnPoint,
      settings, longRentalRules,
      // The surcharge and the refusal both turn on who is driving and how
      // old they are on the day — never on who is logged in today.
      bookingType: bookingType || 'with-driver',
      driverBirthDate: currentUser?.birthDate || null,
      damageWaiver: waiverAnswer,
      location: car.location || null,
    });
    if (!quote.ok) {
      // Named from the vehicle's own city: telling somebody renting a
      // Flagstaff car that we go 25 miles from Phoenix is both wrong and
      // baffling.
      return res.status(400).json({
        reason: 'range',
        message: deliveryRefusal(quote.reason, settings, locationPoint(car.location)),
      });
    }

    // A label is the client's own words for where they are; it is shown
    // back to them and to whoever drives out there, so it is trimmed and
    // capped rather than trusted at whatever length it arrived.
    const place = (sent, point, leg) => ({
      label: String(sent?.label || '').trim().slice(0, 120),
      lat: point ? point.lat : null,
      lng: point ? point.lng : null,
      distance: leg.distance,
      fee: leg.fee,
    });

    // Who is driving, if the customer picked somebody.
    //
    // Optional on purpose: they may have left it to us, or nobody may have
    // been free. What is NOT allowed is naming a driver who cannot do it —
    // the list they chose from could be minutes out of date.
    //
    // Only checked for a with-driver booking. A self-drive one carrying a
    // driver id is a confused request, and the id is simply dropped.
    let driverId = null;
    if ((bookingType || 'with-driver') === 'with-driver' && req.body.driver) {
      const chosen = await Driver.findById(req.body.driver);
      if (!chosen) return res.status(400).json({ message: 'That driver is no longer on our list. Please choose another, or leave it to us.' });
      const problem = driverChoiceProblem(chosen, requestedSpan, (await driverBusy()).get(String(chosen._id)) || []);
      if (problem) return res.status(400).json({ message: `${problem} Please choose another, or leave it to us.` });
      driverId = chosen._id;
    }

    const booking = await Booking.create({
      user: req.user.id,
      car: carId,
      driver: driverId,
      startDate: start,
      endDate: end,
      hasPickupTime,
      totalDays,
      totalPrice: computedTotalPrice,
      subtotal,
      discountAmount,
      promoLabel,
      amountPaid: computedAmountPaid,
      // The terms this rental is divided on, fixed now. Settings can move
      // afterwards; this booking's split cannot. See utils/revenueShare.js.
      ownerShare: {
        percent: revenueShareSettings(settings).ownerPercent,
        agreedAt: new Date(),
      },
      paymentType: validPaymentType,
      bookingType: bookingType || 'with-driver',
      pickupPlace: place(pickupPlace, pickupPoint, quote.pickup),
      returnPlace: place(returnPlace, returnPoint, quote.return),
      deliveryFee: quote.fee,
      // Where it went out from, with the name beside the id so a receipt
      // still reads correctly after the city is renamed or closed.
      location: car.location?._id || null,
      locationName: car.location?.name || '',
      youngDriverFee: computedYoungDriverFee,
      // The rates this receipt was worked out at, fixed now. Settings can
      // move afterwards; this booking's tax cannot.
      tax: {
        salesPercent: tax.salesPercent,
        surchargePercent: tax.surchargePercent,
        airportPercent: tax.airportPercent,
        taxableAmount,
        total: tax.total,
      },
      // The decision, with what they were told it cost and when they said
      // it. Recorded whichever way they answered — a decline is the half
      // that gets argued about later. Null stays null where the question
      // was never put.
      damageWaiver: {
        accepted: waiver.offered ? waiver.accepted : null,
        perDay: waiver.perDay,
        days: waiver.days,
        amount: waiver.amount,
        decidedAt: waiver.offered ? new Date() : null,
      },
      // Every booking made here is on its way to the card checkout: the
      // rental is paid in full when it is booked, and there is no other
      // way to make one. The browser used to say which method, which was
      // a leftover from the Philippine deployment — it still sent 'gcash',
      // nothing matched 'card', and so every new booking was written down
      // as 'offline', meaning money already in hand. The checkout request
      // that follows a second later corrected it, and if that request
      // failed the booking sat there looking paid.
      payment: 'awaiting_payment',
    });

    // Admin isn't notified yet here — Manage Bookings only shows paid
    // bookings, so pinging admin about one that might never even get paid
    // for would just point them at something they can't find. The
    // notification fires once payment actually succeeds instead — see
    // reconcileBookingPayment in routes/payments.js.

    res.status(201).json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// Admin naming the driver, or changing one.
//
// This is how "leave it to us" is actually honoured, and how a driver who
// falls sick is replaced. Sending no driver clears it, which is a real
// thing to want: better an empty slot the office can see than a name that
// is no longer true.
router.put('/:id/driver', protect, adminOnly, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.bookingType !== 'with-driver') {
      return res.status(400).json({ message: 'This is a self-drive booking, so it does not need a driver.' });
    }
    if (!['pending', 'confirmed'].includes(booking.status)) {
      return res.status(400).json({ message: 'This booking is finished, so its driver cannot be changed.' });
    }

    if (!req.body.driver) {
      booking.driver = null;
      await booking.save();
      return res.json(await booking.populate('driver', 'name phone image avgRating ratingCount'));
    }

    const chosen = await Driver.findById(req.body.driver);
    if (!chosen) return res.status(404).json({ message: 'Driver not found' });
    // Their own current trip is left out, so saving a booking without
    // changing its driver is never refused on the grounds of itself.
    const busy = (await driverBusy(booking._id)).get(String(chosen._id)) || [];
    const problem = driverChoiceProblem(chosen, bookingSpan(booking), busy);
    if (problem) return res.status(400).json({ message: problem });

    const changed = String(booking.driver || '') !== String(chosen._id);
    booking.driver = chosen._id;
    await booking.save();

    // Only once the booking is actually on. Telling somebody who is driving
    // them before we have accepted their booking is telling them something
    // that may not happen.
    if (changed && booking.status === 'confirmed') {
      await notifyUser(
        booking.user,
        'Your driver',
        `${chosen.name} will be driving for your booking. You can see the details in My Bookings.`,
        '/my-bookings',
        { email: true },
      );
    }

    res.json(await booking.populate('driver', 'name phone image avgRating ratingCount'));
  } catch (err) {
    fail(res, err);
  }
});

// Get logged-in user's bookings
// Housekeeping that only sends notices — nobody's screen is waiting on it.
//
// Six sweeps used to run, awaited, before an admin's booking list could
// return a single row. Two of them change what the list SHOWS, so those
// still run first. The rest only decide whether somebody gets an email or a
// bell, and making an admin watch that happen bought nothing: the notices go
// out either way, moments later.
//
// Deliberately not awaited, and each one catches its own failure. A sweep
// that throws must not take down the request that happened to trigger it —
// that was already true when they were awaited, and it stays true now that
// nothing is listening for the result.
function sweepInBackground(...jobs) {
  for (const job of jobs) {
    Promise.resolve()
      .then(job)
      .catch((err) => console.error('Background sweep failed:', err.message));
  }
}

router.get('/my', protect, async (req, res) => {
  try {
    await autoNoShowAbandonedBookings();
    await autoCompleteExpiredBookings();
    await expireAdjustOffers();
    // Scoped to this client, so somebody who is late — or about to be —
    // hears about it when they open the app rather than whenever an admin
    // next loads a page. Still true when it runs a moment after the reply.
    sweepInBackground(
      () => notifyUpcomingReturns({ userId: req.user.id }),
      () => notifyOverdueReturns({ userId: req.user.id }),
      remindStalePendingBookings,
    );
    // Named fields rather than everything-except-the-plate: the plate stays
    // out either way, and a client's list does not need each vehicle's
    // description, blocked dates, papers or GPS position shipped with it.
    const bookings = await Booking.find({ user: req.user.id })
      .populate('car', 'brand model year category image pricePerDay')
      // Name and face. A client is told who is driving them and shown who
      // to look for; the mobile number is the office's, not theirs. See
      // utils/drivers.js.
      .populate('driver', 'name image avgRating ratingCount')
      .sort({ createdAt: -1 });
    res.json(hideClientRatings(byUrgency(bookings, { role: 'client' })));
  } catch (err) {
    fail(res, err);
  }
});

// Get all bookings (admin)
router.get('/all', protect, adminOnly, async (req, res) => {
  try {
    // These two change what the list is about to show — a trip that ended
    // yesterday should already read as completed, and an offer that ran out
    // should already be settled — so they are worth waiting for.
    await autoNoShowAbandonedBookings();
    await autoCompleteExpiredBookings();
    await expireAdjustOffers();
    // These only decide who gets told what. See sweepInBackground above.
    sweepInBackground(
      notifyUpcomingReturns,
      notifyOverdueReturns,
      // Only from the admin list: this one wants admin to see it, and it
      // should not depend on a client happening to open the app.
      warnOfCollidingBookings,
      remindStalePendingBookings,
    );
    const bookings = await Booking.find()
      // Only the fields these lists actually draw. A full populate shipped
      // each vehicle's description, blocked dates, papers, promo and GPS
      // position with every booking that mentions it — 664 KB to render a
      // name, a photo and a plate.
      // The papers travel with the admin list so the Pickup Desk can say
      // "this one can't go out" before anybody starts the handover. BOTH
      // papers: the insurance expiry was added to the rules without being
      // added here, so a lapsed policy was checked against a field that
      // never arrived and the handover guard let the vehicle out.
      .populate('car', 'brand model year category image plateNumber pricePerDay owner registrationExpiry insuranceExpiry offRoad')
      .populate('user', 'name email image avgRating ratingCount licenseExpiry')
      // The number too: this is the list somebody works from when a driver
      // has to be rung on the morning of a pickup.
      .populate('driver', 'name phone image active avgRating ratingCount')
      .sort({ createdAt: -1 });
    res.json(byUrgency(bookings, { role: 'admin' }));
  } catch (err) {
    fail(res, err);
  }
});

// Which vehicles are out and have not come back.
//
// For Manage Vehicles, which until now had no idea: it loads /cars, and a
// car document knows nothing about bookings, so a vehicle sitting in
// somebody's garage three days past its return looked exactly like one
// parked in the yard ready to go.
//
// Deliberately not /all. That list carries every booking ever made with the
// client, vehicle and driver populated, to answer a question about four or
// five rows. This query is the overdue rule itself — confirmed, collected,
// not returned, past its end — and returns one small row per vehicle.
router.get('/overdue-vehicles', protect, adminOnly, async (req, res) => {
  try {
    const now = new Date();
    const late = await Booking.find({
      status: 'confirmed',
      collectedAt: { $ne: null },
      returnedAt: null,
      endDate: { $lt: now },
    })
      .select('car user endDate collectedAt status returnedAt lateFee')
      .populate('user', 'name')
      .lean();

    res.json(
      // isOverdue again rather than trusting the query: the query is an
      // index-friendly approximation of it and the rule lives in one file.
      late
        .filter((b) => isOverdue(b, now) && b.car)
        // No count of its own. How late a vehicle IS and what its client
        // OWES are two different sentences — see lateness.js — and only the
        // second is whole days rounded up. Saying "1 day overdue" of a
        // vehicle three hours past its time sends somebody chasing a client
        // who is on their way. The page says it in the same words as
        // Manage Bookings, off the same two numbers.
        .map((b) => ({
          car: String(b.car),
          booking: String(b._id),
          endDate: b.endDate,
          chargedDays: b.lateFee?.days || 0,
          clientName: b.user?.name || null,
        })),
    );
  } catch (err) {
    fail(res, err);
  }
});

// Get booking history for cars owned by the logged-in consignor (read-only —
// consignors can track bookings but cannot approve/decline them)
router.get('/owner', protect, consignorOnly, async (req, res) => {
  try {
    await autoNoShowAbandonedBookings();
    await autoCompleteExpiredBookings();
    await remindStalePendingBookings();
    await expireAdjustOffers();
    const cars = await Car.find({ owner: req.user.id }).select('_id');
    const carIds = cars.map((c) => c._id);
    const bookings = await Booking.find({ car: { $in: carIds } })
      // Only the fields these lists actually draw. A full populate shipped
      // each vehicle's description, blocked dates, papers, promo and GPS
      // position with every booking that mentions it — 664 KB to render a
      // name, a photo and a plate.
      .populate('car', 'brand model year category image plateNumber pricePerDay owner')
      .populate('user', 'name')
      .populate('driver', 'name image avgRating ratingCount')
      .sort({ createdAt: -1 });
    // The owner reads this the way admin does: what needs attention on their
    // vehicles first, finished rentals last. Not the office's rating of the
    // renter, though — that is written for admin, about somebody who is a
    // client of ours rather than of theirs.
    res.json(hideClientRatings(byUrgency(bookings, { role: 'admin' })));
  } catch (err) {
    fail(res, err);
  }
});

// Update booking status (admin)
router.put('/:id', protect, adminOnly, async (req, res) => {
  try {
    const { status } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    const previousStatus = booking.status;

    // Only forward transitions are allowed here — reverting a booking (e.g.
    // sending 'pending' for an already-confirmed one) would skip the
    // payment/overlap guards below that only run on the way INTO a status,
    // not out of it. completed/cancelled are terminal.
    const ALLOWED_TRANSITIONS = {
      pending: ['confirmed', 'cancelled'],
      confirmed: ['cancelled', 'completed'],
    };
    if (status !== previousStatus && !(ALLOWED_TRANSITIONS[previousStatus] || []).includes(status)) {
      return res.status(400).json({ message: `This booking's status cannot be changed from ${previousStatus} to ${status}.` });
    }

    if (status === 'confirmed' && previousStatus !== 'confirmed') {
      if (booking.payment !== 'paid') {
        return res.status(400).json({ message: 'This booking cannot be confirmed until the card payment is completed.' });
      }
      // The client is mid-decision between new dates and a refund, so these
      // dates aren't theirs to be confirmed on any more.
      if (booking.adjustOffer?.status === 'open') {
        return res.status(400).json({ message: 'This client is choosing between new dates and a refund. You can confirm it once they have answered.' });
      }

      const car = await Car.findById(booking.car);
      if (!car) return res.status(404).json({ message: 'Car not found' });

      // A request made while the papers were still good can reach this
      // point after they have run out. Refused rather than cancelled: the
      // dates may be fine once the CR is renewed, and admin is standing
      // right here and can renew the date in Manage Cars.
      const registration = registrationProblem(car, { endDate: bookingSpan(booking).end });
      if (registration) {
        return res.status(400).json({
          message: registration.kind === 'expired'
            ? "This vehicle's registration has expired, so it cannot be sent out. Renew the expiry date in Manage Cars, or move this booking to another vehicle."
            : `This vehicle's registration runs out on ${new Date(registration.expiry).toLocaleDateString()}, before this booking ends. Renew the expiry date in Manage Cars, or move this booking to another vehicle.`,
        });
      }

      // Re-check for a conflicting CONFIRMED booking right before committing —
      // this is the actual guard against double-booking now that availability
      // is per-date-range instead of one blanket flag on the car.
      // Catches an admin-blocked range as well as another reservation — the
      // admin may have blocked this range after the client's request came in.
      // The driver the customer asked for may have been given to somebody
      // else since. Refused rather than cancelled: the vehicle and the dates
      // are fine, only the person is not, and admin is standing right here
      // and can pick another or clear the choice. Cancelling and refunding a
      // perfectly good booking over a driver would be wildly out of
      // proportion — which is why this sits above the conflict check below
      // rather than being folded into it.
      if (booking.driver) {
        const chosen = await Driver.findById(booking.driver);
        const trips = (await driverBusy(booking._id)).get(String(booking.driver)) || [];
        if (!chosen) {
          return res.status(400).json({ message: 'The driver on this booking is no longer on the list. Assign another, or clear the driver, then accept it.' });
        }
        const problem = driverChoiceProblem(chosen, bookingSpan(booking), trips);
        if (problem) {
          return res.status(400).json({ message: `${problem} Assign another driver, or clear the driver, then accept it.` });
        }
      }

      const conflict = await findConflict(booking.car, bookingSpan(booking).start, bookingSpan(booking).end, ['confirmed'], booking._id);
      const blockedRange = conflict?.kind === 'block';

      if (conflict) {
        // Another booking already claimed overlapping dates, or the admin
        // blocked them. Don't allow this one to be confirmed too — send it
        // straight to an approved refund instead. This is the platform's
        // fault, not the client's choice to cancel, so it's always a full
        // refund regardless of pickup timing. The vehicle genuinely isn't
        // available either way, so this cancels regardless of whether the
        // real card refund below succeeds — a failure there just gets
        // flagged for admin to handle manually.
        booking.status = 'cancelled';
        // Only money actually taken comes back. A booking still awaiting
        // its card payment has had nothing taken, however much amountPaid
        // says — and promising a refund of it left the renter waiting for
        // money that was never going to arrive.
        const givingBack = collectedFrom(booking);
        const why = blockedRange
          ? 'this vehicle is blocked for these dates.'
          : 'this vehicle was already booked for overlapping dates by another confirmed reservation.';
        booking.refundStatus = givingBack > 0 ? 'approved' : 'none';
        booking.refundAmount = givingBack;
        booking.refundReason = givingBack > 0
          ? `Automatically refunded: ${why}`
          : `Automatically cancelled: ${why}`;
        if (booking.payment === 'awaiting_payment') booking.payment = 'offline';
        if (givingBack > 0) {
          try {
            await refundBookingPayment(booking);
          } catch (err) {
            console.error('Auto-refund failed for booking', booking._id.toString(), err.message);
            await notifyAdmins('Manual refund needed', `Automatic card refund failed for a cancelled booking — please refund ${money(givingBack)} manually.`, '/admin/manage-bookings');
          }
        }
        await booking.save();

        const cause = blockedRange
          ? 'the vehicle is blocked for those dates'
          : 'the vehicle was already booked for those dates';
        const clientMessage = givingBack > 0
          ? `Your booking request could not be confirmed because ${cause}. It has been cancelled and automatically approved for a refund.`
          : `Your booking request could not be confirmed because ${cause}. It has been cancelled, and nothing was charged.`;
        // Money moving the other way, on a booking they thought they had —
        // or, when none was taken, the plain fact that it is off.
        await notifyUser(
          booking.user,
          givingBack > 0 ? 'Booking cancelled and refunded' : 'Booking cancelled',
          clientMessage,
          '/my-bookings',
          { email: true },
        );

        return res.json({
          ...booking.toObject(),
          autoRefunded: true,
          message: blockedRange
            ? 'This vehicle is blocked for some of the selected dates. The request has been cancelled and automatically approved for refund.'
            : 'This vehicle was already booked for overlapping dates by another client. The request has been cancelled and automatically approved for refund.'
        });
      }

      booking.status = status;
      await booking.save();

      // Any other PENDING request for this car that overlaps these same dates
      // has lost the race — auto-cancel and refund it in full (platform's
      // fault, not the client's). Pending requests for non-overlapping dates
      // are untouched. Looped (not a bulk updateMany) so each one's real
      // card charge can actually be reversed through Stripe.
      const overlappingPending = await Booking.find({
        car: booking.car, _id: { $ne: booking._id }, status: 'pending',
        startDate: { $lt: booking.endDate }, endDate: { $gt: booking.startDate },
      });
      for (const pending of overlappingPending) {
        // Losing the race no longer means being cancelled outright. Each
        // client is offered the nearest dates we can actually honour,
        // against a full refund, and has until the offer's deadline to
        // choose — see utils/adjustOffer.js. Falling through to the old
        // cancel-and-refund below only happens when there is genuinely
        // nothing to offer: too close to pickup, or nothing free nearby.
        if (await openAdjustOffer(pending, { reason: 'booking_conflict' })) continue;

        pending.status = 'cancelled';
        // Same rule as above: give back what was taken, which for a
        // booking still awaiting its card payment is nothing.
        const givingBack = collectedFrom(pending);
        pending.refundStatus = givingBack > 0 ? 'approved' : 'none';
        pending.refundAmount = givingBack;
        pending.refundReason = givingBack > 0
          ? 'Automatically refunded: another booking for overlapping dates was confirmed first.'
          : 'Automatically cancelled: another booking for overlapping dates was confirmed first.';
        if (pending.payment === 'awaiting_payment') pending.payment = 'offline';
        if (givingBack > 0) {
          try {
            await refundBookingPayment(pending);
          } catch (err) {
            console.error('Auto-refund failed for booking', pending._id.toString(), err.message);
            await notifyAdmins('Manual refund needed', `Automatic card refund failed for a cancelled booking — please refund ${money(givingBack)} manually.`, '/admin/manage-bookings');
          }
        }
        await pending.save();
      }

      const longDate = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
      const pickupStr = formatMoment(booking.startDate, booking.hasPickupTime, longDate);
      const returnStr = formatMoment(booking.endDate, booking.hasPickupTime, longDate);
      const pickupReminder = booking.bookingType === 'self-drive'
        ? "Bring a valid ID and your driver's license to pick up the vehicle."
        : 'Your driver will meet you at the pickup location.';
      // Emailed as well as shown in the bell: the client has been waiting
      // on this answer, and it carries the pickup time they need.
      await notifyUser(
        booking.user,
        'Booking confirmed',
        `Your ${car.brand} ${car.model} booking is confirmed. Pickup: ${pickupStr}. Return: ${returnStr}. ${pickupReminder}`,
        '/my-bookings',
        { email: true }
      );
      if (car.owner) {
        await notifyUser(car.owner, 'Vehicle booked', `Your vehicle ${car.brand} ${car.model} has a new confirmed booking.`, '/host');
      }

      // A with-driver booking that is now on, with nobody to drive it.
      //
      // Said rather than refused. Accepting is a promise about the vehicle
      // and the dates: the client has paid, the vehicle is free, and
      // turning them down over a staffing problem on our side would punish
      // them for something they cannot see or fix. But finding out now
      // beats finding out on the morning, when the only thing left to do
      // about it is apologise.
      //
      // Worked out after the save, so it is the real answer: who is left
      // once this booking is on the books.
      let driverWarning = '';
      if (booking.bookingType === 'with-driver' && !booking.driver) {
        const span = bookingSpan(booking);
        const [drivers, busy] = await Promise.all([Driver.find().lean(), driverBusy(booking._id)]);
        const free = drivers.filter(isWorking).filter((d) => driverFreeFor(span, busy.get(String(d._id)) || []));
        if (!free.length) {
          driverWarning = drivers.length
            ? 'This booking needs a driver and nobody is free for those dates. Free somebody up, or add a driver, before pickup day.'
            : 'This booking needs a driver and there are none on the list yet. Add one under Drivers before pickup day.';
        }
      }

      // Spread rather than attached to the document: this is something
      // about the save, not a field of the booking, and nothing should be
      // able to store it by accident.
      return res.json(driverWarning ? { ...booking.toObject(), driverWarning } : booking);
    }

    // Can't return a vehicle that hasn't even been picked up yet — this is
    // "Mark as Returned" for an early return, not a way to skip ahead.
    if (status === 'completed' && previousStatus !== 'completed') {
      if (new Date() < new Date(booking.startDate)) {
        return res.status(400).json({ message: 'This booking cannot be marked as returned before its pickup date.' });
      }
      // Returning a vehicle says it was collected, whether or not anybody
      // pressed the button at the counter. Backdated to the pickup time
      // rather than stamped now, because now is when it came back.
      if (!booking.collectedAt) booking.collectedAt = booking.startDate;
      // Somebody pressed the button, so this is the moment it came back.
      if (!booking.returnedAt) booking.returnedAt = new Date();

      // What being late costs, straight out of the terms they agreed to.
      // Worked out here rather than asked for, so it is the same figure for
      // everybody and nobody has to do it on paper at the counter.
      // What came back in the tank, and what putting it right cost. Both
      // optional: a booking closed without anybody reading the gauge simply
      // has no fuel record, which is honest.
      if (isFuelLevel(req.body.fuelAtReturn)) {
        booking.fuel.atReturn = Number(req.body.fuelAtReturn);
      }
      const charge = Number(req.body.fuelCharge);
      if (Number.isFinite(charge) && charge > 0) {
        booking.fuel.charge = Math.round(charge);
      }

      booking.condition.atReturn = {
        photos: photoUrls(req.body.returnPhotos),
        note: String(req.body.returnNote || '').slice(0, 500),
      };
      const damage = Number(req.body.damageCharge);
      if (Number.isFinite(damage) && damage > 0) {
        booking.condition.damageCharge = Math.round(damage);
      }

      const carForFee = await Car.findById(booking.car).select('pricePerDay').lean();
      booking.lateFee = lateFeeRecord(booking, carForFee?.pricePerDay);
    }

    // Cancelling used to just flip the status and notify — no refund record,
    // no money returned. A client whose booking admin cancelled simply lost
    // what they'd paid. The reason now decides the refund, and the whole
    // thing goes through one helper shared with the blocked-dates sweep.
    if (status === 'cancelled' && previousStatus !== 'cancelled') {
      const { cancelReason, cancelNote } = req.body;
      if (!CANCEL_REASONS.includes(cancelReason)) {
        return res.status(400).json({ message: 'Please say why this booking is being cancelled.' });
      }
      // They produced their documents and drove away, so whatever has gone
      // wrong since, it isn't that the terms weren't met. This reason keeps
      // back half their money, so it is refused here and not only hidden in
      // the dialog.
      const unavailable = reasonUnavailable(booking, cancelReason);
      if (unavailable) return res.status(400).json({ message: unavailable });
      // A repair bill, entered because no clause names a rate and a garage
      // charges what it charges. Stored where the return's damage charge
      // lives, so it is collected and settled the same way.
      const repair = Number(req.body.damageCharge);
      if (cancelReason === 'breakdown_client' && Number.isFinite(repair) && repair > 0) {
        booking.condition.damageCharge = Math.round(repair);
      }

      await cancelBookingWithRefund(booking, {
        reason: cancelReason,
        clientNote: cancelNote || '',
      });
      return res.json(booking);
    }

    recordActivity(booking, 'admin',
      status === 'confirmed' ? 'booking accepted'
        : status === 'completed' ? 'returned'
          : status);
    booking.status = status;
    await booking.save();
    if (status === 'completed' && previousStatus !== 'completed') {
      // A return is a record, not a demand. Every one of these charges is
      // found with the client standing at the counter — the gauge, the
      // damage, the days late — so a message about them tells somebody what
      // they were just told to their face. Worse, "please settle it" is
      // untrue the moment they pay on the spot and before anyone presses
      // Collect. The amounts and whether they are settled live on the
      // booking, where both sides can see them.
      //
      // Overdue is the opposite case and still chases daily: the client is
      // not there, they have our vehicle, and a message is the only way to
      // reach them. See utils/overdueReturns.js.
      await notifyUser(booking.user, 'Vehicle returned', 'Your vehicle return has been recorded. You can now rate your experience.', '/my-bookings/rate');

      // The owner hears about their own vehicle coming back marked. Facts
      // only @ what happened and what it looks like. What it was charged for
      // is left out until the revenue split is settled, because naming an
      // amount would answer a question nobody has decided yet.
      const carForOwner = await Car.findById(booking.car).select('brand model owner').lean();
      if (carForOwner?.owner && booking.condition?.damageCharge > 0) {
        await notifyUser(
          carForOwner.owner,
          'Damage recorded on your vehicle',
          `${carForOwner.brand} ${carForOwner.model} came back with damage recorded at return`
            + `${booking.condition.atReturn?.note ? `: ${booking.condition.atReturn.note}` : '.'} `
            + 'Photos from both ends of the rental are on the booking.',
          '/host',
          { email: true }
        );
      }
    }

    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// Admin records the remaining balance as collected in person at pickup
// (cash or card at the counter) — the only thing left owed on a downpayment booking. No
// new field needed: once amountPaid reaches totalPrice, there's nothing
// left to collect, so that alone is the "settled" signal everywhere else
// (Manage Bookings, My Bookings) already reads from.
router.put('/:id/collect-balance', protect, adminOnly, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    // Deliberately not gated on paymentType. A booking paid in full can
    // still end up owing something: accepting alternative dates that a
    // promo doesn't reach raises the total, and the difference falls due at
    // pickup like any other balance. Refusing it here left admin looking at
    // a "Mark Balance Received" button that could never work. Whether
    // anything is actually owed is the next check's job, and it answers it
    // for every booking the same way.
    if (booking.amountPaid >= booking.totalPrice) {
      return res.status(400).json({ message: 'There is no remaining balance on this booking.' });
    }

    const collected = booking.totalPrice - booking.amountPaid;
    booking.amountPaid = booking.totalPrice;
    await booking.save();

    await notifyUser(booking.user, 'Balance received', `We've recorded your remaining balance of ${money(collected)} as paid. Thanks!`, '/my-bookings');

    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// What this booking could be moved onto from today, and what each would do
// to the price. Read-only — nothing changes until admin says which.
router.get('/:id/vehicle-options', protect, adminOnly, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (!['pending', 'confirmed'].includes(booking.status)) {
      return res.status(400).json({ message: 'This booking is not running, so there is nothing to move.' });
    }
    res.json({ options: await vehiclesForSwap(booking) });
  } catch (err) {
    fail(res, err);
  }
});

// Moves a running booking onto another vehicle. The client keeps their
// dates; the days they already had stay charged at the rate they were sold
// at, and the rest are priced at the new vehicle's.
//
// The money is left as a balance or an overpayment rather than moved
// automatically. A swap like this is agreed on the phone with somebody at a
// roadside, and what they settle is theirs to record — not something this
// route should guess and put through Stripe.
router.put('/:id/move-vehicle', protect, adminOnly, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (!['pending', 'confirmed'].includes(booking.status)) {
      return res.status(400).json({ message: 'This booking is not running, so there is nothing to move.' });
    }

    const target = await Car.findById(req.body.carId);
    if (!target) return res.status(404).json({ message: 'That vehicle no longer exists.' });
    if (String(target._id) === String(booking.car)) {
      return res.status(400).json({ message: 'That is the vehicle this booking is already on.' });
    }
    if (target.offRoad?.since) {
      return res.status(400).json({ message: 'That vehicle is off the road.' });
    }
    const targetPapers = registrationProblem(target, { endDate: remainingSpan(booking).end });
    if (targetPapers) {
      return res.status(400).json({
        message: targetPapers.kind === 'expired'
          ? "That vehicle's registration has expired, so it cannot be sent out."
          : "That vehicle's registration runs out before this booking ends.",
      });
    }

    // Asked again here, not trusted from the list the screen was drawn with.
    const wanted = remainingSpan(booking);
    const { spans } = await busySpans(target._id, { excludeBookingId: booking._id });
    if (spans.some((b) => overlaps(wanted, b))) {
      return res.status(400).json({ message: 'That vehicle is not free for the rest of these dates.' });
    }

    const priced = repriceForSwap(booking, target.pricePerDay);
    const from = await Car.findById(booking.car).select('brand model').lean();

    booking.car = target._id;
    booking.totalPrice = priced.newTotal;
    recordActivity(booking, 'admin', `moved to ${target.brand} ${target.model}`);
    await booking.save();

    await notifyUser(
      booking.user,
      'Your booking has moved to another vehicle',
      `Your dates are unchanged. ${from ? `${from.brand} ${from.model}` : 'Your vehicle'} has been replaced with `
        + `${target.brand} ${target.model} for the rest of your trip`
        + (priced.difference === 0
          ? ', at no change to what you pay.'
          : priced.difference > 0
            ? `. The difference of ${money(priced.difference)} is payable to us.`
            : `. ${money(Math.abs(priced.difference))} is due back to you.`),
      '/my-bookings',
      { email: true }
    );

    res.json({ booking, priced });
  } catch (err) {
    fail(res, err);
  }
});

// Admin records the damage charge as settled.
// A refund the automatic payout could not send, paid back by hand.
//
// Approving a refund tries PayMongo immediately and writes the payout id
// on success. When that throws, the only trace was a notification — so a
// booking could sit saying "approved" while the client had nothing. This
// is how one gets closed once somebody has actually sent the money, and
// it is what takes it back out of the admin's Pending tab.
router.put('/:id/refund-by-hand', protect, adminOnly, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (!refundOwed(booking)) {
      // Covers all of: never approved, nothing owed, the automatic payout
      // did go through, and somebody already recorded this one.
      return res.status(400).json({ message: 'There is no unsent refund on this booking.' });
    }
    booking.refundSettledByHand = {
      at: new Date(),
      by: req.user._id,
      note: (req.body?.note || '').trim().slice(0, 500),
    };
    await booking.save();
    await notifyUser(
      booking.user,
      'Refund sent',
      `Your ${money(booking.refundAmount || 0)} refund has been sent.`,
      '/my-bookings',
      { email: true },
    );
    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

router.put('/:id/damage-charge/collected', protect, adminOnly, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (!(booking.condition?.damageCharge > 0)) {
      return res.status(400).json({ message: 'There is no damage charge on this booking.' });
    }
    if (booking.condition.damageCollectedAt) {
      return res.status(400).json({ message: 'This damage charge is already marked as settled.' });
    }
    booking.condition.damageCollectedAt = new Date();
    await booking.save();
    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// Admin records the refuelling charge as settled, the same way the late fee
// and the balance are — this only writes down that the money arrived.
router.put('/:id/fuel-charge/collected', protect, adminOnly, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (!(booking.fuel?.charge > 0)) {
      return res.status(400).json({ message: 'There is no refuelling charge on this booking.' });
    }
    if (booking.fuel.collectedAt) {
      return res.status(400).json({ message: 'This refuelling charge is already marked as settled.' });
    }
    booking.fuel.collectedAt = new Date();
    await booking.save();
    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// Admin records the late fee as settled. Cash or card at the counter, the
// same way the remaining balance is taken — this only writes down that it
// happened, so the debt stops showing against the booking.
router.put('/:id/late-fee/collected', protect, adminOnly, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (!(booking.lateFee?.amount > 0)) {
      return res.status(400).json({ message: 'There is no late fee on this booking.' });
    }
    if (booking.lateFee.collectedAt) {
      return res.status(400).json({ message: 'This late fee is already marked as settled.' });
    }
    booking.lateFee.collectedAt = new Date();
    await booking.save();
    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// Admin records that the vehicle has actually been handed over. This is the
// moment the counter checks the documents the terms ask for, so the two
// belong together — the dialog on the client lists them.
//
// Worth having as its own record rather than inferred from the clock: it is
// what separates a client running late from a client who never came, and
// those two have opposite consequences. One extends at before-pickup
// pricing; the other forfeits everything.
router.put('/:id/collect', protect, adminOnly, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (booking.status !== 'confirmed') {
      return res.status(400).json({ message: 'Only a confirmed booking can be marked as picked up.' });
    }
    if (booking.collectedAt) {
      return res.status(400).json({ message: 'This booking is already marked as picked up.' });
    }
    const earliest = new Date(new Date(booking.startDate).getTime() - EARLY_COLLECT_HOURS * 60 * 60 * 1000);
    if (new Date() < earliest) {
      return res.status(400).json({ message: `This booking can only be marked as picked up within ${EARLY_COLLECT_HOURS} hours of its pickup time.` });
    }

    // Every other door checks the vehicle's own papers — creating a
    // booking, confirming one, extending, moving it. This one did not, so
    // a booking confirmed while the registration was good could hand over
    // after it had lapsed. The guard belongs here most of all: this is the
    // moment the vehicle actually goes on the road.
    const vehicle = await Car.findById(booking.car);
    const blocked = handoverBlock(vehicle, { endDate: bookingSpan(booking).end });
    if (blocked) {
      return res.status(400).json({ message: handoverBlockMessage(blocked) });
    }

    // The reading the return is measured against. Refused rather than
    // guessed if it is missing or nonsense: half a comparison is worse than
    // none, because it looks like evidence.
    if (!isFuelLevel(req.body.fuelLevel)) {
      return res.status(400).json({ message: 'Please record the fuel level the vehicle is going out with.' });
    }

    booking.collectedAt = new Date();
    booking.fuel.atPickup = Number(req.body.fuelLevel);
    recordActivity(booking, 'admin', 'picked up');
    // Optional, unlike the gauge: a walkaround is worth having and worth
    // encouraging, but refusing to release a vehicle over a photo would be
    // a rule about paperwork rather than about the vehicle.
    booking.condition.atPickup = {
      photos: photoUrls(req.body.conditionPhotos),
      note: String(req.body.conditionNote || '').slice(0, 500),
    };
    await booking.save();
    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// Admin marks a confirmed booking as a no-show once its pickup date has
// passed — cancels it (freeing the car for other bookings, same as any
// other cancelled booking) and forfeits whatever the client already paid
// as a no-show fee instead of running it through the normal refund-request
// flow. Reuses refundStatus/refundReason/refundAmount to record that
// outcome rather than adding a dedicated field — a no-show is really just
// a cancellation with $0 refund and a specific reason.
// ── the hold at pickup ──────────────────────────────────────────────
//
// Three routes, one for each thing that can happen to a hold: it is placed
// when the keys go over, and it is either taken from or let go when they
// come back. What may come out of it is utils/securityHold.js, shared with
// the desk so both sides quote the same figures.

router.put('/:id/hold/place', protect, adminOnly, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('user', 'name');
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    const settings = await Settings.current();
    const problem = holdProblem(booking, settings);
    if (problem) return res.status(400).json({ message: problem });

    const amount = holdAmountFor(settings);
    if (amount <= 0) return res.status(400).json({ message: 'The hold amount is set to nothing, so there is nothing to place.' });

    let intent;
    try {
      intent = await placeHold({
        amount,
        customerId: booking.stripeCustomerId,
        paymentMethodId: booking.stripePaymentMethodId,
        description: `Security hold · booking ${booking._id}`,
        metadata: { bookingId: booking._id.toString() },
      });
    } catch (err) {
      // A declined card at the counter is not a server fault, and the
      // desk needs to be told in words it can repeat to the customer.
      booking.hold.status = 'failed';
      booking.hold.failureReason = err.message.slice(0, 300);
      await booking.save();
      return res.status(402).json({ message: `The hold was declined: ${err.message}` });
    }

    booking.hold.intentId = intent.id;
    booking.hold.amount = amount;
    booking.hold.status = 'authorized';
    booking.hold.authorizedAt = new Date();
    booking.hold.failureReason = '';
    await booking.save();

    await notifyUser(
      booking.user?._id || booking.user,
      'Hold placed on your card',
      `${money(amount)} is on hold for fuel and damage. It is not a charge, and it comes off when the vehicle is back.`,
      '/my-bookings',
    );

    res.json({
      hold: booking.hold,
      // Said at the moment it can still be acted on, rather than on the
      // day the vehicle comes back and the authorisation has lapsed.
      outlivesTrip: holdOutlivesTrip(booking),
    });
  } catch (err) {
    fail(res, err);
  }
});

router.put('/:id/hold/capture', protect, adminOnly, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('user', 'name');
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (holdState(booking) !== 'authorized') {
      return res.status(400).json({ message: 'There is no live hold on this booking.' });
    }

    const plan = captureFor(booking);
    if (plan.capture <= 0) {
      return res.status(400).json({ message: 'Nothing is owed on this booking, so there is nothing to take. Release the hold instead.' });
    }

    const result = await captureHold(booking.hold.intentId, plan.capture);
    booking.hold.status = 'captured';
    booking.hold.capturedAt = new Date();
    booking.hold.capturedAmount = result.captured || plan.capture;

    // The charges this paid are settled by it. Without this they would sit
    // outstanding and could be taken a second time by hand.
    const now = new Date();
    for (const line of plan.lines) {
      if (line.key === 'late') booking.lateFee.collectedAt = now;
      if (line.key === 'fuel') booking.fuel.collectedAt = now;
      if (line.key === 'damage') booking.condition.damageCollectedAt = now;
    }
    await booking.save();

    await notifyUser(
      booking.user?._id || booking.user,
      'Part of your hold was taken',
      `${money(booking.hold.capturedAmount)} was taken from the hold on your card for ${plan.lines.map((l) => l.label.toLowerCase()).join(' and ')}.`
        + (plan.releasing > 0 ? ` The remaining ${money(plan.releasing)} has been released.` : ''),
      '/my-bookings',
      { email: true },
    );

    res.json({ hold: booking.hold, plan });
  } catch (err) {
    fail(res, err);
  }
});

router.put('/:id/hold/release', protect, adminOnly, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id).populate('user', 'name');
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    const problem = releaseProblem(booking);
    if (problem) return res.status(400).json({ message: problem });

    await releaseHold(booking.hold.intentId);
    booking.hold.status = 'released';
    booking.hold.releasedAt = new Date();
    await booking.save();

    await notifyUser(
      booking.user?._id || booking.user,
      'Your hold has been released',
      `The ${money(booking.hold.amount)} hold on your card has been released. It can take a day or two to clear with your bank.`,
      '/my-bookings',
    );

    res.json({ hold: booking.hold });
  } catch (err) {
    fail(res, err);
  }
});

router.put('/:id/no-show', protect, adminOnly, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });

    if (booking.status !== 'confirmed') {
      return res.status(400).json({ message: 'Only a confirmed booking can be marked as a no-show.' });
    }
    if (new Date() < new Date(booking.startDate)) {
      return res.status(400).json({ message: "This booking can't be marked as a no-show before its pickup date." });
    }
    // A no-show means the vehicle was never collected, and it forfeits
    // everything the client paid. Somebody stood at the counter and recorded
    // the handover, so this is settled — it is one misclick from taking the
    // money of a client who is out on the road right now.
    if (booking.collectedAt) {
      return res.status(400).json({ message: 'This booking was marked as picked up, so the vehicle was collected. Cancel it instead if something has gone wrong.' });
    }
    // Extending is the same proof by another route, and covers anything
    // extended before handovers were recorded at all.
    if (booking.extensions?.length) {
      return res.status(400).json({ message: 'This booking was extended, so the vehicle was collected. Cancel it instead if something has gone wrong.' });
    }
    // And it is something you discover on the day. Three days into a trip
    // it is not a no-show, whatever else it might be.
    if (new Date() > new Date(new Date(booking.startDate).getTime() + NO_SHOW_WINDOW_HOURS * 60 * 60 * 1000)) {
      return res.status(400).json({ message: `A no-show can only be recorded within ${NO_SHOW_WINDOW_HOURS} hours of the pickup time. Cancel the booking instead.` });
    }

    booking.status = 'cancelled';
    booking.refundStatus = 'declined';
    booking.refundReason = 'Client did not show up for pickup — the amount paid is forfeited as a no-show fee, per booking terms.';
    booking.refundAmount = 0;
    await booking.save();

    await notifyUser(
      booking.user,
      'Booking marked as a no-show',
      'Your booking was cancelled because the vehicle was not picked up. The amount you paid has been forfeited as a no-show fee, per our booking terms.',
      '/my-bookings',
      // Their money is gone. A line in a notification bell they may never
      // open is not enough notice of that.
      { email: true }
    );

    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// Refund tiers based on how long ago the booking was MADE — not the pickup
// date at all. A short cooling-off window (full refund) for a quick change
// of mind, tapering off the longer the client sits on the booking before
// cancelling. Computed at request time, not when an admin eventually gets
// to it, so a slow approval can't quietly shrink what the client was
// promised.
// Client requests a refund
router.post('/:id/refund', protect, async (req, res) => {
  try {
    const { reason } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (!['pending', 'confirmed'].includes(booking.status)) {
      return res.status(400).json({ message: 'This booking is not eligible for a refund.' });
    }
    // Nothing was ever taken, so there is nothing to give back — and a
    // request against an unpaid booking lands in a queue admin cannot see,
    // because Manage Bookings only lists paid ones.
    if (booking.payment !== 'paid') {
      return res.status(400).json({ message: 'This booking has not been paid for, so there is nothing to refund.' });
    }
    if (booking.refundStatus !== 'none') {
      return res.status(400).json({ message: 'A refund request already exists for this booking.' });
    }

    const percentage = refundPercentage(booking);
    booking.refundStatus = 'requested';
    booking.refundReason = reason;
    booking.refundAmount = Math.round(booking.amountPaid * (percentage / 100));
    await booking.save();

    recordActivity(booking, 'client', 'refund requested');
    await booking.save();
    await notifyAdmins('New refund request', 'A client has requested a refund for a booking.', '/admin/manage-bookings');

    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// A client changing their mind about a request they made themselves.
//
// Cleared rather than marked declined. A decline is the business turning
// somebody down, and leaving that on a booking the client withdrew would
// misrepresent what happened — to them, and to whoever reads it later.
//
// Only while it is still theirs to withdraw: re-checked here, so a client
// and an admin acting in the same moment can't both win.
router.delete('/:id/refund', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (booking.refundStatus !== 'requested') {
      return res.status(400).json({ message: 'This refund request has already been dealt with.' });
    }

    booking.refundStatus = 'none';
    booking.refundReason = '';
    // Cleared deliberately. It was locked in at the moment they asked,
    // priced on how long ago they booked — holding onto it would promise
    // an amount that may no longer be what the policy gives them.
    booking.refundAmount = 0;
    await booking.save();

    recordActivity(booking, 'client', 'refund request withdrawn');
    await booking.save();
    await notifyAdmins('Refund request withdrawn', 'A client has withdrawn their refund request.', '/admin/manage-bookings');
    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// The same for a reschedule. Nothing is locked in here, so withdrawing one
// costs the client nothing.
router.delete('/:id/reschedule', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (booking.rescheduleRequest?.status !== 'pending') {
      return res.status(400).json({ message: 'This reschedule request has already been dealt with.' });
    }

    booking.rescheduleRequest = { status: 'none', reason: '', adminNotes: '' };
    await booking.save();

    recordActivity(booking, 'client', 'reschedule request withdrawn');
    await booking.save();
    await notifyAdmins('Reschedule request withdrawn', 'A client has withdrawn their reschedule request.', '/admin/manage-bookings');
    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// Admin approves or declines a refund request
router.put('/:id/refund', protect, adminOnly, async (req, res) => {
  try {
    const { decision } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.refundStatus !== 'requested') {
      return res.status(400).json({ message: 'No pending refund request for this booking.' });
    }

    if (decision === 'approved') {
      // Actually reverse the card charge through Stripe — approving here
      // used to just flip a status flag, but now that the card charge is a real
      // payment, this needs to move real money back. If it fails, don't
      // cancel the booking or mark it refunded — surface the error so
      // admin can retry rather than silently promising a refund that
      // never happened.
      try {
        await refundBookingPayment(booking);
      } catch (err) {
        return res.status(502).json({ message: `Could not process the card refund automatically: ${err.message}. Nothing was changed — please retry.` });
      }
      booking.status = 'cancelled';
      if (booking.payment === 'awaiting_payment') {
        // Never actually paid — refundBookingPayment no-op'd (nothing to
        // reverse), and it shouldn't keep showing "GCash Pending" now dead.
        booking.payment = 'offline';
      }
    }

    booking.refundStatus = decision;
    await booking.save();

    if (decision === 'approved') {
      await notifyUser(booking.user, 'Refund approved', `Your refund of ${money(booking.refundAmount)} has been approved.`, '/my-bookings', { email: true });
    } else if (decision === 'declined') {
      await notifyUser(booking.user, 'Refund declined', 'Your refund request has been declined.', '/my-bookings', { email: true });
    }

    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// Client requests to move their trip to different dates without cancelling.
// Kept to the same trip length (no partial refund / extra charge to work
// out) — the point is shifting when the trip happens, not changing its size.
router.post('/:id/reschedule', protect, async (req, res) => {
  try {
    const { newStartDate, newEndDate, reason } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (!['pending', 'confirmed'].includes(booking.status)) {
      return res.status(400).json({ message: 'This booking is not eligible for a reschedule.' });
    }
    // Same reason as the refund above: admin never sees an unpaid booking,
    // so a request on one would sit forever with nobody able to answer it.
    if (booking.payment !== 'paid') {
      return res.status(400).json({ message: 'Please complete your payment before rescheduling this booking.' });
    }
    if (booking.refundStatus !== 'none') {
      return res.status(400).json({ message: 'This booking already has a refund request in progress.' });
    }
    // Not once they have the vehicle. Rescheduling moves the dates of a trip
    // they are in the middle of, which is meaningless — and on an overdue
    // booking it is a way of erasing the lateness, because moving the return
    // date into the future makes the booking stop being late and the fee
    // with it. Exactly the loophole extending used to have, with no payment
    // attached to make it honest.
    if (booking.collectedAt && !booking.returnedAt) {
      return res.status(400).json({
        message: 'You already have this vehicle, so these dates cannot be moved. Use "Keep it longer" to extend, or contact us.',
      });
    }
    if (booking.rescheduleRequest?.status === 'pending') {
      return res.status(400).json({ message: 'You already have a pending reschedule request for this booking.' });
    }
    // These dates aren't available any more — that's the whole reason the
    // offer is open — so a reschedule request against them means nothing.
    if (booking.adjustOffer?.status === 'open') {
      return res.status(400).json({ message: 'Please choose new dates or a refund on this booking first.' });
    }

    // A reschedule moves the dates and may move the hour with them. The
    // trip keeps its LENGTH, which is what holds the price still — the
    // hour costs nothing to change and refusing to change it turned
    // clients away from days where only their old hour was taken.
    //
    // A booking made before pickup times existed stays a whole-day
    // booking rather than growing an hour it was never made with.
    const wantedHour = Number(req.body.pickupHour);
    if (booking.hasPickupTime && req.body.pickupHour !== undefined && req.body.pickupHour !== null && !isTradingHour(wantedHour)) {
      return res.status(400).json({ message: 'Please choose a pickup time between 7:00 AM and 8:00 PM.' });
    }
    const keptHour = booking.hasPickupTime
      ? (isTradingHour(wantedHour) ? wantedHour : phHour(booking.startDate))
      : null;
    const start = keptHour === null ? new Date(newStartDate) : instantFrom(newStartDate, keptHour);
    const end = keptHour === null ? new Date(newEndDate) : instantFrom(newEndDate, keptHour);
    if (!newStartDate || !newEndDate || isNaN(start) || isNaN(end) || start >= end) {
      return res.status(400).json({ message: 'Please provide a valid date range.' });
    }
    if (start < new Date()) {
      return res.status(400).json({ message: 'The new pickup date must be in the future.' });
    }
    const newDays = daysBetween(start, end);
    if (newDays !== booking.totalDays) {
      return res.status(400).json({ message: `Reschedule must keep the same trip length (${booking.totalDays} day${booking.totalDays === 1 ? '' : 's'}). Cancel and rebook instead if you need a different duration.` });
    }
    if (start.getTime() === new Date(booking.startDate).getTime() && end.getTime() === new Date(booking.endDate).getTime()) {
      return res.status(400).json({ message: 'Those are already this booking\'s current dates.' });
    }

    const conflict = await findConflict(booking.car, start, end, ['confirmed'], booking._id);
    if (conflict) {
      return res.status(400).json({
        message: conflict.kind === 'block'
          ? 'This vehicle is not available during those dates. Please choose a different range.'
          : 'This vehicle is already booked around those dates and times. Please choose a different range.',
      });
    }

    booking.rescheduleRequest = {
      status: 'pending', newStartDate: start, newEndDate: end,
      reason: reason || '', adminNotes: '', requestedAt: new Date(),
    };
    await booking.save();

    recordActivity(booking, 'client', 'reschedule requested');
    await booking.save();
    await notifyAdmins('New reschedule request', 'A client has requested to reschedule a booking.', '/admin/manage-bookings');

    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// Admin approves or declines a reschedule request
router.put('/:id/reschedule', protect, adminOnly, async (req, res) => {
  try {
    const { decision, adminNotes } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.rescheduleRequest?.status !== 'pending') {
      return res.status(400).json({ message: 'No pending reschedule request for this booking.' });
    }
    // The client is already being asked to pick new dates for this booking.
    // Approving an older reschedule request now would move them twice.
    if (booking.adjustOffer?.status === 'open') {
      return res.status(400).json({ message: 'This client is choosing new dates or a refund. Wait until they have answered.' });
    }

    if (decision === 'approved') {
      // Re-check right before committing — dates could have been claimed by
      // another confirmed booking (or blocked by admin) since the client's
      // original request.
      const conflict = await findConflict(booking.car, booking.rescheduleRequest.newStartDate, booking.rescheduleRequest.newEndDate, ['confirmed'], booking._id);
      if (conflict) {
        booking.rescheduleRequest.status = 'declined';
        booking.rescheduleRequest.adminNotes = conflict.kind === 'block'
          ? 'Automatically declined: those dates are blocked.'
          : 'Automatically declined: those dates were booked by someone else in the meantime.';
        await booking.save();
        await notifyUser(booking.user, 'Reschedule declined', 'Your reschedule request could not be approved because those dates are no longer available. Your original dates are unchanged.', '/my-bookings', { email: true });
        return res.json(booking);
      }

      booking.startDate = booking.rescheduleRequest.newStartDate;
      booking.endDate = booking.rescheduleRequest.newEndDate;
      booking.rescheduleRequest.status = 'approved';
      await booking.save();
      await notifyUser(booking.user, 'Reschedule approved', 'Your booking has been moved to the new dates you requested.', '/my-bookings', { email: true });

      const car = await Car.findById(booking.car).select('brand model owner');
      if (car?.owner) {
        await notifyUser(car.owner, 'Booking rescheduled', `A booking for your vehicle ${car.brand} ${car.model} was moved to new dates.`, '/host');
      }
    } else {
      booking.rescheduleRequest.status = 'declined';
      booking.rescheduleRequest.adminNotes = adminNotes || '';
      await booking.save();
      await notifyUser(booking.user, 'Reschedule declined', `Your reschedule request was declined.${adminNotes ? ` Reason: ${adminNotes}` : ''}`, '/my-bookings', { email: true });
    }

    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// Client rates the car/service after the vehicle has been returned
router.post('/:id/rate-car', protect, async (req, res) => {
  try {
    const { vehicleCondition, serviceQuality, cleanliness, comment, photos } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    if (booking.status !== 'completed') {
      return res.status(400).json({ message: 'You can only rate this booking after the vehicle has been returned.' });
    }
    for (const val of [vehicleCondition, serviceQuality, cleanliness]) {
      if (!Number.isInteger(val) || val < 1 || val > 5) {
        return res.status(400).json({ message: 'All ratings must be a whole number between 1 and 5.' });
      }
    }

    // The driver is rated on the same form, and is optional on it. Sent at
    // all, it has to be a real score — and it has to be a booking that
    // actually had a driver, or it is a rating of nobody.
    const driverScore = req.body.driverRating;
    const ratesDriver = driverScore !== undefined && driverScore !== null && driverScore !== 0;
    if (ratesDriver) {
      if (!booking.driver) {
        return res.status(400).json({ message: 'This booking had no driver to rate.' });
      }
      if (!Number.isInteger(driverScore) || driverScore < 1 || driverScore > 5) {
        return res.status(400).json({ message: 'The driver rating must be a whole number between 1 and 5.' });
      }
    }

    const overall = Math.round(((vehicleCondition + serviceQuality + cleanliness) / 3) * 10) / 10;
    const ratedAt = booking.carRating?.ratedAt || new Date();
    // Preserve any existing moderation state across a client's edit to their
    // own rating — editing shouldn't silently un-hide a review admin removed.
    const hidden = booking.carRating?.hidden || false;

    booking.carRating = {
      vehicleCondition, serviceQuality, cleanliness, overall,
      comment: comment || '', photos: Array.isArray(photos) ? photos : [], hidden,
      ratedAt, updatedAt: new Date(),
    };
    if (ratesDriver) {
      // Whoever this rating has always been about, so an edit cannot move
      // it onto a driver who was assigned later.
      const ratedDriver = booking.driverRating?.driver || booking.driver;
      booking.driverRating = {
        driver: ratedDriver,
        rating: driverScore,
        comment: String(req.body.driverComment || '').trim().slice(0, 500),
        hidden: booking.driverRating?.hidden || false,
        ratedAt: booking.driverRating?.ratedAt || new Date(),
        updatedAt: new Date(),
      };
    }

    await booking.save();
    await recomputeCarRating(booking.car);
    if (ratesDriver) await recomputeDriverRating(booking.driverRating.driver);

    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// Admin hides or unhides a client's car review (moderation) — hidden
// reviews stay in the database but drop out of the public reviews list
// and the car's average rating.
// Admin hides or unhides a review of a DRIVER.
//
// Worth having for a reason the vehicle reviews do not have: this one is
// about a person who works here. A vehicle cannot be defamed.
//
// Hidden reviews stay in the database and drop out of the driver's average,
// the same way a hidden car review does.
router.put('/:id/rate-driver/moderate', protect, adminOnly, async (req, res) => {
  try {
    const { hidden } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (!booking.driverRating?.ratedAt) {
      return res.status(400).json({ message: 'This booking has no driver review to moderate.' });
    }

    const wasHidden = booking.driverRating.hidden;
    booking.driverRating.hidden = !!hidden;
    await booking.save();
    await recomputeDriverRating(booking.driverRating.driver);

    // Told once, when it goes. Telling somebody their review is back would
    // be telling them it had been taken down, which they may never have
    // noticed.
    if (!!hidden && !wasHidden) {
      await notifyUser(
        booking.user,
        'Your review was removed',
        'Your review of your driver was removed by an admin for not meeting our guidelines.',
        '/my-bookings',
      );
    }

    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

router.put('/:id/rate-car/moderate', protect, adminOnly, async (req, res) => {
  try {
    const { hidden } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (!booking.carRating?.ratedAt) {
      return res.status(400).json({ message: 'This booking has no review to moderate.' });
    }

    const wasHidden = booking.carRating.hidden;
    booking.carRating.hidden = !!hidden;
    await booking.save();
    await recomputeCarRating(booking.car);

    if (!!hidden && !wasHidden) {
      const car = await Car.findById(booking.car).select('brand model');
      await notifyUser(
        booking.user,
        'Your review was removed',
        `Your review${car ? ` for ${car.brand} ${car.model}` : ''} was removed by an admin for not meeting our guidelines.`,
        '/my-bookings'
      );
    }

    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// Admin rates the client after the vehicle has been returned
router.post('/:id/rate-client', protect, adminOnly, async (req, res) => {
  try {
    const { rating, comment } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.status !== 'completed') {
      return res.status(400).json({ message: 'You can only rate this client after the vehicle has been returned.' });
    }
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ message: 'Rating must be a whole number between 1 and 5.' });
    }

    const ratedAt = booking.clientRating?.ratedAt || new Date();

    booking.clientRating = { rating, comment: comment || '', ratedAt, updatedAt: new Date() };
    await booking.save();
    await recomputeClientRating(booking.user);

    res.json(booking);
  } catch (err) {
    fail(res, err);
  }
});

// The client answers an offer of alternative dates: take one, or take the
// refund. Deliberately the client's own call — the whole point of the offer
// is that admin doesn't decide this for them. An offer past its deadline is
// refused here rather than honoured late, since the expiry sweep may not
// have reached it yet and both paths must agree.
router.put('/:id/adjust', protect, async (req, res) => {
  try {
    const { decision, optionIndex } = req.body;
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    // Deliberately not bookingAwaitingDecision here: that folds the deadline
    // in, and a client who arrives seconds late deserves to be told what
    // actually happened rather than "nothing to decide".
    const live = booking.status === 'pending' || booking.status === 'confirmed';
    if (!live || booking.adjustOffer?.status !== 'open') {
      return res.status(400).json({ message: 'There is nothing to decide on this booking.' });
    }
    if (new Date(booking.adjustOffer.deadline) <= new Date()) {
      await expireAdjustOffers();
      return res.status(400).json({ message: 'The deadline for this booking has passed, so it has been refunded in full.' });
    }

    if (decision === 'refund') {
      const amount = await declineAdjustOffer(booking);
      return res.json({ ...booking.toObject(), refunded: amount });
    }

    if (decision === 'accept') {
      const result = await acceptAdjustOffer(
        booking,
        {
          optionIndex,
          startDate: req.body.startDate,
          pickupHour: req.body.pickupHour,
          // A different vehicle on the same dates, which is the only offer
          // that means anything when the car itself is what went away.
          vehicleIndex: req.body.vehicleIndex,
        },
        {
          confirmPrice: req.body.confirmPrice === true,
          payAtPickup: req.body.payAtPickup === true,
        }
      );

      // Not an error — the dates are fine, they just cost more than the
      // trip this client agreed to, and nobody is moved onto a bigger bill
      // without being shown the figure first. `payUpfront` on the reply
      // says whether that difference joins their pickup balance or has to
      // be paid now, through the top-up route below.
      if (result.needsPriceConfirmation) return res.status(409).json(result);
      // A dearer vehicle is never moved onto without the difference being
      // paid first, so this sends them to the top-up route rather than
      // asking them to agree to a figure.
      if (result.needsTopUp) return res.status(409).json(result);
      if (!result.ok) return res.status(400).json({ message: result.message });
      return res.json(result.booking);
    }

    return res.status(400).json({ message: 'Choose either new dates or a refund.' });
  } catch (err) {
    fail(res, err);
  }
});

// A client who has already settled this booking in full, moving to dates
// that cost more. The difference is collected before anything changes —
// returns a PayMongo checkout URL, and the dates stay put until the money
// lands, so abandoning the payment costs them nothing.
router.post('/:id/adjust/top-up', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    const live = booking.status === 'pending' || booking.status === 'confirmed';
    if (!live || booking.adjustOffer?.status !== 'open') {
      return res.status(400).json({ message: 'There is nothing to decide on this booking.' });
    }
    if (new Date(booking.adjustOffer.deadline) <= new Date()) {
      await expireAdjustOffers();
      return res.status(400).json({ message: 'The deadline for this booking has passed, so it has been refunded in full.' });
    }

    const result = await startTopUp(booking, {
      optionIndex: req.body.optionIndex,
      startDate: req.body.startDate,
      pickupHour: req.body.pickupHour,
      vehicleIndex: req.body.vehicleIndex,
    });
    if (!result.ok) return res.status(400).json({ message: result.message });
    return res.json({ checkoutUrl: result.checkoutUrl });
  } catch (err) {
    fail(res, err);
  }
});

// Back from that payment. PayMongo is asked what really happened rather
// than the redirect being trusted, the same as the booking payment itself.
router.put('/:id/adjust/top-up/confirm', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }

    const result = await confirmTopUp(booking);
    if (!result.ok) return res.status(400).json({ message: result.message });
    return res.json(result.booking);
  } catch (err) {
    fail(res, err);
  }
});

// ---- making a booking longer ----
//
// A client who wants two more days used to have one option: cancel and book
// again, which costs them their deposit and risks losing the vehicle in the
// gap — for a customer asking to pay more. See utils/extendBooking.js for
// how the price is worked out, which differs before and after pickup.

// Nothing can extend while something else is already deciding this
// booking's dates. Two changes racing each other over the same days is how
// a client ends up somewhere neither of them meant.
// What the client's screen needs: how far they can go, and what a given
// date would cost. Read-only — nothing is held or changed by asking.
router.get('/:id/extension', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    const blocked = extendBlocker(booking);
    if (blocked) return res.status(400).json({ message: blocked });

    const latest = await latestPossibleEnd(booking);
    const quote = req.query.endDate ? await quoteExtension(booking, req.query.endDate) : null;

    res.json({
      latestEndDate: latest.end,
      // False means nothing is booked ahead at all. Saying "someone else
      // has it after that" in that case would simply be untrue.
      latestIsAConflict: latest.constrained,
      collected: hasCollectedVehicle(booking),
      currentEndDate: booking.endDate,
      quote,
    });
  } catch (err) {
    fail(res, err);
  }
});

// Start paying for one. The days are parked on the booking and only move
// once the money lands.
router.post('/:id/extension', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    const blocked = extendBlocker(booking);
    if (blocked) return res.status(400).json({ message: blocked });

    const result = await startExtension(booking, req.body.endDate, req.body.mode);
    if (!result.ok) return res.status(400).json({ message: result.message });
    res.json({ checkoutUrl: result.checkoutUrl });
  } catch (err) {
    fail(res, err);
  }
});

// Back from that payment. PayMongo is asked what really happened rather
// than the redirect being trusted.
router.put('/:id/extension/confirm', protect, async (req, res) => {
  try {
    const booking = await Booking.findById(req.params.id);
    if (!booking) return res.status(404).json({ message: 'Booking not found' });
    if (booking.user.toString() !== req.user.id) {
      return res.status(403).json({ message: 'Not authorized' });
    }
    const result = await confirmExtension(booking);
    if (!result.ok) return res.status(400).json({ message: result.message });
    res.json(result.booking);
  } catch (err) {
    fail(res, err);
  }
});

export default router;
