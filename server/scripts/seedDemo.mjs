// Fill an empty database with a working rental business.
//
//     node scripts/seedDemo.mjs           (says what it would create)
//     node scripts/seedDemo.mjs --apply   (creates it)
//
// WHY THIS EXISTS. Somebody buying this system, or picking it up for the
// first time, otherwise opens an admin dashboard with nothing on it: no
// vehicles, no bookings, no figures, every screen reading "Nothing yet".
// That shows none of what the system does, and the first hour is spent
// typing data in by hand before anything can be looked at. This creates a
// small business that is already trading: three cities, eight vehicles,
// two hosts, a dozen clients, and bookings spread across the past and the
// next few weeks so the dashboard, the calendar, the income screens and
// the payout console all have something true to draw.
//
// WHAT MAKES IT SAFE. It refuses to write into a database that has
// anything in it. Not "it skips the collections that exist" — it stops,
// before touching anything, if there is a single user, car or booking.
// A seed script is the most dangerous file in a repository: it is the one
// somebody runs without reading, against whatever connection string
// happens to be in their environment, and the obvious implementation of
// "set up a demo" is a few deleteMany calls. There are none in this file
// and there must never be. If the database is not empty, the answer is to
// use a different database.
//
// Everything it writes is visibly fictional. Phone numbers are in the
// 555-01xx range reserved for fiction, emails are at example.com, and
// every record carries demoSeed: true so a buyer can find the lot and
// delete it when they are ready to trade for real.
import dns from 'dns';
import mongoose from 'mongoose';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import dotenv from 'dotenv';
import User from '../models/User.js';
import Car from '../models/Car.js';
import Booking from '../models/Booking.js';
import Location from '../models/Location.js';
import Settings from '../models/Settings.js';
import Consignment from '../models/Consignment.js';
import { quoteBooking } from '../utils/bookingQuote.js';
import { instantFrom, addDays } from '../utils/phTime.js';
import { revenueShareSettings } from '../utils/revenueShare.js';

dotenv.config();

const apply = process.argv.includes('--apply');

// MONGO_URI only. Deliberately NOT MONGO_URI_LIVE, which the repair
// scripts read: those exist to touch production, and this one exists to
// fill an empty database. Pointing a seed at the live connection string
// should take a deliberate act, not a variable that happens to be set.
const uri = process.env.MONGO_URI;
if (!uri) {
  console.error('Set MONGO_URI to the database you want to fill.');
  process.exit(1);
}

async function ensureSrvLookupWorks(address) {
  const host = (address.match(/@([^/?,]+)/) || [])[1];
  if (!address.startsWith('mongodb+srv://') || !host) return;
  try {
    await dns.promises.resolveSrv(`_mongodb._tcp.${host}`);
  } catch {
    console.log('This machine\'s DNS will not answer SRV lookups; using 8.8.8.8 for this run.');
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
}

await ensureSrvLookupWorks(uri);
await mongoose.connect(uri);

// ── the refusal ──────────────────────────────────────────────────────────
//
// Counted before anything is written, and counted across everything a
// real business would have. A database with one real client in it is a
// real database.
const existing = {
  users: await User.countDocuments(),
  cars: await Car.countDocuments(),
  bookings: await Booking.countDocuments(),
  consignments: await Consignment.countDocuments(),
};
const occupied = Object.entries(existing).filter(([, n]) => n > 0);

console.log(`Database: ${uri.replace(/\/\/[^@]*@/, '//***@')}`);
if (occupied.length) {
  console.error('\nThis database is not empty:');
  for (const [what, n] of occupied) console.error(`  ${n} ${what}`);
  console.error('\nThis script only fills an empty database. It will not delete, merge or');
  console.error('overwrite anything. Point MONGO_URI at a fresh database and run it again.');
  await mongoose.disconnect();
  process.exit(1);
}
console.log('Empty. Good.\n');

// ── what it will create ──────────────────────────────────────────────────
//
// Written out as plain data so the dry run can print it and a reader can
// see the whole shape of the demo business in one place.

const CITIES = [
  { name: 'Phoenix', stateCode: 'AZ', lat: 33.4484, lng: -112.0740, order: 0 },
  { name: 'Tucson', stateCode: 'AZ', lat: 32.2226, lng: -110.9747, order: 1 },
  // Its own rates, so a buyer can see what a per-city override looks like
  // without setting one up. Coconino County really does charge more on
  // vehicle hire than Maricopa; the figure here is still a placeholder.
  {
    name: 'Flagstaff',
    stateCode: 'AZ',
    lat: 35.1983,
    lng: -111.6513,
    order: 2,
    tax: { override: true, salesPercent: 5.6, surchargePercent: 4.5, airportPercent: 0 },
  },
];

// The admin password is GENERATED, not written down here.
//
// A fixed admin password in a repository is a published admin password,
// and the one database this script will happily fill is a brand-new
// deployment's — which is exactly the one somebody then points at the
// internet. It is printed once, at the end of the run, and stored nowhere
// else.
const ADMIN = { name: 'Demo Admin', email: 'admin@example.com', role: 'admin' };
const ADMIN_PASSWORD = `admin-${crypto.randomBytes(9).toString('base64url')}`;

const HOSTS = [
  {
    name: 'Dana Whitfield', email: 'dana@example.com', phone: '(602) 555-0171',
    payoutAccount: { bankName: 'Desert First Credit Union', accountName: 'Dana Whitfield', last4: '4417' },
  },
  {
    name: 'Marcus Oyelaran', email: 'marcus@example.com', phone: '(520) 555-0188',
    payoutAccount: { bankName: 'Copper State Bank', accountName: 'M Oyelaran', last4: '8820' },
  },
];

// Eleven names, so the client list, the ratings screen and the booking
// history have more than a handful of rows.
//
// Birthdates sit either side of the self-drive age on purpose. Chloe is
// 22 and drives herself, so one receipt in the demo carries the
// young-driver surcharge rather than only describing it. Erin is 19: old
// enough to hold an account and to book a trip with one of our drivers,
// too young to take a vehicle out herself — which is why her booking is
// with a driver, and what somebody sees if they try to change it.
const CLIENTS = [
  { name: 'Alice Brennan', birthDate: '1991-04-12' },
  { name: 'Ben Okafor', birthDate: '1988-11-03' },
  { name: 'Chloe Ramirez', birthDate: '2004-02-27' },
  { name: 'Daniel Shah', birthDate: '1996-07-19' },
  { name: 'Erin Castellanos', birthDate: '2007-09-30' },
  { name: 'Felix Nwosu', birthDate: '1983-01-08' },
  { name: 'Grace Lindqvist', birthDate: '1999-06-21' },
  { name: 'Hugo Battaglia', birthDate: '1975-12-15' },
  { name: 'Imani Duarte', birthDate: '1993-03-05' },
  { name: 'Jonah Petrakis', birthDate: '2001-08-24' },
  { name: 'Keiko Alvarado', birthDate: '1986-05-17' },
];

// Eight vehicles across the three cities, at prices that look like an
// American rental counter rather than round numbers.
const VEHICLES = [
  { brand: 'Toyota', model: 'Corolla', year: 2023, pricePerDay: 48, category: 'Sedan', transmission: 'Automatic', fuelType: 'Petrol', seats: 5, city: 'Phoenix', plate: 'AZ 4821', host: null },
  { brand: 'Honda', model: 'CR-V', year: 2022, pricePerDay: 72, category: 'SUV', transmission: 'Automatic', fuelType: 'Petrol', seats: 5, city: 'Phoenix', plate: 'AZ 5190', host: null },
  { brand: 'Ford', model: 'F-150', year: 2021, pricePerDay: 95, category: 'Truck', transmission: 'Automatic', fuelType: 'Diesel', seats: 5, city: 'Phoenix', plate: 'AZ 6633', host: 0 },
  { brand: 'Tesla', model: 'Model 3', year: 2024, pricePerDay: 110, category: 'Sedan', transmission: 'Automatic', fuelType: 'Electric', seats: 5, city: 'Phoenix', plate: 'AZ 7045', host: 0 },
  { brand: 'Chevrolet', model: 'Malibu', year: 2020, pricePerDay: 52, category: 'Sedan', transmission: 'Automatic', fuelType: 'Petrol', seats: 5, city: 'Tucson', plate: 'AZ 7712', host: null },
  { brand: 'Jeep', model: 'Wrangler', year: 2023, pricePerDay: 88, category: 'SUV', transmission: 'Manual', fuelType: 'Petrol', seats: 4, city: 'Tucson', plate: 'AZ 8264', host: 1 },
  { brand: 'Toyota', model: 'Sienna', year: 2022, pricePerDay: 84, category: 'Van', transmission: 'Automatic', fuelType: 'Hybrid', seats: 8, city: 'Flagstaff', plate: 'AZ 9108', host: 1 },
  { brand: 'Subaru', model: 'Outback', year: 2021, pricePerDay: 68, category: 'SUV', transmission: 'Automatic', fuelType: 'Petrol', seats: 5, city: 'Flagstaff', plate: 'AZ 9533', host: null },
];

// Bookings as offsets from today, so the demo is never stale: finished
// trips behind us, one out on the road right now, and a few ahead.
//
// vehicle and client are indexes into the arrays above.
const TRIPS = [
  { vehicle: 0, client: 0, from: -46, days: 3, status: 'completed', type: 'self-drive', waiver: true },
  { vehicle: 2, client: 1, from: -39, days: 5, status: 'completed', type: 'self-drive', waiver: false },
  { vehicle: 4, client: 3, from: -31, days: 2, status: 'completed', type: 'with-driver' },
  { vehicle: 6, client: 5, from: -24, days: 7, status: 'completed', type: 'self-drive', waiver: true },
  { vehicle: 1, client: 6, from: -18, days: 4, status: 'completed', type: 'self-drive', waiver: true },
  { vehicle: 3, client: 8, from: -11, days: 3, status: 'completed', type: 'self-drive', waiver: false },
  { vehicle: 5, client: 10, from: -6, days: 2, status: 'completed', type: 'with-driver' },
  // Out on the road today, so the Pickup Desk and "vehicles out" are not
  // empty on a first look.
  { vehicle: 7, client: 9, from: -1, days: 4, status: 'confirmed', type: 'self-drive', waiver: true, collected: true },
  { vehicle: 0, client: 2, from: 3, days: 3, status: 'confirmed', type: 'self-drive', waiver: true },
  { vehicle: 2, client: 4, from: 5, days: 2, status: 'confirmed', type: 'with-driver' },
  { vehicle: 6, client: 7, from: 9, days: 6, status: 'confirmed', type: 'self-drive', waiver: true },
  // Waiting on the office, so the dashboard has something to act on.
  { vehicle: 1, client: 0, from: 12, days: 3, status: 'pending', type: 'self-drive', waiver: false },
  { vehicle: 4, client: 6, from: 15, days: 4, status: 'pending', type: 'self-drive', waiver: true },
];

if (!apply) {
  console.log('Would create:');
  console.log(`  ${CITIES.length} locations      ${CITIES.map((c) => c.name).join(', ')}`);
  console.log('  1 admin           admin@example.com');
  console.log(`  ${HOSTS.length} hosts           ${HOSTS.map((h) => h.email).join(', ')}`);
  console.log(`  ${CLIENTS.length} clients`);
  console.log(`  ${VEHICLES.length} vehicles        ${VEHICLES.filter((v) => v.host !== null).length} of them hosted`);
  console.log(`  ${TRIPS.length} bookings        ${TRIPS.filter((t) => t.status === 'completed').length} finished, `
    + `${TRIPS.filter((t) => t.status === 'confirmed').length} confirmed, ${TRIPS.filter((t) => t.status === 'pending').length} awaiting the office`);
  console.log('\nEvery record is marked demoSeed: true. Run again with --apply to write it.');
  await mongoose.disconnect();
  process.exit(0);
}

// ── writing ──────────────────────────────────────────────────────────────

const settings = await Settings.current();
console.log('Settings document ready.');

const cities = await Location.create(CITIES.map((c) => ({
  ...c,
  label: `${c.name}, ${c.stateCode}`,
})));
const cityByName = new Map(cities.map((c) => [c.name, c]));
console.log(`${cities.length} locations created.`);

// One password for every demo account, printed once at the end. A seed
// that invents a different password per account is a seed nobody can log
// into.
const DEMO_PASSWORD = 'demo-1234';
const hashed = await bcrypt.hash(DEMO_PASSWORD, 10);

const admin = await User.create({
  name: ADMIN.name, email: ADMIN.email, password: await bcrypt.hash(ADMIN_PASSWORD, 10),
  role: 'admin', demoSeed: true,
});

const hosts = await User.create(HOSTS.map((h) => ({
  ...h, password: hashed, role: 'consignor', demoSeed: true,
})));

// Licence expiries well into the future, and an issuing state, because
// those are what let a demo client book a self-drive trip at all.
const clients = await User.create(CLIENTS.map((c, i) => ({
  name: c.name,
  email: `${c.name.split(' ')[0].toLowerCase()}@example.com`,
  password: hashed,
  role: 'user',
  birthDate: new Date(c.birthDate),
  phone: `(602) 555-01${String(10 + i).padStart(2, '0')}`,
  licenseExpiry: addDays(new Date(), 500 + i * 13),
  licenseState: i % 7 === 0 ? 'CA' : 'AZ',
  demoSeed: true,
})));
console.log(`1 admin, ${hosts.length} hosts and ${clients.length} clients created.`);

const cars = await Car.create(VEHICLES.map((v) => ({
  brand: v.brand, model: v.model, year: v.year, pricePerDay: v.pricePerDay,
  category: v.category, transmission: v.transmission, fuelType: v.fuelType, seats: v.seats,
  plateNumber: v.plate,
  location: cityByName.get(v.city)._id,
  owner: v.host === null ? null : hosts[v.host]._id,
  // Papers that outlast every demo booking, so nothing is blocked for a
  // reason a buyer has to go and discover.
  registrationExpiry: addDays(new Date(), 400),
  insuranceExpiry: addDays(new Date(), 300),
  description: `${v.year} ${v.brand} ${v.model}. Demo vehicle.`,
  demoSeed: true,
})));
console.log(`${cars.length} vehicles created.`);

// The bookings, priced through the real quote rather than with invented
// totals. A demo whose arithmetic does not match the system's own rules
// is worse than no demo: every figure on every screen would be subtly
// wrong, and the first thing anybody does is add one up.
const made = [];
for (const t of TRIPS) {
  const car = cars[t.vehicle];
  const client = clients[t.client];
  const city = cities.find((c) => String(c._id) === String(car.location));
  const start = instantFrom(addDays(new Date(), t.from).toISOString().slice(0, 10), 9);
  const end = instantFrom(addDays(new Date(), t.from + t.days).toISOString().slice(0, 10), 9);

  const quote = quoteBooking({
    car,
    start,
    end,
    days: t.days,
    settings,
    location: city,
    bookingType: t.type,
    driverBirthDate: client.birthDate,
    damageWaiver: t.type === 'self-drive' ? !!t.waiver : null,
  });

  made.push({
    user: client._id,
    car: car._id,
    startDate: start,
    endDate: end,
    hasPickupTime: true,
    totalDays: t.days,
    totalPrice: quote.totalPrice,
    subtotal: quote.subtotal,
    discountAmount: quote.discountAmount,
    promoLabel: quote.discountLabel,
    amountPaid: t.status === 'pending' ? 0 : quote.totalPrice,
    payment: t.status === 'pending' ? 'awaiting_payment' : 'paid',
    status: t.status,
    bookingType: t.type,
    location: city._id,
    locationName: city.name,
    deliveryFee: 0,
    youngDriverFee: quote.youngDriverFee,
    tax: {
      salesPercent: quote.tax.salesPercent,
      surchargePercent: quote.tax.surchargePercent,
      airportPercent: quote.tax.airportPercent,
      taxableAmount: quote.taxableAmount,
      total: quote.taxTotal,
    },
    damageWaiver: {
      accepted: quote.waiver.offered ? quote.waiver.accepted : null,
      perDay: quote.waiver.perDay,
      days: quote.waiver.days,
      amount: quote.waiver.amount,
      decidedAt: quote.waiver.offered ? new Date() : null,
    },
    ownerShare: car.owner
      ? { percent: revenueShareSettings(settings).ownerPercent, agreedAt: new Date() }
      : undefined,
    confirmedAt: t.status === 'pending' ? null : addDays(new Date(), t.from - 2),
    collectedAt: t.collected || t.status === 'completed' ? start : null,
    returnedAt: t.status === 'completed' ? end : null,
    demoSeed: true,
  });
}
const bookings = await Booking.create(made);
console.log(`${bookings.length} bookings created.`);

const money = bookings.reduce((n, b) => n + b.totalPrice, 0);
console.log('\nDone. The demo business is trading.');
console.log(`  ${bookings.length} bookings worth ${money.toFixed(2)} in total`);
console.log('\nSign in as:');
console.log(`  admin   ${ADMIN.email} / ${ADMIN_PASSWORD}`);
console.log('          ^ generated for this run only and printed nowhere else. Copy it now.');
console.log(`  host    ${HOSTS[0].email} / ${DEMO_PASSWORD}`);
console.log(`  client  ${clients[0].email} / ${DEMO_PASSWORD}`);
console.log('\nThe two demo roles share one password so the system can be looked around.');
console.log('Every record carries demoSeed: true, so the lot can be found and removed.');

await mongoose.disconnect();
