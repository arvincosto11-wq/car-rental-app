// Put the US vehicle line-up in place: one popular vehicle per type, each
// with its own photo, and hide every other vehicle by archiving it.
//
//     MONGO_URI=mongodb://localhost:27017/car-rental node scripts/seedUsVehicles.mjs
//         says what it would create, update and archive, and writes nothing
//     ... node scripts/seedUsVehicles.mjs --apply
//         does it
//
// LOCAL ONLY unless told otherwise. It reads MONGO_URI from the command
// line, never from .env, and refuses any host that is not this machine.
// Running it against the live database takes a separate flag,
// --production-approved, which switches to MONGO_URI_LIVE from .env. That
// flag exists for one run, after the owner has seen the dry run against
// the live data and said yes. The connection string is never printed:
// only the database's name.
//
// SAFE TO RUN TWICE. A vehicle is matched on brand and model, ignoring
// case, so a second run finds what the first one made and changes nothing.
// The existing Honda Civic is updated where it stands rather than
// duplicated, which keeps its bookings and reviews attached to it.
//
// NOTHING IS DELETED. A company vehicle outside the line-up is archived
// (a host's vehicle is left as it is; see below), the same
// two fields PUT /cars/:id/archive sets, so it leaves every listing while
// its past bookings, receipts and reviews keep working, and Archived
// vehicles in the admin can bring it back. The dry run lists any upcoming
// booking on a vehicle it would archive, because archiving does not cancel
// it: somebody still has to deal with that booking.
//
// PHOTOS are files in the website itself (client/public/vehicles), so the
// addresses are paths on the site, not ImageKit links. The smaller one is
// the vehicle's main photo, used on cards and lists; the larger one is its
// gallery photo on the vehicle's own page. Either can be replaced later
// through the admin screen like any other photo.
import dns from 'dns';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import Car from '../models/Car.js';
import Booking from '../models/Booking.js';

const apply = process.argv.includes('--apply');
const production = process.argv.includes('--production-approved');

const photo = (name) => ({
  image: `/vehicles/${name}-1200.jpg`,
  photos: [{ url: `/vehicles/${name}-2400.jpg`, fileId: '' }],
  imageFileId: '',
  // The home page builds both "Pick your ride" and the search card's
  // "from $X a day" out of featured vehicles only. A vehicle in the line-up
  // that is not featured has no price on the search card for its type.
  featured: true,
});

// Prices are US dollars a day, which is what pricePerDay holds everywhere
// else in the app. Years apply only to vehicles this creates: an existing
// record keeps its own.
const LINEUP = [
  {
    brand: 'Toyota', model: 'Corolla', year: 2024, category: 'Sedan', seats: 5,
    transmission: 'Automatic', fuelType: 'Petrol', pricePerDay: 55, color: 'White',
    description: 'Toyota Corolla sedan. Five seats, automatic, and easy on fuel for city driving and long highway runs.',
    ...photo('corolla'),
  },
  {
    brand: 'Honda', model: 'Civic', year: 2024, category: 'Hatchback', seats: 5,
    transmission: 'Automatic', fuelType: 'Petrol', pricePerDay: 55, color: 'Grey',
    description: 'Honda Civic hatchback. Five seats, automatic, with a rear seat that folds down for extra luggage.',
    ...photo('civic'),
  },
  {
    brand: 'Toyota', model: 'RAV4', year: 2024, category: 'SUV', seats: 5,
    transmission: 'Automatic', fuelType: 'Petrol', pricePerDay: 80, color: 'Silver',
    description: 'Toyota RAV4 SUV. Five seats, automatic, with room for luggage and outdoor gear.',
    ...photo('rav4'),
  },
  {
    brand: 'Chrysler', model: 'Pacifica', year: 2024, category: 'Van', seats: 7,
    transmission: 'Automatic', fuelType: 'Petrol', pricePerDay: 100, color: 'Silver',
    description: 'Chrysler Pacifica minivan. Seven seats, automatic, with sliding doors on both sides.',
    ...photo('pacifica'),
  },
  {
    brand: 'Ford', model: 'F-150', year: 2024, category: 'Truck', seats: 5,
    transmission: 'Automatic', fuelType: 'Petrol', pricePerDay: 110, color: 'Blue',
    description: 'Ford F-150 pickup truck. Five seats in the cab, automatic, with an open bed for cargo.',
    ...photo('f150'),
  },
  {
    brand: 'Harley-Davidson', model: 'Street Glide', year: 2024, category: 'Motorcycle', seats: 2,
    transmission: 'Manual', fuelType: 'Petrol', pricePerDay: 200, color: 'Grey',
    // A rider, not a chauffeur: nobody books a driver for a motorcycle.
    availableBookingTypes: ['self-drive'],
    description: 'Harley-Davidson Street Glide touring motorcycle, with saddlebags and room for a passenger. A motorcycle license is required.',
    ...photo('streetglide'),
  },
];

// Fields an update may change. year is left out: an existing vehicle's
// year is a fact about that vehicle, not part of the line-up.
const UPDATABLE = ['category', 'seats', 'transmission', 'fuelType', 'pricePerDay', 'color',
  'description', 'image', 'imageFileId', 'photos', 'availableBookingTypes', 'featured'];

const LOCAL_HOSTS = ['localhost', '127.0.0.1', '[::1]', '::1'];

function hostsOf(address) {
  const rest = address.replace(/^mongodb(\+srv)?:\/\//, '');
  const authority = rest.split('/')[0];
  const hosts = authority.includes('@') ? authority.slice(authority.lastIndexOf('@') + 1) : authority;
  return hosts.split(',').map((h) => h.replace(/:\d+$/, '').toLowerCase());
}

function pickUri() {
  if (production) {
    dotenv.config();
    if (!process.env.MONGO_URI_LIVE) {
      console.error('--production-approved needs MONGO_URI_LIVE set. Nothing was done.');
      process.exit(1);
    }
    return process.env.MONGO_URI_LIVE;
  }
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('Set MONGO_URI to a database on this machine, e.g. mongodb://localhost:27017/car-rental');
    process.exit(1);
  }
  if (!hostsOf(uri).every((h) => LOCAL_HOSTS.includes(h))) {
    console.error('MONGO_URI is not a database on this machine. This script only writes to localhost');
    console.error('unless it is run with --production-approved. Nothing was done.');
    process.exit(1);
  }
  return uri;
}

async function ensureSrvLookupWorks(address) {
  const host = (address.match(/@([^/?,]+)/) || [])[1];
  if (!address.startsWith('mongodb+srv://') || !host) return;
  try {
    await dns.promises.resolveSrv(`_mongodb._tcp.${host}`);
  } catch {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

const sameText = (a, b) => String(a || '').trim().toLowerCase() === String(b || '').trim().toLowerCase();
const label = (car) => `${car.brand} ${car.model}${car.year ? ` ${car.year}` : ''}`;
const show = (v) => (Array.isArray(v) ? JSON.stringify(v.map((p) => (p && p.url) || p)) : JSON.stringify(v));

function differences(car, wanted) {
  const out = [];
  for (const key of UPDATABLE) {
    if (!(key in wanted)) continue;
    const now = key === 'photos'
      ? (car.photos || []).map((p) => ({ url: p.url, fileId: p.fileId || '' }))
      : car[key];
    if (JSON.stringify(now) !== JSON.stringify(wanted[key])) out.push([key, now, wanted[key]]);
  }
  return out;
}

async function run() {
  const uri = pickUri();
  await ensureSrvLookupWorks(uri);
  await mongoose.connect(uri);
  console.log(`Database: ${mongoose.connection.name}${production ? ' (LIVE)' : ' (this machine)'}`);
  console.log(apply ? 'Writing.\n' : 'Dry run: nothing will be written.\n');

  const all = await Car.find().lean();
  const now = new Date();
  const keep = new Set();

  for (const wanted of LINEUP) {
    const matches = all.filter((c) => sameText(c.brand, wanted.brand) && sameText(c.model, wanted.model));
    // Prefer a vehicle that is still listed, then the oldest, so a second
    // run lands on the same record the first one did.
    matches.sort((a, b) => (a.archived === true) - (b.archived === true) || a._id.toString().localeCompare(b._id.toString()));
    const car = matches[0];

    if (!car) {
      console.log(`CREATE  ${label(wanted)}  ${wanted.category}, ${wanted.seats} seats, $${wanted.pricePerDay} a day`);
      if (apply) {
        const made = await Car.create({ ...wanted, status: 'published', isAvailable: true });
        keep.add(String(made._id));
      }
      continue;
    }

    keep.add(String(car._id));
    if (car.owner) {
      console.log(`LEAVE   ${label(car)}  matches the line-up but is a host's vehicle: not changed`);
      continue;
    }
    if (matches.length > 1) {
      console.log(`  note: ${matches.length} records are ${wanted.brand} ${wanted.model}; using the one listed first, the others are treated as old vehicles.`);
    }
    const diff = differences(car, wanted);
    const unarchive = car.archived === true;
    if (!diff.length && !unarchive) {
      console.log(`OK      ${label(car)}  already matches`);
      continue;
    }
    console.log(`UPDATE  ${label(car)}`);
    for (const [key, from, to] of diff) console.log(`          ${key}: ${show(from)} -> ${show(to)}`);
    if (unarchive) console.log('          archived: true -> false');
    if (apply) {
      const set = Object.fromEntries(diff.map(([key, , to]) => [key, to]));
      if (unarchive) Object.assign(set, { archived: false, archivedAt: null });
      await Car.updateOne({ _id: car._id }, { $set: set });
    }
  }

  const outside = all.filter((c) => !keep.has(String(c._id)) && c.archived !== true);
  // A host's vehicle is listed under the host's agreement with the
  // business, not the business's own say-so. Taking it off the site is the
  // host's call (or the admin's, one vehicle at a time, through the
  // screens that already handle consignments), so this leaves them alone.
  const hosts = outside.filter((c) => c.owner);
  const old = outside.filter((c) => !c.owner);
  console.log();
  for (const car of hosts) {
    console.log(`LEAVE   ${label(car)}  ${car.category || 'no type'}, a host's vehicle: not archived`);
  }
  if (!old.length) console.log('Nothing to archive.');
  for (const car of old) {
    const upcoming = await Booking.countDocuments({
      car: car._id, status: { $in: ['pending', 'confirmed'] }, endDate: { $gte: now },
    });
    const past = await Booking.countDocuments({ car: car._id });
    const state = car.status === 'draft' ? 'draft' : 'listed';
    console.log(`ARCHIVE ${label(car)}  ${car.category || 'no type'}, ${state}${car.plateNumber ? `, plate ${car.plateNumber}` : ''}, ${past} booking${past === 1 ? '' : 's'} on record`
      + (upcoming ? `, ${upcoming} STILL UPCOMING (archiving does not cancel ${upcoming === 1 ? 'it' : 'them'})` : ''));
    if (apply) await Car.updateOne({ _id: car._id }, { $set: { archived: true, archivedAt: now } });
  }

  console.log(apply ? '\nDone.' : '\nDry run finished. Run again with --apply to make these changes.');
  await mongoose.disconnect();
}

run().catch(async (err) => {
  console.error(`Failed: ${err.message}`);
  await mongoose.disconnect().catch(() => {});
  process.exit(1);
});
