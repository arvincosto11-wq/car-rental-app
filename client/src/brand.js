// Who this deployment belongs to.
//
// Everything a new owner would want to change lives here: the name, the
// number people ring, the address, the colour. It exists because this
// system is meant to be sold, and before it the brand was spread across
// nineteen files and the accent was hardcoded in theme.js and again in
// index.css. Renaming meant a sweep, and the sweep would have to be done
// again by whoever bought it.
//
// The rule from here on: no component spells the business name, prints the
// phone number, or picks the accent. They read it from here.
//
// This file has no imports, so anything can use it — including the modules
// shared verbatim with the server, which are forbidden imports of their own
// and take their values through a setter at start-up instead (see
// setOfficePhone in utils/documents.js, called from main.jsx).
//
// TWO PLACES THIS CANNOT REACH, both deliberate:
//
//   index.html — static, served before any JavaScript runs. It holds the
//   tab title, the description, and the Open Graph tags a link preview
//   reads. It is edited by hand.
//
//   The server — it deploys separately and must not depend on the client's
//   build, so it keeps its own copy of the same values in
//   server/config/brand.js. When one changes, the other changes with it.

export const BRAND = {
  // The full name, as it appears in titles, emails and legal text.
  name: 'RentDrive',

  // The same name, where something needs it short. Kept separate because a
  // business whose full name is "Beacon Car Rental of Arizona" wants
  // "Beacon" on a narrow navbar.
  short: 'RentDrive',

  // The wordmark, in two parts: the navbar and the sign-in panels paint the
  // first in the text colour and the second in the accent. A brand whose
  // halves are separate words sets `gap` so they are not run together.
  wordmark: {
    lead: 'Rent',
    accent: 'Drive',
    gap: false,
  },

  // What the admin side calls itself in its own header.
  adminTitle: 'RentDrive Admin',

  // The year the business started trading, shown as "renting since {year}".
  //
  // Null, and that is the honest answer: this is a new company with no
  // history to claim. The badge that showed it hides itself when there is
  // nothing to show, which is also what a buyer needs on their first day.
  since: null,

  // PLACEHOLDER. 602 is Phoenix, and 555-01xx is the range reserved for
  // fiction, so this number cannot ring a real person by accident. Replace
  // it before anybody is invited to call it.
  phone: '(602) 555-0142',

  // PLACEHOLDER, and the domain is not registered. See the trademark note
  // in docs/US-MIGRATION.md before this is printed anywhere real.
  email: 'support@rentdrive.com',

  // Where the vehicles are kept and handed over, in words. The coordinates
  // that price a delivery are a separate thing and live in Settings,
  // because an admin moves the pin without a developer.
  //
  // Deliberately a city rather than a street: inventing a specific address
  // risks landing on a real business.
  address: 'Phoenix, Arizona',
  city: 'Phoenix',
  state: 'Arizona',
  stateCode: 'AZ',

  // Every city the business operates from, headquarters first. Phase 7
  // turns these into real locations a vehicle belongs to; until then they
  // are the places the copy is allowed to name.
  locations: ['Phoenix', 'Tucson', 'Flagstaff'],

  // When somebody can actually reach a person.
  //
  // These are the hours the system already enforces — OPEN_HOUR 7 and
  // CLOSE_HOUR 20 in utils/phTime.js — rather than a claim made separately
  // from them. The site used to promise 24/7 support in three places, which
  // no small rental business keeps and a customer can hold you to.
  hours: '7am to 8pm, seven days a week',

  // The square mark: a gold tile with the hand-drawn car on it.
  //
  // Square because every place that shows it is small and round — 28px in
  // the admin sidebar, 30px in the footer, 36px on the admin sign-in, 72px
  // on the auth panel, all cropped to a circle. The horizontal lockup that
  // pairs the car with the wordmark is in public/logo-wordmark.svg (and a
  // -dark twin) and nothing uses it yet; it is there for a header, an
  // email banner or a link preview when one of those is built.
  logo: '/logo.svg',

  // What the footer says beneath the copyright line.
  tagline: 'Keys in hand. Miles ahead.',
  strapline: 'Well-kept vehicles across Arizona, from a team that treats every trip like its own.',

  // Social accounts, if there are any.
  //
  // Empty, because this business has none yet — and the footer now checks
  // rather than assuming, so no column of dead links appears. A buyer fills
  // these in and the column comes back.
  social: {
    facebookUrl: '',
    facebookName: '',
    facebookHandle: '',
    messengerUrl: '',
  },
};

// Where this deployment operates, and in what units.
//
// NOTHING READS THESE YET. They are here so that the move to dollars, to a
// real timezone and to miles each has a place to read from rather than
// inventing one — see docs/US-MIGRATION.md, phases 2 to 4. Until then the
// peso is still spelt out in 56 files and the offset still lives inside
// utils/phTime.js, which is why those two phases exist.
export const LOCALE = {
  currency: 'USD',
  currencySymbol: '$',
  locale: 'en-US',
  // An IANA zone, never a label like "Mountain Time". A label is wrong for
  // half the year anywhere daylight saving applies — and for Arizona, which
  // does not observe it, a label is wrong in the other direction: the state
  // matches Pacific time in summer and Mountain time in winter.
  timezone: 'America/Phoenix',
  distanceUnit: 'mi',
};

// The brand accent.
//
// Still gold, and worth saying why it stayed: it was pulled from the
// Rent-A-Ride Philippines logo ring, so the reason for it left with that
// brand. It is kept because it reads well in both themes, and because a
// palette is a decision to make deliberately rather than in passing. It now
// lives in one file, so changing it is a five-minute job whenever that
// decision gets made.
//
// Red is deliberately not here. It is not a brand colour and never changes
// with one: it means something has gone wrong, in any livery.
export const ACCENT = {
  base: '#b8790a',
  dark: '#e8a100',
  tint: '#faedc7',
  tintDark: 'rgba(232,161,0,0.15)',
  tintBorder: '#edd693',
  tintBorderDark: '#5a4415',

  // Gold as TEXT, which is a different colour from gold as a fill.
  //
  // #b8790a is a fine button or border, but as small text on a white card it
  // measures about 3.5:1 — under the 4.5:1 small text needs to stay legible.
  // The darker ink reads at about 7:1 and still looks like the same gold.
  // Dark mode never had the problem: #e8a100 on #242526 is already 7:1.
  ink: '#7c4a03',
  inkDark: '#e8a100',

  // What reads on top of a gold fill.
  on: '#17130e',
};
