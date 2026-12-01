// What a booking costs, start to finish, as one answer.
//
// This file is copied verbatim between the server and the client (see
// client/src/utils/bookingQuote.js). The server recomputes the quote at
// booking time and its answer is the one that counts — the client's copy
// exists so the price someone agrees to is the price they are charged.
// Keeping the ladder in one file is the point: it used to be written out
// three times, once in the booking route, once in the booking form, and a
// third time would have arrived with the new wizard. Three copies of an
// arithmetic rule is three chances to charge the wrong amount.
//
// It owns the ORDER things are added up in, which is where the money is:
// the discount comes off the rental only, the delivery fee is added after,
// and the deposit is a share of the result. It does not re-derive the
// pieces — which discount wins is promo.js, what a drive out costs is
// delivery.js — so there is still one place to change each rule.

import { computeBookingPrice } from './promo.js';
import { deliveryQuote } from './delivery.js';
import { daysBetween } from './phTime.js';
import { money, roundMoney } from './money.js';
import { youngDriverFee } from './renterAge.js';
import { waiverFee } from './damageWaiver.js';
import { taxOn } from './tax.js';
import { locationPoint, taxFor } from './locations.js';
import { formatDistance } from './distance.js';

// A rental is paid for when it is booked.
//
// It used to be a fifth now and the rest in cash at the counter, which is
// how it is done where this system started. American rental companies take
// the whole rental up front and then authorise a hold on the card at
// pickup for fuel and damage — see docs/US-MIGRATION.md, phase 5. The hold
// is a separate thing from this: it is money reserved, never collected
// unless something goes wrong.
//
// Older bookings still carry a part payment and a balance, and the Pickup
// Desk still knows how to take one. Nothing new creates one.
export const PAY_IN_FULL = true;

// start and end are moments, not days: both are built from the one pickup
// hour the client chooses, so the span is a whole number of days and this
// agrees with counting the dates alone. If return hours ever become
// separately choosable, this is the line that decides whether 3 days and
// 3 hours is charged as three days or four.
export const daysFor = (start, end) => (start && end ? Math.max(0, daysBetween(start, end)) : 0);

// The whole receipt for a set of choices. Everything the form shows and
// everything the booking stores comes out of this one call.
//
// `settings` is the raw delivery settings document (or null, for the
// defaults). `pickupPoint` and `returnPoint` are coordinates or null —
// null meaning the office, which is free.
export const quoteBooking = ({
  car,
  start,
  end,
  days,
  pickupPoint = null,
  returnPoint = null,
  settings = null,
  longRentalRules = [],
  // Where this vehicle lives. Two things turn on it: deliveries are
  // measured from its pin, and its own tax rates win over the
  // business-wide ones where it has them. Null is every quote made before
  // locations existed, and falls back to the single base in Settings —
  // see utils/locations.js.
  location = null,
  // Who is driving, and how. Only self-drive by somebody between 21 and 24
  // carries a surcharge — see utils/renterAge.js.
  bookingType = 'with-driver',
  driverBirthDate = null,
  // Whether they took the damage waiver. Three-valued on purpose: null is
  // "not asked yet", which is not the same as declining — see
  // utils/damageWaiver.js.
  damageWaiver = null,
} = {}) => {
  const totalDays = Number.isFinite(days) ? Math.max(0, days) : daysFor(start, end);
  const ratePerDay = car?.pricePerDay || 0;

  // The rental on its own, with whichever discount takes more off.
  //
  // Guarded on the car as well as the days because the booking form can
  // have dates before it has a vehicle — someone arriving on a link that
  // already carries the dates sees the form render while the vehicle is
  // still loading.
  const { subtotal, discountAmount, totalPrice: vehiclePrice, promoLabel, discountKind } = car && totalDays > 0
    ? computeBookingPrice(car, totalDays, start, end, longRentalRules)
    : { subtotal: 0, discountAmount: 0, totalPrice: 0, promoLabel: '', discountKind: '' };

  // The fee sits OUTSIDE the discount. A promo is the owner discounting
  // their own vehicle; it is not them paying for somebody's petrol to
  // Tabaco, and a percentage promo would quietly do exactly that.
  const delivery = deliveryQuote(pickupPoint, returnPoint, settings, locationPoint(location));

  // Charged per day, like every rental company in the country quotes it,
  // and outside the discount: a promo is the owner discounting their own
  // vehicle, not them covering somebody's insurance loading.
  const youngDriver = youngDriverFee({
    birthDate: driverBirthDate,
    bookingType,
    startDate: start,
    totalDays,
    settings,
  });

  // The damage waiver, if they took it. Outside the discount for the same
  // reason as the surcharge: a promo is the owner discounting their own
  // vehicle, not them paying to carry somebody's risk.
  const waiver = waiverFee({ bookingType, accepted: damageWaiver, totalDays, settings });

  // What the government takes, worked out on everything that was sold:
  // the rental, the drive out, and the surcharge. A refundable hold is not
  // a sale and is never in here.
  const taxable = vehiclePrice + delivery.fee + youngDriver.amount + waiver.amount;
  const tax = taxOn(taxable, taxFor(location, settings));

  const totalPrice = roundMoney(taxable + tax.total);

  // The receipt, in the order it reads. The two drives are separate lines
  // because they are separate trips — delivering to Tabaco and collecting
  // from Legazpi is two drives, and one line would hide that.
  const lines = [];
  // On the subtotal, not the days: with the vehicle still loading the days
  // are known and the rate is not, and "3 days × $0" is not a receipt line.
  if (subtotal > 0) {
    lines.push({
      key: 'rental',
      label: `${totalDays} day${totalDays === 1 ? '' : 's'} × ${money(ratePerDay)}`,
      amount: subtotal,
    });
  }
  if (discountAmount > 0) {
    lines.push({ key: 'discount', label: promoLabel || 'Discount', amount: -discountAmount });
  }
  if (delivery.ok && delivery.pickup.fee > 0) {
    lines.push({ key: 'delivery', label: `Delivery · ${formatDistance(delivery.pickup.distance)}`, amount: delivery.pickup.fee });
  }
  if (delivery.ok && delivery.return.fee > 0) {
    lines.push({ key: 'collection', label: `Collection · ${formatDistance(delivery.return.distance)}`, amount: delivery.return.fee });
  }
  if (youngDriver.applies) {
    lines.push({
      key: 'youngDriver',
      label: `Young driver · ${youngDriver.days} day${youngDriver.days === 1 ? '' : 's'} × ${money(youngDriver.perDay)}`,
      amount: youngDriver.amount,
    });
  }
  // A declined waiver costs nothing and so has no line. What they decided
  // is on the booking either way; a receipt is a list of charges.
  if (waiver.applies) {
    lines.push({
      key: 'damageWaiver',
      label: `Damage waiver · ${waiver.days} day${waiver.days === 1 ? '' : 's'} × ${money(waiver.perDay)}`,
      amount: waiver.amount,
    });
  }
  for (const line of tax.lines) {
    lines.push({ key: `tax:${line.key}`, label: line.label, amount: line.amount });
  }

  return {
    totalDays,
    ratePerDay,
    subtotal,
    discountAmount,
    discountLabel: promoLabel || '',
    // 'promo', 'longRental', or '' when there is no discount.
    discountKind: discountKind || '',
    vehiclePrice,
    delivery,
    deliveryFee: delivery.fee,
    youngDriver,
    youngDriverFee: youngDriver.amount,
    waiver,
    damageWaiverFee: waiver.amount,
    tax,
    taxTotal: tax.total,
    // What tax was worked out on, kept so a receipt can be re-read later
    // without re-deriving it from rates that may since have changed.
    taxableAmount: taxable,
    totalPrice,
    // Nothing is owed at the counter any more: the rental is paid for when
    // it is booked. Kept on the quote because the Pickup Desk reads it, and
    // bookings made under the old rule still have one.
    balanceDue: 0,
    amountToPay: totalPrice,
    lines,
  };
};
