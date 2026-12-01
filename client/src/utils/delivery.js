// What it costs to have a vehicle brought to you, or collected from you.
//
// The business works out of one place. Anywhere else is somebody driving
// the vehicle there and back, so it is priced by how far that is. Three
// decisions are baked in here rather than left to each screen that quotes
// a number:
//
//   Straight-line distance is not road distance. A pin ten miles away as
//   the crow flies is further than that by road — the way the streets
//   actually run, and what the freeway does or does not do between here
//   and there. Multiplying by a factor is the standard rough correction
//   and it is deliberately generous: quoting less than the trip really
//   costs is the expensive mistake.
//
//   The first couple of miles are free. A business that charges to cross a
//   few blocks loses the booking over pocket change, and the driver was
//   going to be there anyway.
//
//   Past some distance it is not a delivery, it is a different business.
//   That boundary is what answers "what if somebody books from the other
//   side of the state" — they are told we don't go that far before they
//   pay, rather than after.
//
// Every number above is a setting, because none of them is ours to decide.
// Defaults here are only what applies before anybody has set anything.
//
// The unit is a setting too, and the names in here never say which one it
// is — see utils/distance.js.
//
// This file is copied verbatim between client and server, and imports only
// its siblings distance.js and money.js. The quote shown while choosing a
// place and the quote charged at checkout have to be the same number, and
// the server recomputes it either way — see routes/bookings.js, which never
// trusts a fee that arrived from a browser.
import { haversine, formatDistance } from './distance.js';
import { roundMoney } from './money.js';

export const DEFAULTS = {
  enabled: true,
  // Downtown Phoenix — a starting point, not a surveyed one. Admin moves
  // the pin to where the vehicles actually are.
  base: { label: 'Phoenix, Arizona', lat: 33.4484, lng: -112.0740 },
  // Two miles free, $3 a mile after that, out to twenty-five.
  //
  // The old figures were kilometres chosen for a town: three free out of
  // sixty. Twenty-five miles covers the Phoenix metro — Scottsdale, Tempe,
  // Mesa and Sky Harbor are all inside it — and stops short of Tucson,
  // which is a different location rather than a long delivery.
  freeDistance: 2,
  ratePerUnit: 3,
  maxDistance: 25,
  roadFactor: 1.3,
};

const num = (value, fallback) => (typeof value === 'number' && Number.isFinite(value) ? value : fallback);

// Is this actually a point on earth somebody could have picked? Guards the
// two ways a bad one arrives: a tampered request, and a map that handed
// back undefined.
export function isPoint(p) {
  return !!p
    && typeof p.lat === 'number' && Number.isFinite(p.lat) && Math.abs(p.lat) <= 90
    && typeof p.lng === 'number' && Number.isFinite(p.lng) && Math.abs(p.lng) <= 180;
}

// Fills in whatever the settings document is missing, so one unset field
// can never make a quote come back as NaN.
export function deliverySettings(saved) {
  // Accepts either shape: the stored document ({ base, delivery: {...} })
  // or the already-flattened form the API serves and the browser holds.
  // Without this, passing a flattened object back through would find no
  // .delivery and quietly answer with the defaults — the browser would show
  // $25/distance while the server charged whatever was really set, and both would
  // look correct in isolation.
  const d = saved?.delivery || saved || {};
  const base = saved?.base || {};
  return {
    enabled: d.enabled !== false,
    base: isPoint(base) ? { label: base.label || DEFAULTS.base.label, lat: base.lat, lng: base.lng } : DEFAULTS.base,
    freeDistance: Math.max(0, num(d.freeDistance, DEFAULTS.freeDistance)),
    ratePerUnit: Math.max(0, num(d.ratePerUnit, DEFAULTS.ratePerUnit)),
    maxDistance: Math.max(0, num(d.maxDistance, DEFAULTS.maxDistance)),
    roadFactor: Math.max(1, num(d.roadFactor, DEFAULTS.roadFactor)),
  };
}

// What one leg — a pickup, or a return — costs.
//
//   distance            road-allowed distance from base, rounded to 1 decimal
//   chargeable  what is left after the free allowance
//   fee           pesos, whole
//   ok            false when it is further than we go
//
// A null point means "the default place", which is the base itself: no
// distance, no fee, always allowed. That is the common case and it must
// never be an error.
export function legQuote(point, settings, origin = null) {
  const s = deliverySettings(settings);
  if (!point) return { distance: 0, chargeable: 0, fee: 0, ok: true, atBase: true };
  if (!isPoint(point)) return { distance: 0, chargeable: 0, fee: 0, ok: false, atBase: false, reason: 'invalid' };

  // Measured from where THIS vehicle lives, not from the business's one
  // pin. A Tucson car dropped off in Tucson is a two-mile drive; against
  // the Phoenix pin it is a hundred and ten and would be refused outright.
  // Null origin means the business-wide base, which is every quote made
  // before locations existed — see utils/locations.js.
  const from = isPoint(origin) ? origin : s.base;
  const straight = haversine(from, point);
  const distance = Math.round(straight * s.roadFactor * 10) / 10;
  if (!s.enabled) return { distance, chargeable: 0, fee: 0, ok: false, atBase: false, reason: 'disabled' };
  if (distance > s.maxDistance) return { distance, chargeable: 0, fee: 0, ok: false, atBase: false, reason: 'too_far' };

  const chargeable = Math.max(0, Math.round((distance - s.freeDistance) * 10) / 10);
  return {
    distance,
    chargeable,
    fee: roundMoney(chargeable * s.ratePerUnit),
    ok: true,
    atBase: distance === 0,
  };
}

// Both legs together, which is what goes on the booking. Priced
// separately because they are two separate trips: somebody delivering to
// Mesa and collecting from Scottsdale drives both, and charging once would
// be charging for the shorter of the two.
export function deliveryQuote(pickupPoint, returnPoint, settings, origin = null) {
  const pickup = legQuote(pickupPoint, settings, origin);
  const ret = legQuote(returnPoint, settings, origin);
  return {
    pickup,
    return: ret,
    fee: pickup.ok && ret.ok ? pickup.fee + ret.fee : 0,
    ok: pickup.ok && ret.ok,
    reason: pickup.ok ? ret.reason : pickup.reason,
  };
}

// The sentence to show when a place can't be served. Said here so the
// booking form, the server's rejection and the admin screen all give the
// same reason.
export function deliveryRefusal(reason, settings, origin = null) {
  const s = deliverySettings(settings);
  // The place somebody is actually being turned away from. Saying "we go
  // up to 25 miles from Phoenix" to somebody renting a Flagstaff vehicle
  // is both wrong and confusing.
  const place = (isPoint(origin) && origin.label) || s.base.label;
  if (reason === 'too_far') {
    return `That's further than we deliver — we go up to ${formatDistance(s.maxDistance)} from ${place}. Please call us to arrange it.`;
  }
  if (reason === 'disabled') {
    return `We're only handing over at ${place} at the moment.`;
  }
  if (reason === 'invalid') return 'Please pick a place on the map.';
  return '';
}
