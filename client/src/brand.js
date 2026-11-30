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
  //
  // The app used to carry two spellings — "Rent-a-Ride Albay" in page
  // titles and "Rent-A-Ride Albay" in the footer and the damage clause.
  // One name, one spelling; the capital A is gone.
  name: 'Rent-a-Ride Albay',

  // The wordmark. Shorter, for the navbar and the sign-in panels where the
  // place name would crowd the logo.
  short: 'Rent-a-Ride',

  // What the admin side calls itself in its own header.
  adminTitle: 'Rent-a-Ride Admin',

  // The year the business started trading. Shown as "since {year}".
  //
  // UNVERIFIED. It has never been confirmed with the owner and should be
  // before it appears in anything a customer reads.
  since: 2018,

  phone: '0950-651-0479',

  // Where the vehicles are kept and handed over, in words. The coordinates
  // that price a delivery are a separate thing and live in Settings, because
  // an admin moves the pin without a developer.
  address: 'Salugan, Camalig, Albay',
  city: 'Legazpi City',

  // When somebody can actually reach a person.
  //
  // UNVERIFIED, and the most likely of these to be wrong. "24/7" is printed
  // in the footer, on the home page and in the help page, and no small
  // rental business answers the phone at four in the morning. It is a
  // promise a customer can hold the business to.
  hours: '24/7',

  // The part of the name the wordmark sets in the accent colour: the
  // navbar paints "Rent-a-Ride" in the text colour and "Albay" in gold.
  region: 'Albay',

  // What the footer says beneath the copyright line.
  tagline: 'Your Journey. Our Commitment.',
  strapline: "Well-maintained rides across Albay, with a team that treats every trip like it's our own.",

  logo: '/logo.png',

  social: {
    facebookUrl: 'https://www.facebook.com/rentaridealbaybranch',
    facebookName: 'Rent-A-Ride Albay',
    facebookHandle: '@rentaridealbay',
    messengerUrl: 'https://m.me/rentaridealbaybranch',
  },
};

// Where this deployment operates, and in what units.
//
// NOTHING READS THESE YET. They are here so that the move to dollars, to a
// real timezone and to miles each has a place to read from rather than
// inventing one — see docs/US-MIGRATION.md, phases 2 to 4. Until then the
// peso is still spelt out in 56 files and the offset still lives inside
// utils/phTime.js.
export const LOCALE = {
  currency: 'PHP',
  currencySymbol: '₱',
  locale: 'en-PH',
  // An IANA zone, never a label like "Mountain Time". A label is wrong for
  // half the year anywhere that daylight saving applies.
  timezone: 'Asia/Manila',
  distanceUnit: 'km',
};

// The brand accent.
//
// Gold, pulled from the Rent-A-Ride Philippines logo ring. It lives here
// rather than in theme.js because it belongs to whoever owns the brand, and
// theme.js is the mechanism rather than the decision.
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
