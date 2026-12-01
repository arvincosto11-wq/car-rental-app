// Rewrite the old Philippine test reviews into American English.
//
//     node scripts/rewriteLegacyReviews.mjs          (dry run, changes nothing)
//     node scripts/rewriteLegacyReviews.mjs --write  (applies it)
//
// WHAT THIS IS FOR, AND WHAT IT IS NOT
//
// The six reviews on the homepage are seeded test data, written in
// Taglish and set in Albay — Legazpi, Camalig, Mayon, Albay Park. They
// came over with the database when the business moved to Arizona, and
// they are now the most readable block of text on the homepage.
//
// This translates what each one already says into American English and
// American places. It does NOT invent a review, change a star rating, or
// add one that was not there. Every rating, author and date stays exactly
// as it was; only the words change, and each new sentence says what the
// old one said. If what you want is real reviews, this script is not it —
// delete the rows instead and let the section hide itself, which it does
// on its own when there are none.
//
// They are still seeded demo data afterwards. Nobody should read a
// sentence below and think a customer wrote it.
//
// SAFETY
//
// Reads MONGO_URI_LIVE and nothing else, so it cannot be pointed at the
// live database by accident through the ordinary MONGO_URI. Refuses to
// write unless --write is passed. Prints every before and after. Matches
// on booking id AND on the exact text it expects to find, so a row that
// has been edited since is skipped rather than overwritten.

import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Booking from '../models/Booking.js';

dotenv.config();

const WRITE = process.argv.includes('--write');

// Each entry: the booking, the first words of the comment as it stands
// now (the guard), and what it becomes.
export const REWRITES = [
  {
    id: '6aa148a1b359e510b2d200af',
    expect: 'Overall satisfied with the rental.',
    text: 'Overall happy with the rental. The car was clean and well looked after. My ID verification '
      + 'took longer than I expected at first, but once it was approved everything moved quickly. '
      + 'Would rent again.',
  },
  {
    id: '6aa152b1105fa5554911ed81',
    expect: 'Good service overall',
    text: 'Good service all round. Our driver on the with-driver booking was on time and happy to work '
      + 'around the stops we wanted on the way up to Sedona. Only wish there were more SUVs available '
      + 'out of Flagstaff.',
  },
  {
    id: '6a89770a8803a126fd7aaa9b',
    expect: 'First time naming try',
    text: 'First time trying a self-drive rental and the ID check was quick — approved within a day. '
      + 'The car was in great condition and came with a full tank. Will definitely book again.',
  },
  {
    id: '6aa154f7105fa5554911eeed',
    expect: 'Napakadali gamitin ng app',
    text: 'The app was very easy to use and the car we rented was spotless. Pick-up in Phoenix was '
      + 'smooth, no hassle at all. Well worth it for a weekend trip up to Sedona.',
  },
  {
    id: '6a9c49062e132a6a171906ab',
    expect: 'Amazing experience from booking to return!',
    text: 'Great experience from booking to return. Customer support answered my questions about the '
      + 'drive to the Grand Canyon quickly, pick-up in Flagstaff was convenient, and the staff were '
      + 'very helpful.',
  },
  {
    id: '6a9d21c54f947105904991c8',
    expect: 'Sulit na sulit!',
    text: 'Really good value. The price was clear from the start with no hidden charges, and the '
      + 'booking was confirmed fast. We took it down to Tucson and it drove beautifully.',
  },
];

// Words and places that mean a review did not come from this country.
// Used only to REPORT rows this script does not know about, never to
// change them — a sweep that edits whatever it matches is how you lose a
// real review that happened to mention a Philippine name.
const LEGACY = /legazpi|albay|camalig|daraga|mayon|cagsawa|sumlang|salugan|\byung\b|\bnamin\b|\bsulit\b|\bwalang\b|\bpapuntang\b|\bmedyo\b|\bsana\b|\bpero\b/i;

async function main() {
  const uri = process.env.MONGO_URI_LIVE;
  if (!uri) {
    console.error('MONGO_URI_LIVE is not set. Add it to server/.env, run this, then remove it again.');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log(WRITE ? '\nWRITING\n' : '\nDRY RUN — nothing will be changed. Pass --write to apply.\n');

  let changed = 0;
  let skipped = 0;

  for (const r of REWRITES) {
    const b = await Booking.findById(r.id).select('carRating').lean();
    if (!b?.carRating?.comment) {
      console.log(`SKIP  ${r.id}  no review on this booking any more`);
      skipped += 1;
      continue;
    }
    const now = b.carRating.comment;
    if (!now.startsWith(r.expect)) {
      console.log(`SKIP  ${r.id}  has changed since this script was written`);
      console.log(`        expected to start: ${r.expect}`);
      console.log(`        actually starts:   ${now.slice(0, 60)}`);
      skipped += 1;
      continue;
    }

    console.log(`${r.id}  ${b.carRating.overall} stars`);
    console.log(`  was: ${now}`);
    console.log(`  now: ${r.text}\n`);

    if (WRITE) {
      await Booking.updateOne({ _id: r.id }, { $set: { 'carRating.comment': r.text } });
    }
    changed += 1;
  }

  // Anything else in the database that still reads as Philippine.
  const rest = await Booking.find({
    'carRating.comment': { $nin: [null, ''] },
    _id: { $nin: REWRITES.map((r) => r.id) },
  }).select('carRating').lean();

  const others = rest.filter((b) => LEGACY.test(b.carRating.comment || ''));
  if (others.length) {
    console.log(`\n${others.length} OTHER review(s) still read as Philippine. NOT touched by this script:`);
    for (const b of others) console.log(`  ${b._id}  ${b.carRating.comment.slice(0, 90)}`);
  } else {
    console.log('\nNo other Philippine-reading reviews in the database.');
  }

  console.log(`\n${changed} rewritten, ${skipped} skipped.`);
  if (!WRITE && changed) console.log('Nothing was saved. Re-run with --write.');

  await mongoose.disconnect();
}

// Only when run, not when imported. The table above is worth reading from
// elsewhere — a preview that shows the before and after without touching
// the database wants exactly it, and importing a module should never
// connect to anything.
if (process.argv[1] && process.argv[1].endsWith('rewriteLegacyReviews.mjs')) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
