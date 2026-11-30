// How far apart two places are, in whatever the deployment measures in.
//
// Earth does not care which unit anybody uses, so the great-circle maths
// is done once and converted at the end. The unit is configuration, like
// the currency and the timezone — a buyer in Canada measures in kilometres
// and nothing else about the delivery rules changes.
//
// WHY NOT JUST RENAME KM TO MILES. The field was called `km` and held
// kilometres, which was honest. Calling it `miles` and holding miles would
// be honest too, right up until somebody sells the system to a business
// that works in kilometres and inherits a field called `miles`. Neither
// the maths nor the settings name a unit now; only the label does.
//
// This file is copied verbatim between client and server. It imports
// nothing, and takes its unit through a setter at start-up, the same way
// money.js and phTime.js take theirs.

const EARTH_RADIUS_KM = 6371;
const MILES_PER_KM = 0.621371;

let unit = 'mi';

export const setDistanceUnit = (next) => {
  if (next === 'mi' || next === 'km') unit = next;
};

export const distanceUnit = () => unit;

// What to print after a number. Short, because it sits inside a sentence
// about a fee rather than standing on its own.
export const distanceLabel = () => unit;

// The long form, for a sentence that reads better with the word.
export const distanceWord = (n) => {
  if (unit === 'km') return n === 1 ? 'kilometer' : 'kilometers';
  return n === 1 ? 'mile' : 'miles';
};

const toRad = (deg) => (deg * Math.PI) / 180;

const isPoint = (p) => !!p
  && typeof p.lat === 'number' && Number.isFinite(p.lat) && Math.abs(p.lat) <= 90
  && typeof p.lng === 'number' && Number.isFinite(p.lng) && Math.abs(p.lng) <= 180;

// Great-circle distance between two points, in the configured unit.
export function haversine(a, b) {
  if (!isPoint(a) || !isPoint(b)) return null;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  const km = 2 * EARTH_RADIUS_KM * Math.asin(Math.min(1, Math.sqrt(h)));
  return unit === 'km' ? km : km * MILES_PER_KM;
}

// A speed, converted from what the tracker reports.
//
// The hardware answers in km/h whatever country it is bolted into, so this
// is a real conversion rather than a relabel: printing 42 km/h as "42 mph"
// would overstate it by sixty per cent, on a screen somebody uses to decide
// whether a vehicle is moving.
export const formatSpeed = (kmh) => {
  const n = Math.max(0, Number(kmh) || 0);
  if (unit === 'km') return `${Math.round(n)} km/h`;
  return `${Math.round(n * MILES_PER_KM)} mph`;
};

// A distance with its unit, to one decimal — which is as precise as a
// straight line multiplied by a road factor deserves to be.
export const formatDistance = (n) => `${Math.round((Number(n) || 0) * 10) / 10} ${distanceLabel()}`;
