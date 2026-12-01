// Who this deployment belongs to, as the server needs to know it.
//
// The twin of client/src/brand.js. The server does not draw a page, so it
// holds less: the name that signs an email, the city under it, the number
// a client is told to ring, and the address the browser lives at.
//
// Kept as a separate file rather than imported across the boundary because
// the two halves deploy independently — Vercel and Render — and the server
// must not depend on the client's build. The values that appear on both
// sides are the same values; when one changes, the other changes with it.
//
// Anything an admin should be able to change without a developer belongs in
// models/Settings.js instead, not here. This is the deployment's identity:
// what it is called and where it lives.

import { mergeBrand, mergeLocale } from '../utils/brandOverrides.js';
import { setCurrency } from '../utils/money.js';
import { setTimezone, setTimeLocale } from '../utils/phTime.js';
import { setDistanceUnit } from '../utils/distance.js';
import { setOfficePhone } from '../utils/documents.js';

export const BRAND = {
  name: 'RentDrive',
  short: 'RentDrive',
  city: 'Phoenix, Arizona',

  // Where the business operates, and the state those cities are in.
  //
  // These two seed the Location collection on a fresh install — see
  // models/Location.js. They were missing from this file while the client's
  // twin had them, and the first live request seeded a single location
  // called "Main office" from the fallback, because that is all the server
  // knew. The two halves of this file have to agree; that is the whole
  // reason the comment above says so.
  stateCode: 'AZ',
  locations: ['Phoenix', 'Tucson', 'Flagstaff'],
  address: 'Phoenix, Arizona',

  // PLACEHOLDER. 602 is Phoenix, and 555-01xx is the range reserved for
  // fiction, so this cannot ring a real person by accident.
  phone: '(602) 555-0142',

  // The address mail is sent from when nothing is configured.
  //
  // Brevo will only send as an address verified in its account, so this is
  // a fallback rather than a choice — BREVO_SENDER_EMAIL wins, and should
  // be set. When the business buys a domain this becomes
  // bookings@their-domain and nothing else changes.
  senderEmail: 'testrentaridealbay@gmail.com',
};

// Where the browser half of this system is served.
//
// Every link in an email and every Stripe return URL is built from it.
// The environment variable wins, so a preview or a local run points at
// itself; the fallback is the live site.
export const CLIENT_URL = process.env.CLIENT_URL || 'https://rent-a-ride-albay.vercel.app';

// Where this deployment operates, and in what units. The twin of LOCALE in
// client/src/brand.js — the server prints money into emails and refusal
// messages, so it needs the same answer the browser gives.
export const LOCALE = {
  currency: 'USD',
  currencySymbol: '$',
  locale: 'en-US',
  timezone: 'America/Phoenix',
  distanceUnit: 'mi',
};

// The operator's own name, number and locale, once the database has had
// its say.
//
// Called at boot and again whenever the settings are saved. The objects
// above are mutated IN PLACE rather than replaced, because every module
// that reads them imported the object itself — replacing the binding would
// leave forty files holding the old one. This is the only place in the
// system that mutates a module's own export, and the reason it is allowed
// here is that there is exactly one process and exactly one brand.
//
// Blank fields in the database mean "no change", so a deployment nobody
// has configured behaves exactly as it did before this existed.
export function applyBrandOverrides(saved) {
  const brand = mergeBrand(BRAND, saved?.brand);
  for (const key of Object.keys(brand)) BRAND[key] = brand[key];

  const locale = mergeLocale(LOCALE, saved?.locale);
  for (const key of Object.keys(locale)) LOCALE[key] = locale[key];

  // The shared rule files take their configuration through setters so they
  // can be copied to the client unchanged, and they were handed it once at
  // startup. Handed it again, because the answer has changed.
  setCurrency(LOCALE);
  setTimezone(LOCALE.timezone);
  setTimeLocale(LOCALE.locale);
  setDistanceUnit(LOCALE.distanceUnit);
  setOfficePhone(BRAND.phone);

  return { BRAND, LOCALE };
}

// The brand accent, for the one place the server draws anything: email.
//
// The same two values as the client's brand.js. Mail clients strip
// stylesheets and ignore CSS variables, so an email paints with literal
// hex and these have to be spelt out rather than inherited.
export const ACCENT = {
  base: '#b8790a',
  on: '#17130e',
};

// How this system identifies itself to other people's APIs — the geocoder
// asks for it by name, and a request without one is rude and sometimes
// refused.
export const USER_AGENT = `${BRAND.name.replace(/[^A-Za-z]/g, '')}/1.0 (car rental booking, ${BRAND.city})`;
