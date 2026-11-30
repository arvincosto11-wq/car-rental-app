import { suite, group, check } from './harness.mjs';
import {
  isPoint, legQuote, deliveryQuote, deliverySettings, deliveryRefusal, DEFAULTS,
} from '../utils/delivery.js';
import { haversine, distanceUnit } from '../utils/distance.js';
import { repriceForSwap } from '../utils/moveVehicle.js';
import { instantFrom } from '../utils/phTime.js';

const BASE = DEFAULTS.base;                              // downtown Phoenix
const SKY_HARBOR = { lat: 33.4352, lng: -112.0101 };     // the airport, 4.9 mi
const SCOTTSDALE = { lat: 33.4942, lng: -111.9261 };     // 11.8 mi
const MESA = { lat: 33.4152, lng: -111.8315 };           // 18.4 mi
const TUCSON = { lat: 32.2226, lng: -110.9747 };         // 137.9 mi, a location of its own

// Nothing saved yet: every quote must still work off the defaults, because
// this is what the system does on the day it launches.
const unset = null;

export default function run() {
  suite('Delivery');

  group('distance on the ground, not across the map');
  // Downtown Phoenix to Scottsdale is about 12 miles of road. Straight-line
  // puts it at 9.1, which is the whole reason the road factor exists:
  // quoting the 9.1 would have us driving 12 and charging for 9.
  check('straight line understates it', Math.round(haversine(BASE, SCOTTSDALE) * 10) / 10, 9.1);
  check('with the road allowance', legQuote(SCOTTSDALE, unset).distance, 11.8);
  check('the same both ways', Math.round(haversine(SCOTTSDALE, BASE) * 10) / 10, 9.1);
  check('a point against itself is zero', haversine(BASE, BASE), 0);
  // Miles, not kilometres. The same two points measured the other way read
  // 14.6, and a fee worked out on that would be 60 per cent too high.
  check('measured in the unit the business uses', distanceUnit(), 'mi');

  group('what a leg costs');
  // 11.8 miles, first 2 free, 9.8 chargeable at $3.
  check('Scottsdale', legQuote(SCOTTSDALE, unset).fee, 29.4);
  check('and shows its working', legQuote(SCOTTSDALE, unset).chargeable, 9.8);
  check('the airport, close in', legQuote(SKY_HARBOR, unset).fee, 8.7);
  check('Mesa, further out', legQuote(MESA, unset).fee, 49.2);

  // The default place is the base itself. This is the common booking and
  // it must never look like an error or carry a fee.
  check('no place chosen is the base', legQuote(null, unset).atBase, true);
  check('and costs nothing', legQuote(null, unset).fee, 0);
  check('and is always allowed', legQuote(null, unset).ok, true);

  group('the free allowance');
  const near = { lat: BASE.lat + 0.01, lng: BASE.lng };
  check('inside it, nothing to pay', legQuote(near, unset).fee, 0);
  check('but the distance is still reported', legQuote(near, unset).distance > 0, true);
  // Exactly at the edge is inside it — charging a peso for the metre after
  // three kilometres is the kind of detail that makes a customer argue.
  const settings = { delivery: { freeDistance: 11.8, ratePerUnit: 3 } };
  check('the boundary is free', legQuote(SCOTTSDALE, settings).fee, 0);

  group('how far we go');
  // Tucson is a location of its own, not a long delivery.
  check('Tucson is not a delivery', legQuote(TUCSON, unset).ok, false);
  check('and says why', legQuote(TUCSON, unset).reason, 'too_far');
  check('with no fee attached to a refusal', legQuote(TUCSON, unset).fee, 0);
  // The answer to "what if somebody books from the other side of the
  // state": they are told before paying, not after.
  check('the refusal names the limit', deliveryRefusal('too_far', unset).includes('25 mi'), true);

  group('handover at base only');
  const off = { delivery: { enabled: false } };
  check('a place is refused', legQuote(SCOTTSDALE, off).ok, false);
  check('but the base itself still works', legQuote(null, off).ok, true);

  group('two legs are two trips');
  // Delivered to Scottsdale, collected from Mesa: both drives happen, so
  // both are charged. Charging once would charge for the shorter one.
  const both = deliveryQuote(SCOTTSDALE, MESA, unset);
  check('each leg priced separately', both.pickup.fee + both.return.fee, 78.6);
  check('and that is the total', both.fee, 78.6);
  check('same place both ways is still two trips', deliveryQuote(SCOTTSDALE, SCOTTSDALE, unset).fee, 58.8);
  check('base to base is free', deliveryQuote(null, null, unset).fee, 0);
  // One bad leg fails the whole booking rather than quietly charging for
  // the half we can do.
  check('one unreachable leg refuses both', deliveryQuote(SCOTTSDALE, TUCSON, unset).ok, false);
  check('and carries no fee', deliveryQuote(SCOTTSDALE, TUCSON, unset).fee, 0);

  group('a point that is not a point');
  check('nothing', isPoint(null), false);
  check('missing a side', isPoint({ lat: 33 }), false);
  check('strings', isPoint({ lat: '33', lng: '-112' }), false);
  check('off the planet', isPoint({ lat: 913, lng: 123 }), false);
  check('NaN', isPoint({ lat: NaN, lng: 123 }), false);
  check('a real one', isPoint(SCOTTSDALE), true);
  // A western longitude is negative, which a guard written for the
  // Philippines never had to survive.
  check('a negative longitude is still a point', isPoint({ lat: 33.4, lng: -112.1 }), true);
  // A tampered request lands here. It must refuse, not price it as free.
  check('refused, not free', legQuote({ lat: 'x', lng: 'y' }, unset).ok, false);

  group('settings that are half filled in');
  // One blank field in the admin form must not make every quote NaN.
  const partial = deliverySettings({ delivery: { ratePerUnit: 40 } });
  check('keeps what was set', partial.ratePerUnit, 40);
  check('fills in the rest', partial.freeDistance, DEFAULTS.freeDistance);
  check('and the base', partial.base.lat, DEFAULTS.base.lat);
  check('a negative rate is floored at zero', deliverySettings({ delivery: { ratePerUnit: -5 } }).ratePerUnit, 0);
  // Below 1 would mean the road is shorter than the straight line.
  check('the road factor cannot shrink the drive', deliverySettings({ delivery: { roadFactor: 0.2 } }).roadFactor, 1);
  check('nothing at all still works', deliverySettings(null).ratePerUnit, DEFAULTS.ratePerUnit);
  // The browser holds the flattened form the API serves and hands it
  // straight back to legQuote. If that round trip lost the settings, the
  // quote on screen and the fee charged would differ while each looked
  // right on its own.
  const stored = { base: DEFAULTS.base, delivery: { ratePerUnit: 40, freeDistance: 1 } };
  const flat = deliverySettings(stored);
  check('flattening twice changes nothing', deliverySettings(flat).ratePerUnit, 40);
  check('nor the free distance', deliverySettings(flat).freeDistance, 1);
  check('and a quote off the flat form agrees', legQuote(SCOTTSDALE, flat).fee, legQuote(SCOTTSDALE, stored).fee);
  check('and a quote off it is a number', Number.isFinite(legQuote(SCOTTSDALE, null).fee), true);

  group('moving the base moves the price');
  // Admin repins to Scottsdale: that delivery is now free and downtown is
  // not. Future quotes only — a booking keeps the fee it was quoted.
  const moved = { base: { label: 'Scottsdale', lat: SCOTTSDALE.lat, lng: SCOTTSDALE.lng } };
  check('the new base is free', legQuote(SCOTTSDALE, moved).fee, 0);
  check('and the old one is not', legQuote(BASE, moved).fee, 29.4);

  group('the fee survives the vehicle changing');
  // 5 days at $2,000 plus $265 delivered to Legazpi. Swapping to a cheaper
  // vehicle on day three must reprice the DAYS and leave the delivery
  // alone: that drive happened once, and it did not happen again because a
  // different car finished the trip.
  const delivered = {
    totalDays: 5, totalPrice: 10265, deliveryFee: 265, hasPickupTime: true,
    startDate: instantFrom('2026-09-25', 7), endDate: instantFrom('2026-09-30', 7),
  };
  const day3 = instantFrom('2026-09-27', 12);
  // 2 x 2,000 + 3 x 1,500 + 265.
  check('days repriced, delivery kept', repriceForSwap(delivered, 1500, day3).newTotal, 8765);
  // The fee is in both totals, so it cancels: the client is owed exactly
  // what the cheaper vehicle saves, not that plus their delivery back.
  check('and it does not leak into the difference', repriceForSwap(delivered, 1500, day3).difference, -1500);
  check('same rate still changes nothing', repriceForSwap(delivered, 2000, day3).difference, 0);

  // Without the carve-out the fee would be spread across the day rate and
  // partly charged again. Proving it against the same trip undelivered is
  // the clearest way to say what the carve-out is for.
  const undelivered = { ...delivered, totalPrice: 10000, deliveryFee: 0 };
  check('matches the same trip with no delivery, plus the fee',
    repriceForSwap(delivered, 1500, day3).newTotal,
    repriceForSwap(undelivered, 1500, day3).newTotal + 265);

  // A booking made before any of this existed has no deliveryFee at all.
  const legacy = { totalDays: 5, totalPrice: 10000, hasPickupTime: true,
    startDate: instantFrom('2026-09-25', 7), endDate: instantFrom('2026-09-30', 7) };
  check('an older booking is unaffected', repriceForSwap(legacy, 1500, day3).newTotal, 8500);
}
