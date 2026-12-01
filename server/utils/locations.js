// What a location means to a quote.
//
// This file is copied verbatim between the server and the client (see
// client/src/utils/locations.js) and imports only its sibling tax.js. The
// city shown on a vehicle card, the pin a delivery is measured from and
// the tax on the receipt all have to agree, and two copies of these rules
// would be two answers.
//
// The model itself is server-side — see server/models/Location.js, which
// is also where the reasoning about why locations are records lives.

import { taxSettings } from './tax.js';

// The pin a delivery from this location is measured from.
//
// Null when the location has no pin yet, which is a real state: admin can
// name a city before standing on a map and placing it. Callers fall back
// to the business-wide base in Settings, which is what every quote used
// before locations existed.
export function locationPoint(location) {
  // Checked for emptiness BEFORE being turned into a number, because
  // Number(null) is 0 and Number('') is 0 — so an unpinned city read as a
  // pin at zero degrees, a real place in the Gulf of Guinea, and every
  // delivery from that city was priced at nine and a half thousand miles.
  const empty = (v) => v === null || v === undefined || v === '';
  if (empty(location?.lat) || empty(location?.lng)) return null;
  const lat = Number(location.lat);
  const lng = Number(location.lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { label: locationLabel(location), lat, lng };
}

// 'Phoenix, AZ' for a sentence, 'Phoenix' for a card.
export const locationLabel = (location) => (location?.label || location?.name || '');
export const locationName = (location) => (location?.name || '');

export const isRetired = (location) => !!location?.retiredAt;

// The tax rates that apply at this location.
//
// A location with override off takes the business-wide rates, which is the
// normal case and the one a fresh install is in. Override on means
// somebody has looked up this city's real rates, and then they win
// outright rather than being added to the business-wide ones — a surcharge
// counted twice is worse than a surcharge missed.
//
// Returns a settings-shaped object, so it can be handed straight to
// taxOn() in place of the settings document.
export function taxFor(location, settings) {
  if (!location?.tax?.override) return settings;
  const business = taxSettings(settings);
  return {
    tax: {
      // Switching tax off is a business-wide decision, not a per-city one:
      // a location cannot opt into charging tax while the business says no.
      enabled: business.enabled,
      salesPercent: location.tax.salesPercent || 0,
      surchargePercent: location.tax.surchargePercent || 0,
      airportPercent: location.tax.airportPercent || 0,
    },
  };
}

// Which vehicles belong to a chosen city.
//
// Used by the vehicle list, where the city is a filter rather than a gate:
// an empty choice means every city, because somebody who does not yet know
// the business has three should still see all of it.
export function matchesLocation(car, locationId) {
  if (!locationId) return true;
  const id = car?.location?._id || car?.location;
  return String(id || '') === String(locationId);
}

// Why this location cannot be saved as asked.
//
// Said here so the admin screen and the route refuse for the same reasons
// in the same words.
export function locationProblem(fields = {}, { existingNames = [] } = {}) {
  const name = String(fields.name || '').trim();
  if (!name) return 'Give this location a name — the city is usually enough.';
  if (name.length > 60) return 'That name is too long for a vehicle card.';
  const taken = existingNames.some((n) => String(n).trim().toLowerCase() === name.toLowerCase());
  if (taken) return `There is already a location called ${name}.`;

  // A pin is optional, but half a pin is not: one coordinate without the
  // other is how a delivery ends up measured from the Gulf of Guinea.
  const hasLat = fields.lat !== null && fields.lat !== undefined && fields.lat !== '';
  const hasLng = fields.lng !== null && fields.lng !== undefined && fields.lng !== '';
  if (hasLat !== hasLng) return 'Place the pin on the map, or leave it off entirely.';
  if (hasLat && !locationPoint(fields)) return 'That pin is not a place on earth. Please pick it again on the map.';

  if (fields.tax?.override) {
    for (const key of ['salesPercent', 'surchargePercent', 'airportPercent']) {
      const value = Number(fields.tax[key]);
      if (!Number.isFinite(value) || value < 0 || value > 100) {
        return 'A tax rate has to be between 0 and 100 per cent.';
      }
    }
  }
  return '';
}
