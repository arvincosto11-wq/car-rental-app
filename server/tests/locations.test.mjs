import { suite, group, check } from './harness.mjs';
import {
  locationPoint, locationLabel, locationName, isRetired,
  taxFor, matchesLocation, locationProblem,
} from '../utils/locations.js';
import { legQuote, deliveryQuote, deliveryRefusal } from '../utils/delivery.js';
import { taxOn, combinedPercent } from '../utils/tax.js';
import { quoteBooking } from '../utils/bookingQuote.js';
import { roundMoney } from '../utils/money.js';
import { BRAND } from '../config/brand.js';
import { isStateCode } from '../utils/usStates.js';

export default function run() {
  suite('Locations');

  const PHOENIX = { _id: 'p1', name: 'Phoenix', label: 'Phoenix, AZ', lat: 33.4484, lng: -112.0740 };
  const TUCSON = { _id: 't1', name: 'Tucson', label: 'Tucson, AZ', lat: 32.2226, lng: -110.9747 };
  // A city somebody named before they stood on a map.
  const UNPINNED = { _id: 'u1', name: 'Yuma', label: 'Yuma, AZ', lat: null, lng: null };

  group('what a fresh install seeds');

  // THIS IS A REAL BUG'S TEST. The server's brand config had no `locations`
  // and no `stateCode` while the client's twin had both, so the first live
  // request seeded one location called "Main office" from the fallback —
  // the only thing the server knew. The two halves of that file are meant
  // to agree, and nothing checked that they did.
  check('the deployment names at least one city', BRAND.locations?.length > 0, true);
  check('and they are real names',
    BRAND.locations.every((n) => typeof n === 'string' && n.trim().length > 1), true);
  check('no city is named twice', new Set(BRAND.locations).size, BRAND.locations.length);
  // The state code labels every seeded city, so a wrong one is on every
  // vehicle card in the system.
  check('the state is a real state', isStateCode(BRAND.stateCode), true);

  group('what a location says about itself');

  check('a pinned city has a point', locationPoint(PHOENIX).lat, 33.4484);
  check('and the point carries its name', locationPoint(PHOENIX).label, 'Phoenix, AZ');
  // Not an error. Admin can name a city before pinning it, and every quote
  // then falls back to the business-wide base — which is exactly what
  // every quote did before locations existed.
  check('an unpinned city has none', locationPoint(UNPINNED), null);
  check('and so does no city at all', locationPoint(null), null);
  // Half a pin is the dangerous one: one coordinate without the other puts
  // the origin in the Gulf of Guinea, which is a real place with a real
  // distance to Phoenix.
  check('half a pin is no pin', locationPoint({ lat: 33.4, lng: null }), null);
  check('nor is a pin off the earth', locationPoint({ lat: 91, lng: 0 }), null);

  check('a card shows the short name', locationName(PHOENIX), 'Phoenix');
  check('a sentence shows the long one', locationLabel(PHOENIX), 'Phoenix, AZ');
  // A city with no label of its own still has to read correctly, because
  // the sentence is built whether or not anybody filled the field in.
  check('and falls back to the name', locationLabel({ name: 'Yuma' }), 'Yuma');
  check('a closed city knows it', isRetired({ retiredAt: new Date() }), true);
  check('an open one knows it too', isRetired(PHOENIX), false);

  group('a vehicle belongs to one city');

  const tucsonCar = { _id: 'c1', location: TUCSON };
  const idOnlyCar = { _id: 'c2', location: 't1' };

  check('its own city matches', matchesLocation(tucsonCar, 't1'), true);
  check('another city does not', matchesLocation(tucsonCar, 'p1'), false);
  // The list sends the city populated; a booking sends the bare id. Both
  // have to answer the same, or the filter works on one screen only.
  check('a bare id matches just as well', matchesLocation(idOnlyCar, 't1'), true);
  // No choice means every city. Somebody who does not yet know the business
  // has three cities should see all of it rather than an empty page.
  check('no choice shows everything', matchesLocation(tucsonCar, ''), true);
  check('and so does no choice at all', matchesLocation(tucsonCar, null), true);
  // A vehicle from before locations existed belongs nowhere. It must not
  // vanish from the unfiltered list.
  check('a city-less vehicle still lists', matchesLocation({ _id: 'c3' }, ''), true);
  check('but not under a city', matchesLocation({ _id: 'c3' }, 'p1'), false);

  group('delivery is measured from the vehicle, not the business');

  // Tempe: about 9 miles from downtown Phoenix, about 100 from Tucson.
  const TEMPE = { lat: 33.4255, lng: -111.9400 };
  const PHX_SETTINGS = { base: { label: 'Phoenix, AZ', lat: 33.4484, lng: -112.0740 } };

  const fromPhoenix = legQuote(TEMPE, PHX_SETTINGS, locationPoint(PHOENIX));
  const fromTucson = legQuote(TEMPE, PHX_SETTINGS, locationPoint(TUCSON));

  check('a Phoenix vehicle reaches Tempe', fromPhoenix.ok, true);
  check('and it is a short drive', fromPhoenix.distance < 15, true);
  // THE WHOLE POINT OF THE PHASE. The same place, from a different city, is
  // a different drive — and against the single business-wide pin a Tucson
  // vehicle delivered across Tucson priced as a hundred-mile run and was
  // refused outright.
  check('a Tucson vehicle does not', fromTucson.ok, false);
  check('because it really is that far', fromTucson.distance > 90, true);
  check('and it is refused for distance', fromTucson.reason, 'too_far');

  // An unpinned city falls back to the business base, which is the old
  // behaviour exactly.
  check('an unpinned city uses the base',
    legQuote(TEMPE, PHX_SETTINGS, locationPoint(UNPINNED)).distance, fromPhoenix.distance);
  check('and so does no city at all',
    legQuote(TEMPE, PHX_SETTINGS, null).distance, fromPhoenix.distance);

  // The office is free from every city. A Tucson renter collecting in
  // Tucson pays nothing, and used to be told they were 110 miles away.
  check('collecting at the city itself is free',
    legQuote(null, PHX_SETTINGS, locationPoint(TUCSON)).fee, 0);
  check('both legs together', deliveryQuote(TEMPE, TEMPE, PHX_SETTINGS, locationPoint(PHOENIX)).fee,
    roundMoney(fromPhoenix.fee * 2));

  // The refusal has to name the city somebody is actually being turned
  // away from. "We go 25 miles from Phoenix" to a Flagstaff renter is both
  // wrong and baffling.
  check('the refusal names the right city',
    deliveryRefusal('too_far', PHX_SETTINGS, locationPoint(TUCSON)).includes('Tucson, AZ'), true);
  check('and the base when there is no city',
    deliveryRefusal('too_far', PHX_SETTINGS, null).includes('Phoenix, AZ'), true);

  group('tax follows the city');

  const BUSINESS = { tax: { enabled: true, salesPercent: 5.6, surchargePercent: 3.25, airportPercent: 0 } };
  // Pima County charges more on vehicle hire than Maricopa, which is the
  // case this exists for.
  const OWN_RATES = {
    ...TUCSON,
    tax: { override: true, salesPercent: 5.6, surchargePercent: 4.5, airportPercent: 0 },
  };

  check('a city without its own rates takes the business ones',
    combinedPercent(taxFor(PHOENIX, BUSINESS)), 8.85);
  check('a city with its own uses them', combinedPercent(taxFor(OWN_RATES, BUSINESS)), 10.1);
  // REPLACED, NOT ADDED. A surcharge counted twice is worse than one
  // missed, because nobody checks a receipt that is too high until they do.
  check('its rates replace rather than add',
    combinedPercent(taxFor(OWN_RATES, BUSINESS)) < 8.85 + 10.1, true);
  // Switching tax off is a business-wide decision. A city must not be able
  // to opt back into charging it.
  const TAX_OFF = { tax: { enabled: false, salesPercent: 5.6, surchargePercent: 3.25 } };
  check('a city cannot switch tax back on', taxOn(100, taxFor(OWN_RATES, TAX_OFF)).total, 0);
  // override off with rates sitting in the fields is the state a city is
  // in after somebody ticks the box, types, and unticks it. Those numbers
  // must not leak into a receipt.
  const UNTICKED = { ...TUCSON, tax: { override: false, salesPercent: 99, surchargePercent: 99 } };
  check('unticked rates are ignored', combinedPercent(taxFor(UNTICKED, BUSINESS)), 8.85);

  group('a whole quote, from a city');

  const CAR = { pricePerDay: 50 };
  const quoteFrom = (location) => quoteBooking({
    car: CAR, days: 2, settings: { ...BUSINESS, ...PHX_SETTINGS },
    pickupPoint: TEMPE, returnPoint: null,
    bookingType: 'with-driver', location,
  });

  const phx = quoteFrom(PHOENIX);
  check('a Phoenix quote carries a delivery fee', phx.deliveryFee > 0, true);
  check('and it adds up', phx.totalPrice,
    roundMoney((100 + phx.deliveryFee) * 1.0885));
  // The same vehicle, the same dates, the same drop-off — refused, because
  // from Tucson it is not a delivery, it is a different business.
  check('the same trip from Tucson is refused', quoteFrom(TUCSON).delivery.ok, false);
  check('and nothing is charged for it', quoteFrom(TUCSON).deliveryFee, 0);
  // A city with its own rates changes the tax and nothing else.
  const own = quoteFrom(OWN_RATES);
  check("a city's own rates reach the receipt", own.tax.surchargePercent, 4.5);
  check('and the rental is untouched', own.vehiclePrice, 100);

  group('what a city cannot be saved as');

  const named = ['Phoenix', 'Tucson'];
  check('a city needs a name', locationProblem({ name: '' }) !== '', true);
  check('a blank-looking name is no name', locationProblem({ name: '   ' }) !== '', true);
  // Two cities with the same name in a dropdown is somebody's bad
  // afternoon, and case is not a difference.
  check('and not one already taken',
    locationProblem({ name: 'Tucson' }, { existingNames: named }) !== '', true);
  check('whatever the case',
    locationProblem({ name: 'tucson' }, { existingNames: named }) !== '', true);
  check('a new name is fine', locationProblem({ name: 'Yuma' }, { existingNames: named }), '');
  // A pin is optional. HALF a pin is not.
  check('no pin is allowed', locationProblem({ name: 'Yuma', lat: '', lng: '' }), '');
  check('half a pin is refused', locationProblem({ name: 'Yuma', lat: 33.4, lng: '' }) !== '', true);
  check('an impossible pin is refused',
    locationProblem({ name: 'Yuma', lat: 200, lng: 0 }) !== '', true);
  check('a real pin is fine', locationProblem({ name: 'Yuma', lat: 32.69, lng: -114.63 }), '');
  // Zero degrees is a real place, so it must not be read as "no pin".
  check('the equator is a place', locationProblem({ name: 'Null Island', lat: 0, lng: 0 }), '');
  check('a bad rate is refused',
    locationProblem({ name: 'Yuma', tax: { override: true, salesPercent: 120 } }) !== '', true);
  check('and rates are only checked when they are used',
    locationProblem({ name: 'Yuma', tax: { override: false, salesPercent: 120 } }), '');
}
